import { expect, test } from "@nuxt/test-utils/playwright";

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

  // The words transliterated (a preference), never the letters used as figures.
  test("transliterated words, Greek figures", async ({ page, goto, context, baseURL }) => {
    await context.addCookies([{ name: "bailly-preferences", value: encodeURIComponent(JSON.stringify({ transliterateGreek: true })), url: baseURL ?? "http://127.0.0.1:4020" }]);
    await goto(encodeURI("/numération"), { waitUntil: "hydration" });
    await expect(page.getByRole("link", { name: "pente", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "Les chiffres grecs de 1 à 100" }).getByRole("listitem").nth(4)).toHaveText("5εʹ");
  });

  // On paper: the whole page, without the application around it.
  test("prints whole", async ({ page, goto }) => {
    await goto(encodeURI("/numération"), { waitUntil: "hydration" });
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header").getByRole("link", { name: "Signets" })).toBeHidden();
    await expect(page.getByRole("button", { name: /^Imprimer/ })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(2000);
  });
});
