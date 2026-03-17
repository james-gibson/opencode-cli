import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
export function validateSkill(skill) {
    const errors = [];
    if (!skill || typeof skill !== "object") {
        return { valid: false, errors: ["Skill must be an object"] };
    }
    const s = skill;
    if (typeof s.name !== "string" || s.name.length === 0) {
        errors.push("Skill must have a non-empty name");
    }
    if (typeof s.scriptKey !== "string" || s.scriptKey.length === 0) {
        errors.push("Skill must have a non-empty scriptKey");
    }
    if (typeof s.command !== "string" || s.command.length === 0) {
        errors.push("Skill must have a non-empty command");
    }
    return { valid: errors.length === 0, errors };
}
export function validateSkills(skills) {
    const valid = [];
    const invalid = [];
    for (const skill of skills) {
        if (validateSkill(skill).valid) {
            valid.push(skill);
        }
        else {
            invalid.push(skill);
        }
    }
    return { valid, invalid };
}
export function validateAndQuarantine(skills) {
    const valid = [];
    const quarantined = [];
    const now = Date.now();
    for (const skill of skills) {
        const result = validateSkill(skill);
        if (result.valid) {
            valid.push(skill);
        }
        else {
            quarantined.push({
                skill,
                reason: result.errors.join("; "),
                timestamp: now,
            });
        }
    }
    return { valid, quarantined };
}
export function logQuarantine(quarantined) {
    for (const q of quarantined) {
        console.error(`[Skill Quarantine] Rejected "${q.skill.name}": ${q.reason}`);
    }
}
/* ── Discovery ─────────────────────────────────────────────── */
/**
 * Read `<rootDir>/package.json` and return every entry in `scripts`
 * as a {@link Skill}. Returns an empty array when there is no
 * package.json or no `scripts` block.
 * Invalid skills are quarantined and logged.
 */
export function discoverSkills(rootDir) {
    const pkgPath = join(rootDir, "package.json");
    if (!existsSync(pkgPath))
        return [];
    try {
        const data = readFileSync(pkgPath, "utf-8");
        const pkg = JSON.parse(data);
        const scripts = pkg.scripts;
        if (!scripts || typeof scripts !== "object")
            return [];
        const rawSkills = Object.entries(scripts).map(([key, cmd]) => ({
            name: `npm:${key}`,
            scriptKey: key,
            command: String(cmd),
        }));
        const { valid, quarantined } = validateAndQuarantine(rawSkills);
        if (quarantined.length > 0) {
            logQuarantine(quarantined);
        }
        return valid;
    }
    catch (e) {
        console.error(`[discoverSkills] Error:`, e instanceof Error ? e.message : String(e));
        return [];
    }
}
/* ── Tool-definition conversion ────────────────────────────── */
/**
 * Convert skills into OpenCode-compatible tool definitions so they
 * can be registered on a session via the client SDK.
 * Returns empty array on error.
 */
export function skillsAsToolDefinitions(skills) {
    try {
        return skills.map((s) => ({
            // Tool names must be identifier-safe
            name: s.name.replace(/[^a-zA-Z0-9_-]/g, "_"),
            description: `Run npm script "${s.scriptKey}": ${s.command}`,
            parameters: {
                type: "object",
                properties: {
                    args: {
                        type: "string",
                        description: "Optional extra CLI arguments appended after `--`",
                    },
                },
            },
        }));
    }
    catch {
        return [];
    }
}
/**
 * Run an npm skill inside `rootDir`.
 * Supports cooperative cancellation via {@link AbortSignal}.
 * Returns SkillResult on success, SkillError on failure.
 */
export function runSkill(skill, rootDir, signal) {
    return new Promise((resolve) => {
        const t0 = performance.now();
        try {
            const child = spawn("npm", ["run", "--silent", skill.scriptKey], {
                cwd: rootDir,
                shell: true,
                stdio: ["ignore", "pipe", "pipe"],
                env: { ...process.env, FORCE_COLOR: "0" },
            });
            // Wire up abort → SIGTERM
            if (signal) {
                const onAbort = () => child.kill("SIGTERM");
                signal.addEventListener("abort", onAbort, { once: true });
                child.on("close", () => signal.removeEventListener("abort", onAbort));
            }
            let stdout = "";
            let stderr = "";
            child.stdout.on("data", (chunk) => {
                stdout += chunk.toString();
            });
            child.stderr.on("data", (chunk) => {
                stderr += chunk.toString();
            });
            child.on("error", (err) => {
                resolve({
                    error: true,
                    message: err.message,
                    skill: skill.name,
                });
            });
            child.on("close", (code) => {
                resolve({
                    exitCode: code ?? 1,
                    stdout: stdout.trimEnd(),
                    stderr: stderr.trimEnd(),
                    durationMs: Math.round(performance.now() - t0),
                });
            });
        }
        catch (err) {
            resolve({
                error: true,
                message: err instanceof Error ? err.message : String(err),
                skill: skill.name,
            });
        }
    });
}
//# sourceMappingURL=skills.js.map