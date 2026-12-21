import { sendRedirect } from "h3";
import { withoutTrailingSlash } from "../lib/trailingSlash";

/** Redirects a page's address with a trailing slash, permanently. */
export default defineEventHandler((event) => {
  if (event.method !== "GET" && event.method !== "HEAD") return;
  const location = withoutTrailingSlash(event.path);
  if (location) return sendRedirect(event, location, 301);
});
