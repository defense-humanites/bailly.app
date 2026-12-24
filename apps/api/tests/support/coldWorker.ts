/**
 * The Worker (`src/worker.ts`) in front of a stand-in of D1, slow and empty, for
 * `tests/canceledRequest.test.ts`: every query takes `QUERY_DURATION`, long enough for a
 * request to be canceled meanwhile. `/__state` tells what the database was asked.
 *
 * With the variable `WAIT_UNTIL` set to `off`, `ctx.waitUntil()` does nothing: a
 * canceled request is always abandoned.
 */

import worker from "../../src/worker.ts";

/** Milliseconds. */
const QUERY_DURATION = 300;

export type ColdWorkerState = {
  /** Batches of queries received, and answered while their request was alive. */
  started: number;
  finished: number;
  /** Those that read the derived data, shared by the requests of the isolate. */
  derived: number;
};

const state: ColdWorkerState = { started: 0, finished: 0, derived: 0 };

type Statement = { sql: string };

const DB = {
  prepare: (sql: string) => ({ bind: (): Statement => ({ sql }) }),
  batch: async (statements: Statement[]) => {
    state.started++;
    if (statements.some(({ sql }) => sql.includes("sqlite_master"))) state.derived++;
    await new Promise((resolve) => setTimeout(resolve, QUERY_DURATION));
    state.finished++;
    return statements.map(() => ({ results: [], meta: {} }));
  }
} as unknown as D1Database;

export default {
  fetch(request, env, ctx) {
    if (new URL(request.url).pathname === "/__state") return Response.json(state);

    const context = (env as { WAIT_UNTIL?: string }).WAIT_UNTIL === "off"
      ? ({ waitUntil: () => {} } as unknown as ExecutionContext)
      : ctx;
    return worker.fetch(request, { ...env, DB }, context);
  }
} satisfies ExportedHandler<Env>;
