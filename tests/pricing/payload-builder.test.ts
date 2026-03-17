#!/usr/bin/env npx tsx

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { buildSpotModels } from '../../.opencode/skills/task-management/pricing/pricing-service.js';
import { buildPricingResponsePayloadFromSnapshot } from '../../src/pricing/payload-builder.js';
import { normalizePricingToolRequest } from '../../src/pricing/request.js';

const fixturePath = path.join(process.cwd(), 'tests', 'fixtures', 'pricing-sample.html');
const html = fs.readFileSync(fixturePath, 'utf-8');
const models = buildSpotModels(html);

const snapshot = {
  url: 'https://developers.openai.com/api/docs/pricing',
  fetchedAt: '2026-03-17T23:10:00.000Z',
  cacheAgeMs: 3_600_000,
  usedCache: true,
  models,
};

const normalized = normalizePricingToolRequest({
  preset: 'balanced',
  renderTarget: 'react-card',
  uiTheme: 'dark',
});

assert(!normalized.error && normalized.request, 'expected normalized request');

const payload = buildPricingResponsePayloadFromSnapshot(snapshot, normalized.request);
assert.equal(payload.kind, 'pricing-response');
assert.equal(payload.render.resolvedTarget, 'react-card');
assert.equal(payload.render.resolvedTheme, 'dark');
assert(payload.scenarios.length > 0, 'expected scenario results');
assert(payload.fallback.markdownTable.includes('| Scenario | Model | Tier |'), 'expected markdown table');

const fallbackPayload = buildPricingResponsePayloadFromSnapshot(snapshot, {
  renderTarget: 'unknown-host',
  uiTheme: 'host',
});
assert.equal(fallbackPayload.render.resolvedTarget, 'markdown');
assert(fallbackPayload.render.fallbackReason?.includes('Unknown render target'));

const invalidTheme = normalizePricingToolRequest({ uiTheme: 'sepia' });
assert.equal(invalidTheme.error, 'uiTheme must be one of host, light, dark, or system');

console.log('✔ pricing payload builder tests passed');
