import type { PricingResponsePayload } from './types.js';
import {
  definePricingComparisonCardElement,
  PRICING_COMPARISON_CARD_TAG,
} from './pricing-card-element.js';

type CustomElementsRegistryLike = {
  get(name: string): unknown;
  define(name: string, ctor: CustomElementConstructor): void;
};

type BrowserGlobal = typeof globalThis & {
  document?: {
    createElement(tagName: string): {
      setAttribute(name: string, value: string): void;
      payload?: PricingResponsePayload;
    };
  };
  customElements?: CustomElementsRegistryLike;
};

export function supportsCustomElements(browserGlobal: BrowserGlobal = globalThis as BrowserGlobal): boolean {
  return Boolean(browserGlobal.document && browserGlobal.customElements && browserGlobal.HTMLElement);
}

export function registerPricingBrowserAdapter(
  browserGlobal: BrowserGlobal = globalThis as BrowserGlobal,
): CustomElementConstructor | null {
  return definePricingComparisonCardElement(PRICING_COMPARISON_CARD_TAG, browserGlobal);
}

export function createPricingComparisonElement(
  payload: PricingResponsePayload,
  options: { theme?: string; tagName?: string } = {},
  browserGlobal: BrowserGlobal = globalThis as BrowserGlobal,
) {
  if (!supportsCustomElements(browserGlobal)) {
    return null;
  }

  const tagName = options.tagName ?? PRICING_COMPARISON_CARD_TAG;
  registerPricingBrowserAdapter(browserGlobal);
  const element = browserGlobal.document!.createElement(tagName) as {
    setAttribute(name: string, value: string): void;
    payload?: PricingResponsePayload;
  };
  element.payload = payload;
  if (options.theme) {
    element.setAttribute('theme', options.theme);
  }
  return element;
}
