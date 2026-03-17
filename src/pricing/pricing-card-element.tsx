import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import PricingComparisonCard from './PricingComparisonCard.js';
import { renderPricingComparisonCardToHtml } from './apps-sdk-adapter.js';
import type { PricingResponsePayload, ResolvedTheme, UITheme } from './types.js';

export const PRICING_COMPARISON_CARD_TAG = 'ocd-pricing-comparison-card';

type BrowserGlobal = typeof globalThis & {
  HTMLElement?: new () => {
    setAttribute(name: string, value: string): void;
    getAttribute(name: string): string | null;
    appendChild(node: unknown): unknown;
    querySelector(selector: string): unknown;
    innerHTML: string;
  };
  customElements?: {
    get(name: string): unknown;
    define(name: string, ctor: CustomElementConstructor): void;
  };
  document?: {
    createElement(tagName: string): {
      className: string;
    };
  };
};

type ElementHost = {
  appendChild(node: unknown): unknown;
  getAttribute(name: string): string | null;
};

type MountNode = {
  className: string;
  innerHTML: string;
};

function toHtmlPayload(payload: PricingResponsePayload, themeOverride?: UITheme | ResolvedTheme): string {
  return renderPricingComparisonCardToHtml(
    payload,
    themeOverride ? { themeOverride } : {},
  );
}

export function definePricingComparisonCardElement(
  tagName = PRICING_COMPARISON_CARD_TAG,
  browserGlobal: BrowserGlobal = globalThis as BrowserGlobal,
): CustomElementConstructor | null {
  if (!browserGlobal.HTMLElement || !browserGlobal.customElements || !browserGlobal.document) {
    return null;
  }

  const existing = browserGlobal.customElements.get(tagName);
  if (existing) {
    return existing as CustomElementConstructor;
  }

  const HTMLElementBase = browserGlobal.HTMLElement as unknown as new () => ElementHost;

  class PricingComparisonCardElement extends HTMLElementBase {
    static get observedAttributes(): string[] {
      return ['payload', 'theme'];
    }

    private payloadValue: PricingResponsePayload | undefined;

    private root: Root | undefined;

    private mountNode: MountNode | undefined;

    connectedCallback(): void {
      this.ensureMountNode(browserGlobal);
      this.renderCard();
    }

    disconnectedCallback(): void {
      this.root?.unmount();
      this.root = undefined;
    }

    attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null): void {
      if (name === 'payload' && newValue) {
        try {
          this.payloadValue = JSON.parse(newValue) as PricingResponsePayload;
        } catch {
          this.payloadValue = undefined;
        }
      }

      if (name === 'payload' && newValue === null) {
        this.payloadValue = undefined;
      }

      this.renderCard();
    }

    set payload(value: PricingResponsePayload | undefined) {
      this.payloadValue = value;
      this.renderCard();
    }

    get payload(): PricingResponsePayload | undefined {
      return this.payloadValue;
    }

    private ensureMountNode(env: BrowserGlobal): void {
      const self = this as unknown as ElementHost;
      if (this.mountNode) {
        return;
      }

      const mountNode = env.document?.createElement('div');
      if (!mountNode) {
        return;
      }

      mountNode.className = 'ocd-pricing-card-root';
      self.appendChild(mountNode);
      this.mountNode = mountNode;
    }

    private renderCard(): void {
      if (!this.mountNode || !this.payloadValue) {
        return;
      }

      const self = this as unknown as ElementHost;
      const themeOverride = self.getAttribute('theme') as UITheme | ResolvedTheme | null;

      try {
        if (!this.root) {
          this.root = createRoot(this.mountNode as never);
        }
        this.root.render(
          <PricingComparisonCard
            payload={this.payloadValue}
            {...(themeOverride ? { themeOverride } : {})}
          />,
        );
      } catch {
        this.mountNode.innerHTML = toHtmlPayload(this.payloadValue, themeOverride ?? undefined);
      }
    }
  }

  browserGlobal.customElements.define(tagName, PricingComparisonCardElement as unknown as CustomElementConstructor);
  return PricingComparisonCardElement as unknown as CustomElementConstructor;
}
