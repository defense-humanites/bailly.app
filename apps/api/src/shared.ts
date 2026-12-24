/** An initialization under way. */
type Pending<T> = {
  readonly promise: Promise<T>;
  /** Set when it fails by itself, not when it is lost with its request. */
  failed: boolean;
};

/**
 * A value shared by the requests of a process or an isolate, initialized by the first
 * request that needs it (the derived data of the dictionary, the Morpheus instance).
 *
 * On Cloudflare Workers, a promise created by one request and awaited by another
 * never settles if the first request is canceled before it does: its I/O (a D1 query)
 * belongs to that request, and dies with it. The front end cancels a search as soon
 * as the next keystroke supersedes it; the request that had started loading the
 * derived data could thus leave it pending forever, and every later search of the
 * isolate waited for it (production, 4 November 2026). Hence:
 *
 *   - the value, once there, is kept as such, not as a promise;
 *   - a request that waits for another request's initialization gives up after
 *     `patience` ms, drops it if it is still the current one, and starts its own (a
 *     slow but live initialization may then run twice: the first result is kept);
 *   - it does so at once if the runtime tells it that the initialization is lost: with
 *     `handle_cross_request_promise_resolution` (on by default with a recent
 *     compatibility date), workerd rejects whoever waits for the promise of a request
 *     that has ended. Kept, such a promise made every later search of the isolate fail
 *     (seen locally, cf. `tests/canceledRequest.test.ts`).
 *
 * On Workers, `worker.ts` also keeps a canceled request going until these values are
 * there, so that they are not lost in the first place.
 *
 * On Node.js, nothing is ever canceled that way: the patience is never exhausted.
 */
export class Shared<T> {
  readonly #init: () => Promise<T>;
  readonly #patience: number;
  #value: { readonly value: T } | undefined;
  #pending: Pending<T> | undefined;

  constructor(init: () => Promise<T>, { patience = 2_000 } = {}) {
    this.#init = init;
    this.#patience = patience;
  }

  async get(): Promise<T> {
    while (true) {
      if (this.#value) return this.#value.value;

      const pending = this.#pending;
      // No initialization under way: this request starts one and waits for it (its
      // own request is alive as long as it waits).
      if (!pending) return this.#start();

      try {
        const settled = await settleWithin(pending.promise, this.#patience);
        if (settled) return settled.value;
      } catch (error) {
        if (pending.failed) throw error;
      }

      // Stale (that of a canceled request, presumably or surely): start afresh.
      if (this.#pending === pending) this.#pending = undefined;
    }
  }

  /** Whether the value is there: `get()` then waits for nothing. */
  get isReady(): boolean {
    return this.#value !== undefined;
  }

  /** Forgets the value (e.g. a Morpheus instance left unusable by an abort). */
  reset(): void {
    this.#value = undefined;
    this.#pending = undefined;
  }

  #start(): Promise<T> {
    const pending: Pending<T> = {
      failed: false,
      promise: this.#init().then(
        (value) => {
          this.#value ??= { value };
          if (this.#pending === pending) this.#pending = undefined;
          return this.#value.value;
        },
        (error: unknown) => {
          // A failed initialization is retried by the next request.
          pending.failed = true;
          if (this.#pending === pending) this.#pending = undefined;
          throw error;
        }
      )
    };
    this.#pending = pending;
    return pending.promise;
  }
}

/** The outcome of `promise` if it settles within `ms`, `undefined` otherwise. */
async function settleWithin<T>(
  promise: Promise<T>,
  ms: number
): Promise<{ value: T } | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), ms);
  });

  try {
    return await Promise.race([promise.then((value) => ({ value })), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
