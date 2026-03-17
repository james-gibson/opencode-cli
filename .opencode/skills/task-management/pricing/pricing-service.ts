import fs from 'fs';
import path from 'path';
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';

const CACHE_DIR = path.join(process.cwd(), '.tmp', 'pricing-cache');
const HTML_CACHE_PATH = path.join(CACHE_DIR, 'pricing.html');
const META_CACHE_PATH = path.join(CACHE_DIR, 'meta.json');
const PRICING_URL = 'https://developers.openai.com/api/docs/pricing';
const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const HEADING_SELECTOR = '#text-tokens';

export type ContextKind = 'short' | 'long';

interface ContextMetrics {
  input?: number | null;
  cachedInput?: number | null;
  output?: number | null;
}

interface TierRow {
  short: ContextMetrics;
  long: ContextMetrics;
}

export interface SpotModel {
  model: string;
  tier: string;
  contexts: {
    short: ContextMetrics;
    long: ContextMetrics;
  };
  note: string;
}

export interface PricingSnapshot {
  url: string;
  fetchedAt: string;
  cacheAgeMs: number;
  usedCache: boolean;
  models: SpotModel[];
}

export interface SelfHostConfig {
  gpuHourlyRate: number;
  utilization: number;
  storageMonthly: number;
  bandwidthMonthly: number;
  hoursPerMonth?: number;
}

export interface ScenarioConfig {
  id: string;
  label: string;
  description: string;
  requestsPerDay: number;
  tokensPerRequest: number;
  context: ContextKind;
  tokensRange?: [number, number];
}

export interface ScenarioOverrides {
  tokensPerRequest?: number;
  requestsPerDay?: number;
}

export interface ScenarioResult {
  scenario: ScenarioConfig;
  model: string;
  tier: string;
  costPerMillionTokens: number;
  monthlyTokens: number;
  monthlyCloudCost: number;
  selfHostCost: number;
  cloudVsSelfHostRatio: number;
  notes: string;
}

const DEFAULT_SCENARIOS: Record<string, ScenarioConfig> = {
  nano: {
    id: 'nano',
    label: 'Nano (tiny responses)',
    description: '10–50 token yes/no responses, high throughput',
    requestsPerDay: 20000,
    tokensPerRequest: 25,
    context: 'short',
    tokensRange: [10, 50],
  },
  large: {
    id: 'large',
    label: 'Large (web component responses)',
    description: '1k–3k token large component outputs with long context',
    requestsPerDay: 400,
    tokensPerRequest: 2500,
    context: 'long',
    tokensRange: [1000, 3000],
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced batch',
    description: 'Mixed workload (5k medium requests) for batching/auto-schedules',
    requestsPerDay: 5000,
    tokensPerRequest: 1500,
    context: 'long',
    tokensRange: [800, 2000],
  },
};

const DEFAULT_SELF_HOST: SelfHostConfig = {
  gpuHourlyRate: 3.5,
  utilization: 0.7,
  storageMonthly: 20,
  bandwidthMonthly: 100,
  hoursPerMonth: 24 * 30,
};

const SPOT_TIERS = ['flex', 'batch'];

function numberFromCell(text: string): number | null {
  const sanitized = text.replace(/[^0-9.]/g, '');
  if (!sanitized) return null;
  const parsed = Number.parseFloat(sanitized);
  return Number.isFinite(parsed) ? parsed : null;
}

function ensureCacheDir(): void {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

async function downloadPricing(): Promise<string> {
  const response = await fetch(PRICING_URL);
  if (!response.ok) {
    throw new Error(`Pricing fetch failed (${response.status} ${response.statusText})`);
  }
  const html = await response.text();
  ensureCacheDir();
  fs.writeFileSync(HTML_CACHE_PATH, html);
  fs.writeFileSync(
    META_CACHE_PATH,
    JSON.stringify({ url: PRICING_URL, fetchedAt: new Date().toISOString() }, null, 2)
  );
  return html;
}

function loadCachedHtml(): { html: string; metadata: { url: string; fetchedAt: string } } | null {
  if (!fs.existsSync(HTML_CACHE_PATH) || !fs.existsSync(META_CACHE_PATH)) {
    return null;
  }
  const html = fs.readFileSync(HTML_CACHE_PATH, 'utf-8');
  const metadata = JSON.parse(fs.readFileSync(META_CACHE_PATH, 'utf-8')) as {
    url: string;
    fetchedAt: string;
  };
  return { html, metadata };
}

export function buildSpotModels(html: string): SpotModel[] {
  const $ = cheerio.load(html);
  const layout = $(HEADING_SELECTOR).closest('div.pricing-switcher-layout');
  if (!layout.length) return [];

  const panes = layout.find('[data-content-switcher-pane]');
  const rowsByModel: Record<string, Record<string, TierRow>> = {};

  panes.each((_, pane) => {
    const $pane = $(pane);
    const tier = ($pane.attr('data-value') ?? '').trim().toLowerCase();
    if (!tier) return;
    const table = $pane.find('table').first();
    if (!table.length) return;

    table.find('tbody tr').each((_, row) => {
      const cells = $(row).find('td');
      const model = $(cells.get(0)).text().trim();
      if (!model) return;

      const tierRow: TierRow = {
        short: {
          input: numberFromCell($(cells.get(1)).text()),
          cachedInput: numberFromCell($(cells.get(2)).text()),
          output: numberFromCell($(cells.get(3)).text()),
        },
        long: {
          input: numberFromCell($(cells.get(4)).text()),
          cachedInput: numberFromCell($(cells.get(5)).text()),
          output: numberFromCell($(cells.get(6)).text()),
        },
      };

      rowsByModel[model] = rowsByModel[model] ?? {};
      rowsByModel[model][tier] = tierRow;
    });
  });

  const spotModels: SpotModel[] = [];
  Object.entries(rowsByModel).forEach(([model, tierMap]) => {
    const tierKey = SPOT_TIERS.find((tier) => Boolean(tierMap[tier]));
    if (!tierKey) return;
    const contexts = tierMap[tierKey]!;
    spotModels.push({
      model,
      tier: tierKey,
      contexts,
      note: `Spot pricing taken from the ${tierKey} tier`,
    });
  });

  return spotModels;
}

function selectBestModel(models: SpotModel[], context: ContextKind): SpotModel | null {
  let best: SpotModel | null = null;
  let bestPrice = Number.POSITIVE_INFINITY;
  models.forEach((model) => {
    const metrics = model.contexts[context];
    if (!metrics) return;
    if (metrics.input == null || metrics.output == null) return;
    const priceSum = metrics.input + metrics.output;
    if (priceSum < bestPrice) {
      bestPrice = priceSum;
      best = model;
    }
  });
  return best;
}

function computeSelfHostCost(config: SelfHostConfig = DEFAULT_SELF_HOST): number {
  const hours = config.hoursPerMonth ?? 24 * 30;
  return (
    config.gpuHourlyRate * hours * config.utilization +
    config.storageMonthly +
    config.bandwidthMonthly
  );
}

export async function fetchPricingSnapshot(options?: {
  forceRefresh?: boolean;
  ttlMs?: number;
}): Promise<PricingSnapshot> {
  const ttlMs = options?.ttlMs ?? DEFAULT_CACHE_TTL_MS;
  const force = options?.forceRefresh ?? false;
  const now = Date.now();

  if (!force) {
    const cached = loadCachedHtml();
    if (cached) {
      const fetchedAtTime = new Date(cached.metadata.fetchedAt).getTime();
      const age = now - fetchedAtTime;
      if (age <= ttlMs) {
        return {
          url: cached.metadata.url,
          fetchedAt: cached.metadata.fetchedAt,
          cacheAgeMs: age,
          usedCache: true,
          models: buildSpotModels(cached.html),
        };
      }
    }
  }

  const html = await downloadPricing();
  const metadata = JSON.parse(fs.readFileSync(META_CACHE_PATH, 'utf-8')) as {
    url: string;
    fetchedAt: string;
  };
  const fetchedAtTime = new Date(metadata.fetchedAt).getTime();
  return {
    url: metadata.url,
    fetchedAt: metadata.fetchedAt,
    cacheAgeMs: now - fetchedAtTime,
    usedCache: false,
    models: buildSpotModels(html),
  };
}

export function getScenario(id: string): ScenarioConfig | undefined {
  return DEFAULT_SCENARIOS[id];
}

export function listScenarioIds(): string[] {
  return Object.keys(DEFAULT_SCENARIOS);
}

export function buildScenarios(presetId?: string, overrides?: Record<string, ScenarioOverrides>): ScenarioConfig[] {
  const baseIds = ['nano', 'large', 'balanced'];
  const scenarioKeys = presetId && DEFAULT_SCENARIOS[presetId] ? [presetId] : baseIds;
  return scenarioKeys
    .map((key) => {
      const base = DEFAULT_SCENARIOS[key];
      if (!base) return undefined;
      const override = overrides?.[key] ?? {};
      return {
        ...base,
        tokensPerRequest: override.tokensPerRequest ?? base.tokensPerRequest,
        requestsPerDay: override.requestsPerDay ?? base.requestsPerDay,
      };
    })
    .filter((s): s is ScenarioConfig => Boolean(s));
}

export function calculateScenarioCost(
  scenario: ScenarioConfig,
  snapshot: PricingSnapshot,
  selfHostConfig?: SelfHostConfig
): ScenarioResult | null {
  const bestModel = selectBestModel(snapshot.models, scenario.context);
  if (!bestModel) return null;
  const metrics = bestModel.contexts[scenario.context];
  if (metrics.input == null || metrics.output == null) return null;
  const costPerMillion = metrics.input + metrics.output;
  const monthlyTokens = scenario.tokensPerRequest * scenario.requestsPerDay * 30;
  const monthlyCloudCost = (monthlyTokens / 1_000_000) * costPerMillion;
  const selfHostCost = computeSelfHostCost(selfHostConfig);
  const ratio = selfHostCost > 0 ? monthlyCloudCost / selfHostCost : Number.POSITIVE_INFINITY;

  return {
    scenario,
    model: bestModel.model,
    tier: bestModel.tier,
    costPerMillionTokens: Number(costPerMillion.toFixed(3)),
    monthlyTokens,
    monthlyCloudCost,
    selfHostCost,
    cloudVsSelfHostRatio: Number(ratio.toFixed(2)),
    notes: `${scenario.context} context from ${bestModel.model} (${bestModel.tier} tier)`,
  };
}

export function formatCurrency(value: number): string {
  if (!Number.isFinite(value)) {
    return 'n/a';
  }
  return `$${value.toFixed(2)}`;
}

export function formatDuration(ms: number): string {
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${minutes}m ago`;
}

export { DEFAULT_SELF_HOST };
