/**
 * Serves a Worker by `workerd` itself, without `wrangler dev`, whose proxy does not pass
 * on the disconnection of a client: a canceled request would go on to its end.
 */

import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { createInterface } from "node:readline";
// `URL` from Node.js: the global one is typed by the Workers types here.
import { fileURLToPath, URL } from "node:url";
import { unstable_readConfig as readConfig } from "wrangler";

const API = fileURLToPath(new URL("../../", import.meta.url));
const STARTUP_TIMEOUT = 30_000;

const require = createRequire(import.meta.url);

/** Builds a Worker into `directory`, with the settings of `wrangler.jsonc`. */
export async function buildWorker(entryPoint: string, directory: string): Promise<void> {
  const wrangler = spawn(
    join(API, "node_modules/.bin/wrangler"),
    ["deploy", "--dry-run", "--outdir", directory, entryPoint],
    {
      cwd: API,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, WRANGLER_SEND_METRICS: "false" }
    }
  );

  let output = "";
  wrangler.stdout.on("data", (chunk: Buffer) => (output += chunk));
  wrangler.stderr.on("data", (chunk: Buffer) => (output += chunk));

  const [code] = await once(wrangler, "close");
  if (code !== 0) throw new Error(`The build failed (${code}):\n${output}`);
}

/**
 * Starts a build of `buildWorker()`, on a free port and in a new isolate, with the
 * compatibility settings of production, which decide what becomes of the promises of a
 * canceled request.
 */
export async function serveWorker(
  directory: string,
  vars: Record<string, string>
): Promise<{ url: string; stop: () => Promise<void> }> {
  const files = readdirSync(directory).filter((file) => !/\.map$|^README/.test(file));
  const main = files.find((file) => file.endsWith(".js"));
  if (!main) throw new Error(`No Worker in ${directory}.`);

  const text = JSON.stringify;
  const modules = [
    `(name = ${text(main)}, esModule = embed ${text(main)})`,
    ...files.filter((file) => file !== main && !file.endsWith(".capnp")).map((file) =>
      `(name = ${text(`./${file}`)}, ` +
      `${file.endsWith(".wasm") ? "wasm" : "data"} = embed ${text(file)})`
    )
  ];
  const bindings = Object.entries(vars).map(([name, value]) =>
    `(name = ${text(name)}, text = ${text(value)})`
  );

  const { compatibility_date, compatibility_flags } = readConfig({
    config: join(API, "wrangler.jsonc")
  });

  const config = join(directory, "config.capnp");
  writeFileSync(
    config,
    `using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [(name = "main", worker = .main)],
  sockets = [(name = "http", address = "127.0.0.1:0", http = (), service = "main")]
);

const main :Workerd.Worker = (
  compatibilityDate = ${text(compatibility_date)},
  compatibilityFlags = [${compatibility_flags.map((flag) => text(flag)).join(", ")}],
  bindings = [${bindings.join(", ")}],
  modules = [
    ${modules.join(",\n    ")}
  ]
);
`
  );

  // `workerd` is a dependency of Wrangler: the version that `wrangler dev` runs.
  const { default: binary } = createRequire(require.resolve("wrangler/package.json"))(
    "workerd"
  ) as { default: string };
  const workerd = spawn(binary, ["serve", "--control-fd=3", config], {
    stdio: ["ignore", "ignore", "pipe", "pipe"]
  });
  const exited = once(workerd, "exit");

  let errors = "";
  workerd.stderr!.on("data", (chunk: Buffer) => (errors += chunk));

  const stop = async () => {
    workerd.kill();
    await exited;
  };

  // `{"event":"listen","socket":"http","port":…}`
  const control = createInterface({ input: workerd.stdio[3] as NodeJS.ReadableStream });
  const line = await Promise.race([
    once(control, "line").then(([line]) => line as string),
    exited.then(() => undefined),
    new Promise<undefined>((resolve) =>
      setTimeout(resolve, STARTUP_TIMEOUT, undefined).unref()
    )
  ]);
  if (line === undefined) {
    await stop();
    throw new Error(`workerd did not start:\n${errors}`);
  }

  return { url: `http://127.0.0.1:${JSON.parse(line).port}`, stop };
}
