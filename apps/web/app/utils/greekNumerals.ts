/**
 * The Greek numeral system and the number words, for the page « Numération »
 * (after « Numération des Grecs », in the dictionary's annexes): the words are
 * headwords of the dictionary, with their entries' URIs.
 */

/** The keraia, closing a numeral (`αʹ`), as NFC writes U+0374 (cf. `utils/greek.ts`). */
const KERAIA = "\u02B9";
/** The lower keraia, before the figure of the thousands (`͵α`). */
const LOWER_KERAIA = "\u0375";

/** The letters used as figures, from 1 to 9: units, tens, hundreds. */
export const NUMERAL_LETTERS = {
  units: ["α", "β", "γ", "δ", "ε", "ϛ", "ζ", "η", "θ"],
  tens: ["ι", "κ", "λ", "μ", "ν", "ξ", "ο", "π", "ϟ"],
  hundreds: ["ρ", "σ", "τ", "υ", "φ", "χ", "ψ", "ω", "ϡ"],
} as const;

const RANKS = [NUMERAL_LETTERS.hundreds, NUMERAL_LETTERS.tens, NUMERAL_LETTERS.units] as const;

/** The figures of a number below 1000, without a keraia; `prefix` before each. */
const figures = (number: number, prefix = ""): string =>
  Array.from(String(number).padStart(3, "0"), (digit, rank) => (digit === "0" ? "" : `${prefix}${RANKS[rank]![Number(digit) - 1]}`)).join("");

/**
 * A number as the Greeks wrote it with the letters of their alphabet.
 * @param number An integer from 1 to 999 999.
 * @example greekNumeral(21) // "καʹ"
 * @example greekNumeral(2026) // "͵βκϛʹ"
 */
export function greekNumeral(number: number): string {
  if (!Number.isInteger(number) || number < 1 || number > 999_999) throw new RangeError(`Not a number from 1 to 999999: ${number}`);
  const rest = figures(number % 1000);
  return figures(Math.floor(number / 1000), LOWER_KERAIA) + (rest && rest + KERAIA);
}

/** A number word: a headword (or its forms), and its entry's URI. */
type NumberWord = { word: string; uri: string };

const word = (word: string, uri: string): NumberWord => ({ word, uri });

/** The numbers from 1 to 20, then the tens up to 100: cardinal and ordinal. */
export const NUMBERS: { value: number; cardinal: NumberWord; ordinal: NumberWord }[] = [
  { value: 1, cardinal: word("εἷς, μία, ἕν", "heis"), ordinal: word("πρῶτος", "prôtos") },
  { value: 2, cardinal: word("δύο", "duo"), ordinal: word("δεύτερος", "deuteros") },
  { value: 3, cardinal: word("τρεῖς, τρία", "treis"), ordinal: word("τρίτος", "tritos") },
  { value: 4, cardinal: word("τέσσαρες, τέσσαρα", "tessares"), ordinal: word("τέταρτος", "tetartos") },
  { value: 5, cardinal: word("πέντε", "pente"), ordinal: word("πέμπτος", "pemptos_(1)") },
  { value: 6, cardinal: word("ἕξ", "hex"), ordinal: word("ἕκτος", "hektos_(1)") },
  { value: 7, cardinal: word("ἑπτά", "hepta"), ordinal: word("ἕβδομος", "hebdomos") },
  { value: 8, cardinal: word("ὀκτώ", "oktô"), ordinal: word("ὄγδοος", "ogdoos") },
  { value: 9, cardinal: word("ἐννέα", "ennea"), ordinal: word("ἔνατος", "enatos") },
  { value: 10, cardinal: word("δέκα", "deka"), ordinal: word("δέκατος", "dekatos") },
  { value: 11, cardinal: word("ἕνδεκα", "hendeka"), ordinal: word("ἑνδέκατος", "hendekatos") },
  { value: 12, cardinal: word("δώδεκα", "dôdeka"), ordinal: word("δωδέκατος", "dôdekatos") },
  { value: 13, cardinal: word("τρεισκαίδεκα", "treiskaideka"), ordinal: word("τρισκαιδέκατος", "triskaidekatos") },
  { value: 14, cardinal: word("τεσσαρεσκαίδεκα", "tessareskaideka"), ordinal: word("τεσσαρεσκαιδέκατος", "tessareskaidekatos") },
  { value: 15, cardinal: word("πεντεκαίδεκα", "pentekaideka"), ordinal: word("πεντεκαιδέκατος", "pentekaidekatos") },
  { value: 16, cardinal: word("ἑκκαίδεκα", "hekkaideka"), ordinal: word("ἑκκαιδέκατος", "hekkaidekatos") },
  { value: 17, cardinal: word("ἑπτακαίδεκα", "heptakaideka"), ordinal: word("ἑπτακαιδέκατος", "heptakaidekatos") },
  { value: 18, cardinal: word("ὀκτωκαίδεκα", "oktôkaideka"), ordinal: word("ὀκτωκαιδέκατος", "oktôkaidekatos") },
  { value: 19, cardinal: word("ἐννεακαίδεκα", "enneakaideka"), ordinal: word("ἐννεακαιδέκατος", "enneakaidekatos") },
  { value: 20, cardinal: word("εἴκοσι", "eikosi_(1)"), ordinal: word("εἰκοστός", "eikostos") },
  { value: 30, cardinal: word("τριάκοντα", "triakonta"), ordinal: word("τριακοστός", "triakostos") },
  { value: 40, cardinal: word("τεσσαράκοντα", "tessarakonta"), ordinal: word("τεσσαρακοστός", "tessarakostos") },
  { value: 50, cardinal: word("πεντήκοντα", "pentêkonta"), ordinal: word("πεντηκοστός", "pentêkostos") },
  { value: 60, cardinal: word("ἑξήκοντα", "hexêkonta"), ordinal: word("ἑξηκοστός", "hexêkostos") },
  { value: 70, cardinal: word("ἑβδομήκοντα", "hebdomêkonta"), ordinal: word("ἑβδομηκοστός", "hebdomêkostos") },
  { value: 80, cardinal: word("ὀγδοήκοντα", "ogdoêkonta"), ordinal: word("ὀγδοηκοστός", "ogdoêkostos") },
  { value: 90, cardinal: word("ἐνενήκοντα", "enenêkonta"), ordinal: word("ἐνενηκοστός", "enenêkostos") },
  { value: 100, cardinal: word("ἑκατόν", "hekaton"), ordinal: word("ἑκατοστός", "hekatostos") },
];

/** The hundreds, a thousand, ten thousand: cardinals (declined in the plural). */
export const LARGE_NUMBERS: { value: number; cardinal: NumberWord }[] = [
  { value: 200, cardinal: word("διακόσιοι", "diakosioi") },
  { value: 300, cardinal: word("τριακόσιοι", "triakosioi") },
  { value: 400, cardinal: word("τετρακόσιοι", "tetrakosioi") },
  { value: 500, cardinal: word("πεντακόσιοι", "pentakosioi") },
  { value: 600, cardinal: word("ἑξακόσιοι", "hexakosioi") },
  { value: 700, cardinal: word("ἑπτακόσιοι", "heptakosioi") },
  { value: 800, cardinal: word("ὀκτακόσιοι", "oktakosioi") },
  { value: 900, cardinal: word("ἐνακόσιοι", "enakosioi") },
  { value: 1000, cardinal: word("χίλιοι", "chilioi") },
  { value: 10_000, cardinal: word("μύριοι", "murioi") },
];

/**
 * The signs of the inscriptions (acrophonic numerals): the Greek word each
 * starts (`word`), or what it is made of (`from`).
 */
export const ACROPHONIC_SIGNS: { sign: string; value: number; from?: string; word?: string }[] = [
  { sign: "Ι", value: 1, from: "un trait" },
  { sign: "Π", value: 5, word: "πέντε" },
  { sign: "Δ", value: 10, word: "δέκα" },
  { sign: "\u{10144}", value: 50, from: "Π et Δ" },
  { sign: "Η", value: 100, word: "ἑκατόν" },
  { sign: "\u{10145}", value: 500, from: "Π et Η" },
  { sign: "Χ", value: 1000, word: "χίλιοι" },
  { sign: "\u{10146}", value: 5000, from: "Π et Χ" },
  { sign: "Μ", value: 10_000, word: "μύριοι" },
  { sign: "\u{10147}", value: 50_000, from: "Π et Μ" },
];

/** The 24 letters in their order, with their entries, and their value as figures. */
export const ALPHABET: { letter: string; name: string; uri: string; value: number }[] = [
  { letter: "Α α", name: "alpha", uri: "A", value: 1 },
  { letter: "Β β", name: "bêta", uri: "B", value: 2 },
  { letter: "Γ γ", name: "gamma", uri: "G", value: 3 },
  { letter: "Δ δ", name: "delta", uri: "D", value: 4 },
  { letter: "Ε ε", name: "epsilon", uri: "E", value: 5 },
  { letter: "Ζ ζ", name: "zêta", uri: "Z", value: 7 },
  { letter: "Η η", name: "êta", uri: "Ê", value: 8 },
  { letter: "Θ θ", name: "thêta", uri: "TH", value: 9 },
  { letter: "Ι ι", name: "iota", uri: "I", value: 10 },
  { letter: "Κ κ", name: "kappa", uri: "K", value: 20 },
  { letter: "Λ λ", name: "lambda", uri: "L", value: 30 },
  { letter: "Μ μ", name: "mu", uri: "M", value: 40 },
  { letter: "Ν ν", name: "nu", uri: "N", value: 50 },
  { letter: "Ξ ξ", name: "xi", uri: "X", value: 60 },
  { letter: "Ο ο", name: "omicron", uri: "O", value: 70 },
  { letter: "Π π", name: "pi", uri: "P", value: 80 },
  { letter: "Ρ ρ", name: "rhô", uri: "RH", value: 100 },
  { letter: "Σ σ", name: "sigma", uri: "S", value: 200 },
  { letter: "Τ τ", name: "tau", uri: "T", value: 300 },
  { letter: "Υ υ", name: "upsilon", uri: "U", value: 400 },
  { letter: "Φ φ", name: "phi", uri: "PH", value: 500 },
  { letter: "Χ χ", name: "khi", uri: "CH", value: 600 },
  { letter: "Ψ ψ", name: "psi", uri: "PS", value: 700 },
  { letter: "Ω ω", name: "oméga", uri: "Ô", value: 800 },
];

/** The page about the numerals, and its sections (their ids, their titles). */
export const NUMERALS_PATH = encodeURI("/numération");
export const NUMERALS_SECTIONS = {
  letters: { hash: "#lettres", title: "Les lettres employées comme chiffres" },
  upTo100: { hash: "#de-1-a-100", title: "Les chiffres grecs de 1 à 100" },
  words: { hash: "#compter", title: "Compter en grec ancien" },
  above999: { hash: "#au-dela-de-999", title: "Au-delà de 999" },
  inscriptions: { hash: "#inscriptions", title: "Les chiffres des inscriptions" },
  alphabet: { hash: "#alphabet", title: "Rang et valeur des 24 lettres" },
} as const;

type NumeralsSection = (typeof NUMERALS_SECTIONS)[keyof typeof NUMERALS_SECTIONS];

/** The section about each entry the page links to, by its URI. */
const SECTIONS_BY_URI = new Map<string, NumeralsSection>([
  ...NUMBERS.flatMap(({ cardinal, ordinal }) => [cardinal.uri, ordinal.uri]).map(uri => [uri, NUMERALS_SECTIONS.words] as const),
  ...LARGE_NUMBERS.map(({ cardinal }) => [cardinal.uri, NUMERALS_SECTIONS.words] as const),
  ...ALPHABET.map(({ uri }) => [uri, NUMERALS_SECTIONS.alphabet] as const),
  ["koppa", NUMERALS_SECTIONS.letters],
  ["sampi", NUMERALS_SECTIONS.letters],
]);

/**
 * The section of the page about an entry: a number's name, a letter.
 * @example numeralsSection("pente")?.title // "Compter en grec ancien"
 */
export function numeralsSection(uri: string): NumeralsSection | undefined {
  return SECTIONS_BY_URI.get(uri);
}

/** The value of each letter used as a figure. */
const LETTER_VALUES = new Map<string, number>(
  ([[1, "units"], [10, "tens"], [100, "hundreds"]] as const).flatMap(([rank, key]) =>
    NUMERAL_LETTERS[key].map((letter, index) => [letter, (index + 1) * rank] as const)),
);

/**
 * The number a Greek numeral stands for: letters closed by a keraia (or an
 * apostrophe, easier to type), thousands after a lower keraia (or a comma).
 * @returns `undefined` for anything else, e.g. letters alone (με is a word),
 * or out of order (εμʹ).
 * @remarks The search writes a sigma ending a word `ς`, which also stands
 * for a stigma where it is typed so: whichever makes a numeral.
 * @example parseGreekNumeral("με'") // 45
 */
export function parseGreekNumeral(text: string): number | undefined {
  const [, letters = "", keraia] = /^(.*?)(['\u2019\u02B9\u0374]?)$/su.exec(text.trim().toLowerCase())!;
  const thousands = /^[,\u0375]/.test(letters);
  if (!keraia && !thousands) return undefined;

  for (const sigma of ["σ", "ϛ"]) {
    let number = 0;
    let rank = 1;
    for (const character of letters.replace(/ς/g, sigma).replace(/ϙ/g, "ϟ")) {
      if (character === "," || character === LOWER_KERAIA) {
        rank = 1000;
        continue;
      }
      number += (LETTER_VALUES.get(character) ?? Number.NaN) * rank;
      rank = 1;
    }
    const canonical = letters.replace(/ς/g, sigma).replace(/ϙ/g, "ϟ").replace(/,/g, LOWER_KERAIA);
    if (number >= 1 && number <= 999_999 && greekNumeral(number).replace(KERAIA, "") === canonical) return number;
  }
  return undefined;
}
