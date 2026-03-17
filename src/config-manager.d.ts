export interface ProjectConfig {
    name: string;
    root: string;
    scripts: Record<string, string>;
}
export interface ServerConfig {
    name: string;
    type: "local" | "remote";
    url: string;
    port?: number;
    hostname?: string;
    enabled: boolean;
}
export interface SessionConfig {
    id: string;
    title: string;
    serverName: string;
    projectId?: string;
    createdAt: Date;
    metadata?: Record<string, unknown>;
}
export interface McpConfig {
    name: string;
    type: "local" | "remote";
    command?: string[];
    url?: string;
    enabled: boolean;
    projects: string[];
}
export interface ConfigSchema {
    version: string;
    projects: ProjectConfig[];
    servers: ServerConfig[];
    sessions: SessionConfig[];
    mcps: McpConfig[];
    defaults: {
        serverName: string;
        projectName: string;
    };
    metadata: {
        lastUpdated: Date;
        autoUpdate: boolean;
    };
}
export declare function initializeConfig(): ConfigSchema;
export declare function migrateConfig(config: ConfigSchema): ConfigSchema;
export declare function getConfig(): ConfigSchema;
export declare function updateConfig(updater: (config: ConfigSchema) => void): void;
export declare function addProject(project: ProjectConfig): void;
export declare function getProject(name: string): ProjectConfig | undefined;
export declare function addServer(server: ServerConfig): void;
export declare function getServer(name: string): ServerConfig | undefined;
export declare function addSession(session: SessionConfig): void;
export declare function getSessions(): SessionConfig[];
export declare function addMcp(mcp: McpConfig): void;
export declare function getMcps(): McpConfig[];
export declare function checkForUpdates(): Promise<{
    current: string;
    latest: string;
    updateAvailable: boolean;
}>;
export declare function selfUpdate(): Promise<void>;
export declare function registerBacklogTasks(): void;
export declare function runCLI(): void;
//# sourceMappingURL=config-manager.d.ts.map