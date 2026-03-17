import type {
  PresetId,
  PricingResponsePayload,
  PricingScenarioPayload,
  ResolvedTheme,
  UITheme,
} from './types.js';

export function formatMoney(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value < 100 ? 2 : 0,
  }).format(value);
}

export function formatInteger(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatRatio(value: number): string {
  return `${value.toFixed(2)}x`;
}

export function formatCacheAge(cacheAgeMs: number): string {
  const hours = Math.floor(cacheAgeMs / (1000 * 60 * 60));
  const minutes = Math.floor((cacheAgeMs % (1000 * 60 * 60)) / (1000 * 60));
  if (hours === 0) {
    return `${minutes}m old`;
  }
  return `${hours}h ${minutes}m old`;
}

export function getInitialScenarioId(
  payload: PricingResponsePayload,
  preferredScenarioId?: PresetId,
): PresetId {
  const available = payload.scenarios.map((scenario) => scenario.id);
  if (preferredScenarioId && available.includes(preferredScenarioId)) {
    return preferredScenarioId;
  }
  return payload.scenarios[0]?.id ?? 'nano';
}

export function getScenarioById(
  payload: PricingResponsePayload,
  scenarioId: PresetId,
): PricingScenarioPayload | undefined {
  return payload.scenarios.find((scenario) => scenario.id === scenarioId);
}

export function resolveVisualTheme(
  requestedTheme: UITheme,
  resolvedTheme?: ResolvedTheme,
): ResolvedTheme {
  if (resolvedTheme) {
    return resolvedTheme;
  }
  return requestedTheme === 'dark' ? 'dark' : 'light';
}
