import { existsSync, mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
// `URL` from Node.js: the global one is typed by the Workers types here.
import { URL } from "node:url";
import { afterAll, beforeAll } from "vitest";
import { assert, assertEquals } from "./support/assert.ts";
import type { ColdWorkerState } from "./support/coldWorker.ts";
import { test } from "./support/test.ts";
import { buildWorker, serveWorker } from "./support/workerd.ts";

/*
 * Requests canceled by their client (a search, by the next keystroke) in the Workers
 * runtime: they must not cost anything to the requests that follow them, even when
 * these need what the canceled one was initializing (cf. `Shared` and `worker.ts`).
 *
 * The dictionary's database is not needed (cf. `support/coldWorker.ts`), the stem data
 * of Morpheus is: it is part of the Worker.
 */

const ignore = !process.env.CI &&
  !existsSync(new URL("../src/morpheus/stemlib-manifest.mjs", import.meta.url));

const SEARCH = `/lookup/${encodeURIComponent("λογος")}`;

let directory: string;

beforeAll(async () => {
  if (ignore) return;
  directory = mkdtempSync(join(tmpdir(), "bailly-worker-"));
  await buildWorker("tests/support/coldWorker.ts", directory);
}, 60_000);

afterAll(() => {
  if (directory) rmSync(directory, { recursive: true });
});

/** A new isolate, stopped after `use`. */
async function withIsolate(
  vars: Record<string, string>,
  use: (isolate: Isolate) => Promise<void>
): Promise<void> {
  const { url, stop } = await serveWorker(directory, { API_ENV: "production", ...vars });
  try {
    await use(new Isolate(url));
  } finally {
    await stop();
  }
}

class Isolate {
  readonly #url: string;

  constructor(url: string) {
    this.#url = url;
  }

  async state(): Promise<ColdWorkerState> {
    return (await fetch(`${this.#url}/__state`)).json() as Promise<ColdWorkerState>;
  }

  /** The status of a request, by default a search. */
  async get(path = SEARCH): Promise<number> {
    const response = await fetch(this.#url + path);
    await response.arrayBuffer();
    return response.status;
  }

  /**
   * Starts a search, and cancels it while the database answers, after `meanwhile`. The
   * connection is reset: `workerd` does not take its mere closing for a cancellation.
   */
  async cancelSearch(meanwhile = async () => {}): Promise<void> {
    const { started } = await this.state();
    const request = http.get(this.#url + SEARCH, { agent: false });
    request.on("error", () => {}); // "socket hang up"
    await this.until(({ started: now }) => now > started);
    await meanwhile();
    request.socket!.resetAndDestroy();
  }

  // Its own deadline: that of Vitest would leave `workerd` running.
  async until(condition: (state: ColdWorkerState) => boolean): Promise<void> {
    const deadline = Date.now() + 10_000;
    while (!condition(await this.state())) {
      if (Date.now() > deadline) throw new Error("The database was not asked anything.");
      await sleep(5);
    }
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test({
  name: "Canceled request, cold isolate: the next search uses what it was reading",
  ignore,
  fn: () =>
    withIsolate({}, async (isolate) => {
      await isolate.cancelSearch();
      assertEquals(await isolate.get(), 200);
      assertEquals((await isolate.state()).derived, 1);
    })
});

test({
  name: "Canceled request, cold isolate: a search that already waits for it is answered",
  ignore,
  fn: () =>
    withIsolate({}, async (isolate) => {
      let waiting: Promise<number> | undefined;
      await isolate.cancelSearch(async () => {
        waiting = isolate.get();
        await sleep(50);
      });
      assertEquals(await waiting, 200);
      assertEquals((await isolate.state()).derived, 1);
    })
});

test({
  name: "Canceled request, Morpheus ready but not the derived data: it is not lost",
  ignore,
  fn: () =>
    withIsolate({}, async (isolate) => {
      // An entry: Morpheus starts after the response (some 40 ms).
      assertEquals(await isolate.get("/entry/x"), 200);
      await sleep(500);
      assertEquals((await isolate.state()).derived, 0);

      await isolate.cancelSearch();
      assertEquals(await isolate.get(), 200);
      assertEquals((await isolate.state()).derived, 1);
    })
});

test({
  name: "Canceled request, warm isolate: it is abandoned",
  ignore,
  fn: () =>
    withIsolate({}, async (isolate) => {
      assertEquals(await isolate.get(), 200);
      const { started, finished } = await isolate.state();
      assertEquals(started, finished);

      await isolate.cancelSearch();
      await sleep(600); // Twice what the query takes.
      const after = await isolate.state();
      assert(after.started > started);
      assertEquals(after.finished, finished);
      assertEquals(await isolate.get(), 200);
    })
});

// `waitUntil()` has limits (30 seconds, and the isolate may be short of them): `Shared`
// must recover without it.
test({
  name: "Canceled request, cold isolate, without waitUntil(): a waiting search starts afresh",
  ignore,
  fn: () =>
    withIsolate({ WAIT_UNTIL: "off" }, async (isolate) => {
      let waiting: Promise<number> | undefined;
      await isolate.cancelSearch(async () => {
        waiting = isolate.get();
        await sleep(50);
      });
      assertEquals(await waiting, 200);
      assertEquals((await isolate.state()).derived, 2);
    })
});

test({
  name: "Canceled request, cold isolate, without waitUntil(): the next search starts afresh",
  ignore,
  fn: () =>
    withIsolate({ WAIT_UNTIL: "off" }, async (isolate) => {
      await isolate.cancelSearch();
      assertEquals(await isolate.get(), 200);
      assertEquals(await isolate.get(), 200);
      assertEquals((await isolate.state()).derived, 2);
    })
});
