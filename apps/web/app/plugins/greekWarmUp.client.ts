import { InputMode } from "~/enums";
import { transliterateText } from "~/utils/greek";
import { toLookupQuery, toSearchGreek } from "~/utils/searchInput";

/**
 * Once the page is interactive, while the browser is idle, converts a word
 * as the search bar and the transliterated Greek do: the first conversions
 * set greek-conversion up and compile the code that runs them, which the
 * first keystroke paid otherwise (some 55 ms of handlers on a mid-range
 * phone, 18 ms once warmed up; cf. `claude/greek-conversion-rc13.md` in the
 * project notes).
 */
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook("app:suspense:resolve", () => {
    const warmUp = (): void => {
      toSearchGreek("a)nh/r");
      toLookupQuery("anḗr", InputMode.Transliteration);
      transliterateText("ἀνήρ");
    };
    if ("requestIdleCallback" in window) requestIdleCallback(warmUp, { timeout: 2000 });
    else setTimeout(warmUp, 200);
  });
});
