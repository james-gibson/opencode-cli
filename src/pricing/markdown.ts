import { formatCurrency } from '../../.opencode/skills/task-management/pricing/pricing-service.js';
import type {
  PricingMarkdownFallback,
  PricingResponsePayload,
  PricingScenarioPayload,
} from './types.js';

function buildScenarioTableRows(scenarios: PricingScenarioPayload[]): string[] {
  return scenarios.map((scenario) => {
    if (!scenario.result) {
      return `| ${scenario.label} | n/a | n/a | ${scenario.tokensPerRequest} | ${scenario.requestsPerDay} | n/a | n/a | n/a |`;
    }

    return [
      scenario.label,
      scenario.result.model,
      scenario.result.tier,
      scenario.tokensPerRequest.toString(),
      scenario.requestsPerDay.toString(),
      formatCurrency(scenario.result.monthlyCloudCost),
      formatCurrency(scenario.result.selfHostCost),
      scenario.result.cloudVsSelfHostRatio.toFixed(2),
    ].join(' | ');
  }).map((row) => `| ${row} |`);
}

function buildTextSummary(payload: PricingResponsePayload): string {
  const comparable = payload.scenarios.filter((scenario) => scenario.result);
  if (comparable.length === 0) {
    return 'No pricing scenarios were available; returned markdown fallback only.';
  }

  const cheaperOnApi = comparable.filter((scenario) => {
    if (!scenario.result) {
      return false;
    }
    return scenario.result.monthlyCloudCost < scenario.result.selfHostCost;
  });

  if (cheaperOnApi.length === comparable.length) {
    return 'API pricing remains cheaper than the self-host baseline for all selected scenarios.';
  }

  if (cheaperOnApi.length === 0) {
    return 'The self-host baseline is cheaper than API pricing for all selected scenarios.';
  }

  return 'Some scenarios favor API pricing while others approach or exceed the self-host baseline.';
}

export function buildMarkdownFallback(payload: PricingResponsePayload): PricingMarkdownFallback {
  const scenarioRows = buildScenarioTableRows(payload.scenarios);
  const cacheLabel = payload.snapshot.usedCache ? 'hit' : 'miss';
  const markdownTable = [
    '## Pricing Snapshot',
    `- Source: ${payload.snapshot.url}`,
    `- Fetched: ${payload.snapshot.fetchedAt}`,
    `- Cache: ${cacheLabel} (${Math.round(payload.snapshot.cacheAgeMs / (1000 * 60 * 60))}h old)`,
    '',
    '## Scenario Comparison',
    '| Scenario | Model | Tier | Tokens/Call | Requests/Day | Cloud/mo | Self-host/mo | Ratio |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |',
    ...scenarioRows,
    '',
    '## Assumptions',
    `- GPU baseline: $${payload.assumptions.selfHost.gpuHourlyRate.toFixed(2)}/hr`,
    `- Utilization: ${Math.round(payload.assumptions.selfHost.utilization * 100)}%`,
    `- Storage: $${payload.assumptions.selfHost.storageMonthly.toFixed(2)}/mo`,
    `- Bandwidth: $${payload.assumptions.selfHost.bandwidthMonthly.toFixed(2)}/mo`,
  ].join('\n');

  return {
    markdownTable,
    textSummary: buildTextSummary(payload),
  };
}
