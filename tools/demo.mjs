#!/usr/bin/env node
// `pnpm demo`: opens the app's example family, as on the newest `main`, in the browser. Works the
// same on Windows, macOS and Linux; on Windows `open-demo.cmd` runs it with a double-click.
//
// The newest `main` goes into its own folder next to this checkout (`<checkout>-demo`), a Git
// worktree that only this script uses, so the branch and files you are working on are never
// touched. It is built with no API and no sign-in (the CI demo's settings), so it needs no account,
// no secret and no private file, and nothing in it can reach staging or production.
//
//   pnpm demo                 newest main
//   pnpm demo -- --here       this checkout as it is, uncommitted changes included
//   pnpm demo -- --port 9000  another port (default 8082)
//   pnpm demo -- --here --build-only   build and check it, then stop (CI's Windows job)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { basename, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const windows = process.platform === "win32";
const checkout = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const here = args.includes("--here");
const buildOnly = args.includes("--build-only");
const portAt = args.indexOf("--port");
const port = portAt >= 0 ? Number(args[portAt + 1]) : 8082;

function step(text) {
  console.log(`\n> ${text}`);
}

function stop(text) {
  console.error(`\n${text}`);
  process.exit(1);
}

/** Runs a command where the person can see it; stops the demo when it fails. */
function run(command, commandArgs, cwd, env = process.env) {
  // pnpm is a .cmd file on Windows, which only a shell finds; git is an .exe and needs none.
  const shell = windows && command === "pnpm";
  const result = spawnSync(command, commandArgs, { cwd, env, stdio: "inherit", shell });
  if (result.status !== 0) stop(`"${command} ${commandArgs.join(" ")}" did not finish. See above.`);
}

function capture(command, commandArgs, cwd) {
  const result = spawnSync(command, commandArgs, { cwd, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

let source = checkout;
if (!here) {
  source = resolve(checkout, "..", `${basename(resolve(checkout))}-demo`);
  step("Fetching the newest main from GitHub");
  run("git", ["fetch", "--quiet", "origin", "main"], checkout);
  if (!existsSync(join(source, ".git"))) {
    step(`Making the demo folder ${source}`);
    run("git", ["worktree", "add", "--detach", source, "origin/main"], checkout);
  } else {
    // The folder is this script's own; anything changed there by hand is set aside for main.
    run("git", ["checkout", "--quiet", "--force", "--detach", "origin/main"], source);
  }
  step("Installing what the newest main needs");
  run("pnpm", ["install", "--frozen-lockfile"], source);
}

const commit = capture(
  "git",
  ["log", "-1", "--format=%h, %cd", "--date=format:%d %b %Y %H:%M"],
  source,
);
const app = join(source, "apps", "app");
const dist = join(app, "dist-demo");

step("Building the example family for the browser (about a minute)");
run(
  "pnpm",
  ["exec", "expo", "export", "--platform", "web", "--output-dir", "dist-demo", "--clear"],
  app,
  {
    ...process.env,
    // The demo's own settings, as in CI's app-flows job. EXPO_NO_DOTENV keeps a private .env.local
    // from turning the demo into a signed-in app.
    EXPO_NO_DOTENV: "1",
    EXPO_PUBLIC_DEMO_MODE: "true",
    EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: "",
    EXPO_PUBLIC_API_URL: "",
  },
);

if (!existsSync(join(dist, "index.html"))) stop("The build made no index.html. See above.");
if (buildOnly) {
  console.log(`\nBuilt: ${dist}`);
  process.exit(0);
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
};

// A single-page app server: a file that exists is sent as it is; any other path gets index.html,
// where Expo Router reads the path (as apps/app/scripts/serve-web.py does in CI).
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? "/", "http://demo").pathname);
  let file = normalize(join(dist, path));
  if (!file.startsWith(dist + sep) || !existsSync(file) || statSync(file).isDirectory())
    file = join(dist, "index.html");
  response.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" });
  response.end(readFileSync(file));
});

server.on("error", (error) =>
  stop(
    error.code === "EADDRINUSE"
      ? `Port ${port} is busy (another demo may be open). Close it, or run: pnpm demo -- --port 9000`
      : `The demo server could not start: ${error.message}`,
  ),
);

// Loopback only: the demo is for this computer, not the network.
server.listen(port, "127.0.0.1", () => {
  const url = `http://localhost:${port}`;
  console.log(`\nThe example family${here ? " (this checkout)" : " on the newest main"}`);
  if (commit) console.log(`Version: ${commit}`);
  console.log(`Open: ${url}   (Ctrl+C here closes it)`);
  console.log("Phone size: in the browser press F12, then Ctrl+Shift+M (Cmd+Shift+M on a Mac).");
  const opener = windows
    ? ["cmd", ["/c", "start", "", url]]
    : process.platform === "darwin"
      ? ["open", [url]]
      : ["xdg-open", [url]];
  spawnSync(opener[0], opener[1], { stdio: "ignore" });
});
