// The library's `core` entry point, with the writers and presets used only
// (also in `searchInput.ts`, `ConversionTable.vue`): a lighter bundle than the
// functions of the main entry point, which bring every format and the
// validation of the options.
import { convertGreekPassages } from "@humanities/greek-conversion/core";
import { alaLcAncient } from "@humanities/greek-conversion/presets";
import { transliterationWriter } from "@humanities/greek-conversion/transliteration";

/**
 * The numeral signs, the keraia (`ʹ`, U+02B9, as NFC writes U+0374) and the
 * lower keraia (`͵`, U+0375), set aside while the text is transliterated
 * (private use characters, which the library copies as they are): ALA-LC
 * writes the numerals in figures (`θʹ` → `9`, `͵θ` → `9000`), and the entries
 * of the letters said « comme chiffre, 9 = 9 ». Their letters are then
 * transliterated as such (`thʹ`, `͵th`). Rather than the option that keeps
 * them (`text.numerals: "alphabetic"`): the preparation of options
 * (`prepareOptions`) weighs some 5.4 kB with gzip, the same output over the
 * dictionary.
 */
const NUMERAL_SIGNS = /[\u02B9\u0375]/g;
const NUMERAL_SIGNS_ASIDE = /[\uE000\uE001]/g;
const ASIDE: Record<string, string> = { "\u02B9": "\uE000", "\u0375": "\uE001", "\uE000": "\u02B9", "\uE001": "\u0375" };
const swap = (character: string): string => ASIDE[character]!;

/**
 * Greek for the browser's own text (the window's title, its native
 * tooltips), in the system's font: the dictionary's medial beta (ϐ), odd
 * there, as the usual β.
 * @example plainGreek("καταϐορϐορόω") // "καταβορβορόω"
 */
export function plainGreek(text: string): string {
  return text.replace(/ϐ/g, "β");
}

/**
 * Transliterates the Greek of a text (ALA-LC), e.g. a headword or an excerpt,
 * leaving the rest as it is, its punctuation included (the French `;`, the
 * middle dot of the headwords: `λογο·τέχνης` → `logo·technēs`; an ano teleia
 * too, as the middle dot that NFC makes it, where the library would write a
 * semicolon), the numerals in letters (cf. `NUMERAL_SIGNS`). The library
 * sees the whole text: a capital before a period is an initial (`Θ.` →
 * `Th.`), a capital on its own takes the case of the words around it (`Θ, θ`
 * → `Th, th`).
 * @example transliterateText("λόγος, ου (ὁ) parole") // "logos, ou (ho) parole"
 */
export function transliterateText(text: string): string {
  const transliterated = convertGreekPassages(text.normalize("NFC").replace(NUMERAL_SIGNS, swap), transliterationWriter, alaLcAncient);
  return transliterated.replace(NUMERAL_SIGNS_ASIDE, swap);
}

/**
 * Transliterates the Greek of an HTML fragment (e.g. a definition), in its
 * text only (not in its tags and their attributes).
 */
export function transliterateHtml(html: string): string {
  return html
    .split(/(<[^>]*>)/)
    .map((part, index) => (index % 2 ? part : transliterateText(part)))
    .join("");
}
