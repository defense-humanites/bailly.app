// The library's `core` entry point, with the writers and presets used only
// (also in `searchInput.ts`, `ConversionTable.vue`): a lighter bundle than the
// functions of the main entry point, which bring every format and the
// validation of the options.
import { convertGreekPassages, prepareOptions } from "@humanities/greek-conversion/core";
import { transliterationWriter } from "@humanities/greek-conversion/transliteration";

/**
 * ALA-LC (Ancient Greek), the numerals left in letters (`θʹ` → `thʹ`, `͵θ` →
 * `͵th`): written in figures, as the preset does (`9`, `9000`), the entries of
 * the letters said « comme chiffre, 9 = 9 ». Prepared once (`prepareOptions`,
 * some 5.4 kB with gzip since 1.0.0-rc.15: a prepared preset of the library
 * may replace it).
 */
const TRANSLITERATION = prepareOptions({ preset: "ala-lc-ancient", text: { numerals: "alphabetic" } });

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
 * semicolon). The library
 * sees the whole text: a capital before a period is an initial (`Θ.` →
 * `Th.`), a capital on its own takes the case of the words around it (`Θ, θ`
 * → `Th, th`).
 * @example transliterateText("λόγος, ου (ὁ) parole") // "logos, ou (ho) parole"
 */
export function transliterateText(text: string): string {
  return convertGreekPassages(text.normalize("NFC"), transliterationWriter, TRANSLITERATION);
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
