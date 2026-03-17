import {
  DEFAULT_SELF_HOST,
  buildScenarios,
  calculateScenarioCost,
  fetchPricingSnapshot,
} from '../../.opencode/skills/task-management/pricing/pricing-service.js';
import { buildMarkdownFallback } from './markdown.js';
import { buildRenderDescriptor } from './renderers.js';
import type {
  PresetId,
  PricingResponsePayload,
  PricingScenarioPayload,
  PricingToolRequest,
} from './types.js';
import { PRICING_TOOL_NAME } from './types.js';
import type { PricingSnapshot } from '../../.opencode/skills/task-management/pricing/pricing-service.js';

function toRequiredSelfHost() {
  return {
    gpuHourlyRate: DEFAULT_SELF_HOST.gpuHourlyRate,
    utilization: DEFAULT_SELF_HOST.utilization,
    storageMonthly: DEFAULT_SELF_HOST.storageMonthly,
    bandwidthMonthly: DEFAULT_SELF_HOST.bandwidthMonthly,
    hoursPerMonth: DEFAULT_SELF_HOST.hoursPerMonth ?? 24 * 30,
  };
}

function buildScenarioPayloads(
  snapshot: PricingSnapshot,
  request: PricingToolRequest,
): PricingScenarioPayload[] {
  return buildScenarios(request.preset, request.overrides).map((scenario) => {
    const result = calculateScenarioCost(scenario, snapshot, DEFAULT_SELF_HOST);
    const scenarioPayload: PricingScenarioPayload = {
      id: scenario.id as PresetId,
      label: scenario.label,
      description: scenario.description,
      context: scenario.context,
      requestsPerDay: scenario.requestsPerDay,
      tokensPerRequest: scenario.tokensPerRequest,
      result: result
        ? {
            model: result.model,
            tier: result.tier,
            costPerMillionTokens: result.costPerMillionTokens,
            monthlyTokens: result.monthlyTokens,
            monthlyCloudCost: result.monthlyCloudCost,
            selfHostCost: result.selfHostCost,
            cloudVsSelfHostRatio: result.cloudVsSelfHostRatio,
            notes: result.notes,
          }
        : null,
    };

    if (scenario.tokensRange) {
      scenarioPayload.tokensRange = scenario.tokensRange;
    }

    return scenarioPayload;
  });
}

export function buildPricingResponsePayloadFromSnapshot(
  snapshot: PricingSnapshot,
  request: PricingToolRequest = {},
): PricingResponsePayload {
  const render = buildRenderDescriptor(request);
  const scenarios = buildScenarioPayloads(snapshot, request);

  const payload: PricingResponsePayload = {
    kind: 'pricing-response',
    version: '1',
    transport: {
      protocol: 'remote-http-mcp',
      endpoint: '/mcp',
      toolName: PRICING_TOOL_NAME,
    },
    render,
    snapshot: {
      url: snapshot.url,
      fetchedAt: snapshot.fetchedAt,
      cacheAgeMs: snapshot.cacheAgeMs,
      usedCache: snapshot.usedCache,
    },
    assumptions: {
      selfHost: toRequiredSelfHost(),
    },
    spotModels: snapshot.models,
    scenarios,
    summary: {
      recommendedModelByScenario: scenarios
        .filter((scenario) => scenario.result)
        .map((scenario) => ({
          scenarioId: scenario.id,
          model: scenario.result!.model,
          tier: scenario.result!.tier,
          monthlyCloudCost: scenario.result!.monthlyCloudCost,
          selfHostCost: scenario.result!.selfHostCost,
        })),
    },
    fallback: {
      markdownTable: '',
      textSummary: '',
    },
  };

  payload.fallback = buildMarkdownFallback(payload);
  return payload;
}

export async function buildPricingResponsePayload(
  request: PricingToolRequest = {},
): Promise<PricingResponsePayload> {
  const snapshot = await fetchPricingSnapshot({ forceRefresh: request.refresh ?? false });
  return buildPricingResponsePayloadFromSnapshot(snapshot, request);
}
