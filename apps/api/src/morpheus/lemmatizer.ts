/**
 * The morphological analyzer, as `Morpheus.lookup()` uses it: one Greek context of
 * libmorpheus, whatever the binding (today the WebAssembly module, cf. `wasm.ts`).
 *
 * The analyses are the *named* form of the libmorpheus bindings (`MorpheusAnalysis`
 * of `@libmorpheus/wasm/names`, as of `@libmorpheus/node`): the API exposes a subset
 * of them (`Morphology`, cf. `../Morpheus.ts`), so their names are part of its
 * contract.
 */

import type { MorpheusAnalysis } from "@libmorpheus/wasm/names";

export type { MorpheusAnalysis };

export interface AnalyzeOptions {
  /** Keep the letter case (`MORPHEUS_OPTION_STRICT_CASE`). */
  strictCase: boolean;
  /** Ignore the accents of the form (`MORPHEUS_OPTION_IGNORE_ACCENTS`). */
  ignoreAccents: boolean;
}

export interface Lemmatizer {
  /**
   * `false` if the next analysis has to start the analyzer first, a computation of
   * some tens of milliseconds (cf. `WasmLemmatizer.lazy()`).
   */
  readonly isReady?: boolean;

  /**
   * Analyzes a Beta Code form (e.g. `lo/gou`), with Morpheus' ordering and
   * duplicates. The analyses are empty for an unknown form.
   * @throws {LemmatizerError} On a failure of libmorpheus for this form (e.g. an
   *   internal error): the caller can go on with the other forms.
   */
  analyze(betaCode: string, options: AnalyzeOptions): Promise<MorpheusAnalysis[]>;
}

/** A failure of the analyzer reported by libmorpheus (status code attached). */
export class LemmatizerError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "LemmatizerError";
    this.status = status;
  }
}
