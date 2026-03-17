#!/usr/bin/env npx tsx

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { buildSpotModels } from '../../.opencode/skills/task-management/pricing/pricing-service.js';
import { renderPricingComparisonCardToHtml } from '../../src/pricing/apps-sdk-adapter.js';
import { registerPricingBrowserAdapter, supportsCustomElements } from '../../src/pricing/browser-adapter.js';
import { buildPricingResponsePayloadFromSnapshot } from '../../src/pricing/payload-builder.js';

const fixturePath = path.join(process.cwd(), 'tests', 'fixtures', 'pricing-sample.html');
const html = fs.readFileSync(fixturePath, 'utf-8');
const models = buildSpotModels(html);

const payload = buildPricingResponsePayloadFromSnapshot(
  {
    url: 'https://developers.openai.com/api/docs/pricing',
    fetchedAt: '2026-03-17T23:10:00.000Z',
    cacheAgeMs: 3_600_000,
    usedCache: true,
    models,
  },
  {
    renderTarget: 'react-card',
    uiTheme: 'dark',
  },
);

const cardMarkup = renderPricingComparisonCardToHtml(payload);
assert(cardMarkup.includes('Multi-host pricing card for scheduling and batch decisions'));
assert(cardMarkup.includes('data-theme="dark"'));
assert(cardMarkup.includes('Nano (tiny responses)'));

assert.equal(supportsCustomElements({} as never), false);

const registry = new Map<string, CustomElementConstructor>();
const mockGlobal = {
  HTMLElement: class {},
  customElements: {
    get(name: string) {
      return registry.get(name);
    },
    define(name: string, ctor: CustomElementConstructor) {
      registry.set(name, ctor);
    },
  },
  document: {
    createElement() {
      return { className: '', innerHTML: '', setAttribute() {} };
    },
  },
};

assert.equal(supportsCustomElements(mockGlobal as never), true);
const ctor = registerPricingBrowserAdapter(mockGlobal as never);
assert(ctor, 'expected browser adapter registration to return a constructor');

console.log('✔ pricing renderer tests passed');
