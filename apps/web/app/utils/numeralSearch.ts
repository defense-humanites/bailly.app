import { greekNumeral, LARGE_NUMBERS, NUMBERS, NUMERALS_PATH, NUMERALS_SECTIONS, parseGreekNumeral } from "~/utils/greekNumerals";
import { formatCount } from "~/utils/numbers";
import type { PageSearchResult } from "~/utils/pageSearch";

/**
 * What a search says about the numerals: a number (`45`) or a Greek
 * numeral (`μεʹ`, cf. `parseGreekNumeral`), and the section of their page.
 * @param query The query looked up (cf. `toLookupQuery`).
 */
export function searchNumerals(query: string): PageSearchResult | undefined {
  const digits = query.replace(/\s/g, "");
  const number = /^\d{1,6}$/.test(digits) ? Number(digits) : parseGreekNumeral(query);
  if (!number) return undefined;

  const word = [...NUMBERS, ...LARGE_NUMBERS].find(({ value }) => value === number)?.cardinal.word;
  const section = word
    ? NUMERALS_SECTIONS.words
    : number <= 100 ? NUMERALS_SECTIONS.upTo100 : number <= 999 ? NUMERALS_SECTIONS.letters : NUMERALS_SECTIONS.above999;
  const numeral = greekNumeral(number);
  return { title: `${formatCount(number)} = ${numeral}`, rest: word ? `, ${word}` : "", path: NUMERALS_PATH, hash: section.hash, copy: numeral };
}
