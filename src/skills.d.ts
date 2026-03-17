/** A discovered npm script. */
export interface Skill {
    /** Namespaced identifier, e.g. `npm:test` */
    name: string;
    /** Raw key from package.json `scripts` */
    scriptKey: string;
    /** The shell command the script runs */
    command: string;
}
/** Tool definition shaped for OpenCode SDK tool registration. */
export interface ToolDefinition {
    name: string;
    description: string;
    parameters: {
        type: "object";
        properties: Record<string, unknown>;
        required?: string[];
    };
}
/** Output of a completed skill run. */
export interface SkillResult {
    exitCode: number;
    stdout: string;
    stderr: string;
    durationMs: number;
}
export interface ValidationResult {
    valid: boolean;
    errors: string[];
}
export declare function validateSkill(skill: unknown): ValidationResult;
export declare function validateSkills(skills: Skill[]): {
    valid: Skill[];
    invalid: Skill[];
};
export interface QuarantinedSkill {
    skill: Skill;
    reason: string;
    timestamp: number;
}
export interface QuarantineResult {
    valid: Skill[];
    quarantined: QuarantinedSkill[];
}
export declare function validateAndQuarantine(skills: Skill[]): QuarantineResult;
export declare function logQuarantine(quarantined: QuarantinedSkill[]): void;
/**
 * Read `<rootDir>/package.json` and return every entry in `scripts`
 * as a {@link Skill}. Returns an empty array when there is no
 * package.json or no `scripts` block.
 * Invalid skills are quarantined and logged.
 */
export declare function discoverSkills(rootDir: string): Skill[];
/**
 * Convert skills into OpenCode-compatible tool definitions so they
 * can be registered on a session via the client SDK.
 * Returns empty array on error.
 */
export declare function skillsAsToolDefinitions(skills: Skill[]): ToolDefinition[];
/**
 * Error result for skill execution failures.
 */
export interface SkillError {
    error: true;
    message: string;
    skill: string;
}
/**
 * Run an npm skill inside `rootDir`.
 * Supports cooperative cancellation via {@link AbortSignal}.
 * Returns SkillResult on success, SkillError on failure.
 */
export declare function runSkill(skill: Skill, rootDir: string, signal?: AbortSignal): Promise<SkillResult | SkillError>;
//# sourceMappingURL=skills.d.ts.map