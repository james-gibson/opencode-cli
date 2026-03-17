#!/usr/bin/env npx tsx

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildSpotModels,
  calculateScenarioCost,
} from '../pricing/pricing-service.js';
import type { ScenarioConfig, ContextKind } from '../pricing/pricing-service.js';

const fixturePath = path.join(process.cwd(), 'tests', 'fixtures', 'pricing-sample.html');
const html = fs.readFileSync(fixturePath, 'utf-8');
const models = buildSpotModels(html);

assert(models.length === 3, 'expected three spot models from fixture');

const snapshot = {
  url: 'https://example.com',
  fetchedAt: new Date().toISOString(),
  cacheAgeMs: 0,
  usedCache: true,
  models,
};

const scenario: ScenarioConfig = {
  id: 'nano',
  label: 'Nano',
  description: 'Test scenario',
  requestsPerDay: 100,
  tokensPerRequest: 20,
  context: 'short' as ContextKind,
};

const result = calculateScenarioCost(scenario, snapshot as any);
assert(result, 'scenario should produce a cost result');
assert(result?.model === 'gpt-5.4-nano');
assert(result?.costPerMillionTokens > 0);

console.log('✔ pricing-service test fixture passed');
