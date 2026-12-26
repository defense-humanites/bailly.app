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

  // Drawn by a background, which the browsers don't print by default.
  test("the Bailly's arrow", async ({ page, goto }) => {
    await goto("/oudos", { waitUntil: "hydration" });
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".flechea").first()).toHaveCSS("print-color-adjust", "exact");
    await expect(page.locator(".definition").first()).toHaveCSS("print-color-adjust", "economy");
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
