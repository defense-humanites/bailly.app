import { NUMERALS_PATH } from "~/utils/greekNumerals";

/** A page of the application found by the search bar, or a section of it. */
export type PageSearchResult = {
  /** In bold: its subject, or a number and its numeral (`45 = μεʹ`). */
  title: string;
  /** After it, if anything: the number's name in Greek. */
  rest: string;
  path: string;
  hash: string;
  /**
   * The words that found it outside its title (its keywords), shown after
   * it: the start typed, then the rest.
   */
  found?: { typed: string; rest: string }[];
  /** What may be copied from the result, without opening it (a numeral). */
  copy?: string;
};

/** What starts a search of the pages, and lists them all alone. */
const PREFIX = "/";

/**
 * The pages, reference contents only (the menu leads to the application's
 * others), with the words that find them besides their title's, what their
 * sections are about included. Each is shown when it finds the page: words
 * that mean something, not those of the sections' titles as they come (the
 * « de » of « de 1 à 100 » seemed to name a section).
 */
const PAGES: (PageSearchResult & { keywords: string })[] = [
  {
    title: "Les chiffres et les nombres grecs",
    rest: "",
    path: NUMERALS_PATH,
    hash: "",
    keywords: "numération numéros cardinaux ordinaux alphabet lettres rang valeur compter milliers myriades inscriptions ancien",
  },
];

/** A word without case nor accents. */
const fold = (word: string): string => word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The words that say nothing of what is searched. */
const TOOL_WORDS = new Set(["a", "au", "aux", "d", "de", "des", "du", "en", "et", "l", "la", "le", "les"]);

/** The words of a text, without case nor accents. */
const wordsOf = (text: string): string[] => fold(text).match(/[\p{L}\p{N}]+/gu) ?? [];

/** The words of a text, lowercased, as written (each letter one character). */
const writtenWordsOf = (text: string): string[] => text.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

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
 * by mistake: a way to come across them). A word found outside the title is
 * given whole (`found`): it tells why the page is there. The tool words
 * don't count among others (« /lettres de l'alphabet »).
 * @example searchPages("/numération") // The page of the numerals.
 * @example searchPages("/ins")[0].found // [{ typed: "ins", rest: "criptions" }]
 */
export function searchPages(input: string): PageSearchResult[] {
  if (!isPageSearch(input)) return [];
  const words = wordsOf(input);
  const typed = words.length > 1 ? words.filter(word => !TOOL_WORDS.has(word)) : words;
  return PAGES.flatMap(({ title, rest, path, hash, keywords }) => {
    const inTitle = wordsOf(title);
    const others = writtenWordsOf(keywords);
    const found = new Map<string, { typed: string; rest: string }>();
    for (const word of typed) {
      if (inTitle.some(candidate => candidate.startsWith(word))) continue;
      const other = others.find(candidate => fold(candidate).startsWith(word));
      if (!other) return [];
      if (!found.has(other)) found.set(other, { typed: other.slice(0, word.length), rest: other.slice(word.length) });
    }
    return [{ title, rest, path, hash, ...(found.size ? { found: [...found.values()] } : {}) }];
  });
}
