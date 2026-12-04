#!/usr/bin/env node
// `pnpm check:setup`: checks this machine is ready to work on Vela, on Windows, macOS or Linux, and says
// how to fix what is not. It reads only versions, git settings and whether files exist: it never
// opens an env file, prints a value from one, installs anything or changes a setting.
// Exit code 1 when something required is missing; optional tools only produce notes.
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const windows = process.platform === "win32";
const guide = "infra/windows-setup.md";

/** Runs a command and returns its trimmed output, or null when it is missing or fails. */
function run(command, args) {
  // On Windows pnpm, maestro and friends are .cmd files, which only a shell finds.
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    shell: windows,
    timeout: 20_000,
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.error || result.status !== 0) return null;
  return `${result.stdout}${result.stderr}`.trim();
}

/** The first number of a version string such as "v24.11.0" or "openjdk 21.0.9". */
function major(version) {
  const match = /(\d+)(?:\.\d+)*/.exec(version ?? "");
  return match ? Number(match[1]) : null;
}

const results = [];
const pass = (name, detail = "") => results.push({ level: "ok", name, detail });
const fail = (name, fix) => results.push({ level: "fail", name, detail: fix });
const note = (name, detail) => results.push({ level: "note", name, detail });

// Node: .node-version names the major CI uses; package.json's engines name the floor.
const wanted = major(readFileSync(join(root, ".node-version"), "utf8"));
const node = major(process.version);
if (node === null || node < wanted) {
  fail(
    `Node ${process.version}`,
    `Vela needs Node ${wanted} or later. Windows: winget install Schniz.fnm, then fnm install ${wanted} and fnm use ${wanted} in the repository folder.`,
  );
} else pass(`Node ${process.version}`, node === wanted ? "" : `CI uses ${wanted}`);

// pnpm: the exact version in package.json's packageManager.
const pinned = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).packageManager.replace(
  /^pnpm@/,
  "",
);
const pnpm = run("pnpm", ["--version"]);
if (pnpm === null) fail("pnpm", `Not found. Install it with: npm install --global pnpm@${pinned}`);
else if (pnpm !== pinned)
  fail(`pnpm ${pnpm}`, `Vela pins pnpm ${pinned}: npm install --global pnpm@${pinned}`);
else pass(`pnpm ${pnpm}`);

// Line endings: .gitattributes stores LF, and Biome fails every file a checkout turned into CRLF.
const packageText = readFileSync(join(root, "package.json"), "utf8");
if (packageText.includes("\r\n")) {
  fail(
    "Line endings",
    "Files were checked out with Windows line endings, which fail the format check. Run: git config --global core.autocrlf false, then git rm --cached -r -q . and git reset --hard (commit your work first).",
  );
} else pass("Line endings (LF)");

// Skills: .claude/skills holds links into .agents/skills. Without symlink support git writes each
// link as a one-line text file and Claude Code finds no skill.
const links = (run("git", ["ls-files", "-s", "--", ".claude/skills"]) ?? "")
  .split("\n")
  .filter((line) => line.startsWith("120000"))
  .map((line) => line.split("\t")[1]);
const broken = links.filter((path) => {
  try {
    const entry = lstatSync(join(root, path));
    return !(entry.isSymbolicLink() && statSync(join(root, path)).isDirectory());
  } catch {
    return true;
  }
});
if (links.length === 0) note("Skill links", "No linked skills found in .claude/skills.");
else if (broken.length > 0) {
  fail(
    `Skill links (${broken.length} of ${links.length} broken)`,
    windows
      ? `Turn on Developer Mode (Settings > System > For developers), run git config --global core.symlinks true, then git checkout -- .claude/skills. See ${guide}.`
      : "Run: git config core.symlinks true, then git checkout -- .claude/skills",
  );
} else pass(`Skill links (${links.length})`);

if (windows) {
  // node_modules paths in this monorepo pass Windows' old 260-character limit.
  if (run("git", ["config", "--get", "core.longpaths"]) !== "true")
    fail("Git long paths", "Run: git config --global core.longpaths true");
  else pass("Git long paths");
}

if (!existsSync(join(root, "node_modules")))
  fail("Dependencies", "Not installed yet. Run: pnpm install");
else pass("Dependencies installed");

// Private, per-machine files. Only their presence is checked; they are never read.
for (const [file, use] of [
  ["apps/app/.env.local", "the app against a local or staging API (the demo needs none)"],
  ["apps/worker/.env.local", "the local API server"],
]) {
  if (existsSync(join(root, file))) pass(file);
  else note(`${file} not here`, `Needed only for ${use}. See ${guide}.`);
}

// Optional tools, each for one kind of work.
const optional = [
  ["java", ["-version"], "Java 21", "the Maestro app flows", "EclipseAdoptium.Temurin.21.JDK"],
  ["maestro", ["--version"], "Maestro", "the app flows in apps/app/.maestro", null],
  ["adb", ["version"], "Android platform tools", "the Android emulator", "Google.PlatformTools"],
  ["docker", ["--version"], "Docker", "the PostgreSQL contention drill (test:postgres)", null],
];
for (const [command, args, label, use, winget] of optional) {
  const output = run(command, args);
  if (output !== null) pass(output.split("\n")[0]);
  else
    note(
      `${label} not found`,
      `Needed only for ${use}.${windows && winget ? ` Install: winget install ${winget}.` : ""} See ${guide}.`,
    );
}

const marks = { ok: "ok  ", fail: "FIX ", note: "--  " };
for (const { level, name, detail } of results)
  console.log(`${marks[level]}${name}${detail ? `\n      ${detail}` : ""}`);
const failed = results.filter((result) => result.level === "fail").length;
console.log(
  failed === 0
    ? "\nReady: run pnpm check next."
    : `\n${failed} thing(s) to fix before pnpm check. Details in ${guide}.`,
);
process.exitCode = failed === 0 ? 0 : 1;
