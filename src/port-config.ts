import { existsSync, readFileSync } from "node:fs";

type PortKind = "server" | "mcp" | "auxiliary";

interface PortConfigEntry {
  label: string;
  port: number;
  healthPath?: string;
  kind: PortKind;
  modes: string[];
  cliCandidate?: boolean;
}

interface RawPortConfig {
  defaultCliServerPort: number;
  remoteServerUrl: string;
  backlogBrowserStartPort: number;
  backlogBrowserPortCount: number;
  localProbeHosts: string[];
  statusProbeHost: string;
  statusDisplayHost: string;
  networkDiscoveryHosts: string[];
  ports: Record<string, PortConfigEntry>;
  cliDiscoveryOrder: string[];
  statusOrder: string[];
}

export interface NamedPortConfig extends PortConfigEntry {
  key: string;
}

export interface PortStatusEntry extends NamedPortConfig {
  url: string;
  reachable: boolean;
}

function resolvePortConfigPath(): URL {
  const candidates = [
    new URL("./port-config.json", import.meta.url),
    new URL("../../src/port-config.json", import.meta.url),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error("Unable to locate port-config.json");
}

const PORT_CONFIG_PATH = resolvePortConfigPath();
const PORT_CONFIG = JSON.parse(
  readFileSync(PORT_CONFIG_PATH, "utf8"),
) as RawPortConfig;

function getPortEntry(key: string): NamedPortConfig {
  const entry = PORT_CONFIG.ports[key];
  if (!entry) {
    throw new Error(`Missing port configuration for '${key}'`);
  }
  return { key, ...entry };
}

async function checkHealth(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(1500),
    });
    // If we get any response (even 401 Unauthorized), the server is reachable
    // The server just requires authentication
    return response.status < 500;
  } catch {
    return false;
  }
}

export const DEFAULT_CLI_SERVER_PORT = PORT_CONFIG.defaultCliServerPort;
export const REMOTE_SERVER_URL = PORT_CONFIG.remoteServerUrl;
export const BACKLOG_BROWSER_START_PORT = PORT_CONFIG.backlogBrowserStartPort;
export const BACKLOG_BROWSER_PORT_COUNT = PORT_CONFIG.backlogBrowserPortCount;
export const LOCAL_PROBE_HOSTS = [...PORT_CONFIG.localProbeHosts];
export const STATUS_PROBE_HOST = PORT_CONFIG.statusProbeHost;
export const STATUS_DISPLAY_HOST = PORT_CONFIG.statusDisplayHost;
export const NETWORK_DISCOVERY_HOSTS = [...PORT_CONFIG.networkDiscoveryHosts];

export const STAGING_PORT = getPortEntry("stagingServer").port;
export const DEV_PORT = getPortEntry("devServer").port;
export const STANDARD_MCP_PORT = getPortEntry("standardMcp").port;
export const SENSITIVE_MCP_PORT = getPortEntry("sensitiveMcp").port;
export const JOIN_SERVER_PORT = getPortEntry("joinServer").port;
export const CONTROL_MCP_PORT = getPortEntry("controlMcp").port;

export function getCliDiscoveryPorts(): NamedPortConfig[] {
  return PORT_CONFIG.cliDiscoveryOrder.map((key) => getPortEntry(key));
}

export function getStatusPorts(mode?: string): NamedPortConfig[] {
  const entries = PORT_CONFIG.statusOrder.map((key) => getPortEntry(key));
  if (!mode) {
    return entries;
  }
  return entries.filter((entry) => entry.modes.includes(mode));
}

export async function getLocalPortStatuses(
  host = STATUS_PROBE_HOST,
  mode?: string,
): Promise<PortStatusEntry[]> {
  const entries = getStatusPorts(mode);
  return Promise.all(
    entries.map(async (entry) => {
      const url = `http://${host}:${entry.port}${entry.healthPath ?? "/health"}`;
      const reachable = await checkHealth(url);
      return { ...entry, url, reachable };
    }),
  );
}
