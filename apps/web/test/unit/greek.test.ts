import { expect, test } from "vitest";
import { transliterateHtml, transliterateText } from "../../app/utils/greek";

test("transliterateText: a headword", () => {
  expect(transliterateText("λόγος")).toBe("logos");
  expect(transliterateText("ϐίος")).toBe("bios");
  // The ano teleia and the middle dot are kept (the ano teleia as the middle
  // dot that NFC makes it).
  expect(transliterateText("ἔργα·")).toBe("erga·");
  expect(transliterateText("λογο·τέχνης")).toBe("logo·technēs");
});

test("transliterateText: the Greek only", () => {
  expect(transliterateText("λογο·τέχνης, ου (ὁ) habile artisan de paroles"))
    .toBe("logo·technēs, ou (ho) habile artisan de paroles");
  expect(transliterateText("Étym. à propos")).toBe("Étym. à propos");
});

test("transliterateText: the punctuation of the text as it is", () => {
  expect(transliterateText("Voir λόγος ; cf. Θ. Δημητρίου.")).toBe("Voir logos ; cf. Th. Dēmētriou.");
  expect(transliterateText("§ 3 λόγος")).toBe("§ 3 logos");
});

test("transliterateText: an abbreviated initial, a letter alone", () => {
  expect(transliterateText("ἡ Θ. Anth. App. 94")).toBe("hē Th. Anth. App. 94");
  expect(transliterateText("Θ, ϑ, θ (θῆτα)")).toBe("Th, th, th (thēta)");
});

test("transliterateText: the numerals in letters", () => {
  expect(transliterateText("comme chiffre, θʹ = 9, ͵θ = 9000")).toBe("comme chiffre, thʹ = 9, ͵th = 9000");
  // The Greek numeral sign (U+0374), as NFC writes it (U+02B9).
  expect(transliterateText("ιβ\u0374")).toBe("ib\u02B9");
});

test("transliterateHtml: the text, not the tags", () => {
  expect(transliterateHtml(`<span class="grec" title="λόγος"><a href="/ho_(1)">ὁ</a></span> λ. <a data-linked-entries="hai_(1)">αἱ</a>`))
    .toBe(`<span class="grec" title="λόγος"><a href="/ho_(1)">ho</a></span> l. <a data-linked-entries="hai_(1)">hai</a>`);
});
