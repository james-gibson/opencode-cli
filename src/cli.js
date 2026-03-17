import { createOpencodeClient, OpencodeClient } from "@opencode-ai/sdk";
import ignore, {} from "ignore";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { chdir, cwd, pid } from "node:process";
import { createInterface } from "node:readline";
import { discoverSkills, runSkill, skillsAsToolDefinitions, } from "./skills.js";
/* ═══════════════════════════════════════════════════════════════
   Configuration — every instance gets a unique ID so multiple
   copies can run concurrently without collisions.
   ═══════════════════════════════════════════════════════════ */
const ROOT_DIR = cwd();
const BASE_URL = process.env.OPENCODE_URL ??
    process.argv.find((a) => a.startsWith("--url="))?.split("=")[1] ??
    "http://192.168.1.30:7000";
const INSTANCE_ID = `ocd_${pid}_${randomUUID().slice(0, 8)}`;
/* ═══════════════════════════════════════════════════════════════
Local Server Management
══════════════════════════════════════════════════════════════ */
async function checkRemoteServerActive(client) {
    try {
        await client.session.list();
        return true;
    }
    catch {
        return false;
    }
}
import { createOpencode } from "@opencode-ai/sdk";
let localServer = null;
/**
 * Boot an OpenCode server rooted at `rootDir`.
 *
 * `createOpencode()` starts a server *and* returns a wired client,
 * so we get both in one call. <kcite ref="1"/>
 *
 * The SDK picks a free port automatically — safe for multiple
 * concurrent instances. <kcite ref="2"/>
 */
function getFolderName(path) {
    return path.split(/[\\/]/).filter(Boolean).pop() || "";
}
function getHostFromBaseUrl(url) {
    try {
        const { hostname } = new URL(url);
        return hostname;
    }
    catch {
        return "local";
    }
}
async function launchServer(rootDir) {
    // createOpencode respects cwd for project root resolution <kcite ref="3"/>
    const originalCwd = cwd();
    // Add opencode binary path to environment PATH to resolve spawn ENOENT
    const opencodeBinPath = "/Users/james/.npm/_npx/e2094862b59aac7b/node_modules/.bin";
    if (process.env.PATH && !process.env.PATH.includes(opencodeBinPath)) {
        process.env.PATH = `${opencodeBinPath}:${process.env.PATH}`;
    }
    try {
        // Temporarily switch cwd so the server anchors to rootDir
        chdir(rootDir);
        const instance = (await createOpencode()) ??
            activeClient; // Enable mDNS service discovery
        // The instance exposes the URL it bound to
        const url = instance?.url ??
            instance?.baseUrl ??
            instance?.server?.url ??
            "unknown";
        // Create DNS name <folderName>.<host>
        const folderName = getFolderName(rootDir);
        const host = "local"; // Use localhost for local server URL
        const dnsName = `${folderName}.${host}`;
        return {
            client: instance.client,
            url: dnsName,
            shutdown: async () => { },
        };
    }
    finally {
        chdir(originalCwd);
    }
}
/* ═══════════════════════════════════════════════════════════════
   File Tree Walker (gitignore-aware)
   ═══════════════════════════════════════════════════════════ */
/** The currently active client — starts as the remote, can be swapped to local. */
let activeClient = null;
/**
 * Cheap deterministic hash — not crypto-grade, just enough to detect
 * when the file list has changed between invocations.
 */
function simpleHash(input) {
    let h = 0;
    for (let i = 0; i < input.length; i++) {
        h = ((h << 5) - h + input.charCodeAt(i)) | 0;
    }
    return (h >>> 0).toString(36);
}
function buildIgnore(rootDir) {
    const ig = ignore();
    // Always ignore .git itself
    ig.add(".git");
    const gitignorePath = join(rootDir, ".gitignore");
    if (existsSync(gitignorePath)) {
        ig.add(readFileSync(gitignorePath, "utf-8"));
    }
    return ig;
}
/* ═══════════════════════════════════════════════════════════════
   File Tree Walker (gitignore-aware)
   ═══════════════════════════════════════════════════════════════ */
function walkTree(rootDir, ig) {
    const files = [];
    const dirs = [];
    const errors = [];
    let skipped = 0;
    function walk(dir) {
        let entries;
        try {
            entries = readdirSync(dir);
        }
        catch (err) {
            errors.push(`readdir failed: ${dir} — ${err.message}`);
            return;
        }
        for (const entry of entries) {
            const fullPath = join(dir, entry);
            const rel = relative(rootDir, fullPath);
            let isDir;
            try {
                isDir = statSync(fullPath).isDirectory();
            }
            catch (err) {
                errors.push(`stat failed: ${fullPath} — ${err.message}`);
                continue;
            }
            // ignore expects forward slashes and a trailing / for directories
            const testPath = isDir ? `${rel}/` : rel;
            if (ig.ignores(testPath)) {
                skipped++;
                continue;
            }
            if (isDir) {
                dirs.push(rel);
                // Layer in nested .gitignore rules
                const nestedIgnore = join(fullPath, ".gitignore");
                if (existsSync(nestedIgnore)) {
                    ig.add(readFileSync(nestedIgnore, "utf-8")
                        .split("\n")
                        .map((line) => {
                        const trimmed = line.trim();
                        if (!trimmed || trimmed.startsWith("#"))
                            return line;
                        if (trimmed.startsWith("!"))
                            return `!${rel}/${trimmed.slice(1)}`;
                        return `${rel}/${trimmed}`;
                    })
                        .join("\n"));
                }
                walk(fullPath);
            }
            else {
                files.push(rel);
            }
        }
    }
    walk(rootDir);
    return { files, dirs, skipped, errors };
}
/* ═══════════════════════════════════════════════════════════════
   SDK Client — connects to an already-running OpenCode server.
   ═══════════════════════════════════════════════════════════ */
const client = createOpencodeClient({ baseUrl: BASE_URL });
activeClient = client;
/* ═══════════════════════════════════════════════════════════════
   Skill & Tool Discovery — wrapped in try-catch for stability
   ═══════════════════════════════════════════════════════════ */
let skills = [];
let toolDefs = [];
try {
    skills = discoverSkills(ROOT_DIR);
    toolDefs = skillsAsToolDefinitions(skills);
}
catch (e) {
    console.error("[CLI] Failed to load skills:", e instanceof Error ? e.message : String(e));
}
/* ═══════════════════════════════════════════════════════════════
   Formatting Helpers
   ═══════════════════════════════════════════════════════════ */
const fmt = {
    log: console.log,
    err: console.error,
    json: (v) => console.log(JSON.stringify(v, null, 2)),
    ok: (msg) => console.log(`  ✓ ${msg}`),
    fail: (msg) => console.error(`  ✗ ${msg}`),
    header: (title) => console.log(`\n── ${title} ${"─".repeat(Math.max(0, 52 - title.length))}\n`),
};
const commands = {
    /* ── status ──────────────────────────────────────────────── */
    status: {
        desc: "Show instance info & check server connectivity",
        async fn() {
            fmt.header("Status");
            fmt.log(`  instance : ${INSTANCE_ID}`);
            fmt.log(`  root     : ${ROOT_DIR}`);
            fmt.log(`  server   : ${BASE_URL}`);
            fmt.log(`  skills   : ${skills.length}`);
            fmt.log("");
            if (!activeClient) {
                fmt.fail("No active client available.");
                return;
            }
            try {
                await activeClient.find.files({
                    query: "*",
                });
                fmt.ok("Server reachable");
            }
            catch (e) {
                const errMsg = e instanceof Error ? e.message : String(e);
                fmt.fail(`Server unreachable — ${errMsg}`);
            }
        },
    },
    /* ── files ───────────────────────────────────────────────── */
    files: {
        desc: "Find files under the project root via the SDK",
        usage: "[--type=file|directory] [--limit=N]",
        async fn(args) {
            if (!activeClient) {
                fmt.fail("No active client available");
                return;
            }
            const limitArg = Number(args.find((a) => a.startsWith("--limit="))?.split("=")[1]);
            const start = performance.now();
            const result = await activeClient.find.files({ query: "*" });
            const elapsed = Math.round(performance.now() - start);
            if (result.error) {
                fmt.fail(`Find files failed: ${result.error}`);
                return;
            }
            const data = result.data;
            if (!data) {
                fmt.fail("No data received from find files.");
                return;
            }
            fmt.header("Project Files");
            if (Array.isArray(data)) {
                for (const f of data) {
                    fmt.log(`  ${f}`);
                }
                fmt.log(`\n  ${data.length} file(s) found.`);
            }
            else {
                for (const d of data.dirs ?? []) {
                    fmt.log(`  📁 ${d}/`);
                }
                for (const f of data.files ?? []) {
                    fmt.log(`  ${f}`);
                }
                fmt.log(`\n  ${data.files.length} file(s), ${data.dirs.length} dir(s)`);
            }
        },
    },
    /* ── create-session ──────────────────────────────────────── */
    "create-session": {
        desc: "Create a session and register npm skills as tools",
        async fn() {
            try {
                const payload = {};
                if (toolDefs.length > 0) {
                    payload.tools = toolDefs;
                }
                const res = await client.session.create(payload);
                fmt.ok("Session created");
                fmt.json(res);
                if (toolDefs.length > 0) {
                    fmt.ok(`${toolDefs.length} npm skill(s) registered as tools`);
                }
            }
            catch (e) {
                fmt.fail(e.message);
            }
        },
    },
    /* ── hello ───────────────────────────────────────────────── */
    hello: {
        desc: "Say hello",
        fn() {
            console.log("hello world");
        },
    },
    /* ── help ────────────────────────────────────────────────── */
    help: {
        desc: "Show this help text",
        fn() {
            fmt.log(`\nOpenCode Debug CLI  [${INSTANCE_ID}]\n`);
            fmt.log("Commands:\n");
            const pad = Math.max(...Object.entries(commands).map(([k, c]) => k.length + (c.usage ? c.usage.length + 1 : 0)));
            for (const [name, cmd] of Object.entries(commands)) {
                const full = cmd.usage ? `${name} ${cmd.usage}` : name;
                fmt.log(`  ${full.padEnd(pad + 4)} ${cmd.desc}`);
            }
            fmt.log(`\nEnvironment:\n  OPENCODE_URL   Server URL (default http://localhost:4096)\n`);
        },
    },
};
/* ═══════════════════════════════════════════════════════════════
   Interactive REPL
   ═══════════════════════════════════════════════════════════ */
async function repl() {
    fmt.log(`Type "help" for commands, "exit" to quit.\n`);
    const rl = createInterface({
        input: process.stdin,
        output: process.stdout,
        prompt: "ocd> ",
    });
    rl.prompt();
    rl.on("line", async (line) => {
        const [cmd, ...args] = line.trim().split(/\s+/).filter(Boolean);
        if (!cmd) {
            rl.prompt();
            return;
        }
        if (["exit", "quit", ".exit"].includes(cmd)) {
            rl.close();
            return;
        }
        const handler = commands[cmd];
        if (!handler) {
            fmt.fail(`Unknown command: ${cmd}`);
        }
        else {
            try {
                await handler.fn(args);
            }
            catch (e) {
                fmt.fail(e.message);
            }
        }
        fmt.log("");
        rl.prompt();
    });
    rl.on("close", () => {
        fmt.log("\nBye!");
        process.exit(0);
    });
}
/* ═══════════════════════════════════════════════════════════════
   Entrypoint
   ═══════════════════════════════════════════════════════════ */
async function main() {
    // Strip --url= from the arg list before command parsing
    const args = process.argv.slice(2).filter((a) => !a.startsWith("--url="));
    const [cmd, ...rest] = args;
    const showBanner = !cmd || cmd === "repl";
    if (showBanner) {
        fmt.log(`OpenCode Debug CLI  ${INSTANCE_ID}`);
        fmt.log(`  root     ${ROOT_DIR}`);
        fmt.log(`  server   ${BASE_URL}`);
        if (skills.length > 0) {
            fmt.log(`  skills   ${skills.length} npm script(s) loaded`);
        }
        fmt.log("");
    }
    if (!cmd || cmd === "repl") {
        await repl();
    }
    else if (commands[cmd]) {
        await commands[cmd].fn(rest);
    }
    else {
        fmt.fail(`Unknown command: ${cmd}`);
        commands.help?.fn?.([]) ?? console.log("Run without arguments for help");
        process.exit(1);
    }
}
await main();
//# sourceMappingURL=cli.js.map