/** The path under which the server relays the browser's requests to the API. */
export const API_RELAY_PATH = "/_api";

/**
 * The request headers passed on to the API: content negotiation and the
 * diagnostics (cf. the API's `Bailly-Diagnostics`), not the cookies of the
 * application nor those of Cloudflare Access.
 */
export const API_RELAY_HEADERS = ["accept", "accept-encoding", "bailly-diagnostics"] as const;

/**
 * The API's URL for a relayed request (`/_api/lookup/x?…` → `/lookup/x?…`),
 * on any host: a service binding only reads the path and the query.
 * `undefined` for a path outside the relay.
 */
export function apiRelayTarget(requestUrl: URL): string | undefined {
  const { pathname, search } = requestUrl;
  if (pathname !== API_RELAY_PATH && !pathname.startsWith(`${API_RELAY_PATH}/`)) return undefined;
  const path = pathname.slice(API_RELAY_PATH.length) || "/";
  return `https://api.internal${path}${search}`;
}
