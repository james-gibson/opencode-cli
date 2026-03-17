import type {
  NormalizedPricingToolRequest,
  PresetId,
  PricingToolRequest,
  ScenarioOverride,
} from './types.js';
import { isUiTheme } from './renderers.js';

const PRESETS = new Set<PresetId>(['nano', 'large', 'balanced']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseScenarioOverride(value: unknown): ScenarioOverride | null {
  if (!isRecord(value)) {
    return null;
  }

  const override: ScenarioOverride = {};

  if (value.tokensPerRequest !== undefined) {
    if (typeof value.tokensPerRequest !== 'number' || !Number.isFinite(value.tokensPerRequest)) {
      return null;
    }
    override.tokensPerRequest = value.tokensPerRequest;
  }

  if (value.requestsPerDay !== undefined) {
    if (typeof value.requestsPerDay !== 'number' || !Number.isFinite(value.requestsPerDay)) {
      return null;
    }
    override.requestsPerDay = value.requestsPerDay;
  }

  return override;
}

export function normalizePricingToolRequest(input: Record<string, unknown>): NormalizedPricingToolRequest {
  const request: PricingToolRequest = {};

  if (input.preset !== undefined) {
    if (typeof input.preset !== 'string' || !PRESETS.has(input.preset as PresetId)) {
      return { error: 'preset must be one of nano, large, or balanced' };
    }
    request.preset = input.preset as PresetId;
  }

  if (input.renderTarget !== undefined) {
    if (typeof input.renderTarget !== 'string') {
      return { error: 'renderTarget must be a string' };
    }
    request.renderTarget = input.renderTarget;
  }

  if (input.uiTheme !== undefined) {
    if (typeof input.uiTheme !== 'string' || !isUiTheme(input.uiTheme)) {
      return { error: 'uiTheme must be one of host, light, dark, or system' };
    }
    request.uiTheme = input.uiTheme;
  }

  if (input.refresh !== undefined) {
    if (typeof input.refresh !== 'boolean') {
      return { error: 'refresh must be a boolean' };
    }
    request.refresh = input.refresh;
  }

  if (input.overrides !== undefined) {
    if (!isRecord(input.overrides)) {
      return { error: 'overrides must be an object keyed by scenario id' };
    }

    const overrides: Partial<Record<PresetId, ScenarioOverride>> = {};
    for (const [key, value] of Object.entries(input.overrides)) {
      if (!PRESETS.has(key as PresetId)) {
        return { error: `overrides.${key} is not a supported scenario` };
      }
      const override = parseScenarioOverride(value);
      if (!override) {
        return { error: `overrides.${key} must contain numeric tokensPerRequest/requestsPerDay values` };
      }
      overrides[key as PresetId] = override;
    }
    request.overrides = overrides;
  }

  return { request };
}
