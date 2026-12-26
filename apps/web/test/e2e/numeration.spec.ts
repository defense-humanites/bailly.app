import { expect, test } from "@nuxt/test-utils/playwright";
import { searchInput, searchResults } from "./helpers";

test.describe("Greek numerals", () => {
  test("the numbers from 1 to 100, the words leading to their entries", async ({ page, goto }) => {
    await goto(encodeURI("/numération"), { waitUntil: "hydration" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("La numération grecque");
    const numbers = page.getByRole("region", { name: "Les chiffres grecs de 1 à 100" }).getByRole("listitem");
    await expect(numbers).toHaveCount(100);
    await expect(numbers.nth(44)).toHaveText("45μεʹ");
    // Reached from « À propos ».
    await goto(encodeURI("/à-propos"), { waitUntil: "hydration" });
    await page.getByRole("link", { name: /^Les chiffres et les nombres grecs/ }).click();
    await expect(page).toHaveURL(/num%C3%A9ration$/);
    await page.getByRole("link", { name: "πέντε" }).click();
    await expect(page).toHaveURL(/\/pente$/);
    await expect(page.locator("main h1")).toHaveText("πέντε");
  });

  // The way back from an entry it links to; none elsewhere.
  test("a number's entry leads to the page", async ({ page, goto }) => {
    await goto("/pente", { waitUntil: "hydration" });
    await page.getByRole("link", { name: "Compter en grec ancien" }).click();
    await expect(page).toHaveURL(/num%C3%A9ration#compter$/);
    await expect(page.getByRole("heading", { name: "Compter en grec ancien" })).toBeInViewport();
    await goto("/logos", { waitUntil: "hydration" });
    await expect(page.getByText("Voir aussi")).toHaveCount(0);
  });

  test("found by the search bar: a number, a numeral", async ({ page, goto }) => {
    await goto("/", { waitUntil: "hydration" });
    const option = searchResults(page).getByRole("option");
    for (const [search, result] of [["me'", "45 = μεʹ"], ["45", "45 = μεʹ"]] as const) {
      await searchInput(page).fill("");
      await searchInput(page).pressSequentially(search);
      await expect(option).toHaveText([`${result}Copier`]);
    }
    // The only answer: Enter opens it.
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/num%C3%A9ration#de-1-a-100$/);
    await expect(searchResults(page)).toBeHidden();
  });

  // Any number's numeral, without leaving the search: by its button, or by
  // the keyboard (no selection in the field, whose copy is left alone).
  test("a numeral copied from its result", async ({ page, goto, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await goto("/", { waitUntil: "hydration" });
    const copied = () => page.evaluate(() => navigator.clipboard.readText());
    const option = searchResults(page).getByRole("option");
    await searchInput(page).pressSequentially("222222");
    await expect(option).toContainText("͵σ͵κ͵βσκβʹ");
    await option.getByText("Copier").click();
    await expect(page.getByText("Nombre grec copié", { exact: true })).toBeVisible();
    expect(await copied()).toBe("͵σ͵κ͵βσκβʹ".normalize("NFC"));
    await expect(option).toBeVisible();
    await expect(searchInput(page)).toBeFocused();
    await searchInput(page).fill("1453");
    await expect(option).toContainText("͵αυνγʹ");
    await page.keyboard.press("ControlOrMeta+c");
    await expect.poll(copied).toBe("͵αυνγʹ".normalize("NFC"));
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("ControlOrMeta+c");
    await expect.poll(copied).toBe("1453");
    await expect(page).toHaveURL(/\/$/);
  });

  test("the pages, after a slash: the input left in French, nothing looked up", async ({ page, goto }) => {
    const lookups: string[] = [];
    page.on("request", request => request.url().includes("/lookup/") && lookups.push(request.url()));
    await goto("/", { waitUntil: "hydration" });
    const option = searchResults(page).getByRole("option");
    await searchInput(page).pressSequentially("/");
    await expect(option).toHaveText(["Les chiffres et les nombres grecs"]);
    await searchInput(page).pressSequentially("xyz");
    await expect(searchResults(page)).toContainText("Aucune page pour « /xyz ».");
    await searchInput(page).fill("");
    await searchInput(page).pressSequentially("/numération");
    await expect(searchInput(page)).toHaveValue("/numération");
    // The word that found the page, outside its title.
    await expect(option).toHaveText(["Les chiffres et les nombres grecs · numération"]);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/num%C3%A9ration$/);
    expect(lookups).toEqual([]);
  });

  // The words in Greek and transliterated, whatever the preference; the
  // letters used as figures never transliterated.
  test("words in Greek and transliterated, Greek figures", async ({ page, goto, context, baseURL }) => {
    for (const transliterateGreek of [false, true]) {
      await context.addCookies([{ name: "bailly-preferences", value: encodeURIComponent(JSON.stringify({ transliterateGreek })), url: baseURL ?? "http://127.0.0.1:4020" }]);
      await goto(encodeURI("/numération"), { waitUntil: "hydration" });
      const words = page.getByRole("region", { name: "Compter en grec ancien" });
      await expect(words.getByRole("link", { name: "πέντε", exact: true })).toBeVisible();
      await expect(words.getByText("pente", { exact: true })).toBeVisible();
      const letters = page.getByRole("region", { name: "Les lettres employées comme chiffres" });
      await expect(letters.getByRole("paragraph")).toContainText("ϛ (ἐπίσημον episēmon, l'ancien δίγαμμα digamma");
      await expect(page.getByRole("region", { name: "Les chiffres grecs de 1 à 100" }).getByRole("listitem").nth(4)).toHaveText("5εʹ");
    }
  });

  // GFS Didot's koppa has no advance width: the next letter fell on it.
  test("in every reading font, no letter over another", async ({ page, goto }) => {
    await goto(encodeURI("/numération"), { waitUntil: "hydration" });
    const widths = await page.evaluate(async () => {
      const result: Record<string, number> = {};
      const span = document.createElement("span");
      document.body.append(span);
      for (const family of ["Bailly Book", "GFS Didot", "GFS Artemisia", "GFS Bodoni", "GFS Neohellenic"]) {
        for (const style of ["normal", "italic"]) {
          for (const weight of ["400", "700"]) {
            const font = `${style} ${weight} 100px "${family}", IFAOGrec`;
            await document.fonts.load(font, "αβϛϟϡ");
            span.style.font = font;
            for (const letter of "αβϛϟϡ") {
              span.textContent = letter;
              result[`${letter} ${font}`] = span.getBoundingClientRect().width;
            }
          }
        }
      }
      span.remove();
      return result;
    });
    for (const [letter, width] of Object.entries(widths)) expect(width, letter).toBeGreaterThan(30);
  });

  // Drawn by the application's fonts, not by one of the system, which may not
  // have them: of IFAOGrec's and Bailly Book's widths (the size is 100 px).
  test("in every reading font, the inscriptions' signs and the keraia", async ({ page, goto }) => {
    await goto(encodeURI("/numération"), { waitUntil: "hydration" });
    const widths = await page.evaluate(async () => {
      const result: Record<string, number> = {};
      const span = document.createElement("span");
      span.style.cssText = "font: 100px var(--font-serif)";
      document.body.append(span);
      for (const readingFont of ["book", "didot", "artemisia", "bodoni", "neohellenic"]) {
        document.documentElement.dataset.readingFont = readingFont;
        for (const sign of ["\u{10144}", "\u{10145}", "\u{10146}", "\u{10147}", "\u02B9"]) {
          await document.fonts.load(`100px ${getComputedStyle(span).fontFamily}`, sign);
          span.textContent = sign;
          result[`${sign} ${readingFont}`] = span.getBoundingClientRect().width;
        }
      }
      span.remove();
      return result;
    });
    for (const [sign, width] of Object.entries(widths)) {
      expect(Math.abs(width - (sign.startsWith("\u02B9") ? 28.4 : 105.1)), `${sign}: ${width}`).toBeLessThan(0.5);
    }
  });

  // On the text's right (from `xl`): the sections, the button to print, where
  // the page comes from; in the text below.
  test("the table of contents, with the page's tools", async ({ page, goto }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await goto(encodeURI("/numération"), { waitUntil: "hydration" });
    const toc = page.getByRole("navigation", { name: "Sommaire" });
    const source = page.getByText("D'après la « Numération des Grecs »").filter({ visible: true });
    await expect(toc.getByRole("link")).toHaveCount(6);
    await toc.getByRole("link", { name: "Compter en grec ancien" }).click();
    await expect(page).toHaveURL(/#compter$/);
    await expect(page.getByRole("heading", { name: "Compter en grec ancien" })).toBeInViewport();
    await expect(toc.locator("[aria-current]")).toHaveText("Compter en grec ancien");
    // Still in sight, under the table of contents.
    await expect(page.getByRole("button", { name: "Imprimer la page" })).toBeInViewport({ ratio: 1 });
    await expect(source).toHaveCount(1);
    await expect(source).toBeInViewport({ ratio: 1 });

    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(toc).toBeHidden();
    await expect(page.getByRole("button", { name: "Imprimer ou enregistrer en PDF" })).toBeVisible();
    await expect(source).toHaveCount(1);
  });

  // The address follows the sections as the page scrolls, but not over a link
  // just followed, its page still loading.
  test("an entry's link followed, the page scrolled meanwhile", async ({ page, goto }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.route(/\/entry\/pente/, async (route) => {
      await new Promise(resolve => setTimeout(resolve, 1500));
      await route.continue();
    });
    await goto(encodeURI("/numération#compter"), { waitUntil: "hydration" });
    await page.getByRole("link", { name: "πέντε" }).click();
    await page.mouse.move(500, 500);
    for (let step = 0; step < 8; step++) {
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(100);
    }
    await expect(page.locator("main h1")).toHaveText("πέντε");
    await expect(page).toHaveURL(/\/pente$/);
  });

  // On paper: the whole page, without the application around it.
  test("prints whole", async ({ page, goto }) => {
    await goto(encodeURI("/numération"), { waitUntil: "hydration" });
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header").getByRole("link", { name: "Signets" })).toBeHidden();
    await expect(page.getByRole("button", { name: /^Imprimer/ })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(2000);
  });

  // On paper: no links (a PDF would keep them), nothing a screen alone
  // does, the paragraphs justified, over the whole width.
  test("prints without links, over the whole width", async ({ page, goto }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await goto(encodeURI("/numération"), { waitUntil: "hydration" });
    const links = page.locator("article a[href]");
    const count = await links.count();
    expect(count).toBeGreaterThan(50);
    // Links on screen without a hover (a touch screen has none), in the
    // tables too; their look taken off on paper.
    const words = ["πέντε", "διακόσιοι", "gamma"].map(name => page.locator("article a", { hasText: new RegExp(`^${name}$`) }));
    for (const word of words) await expect(word).toHaveCSS("text-decoration-line", "underline");
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await expect(links).toHaveCount(0);
    await page.emulateMedia({ media: "print" });
    for (const word of words) await expect(word).toHaveCSS("text-decoration-line", "none");
    await expect(page.getByText("Chaque mot mène à son entrée")).toBeHidden();
    // Once, at the end (not in the table of contents, hidden).
    await expect(page.getByText("en PDF sur bailly.app").filter({ visible: true })).toHaveCount(1);
    const intro = page.getByText("Les Grecs n'avaient pas de chiffres");
    await expect(intro).toHaveCSS("text-align", "justify");
    const box = (await page.locator("article").boundingBox())!;
    expect(box.x).toBeLessThan(2);
    expect(box.width).toBeGreaterThan(1400);
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await expect(links).toHaveCount(count);
    await expect(page.getByRole("link", { name: "πέντε", exact: true })).toHaveAttribute("href", "/pente");
  });

  // Safari on iOS prints the backgrounds, and lays the page out for the
  // phone's width: white, the tables as on a wide page (five sheets, not seven).
  test("prints from a phone as from a computer", async ({ page, goto }) => {
    await page.setViewportSize({ width: 393, height: 760 });
    await goto(encodeURI("/numération"), { waitUntil: "hydration" });
    const upTo100 = page.getByRole("region", { name: "Les chiffres grecs de 1 à 100" });
    const columns = () => upTo100.getByRole("list").evaluate(list => getComputedStyle(list).gridTemplateColumns.split(" ").length);
    expect(await columns()).toBe(5);
    await page.emulateMedia({ media: "print" });
    expect(await columns()).toBe(10);
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    const row = page.getByRole("region", { name: "Rang et valeur des 24 lettres" }).locator("tbody tr").first();
    await expect(row).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    // The margins of an iPhone, which are not ours.
    await page.addStyleTag({ content: "@page { margin: 55px 71px 129px !important }" });
    const sheets = (await page.pdf({ format: "A4", preferCSSPageSize: true })).toString("latin1").match(/\/Type\s*\/Page\b/g);
    expect(sheets).toHaveLength(5);
  });

  // The dark theme's light text came out faint on the white paper: the light
  // theme's colors on paper, whatever the theme.
  test("prints in the light theme's colors", async ({ page, goto, context, baseURL }) => {
    const colors = async (theme: string) => {
      await context.addCookies([{ name: "bailly-theme", value: theme, url: baseURL ?? "http://127.0.0.1:4020" }]);
      await page.emulateMedia({ media: "screen" });
      await goto(encodeURI("/numération"), { waitUntil: "hydration" });
      await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
      const read = () => page.getByRole("heading", { name: "Compter en grec ancien" }).evaluate(heading => [heading, heading.nextElementSibling!].map(element => getComputedStyle(element).color));
      const screen = await read();
      await page.emulateMedia({ media: "print" });
      return { screen, print: await read() };
    };
    const light = await colors("light");
    const dark = await colors("dark");
    expect(dark.screen).not.toEqual(light.screen);
    expect(dark.print).toEqual(light.print);
    expect(light.print).toEqual(light.screen);
  });
});
