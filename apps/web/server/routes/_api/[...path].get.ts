import { createError, getRequestURL } from "h3";
import { apiBinding } from "#shared/utils/apiBinding";
import { API_RELAY_HEADERS, apiRelayTarget } from "../../lib/apiRelay";

/**
 * The relay of the browser's requests to the API, through the API Worker's
 * service binding (cf. `apiRelay` in `nuxt.config.ts`): on for the preview
 * only, whose API has no public address, so that the browser reaches it from
 * the page's own origin (behind Cloudflare Access with the rest of the
 * preview). Off (404) everywhere else; in development, the development
 * server's relay of the same path answers first (`nitro.devProxy`).
 */
export default defineEventHandler(async (event) => {
  const binding = apiBinding(event);
  const target = apiRelayTarget(getRequestURL(event));
  if (!useRuntimeConfig(event).apiRelay || !binding || !target) {
    throw createError({ statusCode: 404 });
  }
  const headers = new Headers();
  for (const name of API_RELAY_HEADERS) {
    const value = event.headers.get(name);
    if (value) headers.set(name, value);
  }
  return binding.fetch(target, { headers });
});
