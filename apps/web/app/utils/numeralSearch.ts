import { InputMode } from "~/enums";
import { greekNumeral, LARGE_NUMBERS, NUMBERS, NUMERALS_PATH, NUMERALS_SECTIONS, parseGreekNumeral } from "~/utils/greekNumerals";
import { formatCount } from "~/utils/numbers";
import { toLookupQuery, toSearchGreek } from "~/utils/searchInput";

/** What a search of the numerals finds: a section of their page. */
export type NumeralSearchResult = {
  /** In bold: a number and its numeral (`45 = μεʹ`), or the section's subject. */
  title: string;
  /** After it: the number's name in Greek, if it is a single word. */
  rest: string;
  path: string;
  hash: string;
};

/** The French words leading to the page, and their section. */
const KEYWORDS: [string[], { hash: string }, string][] = [
  [["numération", "numeration", "chiffre", "chiffres", "nombre", "nombres"], { hash: "" }, "Les chiffres et les nombres grecs"],
  [["compter"], NUMERALS_SECTIONS.words, NUMERALS_SECTIONS.words.title],
  [["alphabet"], NUMERALS_SECTIONS.alphabet, NUMERALS_SECTIONS.alphabet.title],
];

const skeleton = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * The keywords as the search bar reads them: it takes Latin letters for Beta
 * Code, or for transliterated Greek (`compter` → κομπτερ).
 */
let keywords: Map<string, NumeralSearchResult> | undefined;
const keywordResults = (): Map<string, NumeralSearchResult> => keywords ??= new Map(
  KEYWORDS.flatMap(([words, { hash }, title]) => words.flatMap(word => [
    toLookupQuery(toSearchGreek(word), InputMode.BetaCode),
    toLookupQuery(word, InputMode.Transliteration),
  ].map(query => [skeleton(query), { title, rest: "", path: NUMERALS_PATH, hash }] as const))),
);

/**
 * What a search says about the numerals: a number (`45`), a Greek numeral
 * (`μεʹ`, cf. `parseGreekNumeral`), or one of the page's subjects.
 * @param query The query looked up (cf. `toLookupQuery`).
 */
export function searchNumerals(query: string): NumeralSearchResult | undefined {
  const digits = query.replace(/\s/g, "");
  const number = /^\d{1,6}$/.test(digits) ? Number(digits) : parseGreekNumeral(query);
  if (number === undefined) return keywordResults().get(skeleton(query));
  if (!number) return undefined;

  const word = [...NUMBERS, ...LARGE_NUMBERS].find(({ value }) => value === number)?.cardinal.word;
  const section = word
    ? NUMERALS_SECTIONS.words
    : number <= 100 ? NUMERALS_SECTIONS.upTo100 : number <= 999 ? NUMERALS_SECTIONS.letters : NUMERALS_SECTIONS.above999;
  return { title: `${formatCount(number)} = ${greekNumeral(number)}`, rest: word ? `, ${word}` : "", path: NUMERALS_PATH, hash: section.hash };
}
