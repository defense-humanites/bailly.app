import { describe, expect, test } from "vitest";
import { ACROPHONIC_SIGNS, ALPHABET, greekNumeral, LARGE_NUMBERS, NUMBERS, NUMERAL_LETTERS, numeralsSection, parseGreekNumeral } from "../../app/utils/greekNumerals";

describe("greekNumeral", () => {
  // The examples of the dictionary's annex (« Numération des Grecs »).
  test.each([
    [1, "αʹ"], [6, "ϛʹ"], [11, "ιαʹ"], [12, "ιβʹ"], [21, "καʹ"], [90, "ϟʹ"], [100, "ρʹ"],
    [101, "ραʹ"], [110, "ριʹ"], [111, "ριαʹ"], [990, "ϡϟʹ"], [999, "ϡϟθʹ"],
    [1000, "͵α"], [4000, "͵δ"], [100_000, "͵ρ"], [900_000, "͵ϡ"], [999_999, "͵ϡ͵ϟ͵θϡϟθʹ"],
    [2026, "͵βκϛʹ"],
  ])("%i: %s", (number, numeral) => {
    expect(greekNumeral(number).normalize("NFC")).toBe(numeral.normalize("NFC"));
  });

  test("each number up to 9999 has its own", () => {
    expect(new Set(Array.from({ length: 9999 }, (_, index) => greekNumeral(index + 1))).size).toBe(9999);
  });

  test("refuses what the system can't write", () => {
    for (const number of [0, -1, 1.5, 1_000_000, Number.NaN]) expect(() => greekNumeral(number)).toThrow(RangeError);
  });
});

test("the tables are in order, the alphabet's values those of the letters", () => {
  for (const table of [NUMBERS, LARGE_NUMBERS, ACROPHONIC_SIGNS, ALPHABET]) {
    const values = table.map(({ value }) => value);
    expect(values).toEqual([...values].sort((a, b) => a - b));
  }
  expect(ALPHABET).toHaveLength(24);
  for (const { letter, value } of ALPHABET) expect(greekNumeral(value)).toBe(`${letter.at(-1)}\u02B9`);
  // The three signs that are not letters of the alphabet.
  const letters = ALPHABET.map(({ letter }) => letter.at(-1));
  expect(Object.values(NUMERAL_LETTERS).flat().filter(sign => !letters.includes(sign))).toEqual(["ϛ", "ϟ", "ϡ"]);
});

describe("parseGreekNumeral", () => {
  test("reads what greekNumeral writes, sigma written as the search does", () => {
    for (const number of [...Array.from({ length: 1200 }, (_, index) => index + 1), 2026, 6000, 10_000, 206_206, 999_999]) {
      expect(parseGreekNumeral(greekNumeral(number)), String(number)).toBe(number);
    }
    // `ς`: 200 alone, a stigma (6) where a sigma can't be.
    expect(parseGreekNumeral("ςʹ")).toBe(200);
    expect(parseGreekNumeral("ιςʹ")).toBe(16);
  });

  test("easier to type: an apostrophe, a comma, capitals", () => {
    expect(parseGreekNumeral("με'")).toBe(45);
    expect(parseGreekNumeral("με’")).toBe(45);
    expect(parseGreekNumeral(",βκϛ'")).toBe(2026);
    expect(parseGreekNumeral(",α")).toBe(1000);
    expect(parseGreekNumeral("ΜΕ'")).toBe(45);
  });

  test("nothing else", () => {
    for (const text of ["", "'", "με", "λόγος", "λόγος'", "εμ'", "αα'", "45'", ",", "γʹʹ"]) expect(parseGreekNumeral(text), text).toBeUndefined();
  });
});

test("numeralsSection: of a number's name, a letter; none for another entry", () => {
  expect(numeralsSection("pente")?.hash).toBe("#compter");
  expect(numeralsSection("murioi")?.hash).toBe("#compter");
  expect(numeralsSection("K")?.hash).toBe("#alphabet");
  expect(numeralsSection("koppa")?.hash).toBe("#lettres");
  expect(numeralsSection("logos")).toBeUndefined();
});
