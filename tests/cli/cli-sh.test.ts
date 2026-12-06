import { strict as assert } from "node:assert";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

function makeStubNpxDir() {
  const stubDir = mkdtempSync(path.join(os.tmpdir(), "cli-sh-test-"));
  const stubPath = path.join(stubDir, "npx");
  writeFileSync(
    stubPath,
    "#!/bin/sh\nprintf 'stub npx: %s\\n' \"$*\"\n",
    { mode: 0o755 },
  );
  return stubDir;
}

async function withHealthServer<T>(port: number, fn: () => T | Promise<T>) {
  const serverProcess = spawn(
    "python3",
    [
      "-c",
      [
        "import json",
        "import sys",
        "from http.server import BaseHTTPRequestHandler, HTTPServer",
        "port = int(sys.argv[1])",
        "class Handler(BaseHTTPRequestHandler):",
        "    def do_GET(self):",
        "        if self.path == '/health':",
        "            self.send_response(200)",
        "            self.send_header('Content-Type', 'application/json')",
        "            self.end_headers()",
        "            self.wfile.write(json.dumps({'status': 'ok'}).encode())",
        "        else:",
        "            self.send_response(404)",
        "            self.end_headers()",
        "    def log_message(self, format, *args):",
        "        return",
        "HTTPServer(('127.0.0.1', port), Handler).serve_forever()",
      ].join("\n"),
      String(port),
    ],
    { stdio: "ignore" },
  );

  await new Promise((resolve) => setTimeout(resolve, 500));

  try {
    return await fn();
  } finally {
    serverProcess.kill("SIGTERM");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

function testInvalidPortValidation() {
  const result = spawnSync("bash", ["cli.sh", "--port", "abc"], {
    cwd: repoRoot,
    encoding: "utf8",
    env: { ...process.env, OPENAI_API_KEY: "test-key" },
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /Invalid port: abc/);
}

async function testCustomPortStatusOutput() {
  const stubDir = makeStubNpxDir();
  const port = 47891;

  try {
    await withHealthServer(port, () => {
      const output = execFileSync("bash", ["cli.sh", "--port", String(port)], {
        cwd: repoRoot,
        encoding: "utf8",
        timeout: 10000,
        env: {
          ...process.env,
          OPENAI_API_KEY: "test-key",
          PATH: `${stubDir}:${process.env.PATH}`,
        },
      });

      assert.match(output, new RegExp(`Custom Port: localhost:${port} \\[override\\] healthy`));
      assert.match(output, new RegExp(`Found server at 127\\.0\\.0\\.1:${port}`));
      assert.match(output, new RegExp(`Connecting to http://127\\.0\\.0\\.1:${port}\.\.\.`));
      assert.match(output, /stub npx: -y -p opencode-ai opencode/);
    });
  } finally {
    rmSync(stubDir, { recursive: true, force: true });
  }
}

async function main() {
  testInvalidPortValidation();
  await testCustomPortStatusOutput();
  console.log("cli.sh port tests passed");
}

await main();
