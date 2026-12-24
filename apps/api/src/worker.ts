/**
 * Cloudflare Workers entry point: the API with the dictionary in D1 (binding `DB`)
 * and Morpheus in WebAssembly, its module and its stem data bundled with the code
 * (cf. `wrangler.jsonc`).
 *
 * Workers forbid compiling WebAssembly from bytes at run time, so the `.wasm` is
 * imported as a module and the Emscripten loader statically; both are handed to the
 * binding (`wasmModule`, `factory`). The application is created once per isolate, on
 * the first request (global-scope execution is capped at one second), and reused;
 * Morpheus is instantiated by the first request that analyzes a form (a lookup), or
 * after the response of another (an entry, excerpts…), which does not wait for it: the next lookup of the isolate finds it ready.
 *
 * A request with a `Bailly-Diagnostics` header learns, in a `Server-Timing` header,
 * which isolate served it, whether it was the isolate's first request (`cold`), and
 * whether it instantiated Morpheus (`morpheus`), to tell the cost of the cold starts
 * in a load test (cf. `scripts/load_test/k6.js`):
 *
 *   Server-Timing: isolate;desc="1f2e3d4c", requests;desc="1", cold, morpheus
 *
 * (`morpheus` is approximate if concurrent requests overlap the instantiation. No
 * durations: the clock of a Worker does not advance while it computes.) Such a
 * response is never stored by the Worker's cache (`Cache-Control: no-store`): the
 * others must not be given its diagnostics. A response served by the cache does not
 * run the Worker, and has none.
 */

import createMorpheusModule from "@libmorpheus/wasm/module";
import wasmModule from "@libmorpheus/wasm/morpheus.wasm";
import type { Hono } from "hono";
import { createApp } from "./app.ts";
import { D1Dictionary } from "./db/d1.ts";
import { isDerivedDataReady } from "./model/derived.ts";
import { Morpheus } from "./Morpheus.ts";
import { stemlibEntries } from "./morpheus/stemlib-manifest.mjs";
import { WasmLemmatizer } from "./morpheus/wasm.ts";
import { Settings } from "./Settings.ts";

// Created synchronously by the first request: no promise of one request awaited by
// another (cf. `Shared`).
let app: Hono | undefined;

// Drawn by the first request (no random values in the global scope).
let isolate: string | undefined;
let served = 0;
let dictionary: D1Dictionary | undefined;
let lemmatizer: WasmLemmatizer | undefined;

function createWorkerApp(env: Env): Hono {
  Settings.configure(env);

  lemmatizer = WasmLemmatizer.lazy({
    module: { factory: createMorpheusModule, wasmModule },
    stemlib: () =>
      stemlibEntries.map(([path, data]) => [path, new Uint8Array(data)] as const)
  });

  dictionary = new D1Dictionary(env.DB);

  return createApp({
    dictionary,
    morpheus: new Morpheus(lemmatizer)
  });
}

/** Whether what the requests share is there: the derived data and Morpheus. */
function isolateIsReady(): boolean {
  return dictionary !== undefined && isDerivedDataReady(dictionary) &&
    lemmatizer?.isReady === true;
}

/**
 * Instantiates Morpheus once the response is sent: the computation, which never
 * yields, would otherwise delay it.
 */
async function prepareMorpheus(lemmatizer: WasmLemmatizer): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  if (lemmatizer.isReady) return;

  try {
    await lemmatizer.prepare();
  } catch (error) {
    // The next lookup tries again.
    console.error("Morpheus could not be prepared:", error);
  }
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const start = app === undefined ? "cold" : "";
    const instantiations = lemmatizer?.instantiations ?? 0;
    isolate ??= crypto.randomUUID().slice(0, 8);

    app ??= createWorkerApp(env);

    const pending = Promise.resolve(app.fetch(request, env, ctx));
    // Until the isolate has what its requests share, a canceled one goes on to its end:
    // another may be waiting for what it is reading, and would wait in vain for the
    // `patience` of `Shared`, two seconds (a search canceled by the next keystroke).
    if (!isolateIsReady()) ctx.waitUntil(pending.catch(() => {}));
    const response = await pending;
    const morpheus = (lemmatizer?.instantiations ?? 0) > instantiations;
    if (request.method === "GET" && response.ok && lemmatizer && !lemmatizer.isReady) {
      ctx.waitUntil(prepareMorpheus(lemmatizer));
    }
    if (!request.headers.has("Bailly-Diagnostics")) return response;

    // A copy: the headers of a response may be immutable.
    const timed = new Response(response.body, response);
    timed.headers.set("Cache-Control", "no-store");
    timed.headers.append(
      "Server-Timing",
      `isolate;desc="${isolate}", requests;desc="${++served}"` +
        `${start ? `, ${start}` : ""}${morpheus ? ", morpheus" : ""}`
    );
    return timed;
  }
} satisfies ExportedHandler<Env>;
