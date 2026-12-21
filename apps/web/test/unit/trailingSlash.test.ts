import { expect, test } from "vitest";
import { withoutTrailingSlash } from "../../server/lib/trailingSlash";

test("withoutTrailingSlash", () => {
  expect(withoutTrailingSlash("/karteria/")).toBe("/karteria");
  expect(withoutTrailingSlash("/karteria//?source=x/")).toBe("/karteria?source=x/");
  expect(withoutTrailingSlash("/%C3%A0-propos/")).toBe("/%C3%A0-propos");
  // Nothing to remove.
  expect(withoutTrailingSlash("/")).toBeUndefined();
  expect(withoutTrailingSlash("/karteria")).toBeUndefined();
  expect(withoutTrailingSlash("/karteria?source=x/")).toBeUndefined();
  // Never another site.
  expect(withoutTrailingSlash("//example.org/")).toBe("/example.org");
  expect(withoutTrailingSlash("/\\example.org/")).toBe("/example.org");
  expect(withoutTrailingSlash("//")).toBe("/");
});
