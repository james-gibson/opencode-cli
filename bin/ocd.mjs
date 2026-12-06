#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const distEntry = resolve(__dirname, "../dist/src/cli.js");
const sourceEntry = resolve(__dirname, "../src/cli.ts");
const entry = existsSync(distEntry) ? distEntry : sourceEntry;

if (entry === distEntry) {
  const { status, signal } = spawnSync(
    process.execPath,
    [entry, ...process.argv.slice(2)],
    { stdio: "inherit", cwd: process.cwd(), env: process.env },
  );

  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(status ?? 1);
  }
}

// Resolve tsx relative to THIS package, not the caller's CWD
const require = createRequire(import.meta.url);
const tsxPath = require.resolve("tsx");

// Walk up from tsx's main entry to find its package root,
// then point at the ESM loader registration hook
const tsxDir = dirname(require.resolve("tsx/package.json"));
const tsxImport = resolve(tsxDir, "dist/esm/index.mjs");

const { status, signal } = spawnSync(
  process.execPath,
  ["--import", tsxImport, entry, ...process.argv.slice(2)],
  { stdio: "inherit", cwd: process.cwd(), env: process.env },
);

if (signal) {
  process.kill(process.pid, signal);
} else {
  process.exit(status ?? 1);
}
