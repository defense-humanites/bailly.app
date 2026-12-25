import type { Dictionary } from "../src/db/dictionary.ts";
import { getEntries } from "../src/model/lookup.ts";
import { Morpheus } from "../src/Morpheus.ts";
import type { Lemmatizer } from "../src/morpheus/lemmatizer.ts";
import { lookupParams } from "../src/params.ts";
import { Settings } from "../src/Settings.ts";
import { assertEquals } from "./support/assert.ts";
import { TEST_ENVIRONMENT } from "./support/environment.ts";
import { test } from "./support/test.ts";

/*
 * The first lookup of an isolate starts Morpheus (a computation) while D1 answers the
 * query of the derived data (cf. `getEntries()`). A query only leaves once the event
 * loop runs: stand-ins of the database and of the analyzer tell what happens first.
 */

Settings.configure(TEST_ENVIRONMENT);

/**
 * Looks a word up, `times` times, with an analyzer that is ready or not: what happened
 * during the last lookup, in order.
 */
async function trace(
  { isReady, times = 1 }: { isReady: boolean; times?: number }
): Promise<string[]> {
  let events: string[] = [];

  const dictionary = {
    preparedStatementCount: 0,
    prepare: () => {},
    batch: async (statements: readonly unknown[]) => {
      // As a request to another machine: sent when the event loop runs.
      await new Promise((resolve) => setTimeout(resolve, 0));
      events.push("query sent");
      return statements.map(() => []);
    }
  } as unknown as Dictionary;

  const lemmatizer: Lemmatizer = {
    isReady,
    analyze: () => {
      if (events.at(-1) !== "analysis") events.push("analysis");
      return Promise.resolve([]);
    }
  };

  for (let i = 0; i < times; i++) {
    events = [];
    setTimeout(() => events.push("pause"), 0); // Before the analysis, if it is awaited.
    await getEntries(dictionary, new Morpheus(lemmatizer), lookupParams("λογος", {}));
  }

  return events;
}

test("Lookup, cold start: the first query leaves before Morpheus starts", async () => {
  const events = await trace({ isReady: false });
  assertEquals(events.slice(0, 3), ["pause", "query sent", "analysis"]);
});

test("Lookup: no pause when Morpheus is ready", async () => {
  assertEquals((await trace({ isReady: true }))[0], "analysis");
});

test("Lookup: no pause once the derived data is read", async () => {
  assertEquals((await trace({ isReady: false, times: 2 }))[0], "analysis");
});

test("Lookup: a failure of the first query is that of the lookup", async () => {
  const dictionary = {
    batch: () => Promise.reject(new Error("D1 is down"))
  } as unknown as Dictionary;
  const lemmatizer: Lemmatizer = { isReady: false, analyze: () => Promise.resolve([]) };

  let message = "";
  await getEntries(dictionary, new Morpheus(lemmatizer), lookupParams("λογος", {}))
    .catch((error: Error) => (message = error.message));
  assertEquals(message, "D1 is down");
});

test("Morpheus.needsStart: only for a form that it analyzes", () => {
  const morpheus = (isReady?: boolean) =>
    new Morpheus({ isReady, analyze: () => Promise.resolve([]) });
  assertEquals(morpheus(false).needsStart("λογος"), true);
  assertEquals(morpheus(false).needsStart("λογ*"), false);
  assertEquals(morpheus(true).needsStart("λογος"), false);
  assertEquals(morpheus().needsStart("λογος"), false);
  assertEquals(new Morpheus().needsStart("λογος"), false);
});
