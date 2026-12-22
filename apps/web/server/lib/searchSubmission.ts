import { InputMode } from "../../app/enums";
import { searchNumerals } from "../../app/utils/numeralSearch";
import { searchPages } from "../../app/utils/pageSearch";
import { toLookupQuery, toSearchGreek } from "../../app/utils/searchInput";
import { searchForm } from "./legacySearch";

/**
 * The search bar's form, submitted before the page is interactive (or
 * without JavaScript): `/recherche?q=<input>`, with `mode=transliteration`
 * when the input is transliterated (cf. `SearchBarStatic`). The input is
 * converted as the search bar does (Beta Code or transliteration, Greek
 * being always accepted), then looked up as a whole form, as the former
 * search links (cf. `redirectToForm`).
 */

const submittedQuery = (q: unknown, mode: unknown): string => {
  const input = typeof q === "string" ? q.trim() : "";
  return mode === InputMode.Transliteration
    ? toLookupQuery(input, InputMode.Transliteration)
    : toLookupQuery(toSearchGreek(input), InputMode.BetaCode);
};

/**
 * The page a submitted search is for: the first one of a search of the pages
 * (`/numération`), or the numerals' for a number.
 * @example searchSubmissionPage("45", undefined) // "/num%C3%A9ration#de-1-a-100"
 */
export function searchSubmissionPage(q: unknown, mode: unknown): string | undefined {
  const [page] = typeof q === "string" ? searchPages(q.trim().slice(0, 50)) : [];
  const found = page ?? searchNumerals(submittedQuery(q, mode).slice(0, 50));
  return found && found.path + found.hash;
}

/**
 * The Greek form of a submitted search.
 * @returns `undefined` for an empty input; `null` if it isn't a Greek word
 * (e.g. with wildcards, which only the search bar's results apply);
 * otherwise the form (cf. `searchForm`).
 * @example searchSubmissionForm("lo/gos", undefined) // "λόγος"
 * @example searchSubmissionForm("lógos", "transliteration") // "λόγος"
 */
export function searchSubmissionForm(q: unknown, mode: unknown): string | null | undefined {
  const input = typeof q === "string" ? q.trim() : "";
  if (!input) return undefined;
  return searchForm(submittedQuery(q, mode));
}
