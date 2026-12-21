import type { Dictionary } from "../db/dictionary.ts";
import type {
  ApiEntryParams,
  ApiEntryResponse,
  DatabaseEntry,
  Entry,
  PartialExcept,
  QueryableFields
} from "../definitions.ts";
import { normalizeUri } from "../greek.ts";
import { Settings } from "../Settings.ts";

/** The most entries an unknown URI may stand for (four at most in the data). */
const MAX_ALTERNATIVES = 10;

/**
 * The entries an unknown URI may stand for: the links of other sites to an entry
 * whose URI changed with a revision of the data, or typed without its ending.
 *
 *   1. The words told apart by a number: `nomos` for `nomos_(1)` (νομός) and
 *      `nomos_(2)` (νόμος).
 *   2. Without any, the headwords written with their contracted ending: `poieô` for
 *      `poieô-ô` (ποιέω-ῶ).
 *   3. The other way round, a number the word no longer has: `hals_(2)` for `hals`.
 *
 * Ranges on the index of `uri` (cf. `uriMatch` below), read only when the URI matches
 * nothing. A group of homonyms (`x#1`, `x#2`) counts for one entry, `x`.
 */
export async function getAlternatives(
  db: Dictionary,
  uri: string
): Promise<Pick<DatabaseEntry, "uri" | "word">[]> {
  if (!uri) return [];

  // A range each, in one round trip: joined by `OR`, SQLite would scan the table.
  const range = "SELECT uri, word FROM bailly WHERE uri > ?1 AND uri < ?2 ORDER BY uri LIMIT 50";
  const numberless = uri.replace(/_\(\d+\)$/, "");
  const results = await db.batch<Pick<DatabaseEntry, "uri" | "word">>([
    { sql: range, params: [`${uri}_(`, `${uri}_)`] },
    { sql: range, params: [`${uri}-`, `${uri}.`] },
    ...(numberless !== uri
      ? [
        { sql: "SELECT uri, word FROM bailly WHERE uri = ?1", params: [numberless] },
        { sql: range, params: [`${numberless}#`, `${numberless}$`] }
      ]
      : [])
  ]);
  const rows = results.find((rows) => rows.length) ?? [];

  return [
    ...new Map(rows.map(({ uri, word }) => {
      const group = uri.replace(/#\d$/, "");
      return [group, { uri: group, word }] as const;
    })).values()
  ].slice(0, MAX_ALTERNATIVES);
}

/**
 * @param siblingsFields The fields of the siblings (with `siblings`), `fields` by
 *   default. A page usually needs the whole entry, but only a preview of its
 *   siblings (e.g. `word`, `uri` and `excerpt`, without `htmlDefinition`).
 */
export async function getEntry<
  K extends keyof QueryableFields,
  S extends keyof QueryableFields = K
>(
  db: Dictionary,
  {
    q,
    fields,
    siblings: getSiblings,
    siblingsFields
  }: ApiEntryParams<K, S>
): Promise<ApiEntryResponse<K, S>> {
  const settings = Settings.getSettings();
  const fieldsStr: string = fields.join(", ");

  // Remove from the query any trailing substring starting with a hash.
  q = q.replace(/#\d?$/, "");

  // The entry can be either a single word or 2+ words ending with a hash and a number
  // (`λόγος#1`): the URI followed by `#` and one character, a range on the index of
  // `uri` rather than a `GLOB` (D1 refuses patterns longer than 50 bytes, and the
  // URI would be read as a pattern).
  const uriMatch =
    "uri = ?1 OR (uri > ?1 || '#' AND uri < ?1 || '$' AND length(uri) = length(?1) + 2)";

  const entriesSql = `
    SELECT orderedID, ${!fieldsStr.includes("word") ? `word, ${fieldsStr}` : fieldsStr}
    FROM bailly
    WHERE ${uriMatch}
    ORDER BY orderedID
  `;

  // The siblings, found from the URI in the same round trip: the entries before the
  // first one of the group and after its last one (the group's first entry plus its
  // size), in that order.
  const siblingsSql = `
    SELECT orderedID, ${(siblingsFields ?? fields).join(", ")}
    FROM bailly
    WHERE orderedID IN (
      (SELECT min(orderedID) - 1 FROM bailly WHERE ${uriMatch}),
      (SELECT min(orderedID) + count(*) FROM bailly WHERE ${uriMatch})
    )
    ORDER BY orderedID
  `;

  // The URI as is first, then its normalized form if it matches nothing: all in one
  // batch (one round trip on D1), the second form costing a few rows at most.
  const normalizedQ = normalizeUri(q);
  const uris = [q, ...(normalizedQ !== q ? [normalizedQ] : [])];
  const results = await db.batch<PartialExcept<DatabaseEntry, "orderedID">>([
    ...uris.map((uri) => ({ sql: entriesSql, params: [uri] })),
    ...(getSiblings ? uris.map((uri) => ({ sql: siblingsSql, params: [uri] })) : [])
  ]);
  const [asIs, normalized = []] = results as PartialExcept<
    DatabaseEntry,
    "orderedID" | "word"
  >[][];
  const siblingsOf = (index: number) => results[uris.length + index] ?? [];
  const data = asIs!.length ? asIs! : normalized;
  const siblings = asIs!.length ? siblingsOf(0) : siblingsOf(1);

  if (!data.length) {
    const alternatives = await getAlternatives(db, normalizedQ);

    return {
      data: {
        version: settings.dbVersion,
        entry: {} as Entry<K>,
        siblings: {},
        ...(alternatives.length ? { alternatives } : {})
      }
    };
  }

  let entry: PartialExcept<
    Entry<"orderedID" | "word">,
    "orderedID" | "word" | "children"
  >;
  if (data.length > 1) {
    // Create a common entry and place the actual entries as children.
    entry = { ...data[0] };

    fields.forEach((field) => (entry[field] = ""));

    entry.orderedID = data[0].orderedID;
    entry.word = data[0].word;
    entry.uri = data[0].uri?.replace(/#\d$/, "");
    entry.children = data;
  } else {
    entry = data[0] ?? {};
  }

  if (!getSiblings || !entry.orderedID) {
    const narrowedEntry = (({ orderedID, ...props }) => {
      return {
        ...props,
        children: entry.children?.map((child) =>
          (({ orderedID, ...props }) => props)(child)
        )
      };
    })(entry);

    return {
      data: {
        version: settings.dbVersion,
        entry: narrowedEntry as Entry<K>,
        siblings: {}
      }
    };
  }

  const nextSiblingID = Array.isArray(entry.children)
    ? entry.orderedID + entry.children.length
    : entry.orderedID + 1;

  let previousEntry: Partial<Entry> = {};
  let nextEntry: Partial<Entry> = {};

  if (siblings.length === 1) {
    switch (siblings[0].orderedID) {
      case entry.orderedID - 1:
        previousEntry = siblings[0];
        break;
      case nextSiblingID:
        nextEntry = siblings[0];
        break;
    }
  } else {
    previousEntry = siblings[0];
    nextEntry = siblings[1];
  }

  for (const entry of [previousEntry, nextEntry]) {
    entry.uri = entry.uri?.replace(/#\d$/, "");
    delete entry.orderedID;
  }

  const narrowedEntry = (({ orderedID, ...props }) => {
    return {
      ...props,
      children: entry.children?.map((child) =>
        (({ orderedID, ...props }) => props)(child)
      )
    };
  })(entry);

  return {
    data: {
      version: settings.dbVersion,
      entry: narrowedEntry as Entry<K>,
      siblings: {
        previous: previousEntry as Entry<S>,
        next: nextEntry as Entry<S>
      }
    }
  };
}
