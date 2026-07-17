#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);

const HELP = `lgtmx — lint, format, commit, push. Looks good to me.

Usage: lgtmx [path] [options]

Runs oxfmt (format) and oxlint --fix (lint) on the target directory,
then commits everything and pushes directly to main.

Options:
  -m, --message <msg>  Commit message (default: "lgtmx: lint & format")
  --no-commit          Lint and format only; skip git entirely
  --no-push            Commit but do not push
  --force              Commit and push even if lint errors remain
  -h, --help           Show this help
  -V, --version        Show version
`;

function parseArgs(argv) {
  const opts = {
    target: ".",
    message: "lgtmx: lint & format",
    commit: true,
    push: true,
    force: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "-h":
      case "--help":
        console.log(HELP);
        process.exit(0);
      case "-V":
      case "--version": {
        const pkg = JSON.parse(
          readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "package.json"), "utf8"),
        );
        console.log(pkg.version);
        process.exit(0);
      }
      case "-m":
      case "--message":
        opts.message = argv[++i];
        if (opts.message === undefined) fail("--message requires a value");
        break;
      case "--no-commit":
        opts.commit = false;
        break;
      case "--no-push":
        opts.push = false;
        break;
      case "--force":
        opts.force = true;
        break;
      default:
        if (arg.startsWith("-")) fail(`Unknown option: ${arg}\n\n${HELP}`);
        opts.target = arg;
    }
  }
  return opts;
}

function fail(msg) {
  console.error(`lgtmx: ${msg}`);
  process.exit(1);
}

function step(label) {
  console.log(`\n▶ ${label}`);
}

// oxlint and oxfmt ship their CLI as a JS shim that dispatches to the
// platform-native binary, so running them through the current node
// executable works on every OS without relying on PATH or .cmd shims.
function toolBin(pkgName) {
  const pkgJsonPath = require.resolve(`${pkgName}/package.json`);
  const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf8"));
  const rel = typeof pkg.bin === "string" ? pkg.bin : pkg.bin[pkgName];
  return join(dirname(pkgJsonPath), rel);
}

function run(cmd, args, cwd) {
  const res = spawnSync(cmd, args, { cwd, stdio: "inherit" });
  if (res.error) fail(`failed to run ${cmd}: ${res.error.message}`);
  return res.status ?? 1;
}

function git(args, cwd, { capture = false } = {}) {
  const res = spawnSync("git", args, {
    cwd,
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
  });
  if (res.error) fail(`failed to run git: ${res.error.message}`);
  return res;
}

const opts = parseArgs(process.argv.slice(2));
const target = resolve(process.cwd(), opts.target);

step(`Formatting with oxfmt (js/ts/jsx/tsx/css/html)`);
const fmtStatus = run(process.execPath, [toolBin("oxfmt"), target], target);
if (fmtStatus !== 0) fail("oxfmt failed; aborting before any git action.");

step(`Linting with oxlint --fix`);
// -D correctness: report correctness rules as errors (oxlint's default is
// warn, which exits 0 and would never block the commit).
const lintStatus = run(
  process.execPath,
  [toolBin("oxlint"), "--fix", "-D", "correctness", target],
  target,
);
if (lintStatus !== 0 && !opts.force) {
  fail(
    "lint errors remain after autofix; nothing was committed.\n" +
      "       Fix them (or rerun with --force to commit anyway).",
  );
}

if (!opts.commit) {
  console.log("\n✔ Lint & format done (--no-commit: skipping git).");
  process.exit(0);
}

step("Committing");
if (git(["rev-parse", "--is-inside-work-tree"], target, { capture: true }).status !== 0) {
  fail(`${target} is not inside a git repository.`);
}

git(["add", "-A"], target);
const staged = git(["diff", "--cached", "--quiet"], target, { capture: true });
if (staged.status === 0) {
  console.log("Nothing to commit — working tree already clean.");
  process.exit(0);
}
if (git(["commit", "-m", opts.message], target).status !== 0) {
  fail("git commit failed.");
}

if (!opts.push) {
  console.log("\n✔ Committed (--no-push: skipping push).");
  process.exit(0);
}

step("Pushing to main");
const remotes = git(["remote"], target, { capture: true }).stdout.trim().split("\n").filter(Boolean);
if (remotes.length === 0) {
  fail("committed, but there is no git remote to push to.");
}
const remote = remotes.includes("origin") ? "origin" : remotes[0];
if (git(["push", remote, "HEAD:main"], target).status !== 0) {
  fail(`git push ${remote} HEAD:main failed.`);
}

console.log("\n✔ LGTM — linted, formatted, committed, and pushed to main.");
