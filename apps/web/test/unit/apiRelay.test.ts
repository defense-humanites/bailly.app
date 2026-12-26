import { describe, expect, it } from "vitest";
import { apiRelayTarget } from "../../server/lib/apiRelay";

const target = (path: string) => apiRelayTarget(new URL(path, "https://preview.example"));

describe("apiRelayTarget", () => {
  it("passes the path and the query on to the API", () => {
    expect(target("/_api/lookup/%CE%BB%CF%8C%CE%B3?morphology=true&limit=30"))
      .toBe("https://api.internal/lookup/%CE%BB%CF%8C%CE%B3?morphology=true&limit=30");
    expect(target("/_api/entries/excerpts?uris=a,b")).toBe("https://api.internal/entries/excerpts?uris=a,b");
  });

  it("maps the relay's root to the API's", () => {
    expect(target("/_api")).toBe("https://api.internal/");
    expect(target("/_api/")).toBe("https://api.internal/");
  });

  it("ignores the paths outside the relay", () => {
    expect(target("/_apix/lookup/a")).toBeUndefined();
    expect(target("/api/sync/x")).toBeUndefined();
    expect(target("/")).toBeUndefined();
  });
});
