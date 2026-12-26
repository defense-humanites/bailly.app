import { expect, test } from "@nuxt/test-utils/playwright";

/*
 * On paper, on every page (cf. `layers/base.css`, `main.css`). Only Chromium
 * is tested: what Safari does was measured on its own prints (cf. the
 * project's decisions).
 */
test.describe("print", () => {
  // The theme's class stays on in print, unlike a preference of the system.
  test("the light theme's colors, whatever the theme", async ({ page, goto, context, baseURL }) => {
    const colors = async (theme: string) => {
      await context.addCookies([{ name: "bailly-theme", value: theme, url: baseURL ?? "http://127.0.0.1:4020" }]);
      await page.emulateMedia({ media: "screen" });
      await goto("/oudos", { waitUntil: "hydration" });
      await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
      // A variable (the text) and a class of the dark theme (the etymology).
      const read = () => page.evaluate(() => [".definition", ".definition [class*=etym]"].map(selector => getComputedStyle(document.querySelector(selector)!).color));
      const screen = await read();
      await page.emulateMedia({ media: "print" });
      return { screen, print: await read() };
    };
    const light = await colors("light");
    const dark = await colors("dark");
    expect(dark.screen[0]).not.toBe(light.screen[0]);
    expect(dark.screen[1]).not.toBe(light.screen[1]);
    expect(dark.print).toEqual(light.print);
    expect(light.print).toEqual(light.screen);
  });

  // Drawn by a background, which the browsers don't print by default, and not
  // by a mask, which Safari paints over it (a dark arrow in a colored box).
  test("the Bailly's arrow", async ({ page, goto }) => {
    await goto("/oudos", { waitUntil: "hydration" });
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".flechea").first()).toHaveCSS("print-color-adjust", "exact");
    await expect(page.locator(".flechea").first()).toHaveCSS("mask-image", "none");
    await expect(page.locator(".flechea").first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.locator(".flechea").first()).toHaveCSS("background-image", /^url\(.*svg/);
    await expect(page.locator(".definition").first()).toHaveCSS("print-color-adjust", "economy");
  });

  // As in a book: the title, the text, where it comes from.
  test("an entry without the application's interface, its reference after it", async ({ page, goto }) => {
    await goto("/oudos", { waitUntil: "hydration" });
    const main = page.getByRole("main");
    const reference = page.locator("[data-print-reference]");
    await expect(reference).toHaveText(/^A\. Bailly, Dictionnaire grec-français, .* «\u00a0οὐδός\u00a0», https:\/\/bailly\.app\/oudos \(consulté le .+\)\.$/u);
    await expect(reference).toBeHidden();
    const buttons = main.getByRole("button", { name: "Citer" });
    await expect(buttons).toHaveCount(2);
    const links = main.locator("article a[href]");
    const count = await links.count();
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await expect(links).toHaveCount(0);
    await page.emulateMedia({ media: "print" });
    await expect(reference).toBeVisible();
    await expect(main.getByRole("heading", { level: 1 })).toHaveText("οὐδός");
    await expect(main.locator(".definition")).toHaveCount(2);
    await expect(buttons).toHaveCount(0);
    await expect(main.getByText(/οὐδοπωστιοῦν|οὐδοστισοῦν/).filter({ visible: true })).toHaveCount(0);
    await expect(main.locator(".definition a").first()).toHaveCSS("text-decoration-line", "none");
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await expect(links).toHaveCount(count);
  });

  // The page scrolls in a container of its own: only its first screen would
  // be printed; a window left open stops its scroll and covers it.
  test("a long entry whole, even under an open window", async ({ page, goto }) => {
    await goto("/logos", { waitUntil: "hydration" });
    await page.getByRole("button", { name: /^Citer/ }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(page.getByRole("dialog")).toBeHidden();
    const sheets = (await page.pdf({ format: "A4", preferCSSPageSize: true })).toString("latin1").match(/\/Type\s*\/Page\b/g);
    expect(sheets!.length).toBeGreaterThan(2);
  });
});
