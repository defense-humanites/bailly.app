/**
 * Takes a snapshot of what libmorpheus gives the API over every headword of the
 * dictionary, then compares two snapshots: to review an update of
 * `@libmorpheus/wasm` or of the stem data before it reaches the readers (cf. the
 * README, « Mettre à jour libmorpheus »).
 *
 * Usage (development only; the database and the stem data; about ten minutes for a
 * snapshot):
 *   node scripts/morpheus_snapshot.ts snapshot <file.jsonl.gz>
 *   node scripts/morpheus_snapshot.ts compare <before.jsonl.gz> <after.jsonl.gz> [examples]
 *
 * A snapshot holds the versions of the module and of the data, then:
 *   - `lookup`: `Morpheus.lookup()` of every distinct search key of the dictionary
 *     (`searchableAtonicCaseInsensitive`), case and diacritics ignored, as
 *     `GET /lookup` submits a query by default;
 *   - `strict`: every fourth headword as printed (accents, capital), under the three
 *     other settings (case kept, diacritics kept, both);
 *   - `entries`: the entries that `GET /lookup/<key>` finds through Morpheus.
 *
 * The comparison goes from what readers see to what they don't: the entries found,
 * the lemmas, the grammar of the readings (what the API exposes but the dialects and
 * the flags), the recognized forms (`workword`), then the dialects and the flags,
 * which the front end doesn't show (cf. `claude/formes-morpheus-resultats.md`).
 */

import { once } from "node:events";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { createInterface } from "node:readline";
import { createGunzip, createGzip } from "node:zlib";
import { MORPHEUS_NATIVE_VERSION, MORPHEUS_WASM_VERSION } from "@libmorpheus/wasm";
import { SqliteDictionary } from "../src/db/sqlite.ts";
import { DATABASE } from "../src/defaults.ts";
import { getDerivedData } from "../src/model/derived.ts";
import { getEntries, preloadLookupStatements } from "../src/model/lookup.ts";
import { Morpheus, type MorpheusResponse } from "../src/Morpheus.ts";
import type { MorpheusAnalysis } from "../src/morpheus/lemmatizer.ts";
import { loadStemlib } from "../src/morpheus/stemlib.ts";
import { WasmLemmatizer } from "../src/morpheus/wasm.ts";
import { Settings } from "../src/Settings.ts";

type Meta = { k: "meta"; wasm: string; native: string; data: Record<string, unknown> };
type LookupRecord = {
  k: "lookup" | "strict";
  q: string;
  cs: boolean;
  ds: boolean;
  r: MorpheusResponse;
};
type EntriesRecord = { k: "entries"; q: string; uris: string[] };
type SnapshotRecord = Meta | LookupRecord | EntriesRecord;

const [command, ...args] = process.argv.slice(2);
const dataPath = process.env.MORPHEUS_DATA_PATH?.trim() || "morpheus-data";

// ---------------------------------------------------------------------------------
// Snapshot

async function snapshot(file: string): Promise<void> {
  Settings.configure({
    API_ENV: "production",
    QUERY_ALLOWED_FIELDS: "word,uri,excerpt",
    QUERY_DEFAULT_FIELDS: "word,uri,excerpt",
    QUERY_MAX_ROWS: "100"
  });

  const receipt = `${dataPath}/MORPHEUS-DATA.json`;
  if (!existsSync(receipt)) {
    console.error(`❌ No stem data in '${dataPath}' (run \`pnpm run morpheus:data\`).`);
    process.exit(1);
  }
  const data = JSON.parse(readFileSync(receipt, "utf8")) as Record<string, unknown>;

  const db = await SqliteDictionary.open(DATABASE.filePath);
  preloadLookupStatements(db, await getDerivedData(db));
  const morpheus = new Morpheus(
    await WasmLemmatizer.create({ stemlib: () => loadStemlib(dataPath) })
  );

  mkdirSync(dirname(file), { recursive: true });
  const gzip = createGzip();
  const done = once(gzip.pipe(createWriteStream(file)), "finish");
  const write = async (record: SnapshotRecord): Promise<void> => {
    if (!gzip.write(`${JSON.stringify(record)}\n`)) await once(gzip, "drain");
  };

  await write({ k: "meta", wasm: MORPHEUS_WASM_VERSION, native: MORPHEUS_NATIVE_VERSION, data });
  console.info(
    `libmorpheus WebAssembly ${MORPHEUS_WASM_VERSION} (native ${MORPHEUS_NATIVE_VERSION}), ` +
      `data ${String(data.packageVersion)}`
  );

  const keys = (await db.all<{ key: string }>(
    "SELECT DISTINCT searchableAtonicCaseInsensitive AS key FROM bailly ORDER BY key"
  )).map(({ key }) => key);
  // Homonyms give the same headword: once only.
  const headwords = [...new Set((await db.all<{ word: string }>(
    "SELECT word FROM bailly ORDER BY orderedID"
  )).map(({ word }) => word.split(/[-,\s]/)[0]!).filter((word, i) => word && i % 4 === 0))];

  let start = performance.now();
  for (const q of keys) {
    const r = await morpheus.lookup(q, { caseSensitive: false, diacriticSensitive: false });
    await write({ k: "lookup", q, cs: false, ds: false, r });
  }
  console.info(`lookup: ${keys.length.toLocaleString("en")} keys, ${seconds(start)}`);

  start = performance.now();
  const strict = [[true, true], [false, true], [true, false]] as const;
  for (const q of headwords) {
    for (const [cs, ds] of strict) {
      const r = await morpheus.lookup(q, { caseSensitive: cs, diacriticSensitive: ds });
      await write({ k: "strict", q, cs, ds, r });
    }
  }
  console.info(`strict: ${headwords.length.toLocaleString("en")} headwords × 3, ${seconds(start)}`);

  start = performance.now();
  for (const key of keys) {
    // The key of the API, with a final sigma, as a reader types it.
    const q = key.replace(/σ$/, "ς");
    const response = await getEntries(db, morpheus, {
      q,
      inputMode: "greek",
      fields: ["uri"],
      morphology: false,
      caseSensitive: false,
      diacriticSensitive: false,
      limit: 100,
      skipMorpheus: false
    });
    const entries = "entries" in response.data ? response.data.entries : [];
    const uris = entries
      .filter((entry) => "isMorpheus" in entry && entry.isMorpheus)
      .map((entry) => String((entry as { uri?: string }).uri))
      .toSorted();
    await write({ k: "entries", q, uris });
  }
  console.info(`entries: ${keys.length.toLocaleString("en")} lookups, ${seconds(start)}`);

  gzip.end();
  await done;
  console.info(`✅ ${file}`);
}

function seconds(start: number): string {
  return `${((performance.now() - start) / 1000).toFixed(0)} s`;
}

// ---------------------------------------------------------------------------------
// Comparison

/** The fields of a reading that the API exposes (`Morphology`), but the dialects and
 *  the flags. */
const GRAMMAR = [
  "partOfSpeech",
  "geographicRegions",
  "person",
  "grammaticalNumber",
  "genders",
  "grammaticalCases",
  "tense",
  "mood",
  "voices",
  "degree",
  "preverb",
  "augment",
  "crasis"
] as const satisfies readonly (keyof MorpheusAnalysis)[];

async function* records(file: string): AsyncGenerator<[string, string]> {
  const lines = createInterface({ input: createReadStream(file).pipe(createGunzip()) });
  const seen = new Set<string>();
  for await (const line of lines) {
    if (!line) continue;
    // The identity of a record, without parsing it all.
    const head = JSON.parse(line.slice(0, line.indexOf(',"r":')) + "}") as { k: string; q?: string; cs?: boolean; ds?: boolean };
    const id = head.k === "meta" ? "meta" : `${head.k}|${head.q}|${head.cs ?? ""}|${head.ds ?? ""}`;
    // A record repeated (the homonyms of the first snapshots): once only.
    if (seen.has(id)) continue;
    seen.add(id);
    yield [id, line];
  }
}

const lemma = (key: string): string => key.slice(0, key.indexOf("|"));
const label = (id: string): string => {
  const [kind, q, cs, ds] = id.split("|");
  return kind === "strict" ? `${q} (${cs === "true" ? "case" : ""}${cs === "true" && ds === "true" ? ", " : ""}${ds === "true" ? "diacritics" : ""})` : q!;
};

class Tally {
  readonly lines: string[] = [];
  readonly examples: number;
  count = 0;
  constructor(examples: number) {
    this.examples = examples;
  }
  add(line: string): void {
    this.count++;
    if (this.lines.length < this.examples) this.lines.push(line);
  }
}

function counter(analyses: readonly MorpheusAnalysis[], field: "dialects" | "morphFlags") {
  const counts = new Map<string, number>();
  for (const analysis of analyses) {
    for (const value of analysis[field]) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

function signatures(analyses: readonly MorpheusAnalysis[], fields: readonly string[]): string {
  return [...new Set(analyses.map((analysis) =>
    JSON.stringify(fields.map((field) => analysis[field as keyof MorpheusAnalysis]))
  ))].toSorted().join("\n");
}

async function compare(beforeFile: string, afterFile: string, examples: number): Promise<void> {
  const before = new Map<string, string>();
  for await (const [id, line] of records(beforeFile)) before.set(id, line);

  const entriesGained = new Tally(examples);
  const entriesLost = new Tally(examples);
  const lemmasGained = new Tally(examples);
  const lemmasLost = new Tally(examples);
  const grammar = new Tally(examples);
  const forms = new Tally(examples);
  const dialects = new Map<string, number>();
  const flags = new Map<string, number>();
  const analyses = { before: 0, after: 0 };
  const counts = { lookup: 0, strict: 0, entries: 0, differing: 0 };
  const metas: Meta[] = [];
  const missing: string[] = [];

  const tally = (map: Map<string, number>, a: Map<string, number>, b: Map<string, number>) => {
    for (const key of new Set([...a.keys(), ...b.keys()])) {
      const delta = (b.get(key) ?? 0) - (a.get(key) ?? 0);
      if (delta) map.set(key, (map.get(key) ?? 0) + delta);
    }
  };

  for await (const [id, line] of records(afterFile)) {
    const previous = before.get(id);
    before.delete(id);
    const record = JSON.parse(line) as SnapshotRecord;

    if (record.k === "meta") {
      metas.push(JSON.parse(previous ?? "null") as Meta, record);
      continue;
    }
    counts[record.k]++;
    if (previous === undefined) {
      missing.push(`only after: ${id}`);
      continue;
    }

    if (record.k === "entries") {
      if (previous === line) continue;
      const old = new Set((JSON.parse(previous) as EntriesRecord).uris);
      const now = new Set(record.uris);
      const gained = [...now].filter((uri) => !old.has(uri));
      const lost = [...old].filter((uri) => !now.has(uri));
      if (gained.length) entriesGained.add(`${record.q}: + ${gained.join(", ")}`);
      if (lost.length) entriesLost.add(`${record.q}: − ${lost.join(", ")}`);
      continue;
    }

    const old = previous === line ? record.r : (JSON.parse(previous) as LookupRecord).r;
    const count = (r: MorpheusResponse) => Object.values(r).reduce((sum, list) => sum + list.length, 0);
    analyses.before += count(old);
    analyses.after += count(record.r);
    if (previous === line) continue;
    counts.differing++;

    const name = label(id);
    const oldKeys = new Set(Object.keys(old));
    const newKeys = new Set(Object.keys(record.r));
    const gained = [...newKeys].filter((key) => !oldKeys.has(key)).map(lemma);
    const lost = [...oldKeys].filter((key) => !newKeys.has(key)).map(lemma);
    if (gained.length) lemmasGained.add(`${name}: + ${gained.join(", ")}`);
    if (lost.length) lemmasLost.add(`${name}: − ${lost.join(", ")}`);

    for (const key of [...newKeys].filter((key) => oldKeys.has(key))) {
      const a = old[key]!;
      const b = record.r[key]!;
      if (signatures(a, GRAMMAR) !== signatures(b, GRAMMAR)) grammar.add(`${name}: ${lemma(key)}`);
      if (signatures(a, ["workword"]) !== signatures(b, ["workword"])) {
        forms.add(`${name}: ${lemma(key)} (${signatures(a, ["workword"]).replaceAll("\n", " ")} → ${signatures(b, ["workword"]).replaceAll("\n", " ")})`);
      }
      tally(dialects, counter(a, "dialects"), counter(b, "dialects"));
      tally(flags, counter(a, "morphFlags"), counter(b, "morphFlags"));
    }
  }
  for (const id of before.keys()) if (id !== "meta") missing.push(`only before: ${id}`);

  const version = (meta?: Meta) => meta
    ? `WebAssembly ${meta.wasm} (native ${meta.native}), data ${String(meta.data.packageVersion)}` +
      ` (Alpheios ${String((meta.data.source as { revision?: string } | undefined)?.revision).slice(0, 7)}` +
      `, files ${String((meta.data.files as { treeSha256?: string } | undefined)?.treeSha256).slice(0, 8)}` +
      `, corrections ${String((meta.data.corrections as { treeSha256?: string } | undefined)?.treeSha256 ?? "none").slice(0, 8)})`
    : "?";
  const n = (value: number) => value.toLocaleString("en");
  const section = (title: string, tally: Tally) => {
    console.info(`${title}: ${n(tally.count)}`);
    for (const line of tally.lines) console.info(`  ${line}`);
    if (tally.count > tally.lines.length) console.info(`  … ${n(tally.count - tally.lines.length)} more`);
  };
  const changes = (map: Map<string, number>) =>
    [...map].filter(([, delta]) => delta).toSorted((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .map(([key, delta]) => `${key} ${delta > 0 ? "+" : ""}${delta}`).join(", ") || "none";

  console.info(`Before: ${version(metas[0])}`);
  console.info(`After:  ${version(metas[1])}`);
  console.info(
    `${n(counts.lookup)} keys, ${n(counts.strict)} strict lookups, ${n(counts.entries)} lookups of entries; ` +
      `${n(counts.differing)} differ; analyses ${n(analyses.before)} → ${n(analyses.after)}`
  );
  if (missing.length) {
    console.info(`⚠️ ${n(missing.length)} records in one snapshot only (another database?): ${missing.slice(0, 5).join("; ")}`);
  }
  console.info("\n1. Entries found through Morpheus (what readers see)");
  section("Queries gaining an entry", entriesGained);
  section("Queries losing an entry", entriesLost);
  console.info("\n2. Lemmas");
  section("Queries gaining a lemma", lemmasGained);
  section("Queries losing a lemma", lemmasLost);
  console.info("\n3. Grammar of the readings (exposed by `morphology=true`)");
  section("Lemmas whose readings change", grammar);
  section("Lemmas whose recognized forms change", forms);
  console.info("\n4. Dialects and flags (not shown by the front end)");
  console.info(`Dialects: ${changes(dialects)}`);
  console.info(`Flags: ${changes(flags)}`);

  const visible = entriesGained.count + entriesLost.count + lemmasGained.count + lemmasLost.count;
  console.info(
    visible
      ? `\n🟠 ${n(visible)} changes of entries or lemmas: to review before the update.`
      : `\n✅ No entry nor lemma changes.`
  );
}

// ---------------------------------------------------------------------------------
// Command (last: the classes and constants above are then initialized)

if (command === "snapshot" && args[0]) {
  await snapshot(args[0]);
} else if (command === "compare" && args[0] && args[1]) {
  await compare(args[0], args[1], Number(args[2] ?? 20));
} else {
  console.error(
    "usage: node scripts/morpheus_snapshot.ts snapshot <file.jsonl.gz>\n" +
      "       node scripts/morpheus_snapshot.ts compare <before.jsonl.gz> <after.jsonl.gz> [examples]"
  );
  process.exit(2);
}
