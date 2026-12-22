import { NUMERALS_PATH, NUMERALS_SECTIONS } from "~/utils/greekNumerals";

/** A page of the application found by the search bar, or a section of it. */
export type PageSearchResult = {
  /** In bold: its subject, or a number and its numeral (`45 = μεʹ`). */
  title: string;
  /** After it, if anything: the number's name in Greek. */
  rest: string;
  path: string;
  hash: string;
};

/** What starts a search of the pages, and lists them all alone. */
const PREFIX = "/";

/**
 * The pages, reference contents only (the menu leads to the application's
 * others), with the words that find them besides their title's.
 */
const PAGES: (PageSearchResult & { keywords: string })[] = [
  { title: "Les chiffres et les nombres grecs", rest: "", path: NUMERALS_PATH, hash: "", keywords: "numération numéros" },
  { title: NUMERALS_SECTIONS.words.title, rest: "", path: NUMERALS_PATH, hash: NUMERALS_SECTIONS.words.hash, keywords: "cardinaux ordinaux" },
  { title: NUMERALS_SECTIONS.alphabet.title, rest: "", path: NUMERALS_PATH, hash: NUMERALS_SECTIONS.alphabet.hash, keywords: "alphabet" },
];

/** The words of a text, without case nor accents. */
const wordsOf = (text: string): string[] =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * Whether the input searches the pages rather than the dictionary: French
 * words after a slash, left as typed, neither converted into Greek nor looked
 * up. (Beta Code's acute accent comes after its letter: a slash first is
 * free.)
 */
export function isPageSearch(input: string): boolean {
  return input.startsWith(PREFIX);
}

/**
 * The pages found by an input (cf. `isPageSearch`), each of its words
 * starting one of theirs; all of them for the slash alone (also typed first
 * by mistake: a way to come across them).
 * @example searchPages("/numération") // The page of the numerals.
 */
export function searchPages(input: string): PageSearchResult[] {
  if (!isPageSearch(input)) return [];
  const typed = wordsOf(input);
  return PAGES
    .filter(({ title, keywords }) => typed.every(word => wordsOf(`${title} ${keywords}`).some(candidate => candidate.startsWith(word))))
    .map(({ title, rest, path, hash }) => ({ title, rest, path, hash }));
}
