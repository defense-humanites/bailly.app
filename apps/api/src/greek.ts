/**
 * Every conversion the API asks of `@humanities/greek-conversion`, in one place:
 * the options of each are part of the API's behavior (which entries a query
 * finds), so they are named here once and checked together when the library
 * changes.
 */

// The library's `core` entry point, with the readers and writers used only:
// the main one also brings the code of the character options (`characters`,
// some 34 kB, 11 kB with gzip, since `1.0.0-rc.17`), which the API doesn't use.
import { convert, type Format, prepareOptions, reencode } from "@humanities/greek-conversion/core";
import { betaCodeReader, betaCodeWriter } from "@humanities/greek-conversion/beta-code";
import { greekReader, greekWriter } from "@humanities/greek-conversion/greek";
import { transliterationFormat, transliterationReader } from "@humanities/greek-conversion/transliteration";

export type { Format };

/**
 * The transliteration of the dictionary's URIs and of the API's input: `u` for
 * upsilon, as the URIs write it (`psuchê`), and before `1.0.0-rc.6` the library
 * too. Its default is now the SBL style (`y`, but `u` in a diphthong), which also
 * reads a `y` after a vowel as a hiatus.
 */
const TRANSLITERATION = { upsilon: "u" } as const;

// The options of each conversion are prepared once (`prepareOptions`): the
// library otherwise checks and resolves an object of options at each call.

const QUERY = prepareOptions({ transliteration: TRANSLITERATION });

/** A query typed in Beta Code or in transliteration, in Greek (`GET /lookup`). */
export function queryToGreek(
  query: string,
  inputMode: "beta-code" | "transliteration"
): string {
  return convert(query, inputMode === "beta-code" ? betaCodeReader : transliterationReader, greekWriter, QUERY);
}

/**
 * The Beta Code options for Morpheus: Perseus (lowercase ASCII), with a plain
 * `s` for every sigma (`finalSigma: "contextual"`), which Morpheus reads; by
 * default, the library notes a sigma whose shape contradicts its place (`s1`,
 * `s2`), as a search key's final σ (`λογοσ` → `logos1`).
 */
const MORPHEUS_BETA_CODE = prepareOptions({ preset: "perseus", greek: { finalSigma: "contextual" } });

/** A Greek form in the Beta Code Morpheus reads. */
export function toMorpheusBetaCode(form: string): string {
  return convert(form, greekReader, betaCodeWriter, MORPHEUS_BETA_CODE);
}

/**
 * A Beta Code word of Morpheus (a lemma, a crasis, a work word) in Greek, NFC (as
 * the dictionary data: `convert()` gives the acute as an oxia, e.g. U+1F73, which
 * NFC turns into a tonos, U+03AD), without Morpheus' quantity marks (`_` macron,
 * `^` breve: not Beta Code, which writes `%26` and `%27`, so the library would
 * keep them as text).
 */
export function fromMorpheusBetaCode(betaCode: string): string {
  return convert(betaCode.replace(/[_^]/g, ""), betaCodeReader, greekWriter).normalize("NFC");
}

/**
 * A breathing (and accent) that Morpheus writes on the first vowel of an initial
 * pair that could be a diphthong (`e)u/klwstos`, `o)isto/s`: the uncontracted,
 * epic spelling, read as a hiatus), moved onto the second vowel, where the Bailly
 * has it (εὔκλωστος, οἰστός). A diaeresis marks a real hiatus (`a)i/+ssw`,
 * ἀΐσσω): left as is. greek-conversion did this move itself until `1.0.0-rc.1`.
 */
function toDiphthong(betaCode: string): string {
  return betaCode.replace(
    /^(\*?)([aeohwu])([()])([/=\\]?)([iu])(?![/=\\]*\+)/,
    "$1$2$5$3$4"
  );
}

/**
 * A lemma of Morpheus in Greek, to find its entry in the dictionary (cf.
 * `getMorpheusLemmaSearchKey()`): without its homonym number (`ei)mi/1`), nor
 * the TLG Beta Code sign of a form that LSJ assumes, unattested (`fla/zw%2`,
 * `%2` being the asterisk of LSJ's *φλάζω; `%`, a dagger), nor quantity marks;
 * an initial diphthong as the Bailly writes it.
 */
export function lemmaToGreek(lemma: string): string {
  const word = lemma.replace(/(?:%\d*|\d+)$/, "").replace(/[_^]/g, "");
  return convert(toDiphthong(word), betaCodeReader, greekWriter);
}

const URI = prepareOptions({
  diacritics: { all: "remove", roughBreathing: "preserve" },
  transliteration: { ...TRANSLITERATION, longVowels: "circumflex" }
});

/**
 * A malformed URI in the form of the dictionary's URIs (e.g. "hódos" or "hēmera"
 * for "hodos" and "hêmera"): every diacritic removed but the rough breathing's
 * `h`, long vowels with a circumflex.
 */
export function normalizeUri(uri: string): string {
  return reencode(uri, transliterationFormat, URI);
}
