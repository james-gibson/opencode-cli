import type {
  ScenarioResult,
  SelfHostConfig,
  SpotModel,
} from '../../.opencode/skills/task-management/pricing/pricing-service.js';

export const PRICING_TOOL_NAME = 'pricing_compare';

export type RenderTarget = 'react-card' | 'web-component' | 'markdown';
export type UITheme = 'host' | 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type PresetId = 'nano' | 'large' | 'balanced';

export interface ScenarioOverride {
  tokensPerRequest?: number;
  requestsPerDay?: number;
}

export interface PricingToolRequest {
  preset?: PresetId;
  overrides?: Partial<Record<PresetId, ScenarioOverride>>;
  renderTarget?: string;
  uiTheme?: UITheme;
  refresh?: boolean;
}

export interface PricingRenderDescriptor {
  requestedTarget: string;
  resolvedTarget: RenderTarget;
  requestedTheme: UITheme;
  resolvedTheme?: ResolvedTheme;
  fallbackReason?: string;
  componentType?: 'PricingComparisonCard';
  elementName?: 'ocd-pricing-comparison-card';
}

export interface PricingScenarioPayload {
  id: PresetId;
  label: string;
  description: string;
  context: 'short' | 'long';
  requestsPerDay: number;
  tokensPerRequest: number;
  tokensRange?: [number, number];
  result: {
    model: string;
    tier: string;
    costPerMillionTokens: number;
    monthlyTokens: number;
    monthlyCloudCost: number;
    selfHostCost: number;
    cloudVsSelfHostRatio: number;
    notes: string;
  } | null;
}

export interface PricingMarkdownFallback {
  markdownTable: string;
  textSummary: string;
}

export interface PricingResponsePayload {
  kind: 'pricing-response';
  version: '1';
  transport: {
    protocol: 'remote-http-mcp';
    endpoint: '/mcp';
    toolName: typeof PRICING_TOOL_NAME;
  };
  render: PricingRenderDescriptor;
  snapshot: {
    url: string;
    fetchedAt: string;
    cacheAgeMs: number;
    usedCache: boolean;
  };
  assumptions: {
    selfHost: Required<SelfHostConfig>;
  };
  spotModels: SpotModel[];
  scenarios: PricingScenarioPayload[];
  summary: {
    recommendedModelByScenario: Array<{
      scenarioId: PresetId;
      model: string;
      tier: string;
      monthlyCloudCost: number;
      selfHostCost: number;
    }>;
  };
  fallback: PricingMarkdownFallback;
}

export interface NormalizedPricingToolRequest {
  request?: PricingToolRequest;
  error?: string;
}

export type PricingResultLike = ScenarioResult;
