import { expect, test } from "vitest";
import { InputMode } from "../../app/enums";
import { searchNumerals } from "../../app/utils/numeralSearch";
import { toLookupQuery, toSearchGreek, toTransliteratedInput } from "../../app/utils/searchInput";
import { searchResultGroups } from "../../app/utils/searchResults";
import { searchSubmissionForm, searchSubmissionPage } from "../../server/lib/searchSubmission";

/** What a search finds, typed in either input mode. */
const both = (input: string) => [
  searchNumerals(toLookupQuery(toSearchGreek(input), InputMode.BetaCode)),
  searchNumerals(toLookupQuery(toTransliteratedInput(input), InputMode.Transliteration)),
];

test.each([
  ["45", "45 = μεʹ", "", "#de-1-a-100"],
  ["5", "5 = εʹ", ", πέντε", "#compter"],
  ["me'", "45 = μεʹ", "", "#de-1-a-100"],
  ["150", "150 = ρνʹ", "", "#lettres"],
  ["2 026", "2\u202f026 = ͵βκϛʹ", "", "#au-dela-de-999"],
])("%s: %s", (input, title, rest, hash) => {
  for (const found of both(input)) expect(found).toMatchObject({ title: title.normalize("NFC"), rest, hash });
});

test("the numeral alone to copy", () => {
  for (const input of ["5", "ε'"]) expect(searchNumerals(toLookupQuery(toSearchGreek(input), InputMode.BetaCode))?.copy, input).toBe("ε\u02B9");
});

test("nothing for the rest", () => {
  for (const input of ["", "0", "1234567", "logos", "λόγος", "με", "l?gos", "45a", "numération", "/45"]) expect(both(input), input).toEqual([undefined, undefined]);
});

test("first among the results, before the entries", () => {
  const groups = searchResultGroups([{ uri: "logos", word: "λόγος", excerpt: "λόγος, ου (ὁ)", isExact: true, isMorpheus: false }], [searchNumerals("45")!]);
  expect(groups.map(({ label, items }) => [label, items[0]!.index, items[0]!.page?.hash])).toEqual([
    ["La numération grecque", 0, "#de-1-a-100"],
    ["Correspondances exactes", 1, undefined],
  ]);
});

test("submitted before the page is interactive", () => {
  expect(searchSubmissionPage("45", undefined)).toBe("/num%C3%A9ration#de-1-a-100");
  expect(searchSubmissionPage(" /numération", undefined)).toBe("/num%C3%A9ration");
  expect(searchSubmissionPage("/compter", "transliteration")).toBe("/num%C3%A9ration");
  expect(searchSubmissionPage("/logos", undefined)).toBeUndefined();
  expect(searchSubmissionForm("/logos", undefined)).toBeNull();
  expect(searchSubmissionPage("logos", undefined)).toBeUndefined();
  expect(searchSubmissionPage(undefined, undefined)).toBeUndefined();
});
