/**
 * The address of a page asked for with a trailing slash, without it (its
 * query kept): `/karteria/` showed the same page as `/karteria`, each its own
 * canonical address for the search engines.
 * @param url The request's path and query (e.g. `/karteria/?source=x`).
 * @returns `undefined` if there is nothing to remove. The path starts with a
 * single slash: `//example.org/` must not lead to another site.
 * @example withoutTrailingSlash("/karteria/?a=b") // "/karteria?a=b"
 */
export function withoutTrailingSlash(url: string): string | undefined {
  const [, path = "", query = ""] = /^([^?]*)(.*)$/s.exec(url)!;
  if (path.length < 2 || !path.endsWith("/")) return undefined;
  return `/${path.replace(/^[/\\]+|\/+$/g, "")}${query}`;
}
