import { assertEquals } from "./support/assert.ts";
import { describe } from "vitest";
import { app } from "#test-app";
import { json } from "./support/http.ts";
import { test } from "./support/test.ts";

/*
 * URI resolution by `/entry` (cf. `src/model/entry.ts`): an exact URI is used as is;
 * otherwise, its normalized form (`reencode()` with `removeDiacritics`) is tried.
 *
 * Regressions covered:
 *   - the rough breathing (`h`, including in `rh`) must never be stripped: "hodos"
 *     (ὁδός) and "odos" (ὀδός) are distinct entries;
 *   - the ASCII hyphen must be preserved (contract verbs, suffixes);
 *   - malformed URIs (acute accents, macrons) are still resolved.
 */

type Expected = {
  uri: string;
  word: string;
  children?: string[];
} | null;

type EntryData = {
  entry: { uri?: string; word?: string; children?: { uri: string }[] };
};

const getEntry = async (uri: string): Promise<EntryData> => {
  const response = await app.request(
    `/entry/${encodeURIComponent(uri)}?fields=word,uri`
  );
  assertEquals(response.status, 200);
  return (await json(response)).data;
};

// Databases generated before the NFC normalization of the data converter keep
// the Bailly's oxia (e.g. U+1F79) rather than the tonos (U+03CC): compare the
// words in NFC.
const nfc = (expected: Expected): Expected =>
  expected && { ...expected, word: expected.word.normalize("NFC") };

const simplify = ({ entry }: EntryData): Expected =>
  entry.uri
    ? {
      uri: entry.uri,
      word: (entry.word ?? "").normalize("NFC"),
      ...(entry.children ? { children: entry.children.map((child) => child.uri) } : {})
    }
    : null;

const runCases = (cases: [string, Expected][]) => {
  for (const [uri, expected] of cases) {
    test(`GET /entry/${uri}`, async () => {
      assertEquals(simplify(await getEntry(uri)), nfc(expected));
    });
  }
};

describe("GET /entry: exact URIs", () => {
  runCases([
    // Rough breathing.
    ["homoios", { uri: "homoios", word: "ὅμοιος" }],
    ["hodos", { uri: "hodos", word: "ὁδός" }],
    ["odos", { uri: "odos", word: "ὀδός" }],
    ["hê_(1)", { uri: "hê_(1)", word: "ἡ" }],
    ["ê_(1)", {
      uri: "ê_(1)",
      word: "ἤ",
      children: ["ê_(1)#1", "ê_(1)#2"]
    }],
    // `rh`.
    ["rhêtôr", { uri: "rhêtôr", word: "ῥήτωρ" }],
    ["homoiorrhusmos", { uri: "homoiorrhusmos", word: "ὁμοιόρρυσμος" }],
    // Hyphens.
    ["agapaô-ô", { uri: "agapaô-ô", word: "ἀγαπάω-ῶ" }],
    ["homoiokatalêkteô-ô", {
      uri: "homoiokatalêkteô-ô",
      word: "ὁμοιοκαταληκτέω-ῶ"
    }],
    ["-de", { uri: "-de", word: "-δε" }],
    ["-phi(n)", { uri: "-phi(n)", word: "-φι(ν)" }],
    // Grouped entries (`#n` suffix).
    ["oudos", {
      uri: "oudos",
      word: "οὐδός",
      children: ["oudos#1", "oudos#2"]
    }],
    ["oudos#1", {
      uri: "oudos",
      word: "οὐδός",
      children: ["oudos#1", "oudos#2"]
    }]
  ]);
});

describe("GET /entry: malformed URIs", () => {
  runCases([
    // Acute accents.
    ["lógos", { uri: "logos", word: "λόγος" }],
    ["hódos", { uri: "hodos", word: "ὁδός" }],
    ["hómoios", { uri: "homoios", word: "ὅμοιος" }],
    // Macrons.
    ["hēmera", {
      uri: "hêmera",
      word: "ἡμέρα",
      children: ["hêmera#1", "hêmera#2"]
    }],
    ["hḗmera", {
      uri: "hêmera",
      word: "ἡμέρα",
      children: ["hêmera#1", "hêmera#2"]
    }],
    ["rhḗtōr", { uri: "rhêtôr", word: "ῥήτωρ" }],
    // Typographic hyphen (U+2010).
    ["agapaô‐ô", { uri: "agapaô-ô", word: "ἀγαπάω-ῶ" }]
  ]);
});

describe("GET /entry: no false matches", () => {
  runCases([
    // A URI is not a pattern (`?`, `*`), and only one character follows `#`.
    ["oudo?", null],
    ["oudo*", null],
    // Long URIs (over the 50 bytes of a D1 pattern).
    ["enneakaieikosikaieptakosioplasiakis", {
      uri: "enneakaieikosikaieptakosioplasiakis",
      word: "ἐννεακαιεικοσικαιεπτακοσιοπλασιάκις"
    }],
    ["enneakaieikosikaieptakosioplasiakisx", null],
    // The normalization must not add nor remove any rough breathing.
    ["omoios", null],
    ["hhomoios", null]
  ]);
});

describe("GET /entry: the entries an unknown URI may stand for", () => {
  const cases: [string, string[] | undefined][] = [
    // Words told apart by a number.
    ["nomos", ["nomos_(1)", "nomos_(2)"]],
    ["aulos", ["aulos_(1)", "aulos_(2)"]],
    // Numbered, rather than the prefix `aga-`.
    ["aga", ["aga_(1)", "aga_(2)"]],
    // A malformed one too.
    ["nómos", ["nomos_(1)", "nomos_(2)"]],
    // Contracted endings.
    ["poieô", ["poieô-ô"]],
    ["timôreô", ["timôreô-ô"]],
    ["osteon", ["osteon-oun"]],
    // A number the word doesn't have; a group of homonyms counts for one.
    ["logos_(2)", ["logos"]],
    ["oudos_(2)", ["oudos"]],
    // Nothing: no field. A URI is not a pattern.
    ["xyz", undefined],
    ["nomo", undefined],
    ["nomo%", undefined],
    // An entry: no field either.
    ["logos", undefined]
  ];

  for (const [uri, expected] of cases) {
    test(`GET /entry/${uri}`, async () => {
      const response = await app.request(`/entry/${encodeURIComponent(uri)}?fields=uri`);
      const { data } = await json(response);
      assertEquals(
        data.alternatives?.map((entry: { uri: string }) => entry.uri),
        expected
      );
    });
  }
});

describe("POST /entry (batch)", () => {
  test("POST /entry: homoios,agapaô-ô,hódos", async () => {
    const response = await app.request("/entry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: "homoios,agapaô-ô,hódos", fields: ["uri"] })
    });
    assertEquals(response.status, 200);

    const body = await json(response);
    assertEquals(
      body.queries.map((query: { data: EntryData }) => query.data.entry.uri),
      ["homoios", "agapaô-ô", "hodos"]
    );
  });
});
