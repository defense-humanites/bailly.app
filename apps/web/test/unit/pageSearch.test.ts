import { expect, test } from "vitest";
import { InputMode } from "../../app/enums";
import { searchPages } from "../../app/utils/pageSearch";
import { convertSearchInput, toLookupQuery, toSearchGreek, toTransliteratedInput } from "../../app/utils/searchInput";

const found = (input: string) => searchPages(input).map(({ hash }) => hash);

test("all the pages: the slash alone", () => {
  for (const input of ["/", "/ "]) expect(found(input), input).toEqual(["", "#compter", "#alphabet"]);
});

test("by the start of their words, without case nor accents", () => {
  for (const input of ["/numération", "/NUM", "/numeration", "/chiffres", "/nombres grecs"]) expect(found(input), input).toEqual([""]);
  expect(found("/compter")).toEqual(["#compter"]);
  expect(found("/alphabet")).toEqual(["#alphabet"]);
  expect(found("/grec")).toEqual(["", "#compter"]);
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
