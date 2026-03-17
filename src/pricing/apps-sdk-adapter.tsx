import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PricingComparisonCard from './PricingComparisonCard.js';
import type {
  PresetId,
  PricingResponsePayload,
  ResolvedTheme,
  UITheme,
} from './types.js';

interface PricingCardRenderOptions {
  initialScenarioId?: PresetId;
  themeOverride?: UITheme | ResolvedTheme;
}

export function renderPricingComparisonCard(
  payload: PricingResponsePayload,
  options: PricingCardRenderOptions = {},
): React.JSX.Element {
  const props = {
    payload,
    ...(options.initialScenarioId ? { initialScenarioId: options.initialScenarioId } : {}),
    ...(options.themeOverride ? { themeOverride: options.themeOverride } : {}),
  };

  return (
    <PricingComparisonCard {...props} />
  );
}

export function renderPricingComparisonCardToHtml(
  payload: PricingResponsePayload,
  options: PricingCardRenderOptions = {},
): string {
  return renderToStaticMarkup(renderPricingComparisonCard(payload, options));
}
