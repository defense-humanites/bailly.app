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
test("by what its sections are about", () => {
  for (const input of ["/compter", "/alphabet", "/inscriptions", "/ordinaux", "/milliers", "/lettres"]) expect(found(input), input).toEqual([""]);
});

// « /d » found the « de » of a section's title.
test("not by a tool word alone, which doesn't count among others", () => {
  for (const input of ["/d", "/de", "/au", "/1", "/de la"]) expect(searchPages(input).flatMap(page => page.found ?? []), input).toEqual([]);
  for (const input of ["/d", "/de", "/au", "/1"]) expect(found(input), input).toEqual([]);
  for (const input of ["/lettres de l'alphabet", "/compter en grec ancien", "/rang des lettres"]) expect(found(input), input).toEqual([""]);
});

// Why the page is there, when its title doesn't say it: the words found
// whole, as written (accents), the start typed apart.
test("the words found outside the title", () => {
  const words = (input: string) => searchPages(input)[0]?.found;
  expect(words("/ins")).toEqual([{ typed: "ins", rest: "criptions" }]);
  expect(words("/NUMERATION ORD")).toEqual([{ typed: "numération", rest: "" }, { typed: "ord", rest: "inaux" }]);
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
