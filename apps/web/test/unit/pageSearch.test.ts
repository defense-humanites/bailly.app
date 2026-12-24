import { expect, test } from "vitest";
import { InputMode } from "../../app/enums";
import { searchPages } from "../../app/utils/pageSearch";
import { convertSearchInput, toLookupQuery, toSearchGreek, toTransliteratedInput } from "../../app/utils/searchInput";

const found = (input: string) => searchPages(input).map(({ hash }) => hash);

test("all the pages: the slash alone", () => {
  for (const input of ["/", "/ "]) expect(found(input), input).toEqual([""]);
});

test("by the start of their words, without case nor accents", () => {
  for (const input of ["/numération", "/NUM", "/numeration", "/chiffres", "/nombres grecs", "/grec"]) expect(found(input), input).toEqual([""]);
});

// The page itself, not its sections (it lists them).
test("by the words of its sections' titles", () => {
  for (const input of ["/compter", "/alphabet", "/inscriptions", "/ordinaux", "/au-delà", "/lettres"]) expect(found(input), input).toEqual([""]);
});

// Why the page is there, when its title doesn't say it: the words found
// whole, as written (accents), the start typed apart.
test("the words found outside the title", () => {
  const words = (input: string) => searchPages(input)[0]?.found;
  expect(words("/ins")).toEqual([{ typed: "ins", rest: "criptions" }]);
  expect(words("/AU DELA")).toEqual([{ typed: "au", rest: "" }, { typed: "delà", rest: "" }]);
  expect(words("/nombres ord")).toEqual([{ typed: "ord", rest: "inaux" }]);
  expect(words("/ord ordinaux")).toEqual([{ typed: "ord", rest: "inaux" }]);
  expect(words("/num")).toEqual([{ typed: "num", rest: "ération" }]);
  for (const input of ["/", "/chiffres", "/nombres grecs"]) expect(words(input), input).toBeUndefined();
});

test("none for other words, nor without the slash", () => {
  for (const input of ["/logos", "/pages", "/annexes", "", "numération", "a/"]) expect(found(input), input).toEqual([]);
});

test("the input left as typed, in both modes; nothing to look up", () => {
  for (const input of ["/", "/numération", "/fenêtre"]) {
    expect(toSearchGreek(input)).toBe(input);
    expect(toTransliteratedInput(input)).toBe(input);
    for (const mode of [InputMode.BetaCode, InputMode.Transliteration]) {
      expect(convertSearchInput(input, mode)).toBe(input);
      expect(toLookupQuery(input, mode)).toBe("");
    }
  }
  // After its letter, an acute accent.
  expect(toSearchGreek("a/")).toBe("ά");
});
