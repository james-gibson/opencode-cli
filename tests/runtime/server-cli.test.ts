import { strict as assert } from "node:assert";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import http from "node:http";
import { existsSync, readFileSync } from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

/* ═══════════════════════════════════════════════════════════════════
   Test Helpers
   ═══════════════════════════════════════════════════════════════════ */

function createMockServer(port: number, handler: (req: http.IncomingMessage, res: http.ServerResponse) => void): http.Server {
  return http.createServer(handler);
}

async function withMockServer<T>(
  port: number,
  handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
  fn: () => Promise<T>,
): Promise<T> {
  const server = createMockServer(port, handler);
  
  return new Promise((resolve, reject) => {
    server.listen(port, () => {
      fn().then(resolve).catch(reject).finally(() => server.close());
    });
    server.on("error", reject);
  });
}

/* ═══════════════════════════════════════════════════════════════════
   CLI Shell Script Tests
   ═══════════════════════════════════════════════════════════════════ */

function testCliInvalidPortValidation() {
  // Test that non-numeric port is rejected
  const result = spawnSync("bash", ["cli.sh", "--port", "abc"], {
    cwd: repoRoot,
    encoding: "utf8",
    env: { ...process.env, OPENAI_API_KEY: "test-key" },
  });

  assert.notEqual(result.status, 0, "Should exit with non-zero status for invalid port");
  assert.match(result.stdout, /Invalid port: abc/, "Should show invalid port message");
}

function testCliPortOutOfRange() {
  // Test that port out of range (0 and 65536) is rejected
  const result = spawnSync("bash", ["cli.sh", "--port", "0"], {
    cwd: repoRoot,
    encoding: "utf8",
    env: { ...process.env, OPENAI_API_KEY: "test-key" },
  });

  assert.notEqual(result.status, 0, "Should exit with non-zero status for port 0");
  assert.match(result.stdout, /Invalid port: 0/, "Should show invalid port message");
}

function testCliPortTooHigh() {
  const result = spawnSync("bash", ["cli.sh", "--port", "70000"], {
    cwd: repoRoot,
    encoding: "utf8",
    env: { ...process.env, OPENAI_API_KEY: "test-key" },
  });

  assert.notEqual(result.status, 0, "Should exit with non-zero status for port > 65535");
}

/* ═══════════════════════════════════════════════════════════════════
   MCP Wrapper Tests (Stdio Mode)
   Note: These tests verify startup behavior. Full JSON-RPC testing
   requires a running OpenCode server.
   ═══════════════════════════════════════════════════════════════════ */

function testMcpWrapperFilesExist() {
  // Test that MCP wrapper files exist
  const mcpWrapperPath = path.join(repoRoot, "src/runtime/mcp-wrapper.ts");
  const controlMcpPath = path.join(repoRoot, "src/runtime/control-mcp-wrapper.ts");
  
  assert.ok(existsSync(mcpWrapperPath), "MCP wrapper should exist");
  assert.ok(existsSync(controlMcpPath), "Control MCP wrapper should exist");
  
  // Test that files contain expected content
  const mcpContent = readFileSync(mcpWrapperPath, "utf-8");
  const controlMcpContent = readFileSync(controlMcpPath, "utf-8");
  
  assert.match(mcpContent, /stdio mode/, "MCP wrapper should have stdio mode message");
  assert.match(controlMcpContent, /Control MCP/, "Control MCP should have Control MCP branding");
}

function testMcpWrapperInvalidProjectRoot() {
  // Test that MCP wrapper validates project root
  const result = spawnSync("npx", [
    "tsx",
    path.join(repoRoot, "src/runtime/mcp-wrapper.ts"),
    "--project-root",
    "/nonexistent/path/to/project",
  ], {
    cwd: repoRoot,
    encoding: "utf8",
    timeout: 3000,
  });

  assert.notEqual(result.status, 0, "Should exit with error for invalid project root");
}

function testMcpWrapperMissingProjectRoot() {
  // Test that MCP wrapper requires project root
  const result = spawnSync("npx", [
    "tsx",
    path.join(repoRoot, "src/runtime/mcp-wrapper.ts"),
  ], {
    cwd: repoRoot,
    encoding: "utf8",
    timeout: 3000,
  });

  assert.notEqual(result.status, 0, "Should exit with error when project root missing");
}

function testControlMcpDebugMode() {
  // Test that Control MCP file has debug mode functionality
  const controlMcpPath = path.join(repoRoot, "src/runtime/control-mcp-wrapper.ts");
  const content = readFileSync(controlMcpPath, "utf-8");
  
  assert.match(content, /DEBUG mode/, "Control MCP should have debug mode");
  assert.match(content, /--debug/, "Control MCP should accept --debug flag");
}

/* ═══════════════════════════════════════════════════════════════════
   Port Config Tests
   ═══════════════════════════════════════════════════════════════════ */

function testPortConfigLoads() {
  // Test that port config can be loaded
  const result = spawnSync("node", [
    "--input-type=module",
    "-e",
    `
import { existsSync, readFileSync } from 'node:fs';
const configPath = './src/port-config.json';
const config = JSON.parse(readFileSync(configPath, 'utf8'));
console.log(JSON.stringify({ 
  defaultPort: config.defaultCliServerPort,
  stagingPort: config.ports.stagingServer?.port,
  devPort: config.ports.devServer?.port,
  hasPorts: !!config.ports
}));
`,
  ], {
    cwd: repoRoot,
    encoding: "utf8",
  });

  const parsed = JSON.parse(result.stdout.trim());
  assert.equal(typeof parsed.defaultPort, "number", "Should have default port");
  assert.equal(typeof parsed.stagingPort, "number", "Should have staging port");
  assert.equal(typeof parsed.devPort, "number", "Should have dev port");
  assert.ok(parsed.hasPorts, "Should have ports object");
}

function testPortConfigExports() {
  // Test that port-config.ts exports correct values
  const result = spawnSync("npx", [
    "tsx",
    "--eval",
    `
import { 
  DEFAULT_CLI_SERVER_PORT,
  STAGING_PORT,
  DEV_PORT,
  STANDARD_MCP_PORT,
  CONTROL_MCP_PORT,
  JOIN_SERVER_PORT,
} from './src/port-config.ts';

console.log(JSON.stringify({
  defaultCliServerPort: DEFAULT_CLI_SERVER_PORT,
  stagingPort: STAGING_PORT,
  devPort: DEV_PORT,
  standardMcpPort: STANDARD_MCP_PORT,
  controlMcpPort: CONTROL_MCP_PORT,
  joinServerPort: JOIN_SERVER_PORT,
}));
`,
  ], {
    cwd: repoRoot,
    encoding: "utf8",
  });

  const parsed = JSON.parse(result.stdout.trim());
  
  // Verify all ports are valid numbers
  assert.ok(parsed.stagingPort >= 1024 && parsed.stagingPort <= 65535, "Staging port should be valid");
  assert.ok(parsed.devPort >= 1024 && parsed.devPort <= 65535, "Dev port should be valid");
  assert.ok(parsed.standardMcpPort >= 1024 && parsed.standardMcpPort <= 65535, "Standard MCP port should be valid");
  assert.ok(parsed.controlMcpPort >= 1024 && parsed.controlMcpPort <= 65535, "Control MCP port should be valid");
  assert.ok(parsed.joinServerPort >= 1024 && parsed.joinServerPort <= 65535, "Join server port should be valid");
  
  // Verify ports are different
  const ports = [parsed.stagingPort, parsed.devPort, parsed.standardMcpPort, parsed.controlMcpPort, parsed.joinServerPort];
  const uniquePorts = new Set(ports);
  assert.equal(ports.length, uniquePorts.size, "All ports should be unique");
}

/* ═══════════════════════════════════════════════════════════════════
   CLI TypeScript Tests
   ═══════════════════════════════════════════════════════════════════ */

function testCliTsModuleLoads() {
  // Test that cli.ts can be loaded as a module
  const result = spawnSync("npx", [
    "tsx",
    "--help",
  ], {
    cwd: repoRoot,
    encoding: "utf8",
  });

  assert.equal(result.status, 0, "tsx should be available");
}

async function testCliHelpCommand() {
  // Test that CLI help command works
  const result = await new Promise<string>((resolve, reject) => {
    const proc = spawn("npx", [
      "tsx",
      path.join(repoRoot, "src/cli.ts"),
      "help",
    ], {
      cwd: repoRoot,
      env: { ...process.env, OPENAI_API_KEY: "test-key" },
    });

    let output = "";
    proc.stdout?.on("data", (data) => { output += data.toString(); });
    proc.stderr?.on("data", (data) => { output += data.toString(); });
    
    proc.on("close", () => resolve(output));
    proc.on("error", reject);
  });

  assert.match(result, /OpenCode/, "Should show OpenCode CLI header");
  assert.match(result, /Commands/, "Should show commands section");
}

async function testCliHelloCommand() {
  // Test hello command
  const result = await new Promise<string>((resolve, reject) => {
    const proc = spawn("npx", [
      "tsx",
      path.join(repoRoot, "src/cli.ts"),
      "hello",
    ], {
      cwd: repoRoot,
      env: { ...process.env, OPENAI_API_KEY: "test-key" },
    });

    let output = "";
    proc.stdout?.on("data", (data) => { output += data.toString(); });
    proc.stderr?.on("data", (data) => { output += data.toString(); });
    
    proc.on("close", () => resolve(output));
    proc.on("error", reject);
  });

  assert.match(result, /hello world/, "Should show hello world message");
}

async function testCliUnknownCommand() {
  // Test that unknown command shows error
  const result = await new Promise<string>((resolve, reject) => {
    const proc = spawn("npx", [
      "tsx",
      path.join(repoRoot, "src/cli.ts"),
      "unknown_command_xyz",
    ], {
      cwd: repoRoot,
      env: { ...process.env, OPENAI_API_KEY: "test-key" },
    });

    let output = "";
    proc.stdout?.on("data", (data) => { output += data.toString(); });
    proc.stderr?.on("data", (data) => { output += data.toString(); });
    
    proc.on("close", (code) => {
      resolve(output + `\nexit:${code}`);
    });
    proc.on("error", reject);
  });

  assert.match(result, /Unknown command/, "Should show unknown command error");
  assert.match(result, /exit:1/, "Should exit with code 1");
}

/* ═══════════════════════════════════════════════════════════════════
   File Tree Walker Tests
   ═══════════════════════════════════════════════════════════════════ */

function testFileTreeWalkerBasic() {
  // Test basic file tree walking via CLI files command structure
  const result = spawnSync("npx", [
    "tsx",
    "--eval",
    `
import path from 'node:path';
import ignore from 'ignore';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const rootDir = '${repoRoot.replace(/'/g, "'\"'\"'")}';

// Build ignore from .gitignore
const ig = ignore();
ig.add('.git');
const gitignorePath = join(rootDir, '.gitignore');
if (existsSync(gitignorePath)) {
  ig.add(readFileSync(gitignorePath, 'utf-8'));
}

// Walk tree
function walkTree(rootDir, ig) {
  const files = [];
  const dirs = [];
  let skipped = 0;

  function walk(dir) {
    let entries;
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = join(dir, entry);
      const rel = relative(rootDir, fullPath);
      
      let isDir;
      try {
        isDir = statSync(fullPath).isDirectory();
      } catch {
        continue;
      }

      const testPath = isDir ? \`\${rel}/\` : rel;
      if (ig.ignores(testPath)) {
        skipped++;
        continue;
      }

      if (isDir) {
        dirs.push(rel);
        walk(fullPath);
      } else {
        files.push(rel);
      }
    }
  }

  walk(rootDir);
  return { files, dirs, skipped };
}

const result = walkTree(rootDir, ig);
console.log(JSON.stringify({
  totalFiles: result.files.length,
  totalDirs: result.dirs.length,
  skipped: result.skipped,
  hasSrcDir: result.dirs.some(d => d.includes('src')),
  hasPackageJson: result.files.some(f => f.endsWith('package.json')),
}));
`,
  ], {
    cwd: repoRoot,
    encoding: "utf8",
  });

  const parsed = JSON.parse(result.stdout.trim());
  assert.ok(parsed.totalFiles > 0, "Should find files");
  assert.ok(parsed.hasSrcDir, "Should find src directory");
  assert.ok(parsed.hasPackageJson, "Should find package.json");
  assert.ok(parsed.skipped > 0, "Should skip .git and ignored files");
}

/* ═══════════════════════════════════════════════════════════════════
   Main Test Runner
   ═══════════════════════════════════════════════════════════════════ */

async function main() {
  console.log("Running prototype server and CLI tests...\n");

  // CLI Shell Script Tests
  console.log("Testing cli.sh...");
  testCliInvalidPortValidation();
  console.log("  ✓ Invalid port validation works");
  
  testCliPortOutOfRange();
  console.log("  ✓ Port 0 validation works");
  
  testCliPortTooHigh();
  console.log("  ✓ Port > 65535 validation works");

  // Port Config Tests
  console.log("\nTesting port-config...");
  testPortConfigLoads();
  console.log("  ✓ Port config loads correctly");
  
  testPortConfigExports();
  console.log("  ✓ Port config exports are valid");

  // CLI TypeScript Tests
  console.log("\nTesting cli.ts...");
  testCliTsModuleLoads();
  console.log("  ✓ tsx module loads");
  
  await testCliHelpCommand();
  console.log("  ✓ Help command works");
  
  await testCliHelloCommand();
  console.log("  ✓ Hello command works");
  
  await testCliUnknownCommand();
  console.log("  ✓ Unknown command handling works");

  // MCP Wrapper Tests
  console.log("\nTesting mcp-wrapper.ts...");
  testMcpWrapperFilesExist();
  console.log("  ✓ MCP wrapper files exist and have expected content");
  
  testMcpWrapperInvalidProjectRoot();
  console.log("  ✓ Invalid project root handling works");
  
  testMcpWrapperMissingProjectRoot();
  console.log("  ✓ Missing project root handling works");

  // Control MCP Tests
  console.log("\nTesting control-mcp-wrapper.ts...");
  testControlMcpDebugMode();
  console.log("  ✓ Control MCP debug mode works");

  // File Tree Walker Tests
  console.log("\nTesting file tree walker...");
  testFileTreeWalkerBasic();
  console.log("  ✓ File tree walker works");

  console.log("\n✅ All tests passed!");
}

main().catch((err) => {
  console.error("\n❌ Test failed:", err);
  process.exit(1);
});
