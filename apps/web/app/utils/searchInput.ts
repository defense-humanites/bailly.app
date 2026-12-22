import { convert } from "@humanities/greek-conversion/core";
import { betaCodeReader } from "@humanities/greek-conversion/beta-code";
import { greekReader, greekWriter } from "@humanities/greek-conversion/greek";
import { transliterationReader, transliterationWriter } from "@humanities/greek-conversion/transliteration";
import { GREEK_LETTER, normalizeSearchGreek } from "#shared/utils/searchGreek";
import { InputMode } from "~/enums";
import { isPageSearch } from "~/utils/pageSearch";

const GREEK_LETTER_RE = new RegExp(`^${GREEK_LETTER}$`, "u");

/**
 * Diacritics sharing a class can't stack on a letter.
 */
type DiacriticClass = "breathingOrDiaeresis" | "accent" | "iotaSubscript";

interface Diacritic {
  class: DiacriticClass;
  /** The combining mark. */
  mark: string;
  /** The spacing form, displayed while the diacritic waits for its letter. */
  spacing?: string;
  /** The (lowercase) letters taking it. */
  letters: string;
}

const VOWELS = "αεηιουω";

/**
 * Keyed by Beta Code sign. The spacing forms are stable under NFC.
 */
const DIACRITICS: Record<string, Diacritic> = {
  ")": { class: "breathingOrDiaeresis", mark: "̓", spacing: "᾿", letters: `${VOWELS}ρ` },
  "(": { class: "breathingOrDiaeresis", mark: "̔", spacing: "῾", letters: `${VOWELS}ρ` },
  "+": { class: "breathingOrDiaeresis", mark: "̈", spacing: "¨", letters: "ιυ" },
  "/": { class: "accent", mark: "́", spacing: "´", letters: VOWELS },
  "\\": { class: "accent", mark: "̀", spacing: "`", letters: VOWELS },
  "=": { class: "accent", mark: "͂", spacing: "῀", letters: "αηιυω" },
  "|": { class: "iotaSubscript", mark: "ͅ", spacing: "ͺ", letters: "αηω" },
  // (`?`, the underdot, is a wildcard: cf. `WILDCARDS`.)
};

/**
 * Diacritics by combining mark or spacing form (including variants), to read
 * back the input text, which is already partly converted.
 */
const DIACRITICS_BY_FORM = new Map<string, Diacritic>(Object.values(DIACRITICS).flatMap(diacritic => [
  [diacritic.mark, diacritic] as const,
  ...(diacritic.spacing ? [[diacritic.spacing, diacritic] as const] : []),
]));
DIACRITICS_BY_FORM.set("´", DIACRITICS["/"]!); // Oxia.
DIACRITICS_BY_FORM.set("΄", DIACRITICS["/"]!); // Tonos.
DIACRITICS_BY_FORM.set("`", DIACRITICS["\\"]!); // Varia.

const CLASS_ORDER: DiacriticClass[] = ["breathingOrDiaeresis", "accent", "iotaSubscript"];

/**
 * The wildcards, within a word: `?` stands for one letter, `*` for any number
 * of letters (after a letter: at the start of a word, `*` is the Beta Code
 * capital mark). The position in the headwords is a search option.
 */
const WILDCARDS = /[?*]/;

/**
 * The spacing forms of the diacritics, as long as they wait for a letter.
 */
const PENDING_DIACRITICS = new RegExp(`[${[...DIACRITICS_BY_FORM.keys()].filter(form => !/\p{M}/u.test(form)).join("")}]`, "gu");

/**
 * What `applyDiacritics` has to apply: a Beta Code diacritic (the keys of
 * `DIACRITICS`), a spacing form waiting for its letter, or a capital mark.
 * Most keystrokes have none (a letter typed after Greek already converted).
 */
const TO_APPLY = new RegExp(String.raw`[)(+/\\=|*]|${PENDING_DIACRITICS.source}`, "u");

/**
 * What makes a `*` a wildcard rather than a capital mark: a letter, a mark or
 * a wildcard before it.
 */
const LETTER_OR_WILDCARD = /[\p{L}\p{M}?]/u;

/**
 * Removes the capital marks waiting for their letter: a `*` at the start of a
 * word (after a letter or a wildcard, it's a wildcard). The character before
 * each `*` is tested here rather than by a lookbehind (`(?<!…)`), which
 * Safari only parses from 16.4: before, the whole chunk of the search bar was
 * refused (cf. `navigateurs-anciens.md`).
 */
const removePendingCapitals = (text: string): string =>
  text.replace(/\*/g, (star: string, offset: number) => (LETTER_OR_WILDCARD.test(text.charAt(offset - 1)) ? star : ""));

/**
 * Beta Code letters (the case doesn't matter).
 */
const BETA_CODE_LETTERS = /[a-z]+/gi;

/**
 * `ps` typed for psi, as the transliteration writes it (Beta Code's own
 * spelling is `y`): a Latin `p`, or a pi already converted from it (typed one
 * letter at a time), before a Latin `s` becomes `y` (`*y` for a capital pi).
 * The converter no longer reads `ps` as psi in Beta Code (since
 * greek-conversion 1.0.0-rc.3, for words such as ἔκστασις, where a velar or a
 * labial meets a sigma); πσ hardly occurs in Greek, so psi it is here. Not
 * `ks` for xi (Beta Code `c`): κσ is common (ἐκσ-).
 */
const PSI_AS_PS = /([pPπΠ])[sS]/g;

/**
 * The API's metacharacters for the position of the query in the headwords:
 * this position is now a search option (cf. `toPositionedQuery`).
 */
const POSITION_METACHARACTERS = /[\^$"]/g;

interface Letter {
  base: string;
  diacritics: Diacritic[];
  /** Combining marks that aren't Beta Code diacritics (e.g. a pasted macron). */
  others: string;
}

interface Pending {
  capital: boolean;
  diacritics: Diacritic[];
}

const accepts = (letter: Letter, diacritic: Diacritic): boolean =>
  diacritic.letters.includes(letter.base.toLowerCase())
  && !letter.diacritics.some(({ class: c }) => c === diacritic.class);

const renderLetter = (letter: Letter): string =>
  !letter.diacritics.length && !letter.others
    ? letter.base
    : letter.base
      + CLASS_ORDER.map(c => letter.diacritics.find(d => d.class === c)?.mark ?? "").join("")
      + letter.others;

/**
 * The spacing forms of diacritics that didn't find a letter.
 */
const renderAlone = (diacritics: Diacritic[]): string =>
  diacritics.map(diacritic => diacritic.spacing ?? "").join("");

/**
 * Applies the diacritics and capital marks, as Beta Code signs or already
 * converted (the input is converted again at each keystroke).
 * - After a letter taking it, a diacritic goes on it (`α` + `)` → `ἀ`).
 * - Otherwise, like a dead key, it waits for the next letter as a spacing
 *   form (`᾿`), as after the capital mark (`*` + `)` → `*᾿`); the next letter
 *   takes it (`*᾿` + `α` → `Ἀ`), unless it can't (`᾿` + `σ` → `᾿σ`) or the
 *   next character isn't a letter: the spacing form then stays alone.
 * Without anything to apply (cf. `TO_APPLY`), the text is only normalized:
 * the marks already on their letters stay there.
 */
function applyDiacritics(text: string): string {
  if (!TO_APPLY.test(text)) return text.normalize("NFC");

  const output: (string | Letter)[] = [];
  // (Not narrowed to `null`: `flush` resets it.)
  let pending = null as Pending | null;

  const flush = (): void => {
    if (!pending) return;
    output.push((pending.capital ? "*" : "") + renderAlone(pending.diacritics));
    pending = null;
  };

  for (const character of text.normalize("NFD")) {
    const diacritic = DIACRITICS_BY_FORM.get(character) ?? DIACRITICS[character];
    const previous = output.at(-1);
    const letter = typeof previous === "object" ? previous : null;

    if (diacritic) {
      // A combining mark (already converted Greek) always stays on its letter.
      if (letter && !pending && /\p{M}/u.test(character)) {
        if (accepts(letter, diacritic)) letter.diacritics.push(diacritic);
        else letter.others += character;
      } else if (pending) {
        pending.diacritics.push(diacritic);
      } else if (letter && accepts(letter, diacritic)) {
        letter.diacritics.push(diacritic);
      } else if (diacritic.spacing) {
        pending = { capital: false, diacritics: [diacritic] };
      }
    } else if (/\p{M}/u.test(character) && letter && !pending) {
      letter.others += character;
    } else if (character === "*" && !pending && (letter || previous === "*" || previous === "?")) {
      // Within a word, a wildcard (cf. `WILDCARDS`).
      output.push(character);
    } else if (character === "*") {
      flush();
      pending = { capital: true, diacritics: [] };
    } else if (GREEK_LETTER_RE.test(character)) {
      const current: Letter = { base: character, diacritics: [], others: "" };
      if (pending) {
        if (pending.capital) current.base = current.base.toUpperCase();
        const alone = pending.diacritics.filter((d) => {
          if (!accepts(current, d)) return true;
          current.diacritics.push(d);
          return false;
        });
        if (alone.length) output.push(renderAlone(alone));
        pending = null;
      }

      output.push(current);
    } else {
      flush();
      output.push(character);
    }
  }

  flush();

  return output.map(part => (typeof part === "string" ? part : renderLetter(part))).join("").normalize("NFC");
}

/**
 * Converts the search bar input into Greek: Beta Code is converted, with its
 * diacritics (e.g. `logos` → `λογος`, `a)nh/r` → `ἀνήρ`, `*)aqh=nai` →
 * `Ἀθῆναι`, `vergon` → `ϝεργον`), Greek is normalized, the wildcards are
 * kept (`l?gos` → `λ?γος`, `fil*os` → `φιλ*ος`, cf. `WILDCARDS`), and the
 * position metacharacters (`^`, `$`, `"`) are dropped (cf. `toPositionedQuery`).
 * @remarks The input may mix Greek (already converted) and Beta Code (the
 * last characters typed). Diacritics and capital marks without a letter yet
 * wait for it (cf. `applyDiacritics`), and are left out of the query (cf.
 * `toSearchQuery`). A search of the pages is left as typed (cf.
 * `isPageSearch`).
 */
export function toSearchGreek(input: string): string {
  if (isPageSearch(input)) return input;
  return normalizeSearchGreek(applyDiacritics(
    input.replace(POSITION_METACHARACTERS, "").replace(PSI_AS_PS, (_, pi: string) => (pi === "Π" ? "*y" : "y")).replace(BETA_CODE_LETTERS, run => convert(run, betaCodeReader, greekWriter)),
  ));
}

/**
 * The query to look up, from the search bar input converted into Greek:
 * without the diacritics and capital marks left without a letter (the API
 * would read such a `*` as a wildcard).
 */
export function toSearchQuery(greek: string): string {
  return removePendingCapitals(greek.replace(PENDING_DIACRITICS, "")).trim();
}

/**
 * Whether the query has wildcards (cf. `WILDCARDS`).
 */
export function hasWildcards(query: string): boolean {
  return WILDCARDS.test(query);
}

/**
 * Where the query is looked up in the headwords.
 */
export type SearchPosition = "start" | "contains" | "end" | "exact";

/**
 * The query with the API's metacharacters for its position in the headwords:
 * the API looks prefixes up by default, a leading `*` makes it look the query
 * up anywhere, a trailing `$` at the end, and quotes the whole headword.
 * @example toPositionedQuery("λογος", "end") // "λογος$"
 */
export function toPositionedQuery(query: string, position: SearchPosition): string {
  if (!query) return "";

  switch (position) {
    case "contains":
      return `*${query}`;
    case "end":
      return `${query}$`;
    case "exact":
      return `"${query}"`;
    case "start":
    default:
      return query;
  }
}

/**
 * The search bar's placeholder, a verb in the input mode: the contracted form
 * usually read (ἀναζητῶ) when inflected forms are looked up, the morphological
 * analysis finding its headword; the headword itself (ἀναζητέω) otherwise,
 * which the user would have to type. A discreet hint of the preference.
 * @remarks The transliteration's ô and tilde are combining marks (ỗ is in a
 * block left out of Inter's subset, cf. `scripts/subset-fonts.sh`).
 * @example searchPlaceholder(InputMode.BetaCode, true) // "ἀναζητῶ…"
 */
export function searchPlaceholder(inputMode: InputMode, lemmatizing: boolean): string {
  if (inputMode === InputMode.Transliteration) return lemmatizing ? "anazêto\u0302\u0303…" : "anazêtéô…";
  return lemmatizing ? "ἀναζητῶ…" : "ἀναζητέω…";
}

/**
 * Whether inflected forms can be looked up too (through the morphological
 * analysis): not for a part of a word (`contains`, `end`), which can't be
 * analyzed, nor with wildcards (the API doesn't apply them to the analyses).
 */
export function isLemmatizable(position: SearchPosition, wildcards = false): boolean {
  return (position === "start" || position === "exact") && !wildcards;
}

/**
 * The Greek query to look up, from the search bar input: already converted
 * from Beta Code while typing (cf. `toSearchGreek`), or transliterated, which
 * is converted now (`ph` can't be converted before the `h`). None for a
 * search of the pages (cf. `isPageSearch`).
 * @example toLookupQuery("lógos", InputMode.Transliteration) // "λόγος"
 */
export function toLookupQuery(input: string, inputMode: InputMode): string {
  if (isPageSearch(input)) return "";
  if (inputMode !== InputMode.Transliteration) return toSearchQuery(input);

  // The segments between wildcards are converted one by one: the conversion
  // would read `?` as a question mark, and `*` as the end of a word.
  const segments = input.replace(POSITION_METACHARACTERS, "").split(/([?*])/);
  const greek = segments.map((segment, index) => {
    if (index % 2) return segment;
    const converted = convert(segment, transliterationReader, greekWriter);
    // Within a word, no breathing (added to the vowel starting a segment).
    const before = segments.slice(0, index).join("").replace(/[?*]/g, "");
    return before && !/\s$/.test(before)
      ? converted.normalize("NFD").replace(/^(\p{L})[\u0313\u0314]/u, "$1").normalize("NFC")
      : converted;
  }).join("");

  return toSearchQuery(normalizeSearchGreek(greek));
}

/**
 * The transliterated input as typed, eta and omega written with a macron
 * (`psuchê` → `psuchē`), as the displayed transliteration (ALA-LC, cf.
 * `utils/greek.ts`): typed with a circumflex, far easier to reach on a
 * keyboard (as the placeholder and the conversion table suggest). The
 * circumflex only marks the length there (the circumflex accent is a
 * tilde): `ê` and `ô` can only be eta and omega; `â`, `î`, `û` are left as
 * they are. The same length, the caret stays in place.
 * @example toTransliteratedInput("rhếtôr") // "rhḗtōr"
 */
export function toTransliteratedInput(input: string): string {
  if (isPageSearch(input)) return input;
  return input.normalize("NFD").replace(/([eo])\u0302/giu, "$1\u0304").normalize("NFC");
}

/**
 * Converts the search bar input when the input mode changes.
 * @example convertSearchInput("λόγος", InputMode.Transliteration) // "lógos"
 */
export function convertSearchInput(input: string, inputMode: InputMode): string {
  if (isPageSearch(input)) return input;
  return inputMode === InputMode.Transliteration
    ? convert(toSearchQuery(input), greekReader, transliterationWriter)
    : toLookupQuery(input, InputMode.Transliteration);
}
