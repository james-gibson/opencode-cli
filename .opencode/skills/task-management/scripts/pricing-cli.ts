#!/usr/bin/env npx tsx

import { buildPricingResponsePayload } from '../../../../src/pricing/payload-builder.js';
import { normalizePricingToolRequest } from '../../../../src/pricing/request.js';
import { listScenarioIds } from '../pricing/pricing-service.js';
import type { PricingToolRequest, ScenarioOverride } from '../../../../src/pricing/types.js';

const args = process.argv.slice(2);

interface ParsedOptions {
  json: boolean;
  request: PricingToolRequest;
}

function showHelp(): void {
  console.log(`
Pricing Command
---------------
Usage: pricing [--refresh] [--preset <name>] [--tokens nano=NUM,large=NUM] [--render <target>] [--theme <mode>] [--json]

Options:
  --refresh             Force fetching fresh pricing data (default: 24h cache)
  --preset <name>       Use a named scenario preset (${listScenarioIds().join(', ')})
  --tokens <list>       Override tokens per request for scenarios (e.g., nano=20,large=2500)
  --render <target>     Choose react-card, web-component, or markdown (default: markdown in CLI)
  --theme <mode>        Choose host, light, dark, or system
  --json                Print the full shared MCP payload as JSON

The command now builds the same pricing payload used by remote HTTP MCP hosts and
always includes a markdown fallback.
`);
}

function parseOverrides(tokenString: string): Record<string, ScenarioOverride> {
  const overrides: Record<string, ScenarioOverride> = {};
  tokenString.split(',').forEach((pair) => {
    const [key, value] = pair.split('=');
    const trimmed = key?.trim();
    const num = Number.parseFloat(value);
    if (trimmed && Number.isFinite(num)) {
      overrides[trimmed] = overrides[trimmed] ?? {};
      overrides[trimmed].tokensPerRequest = num;
    }
  });
  return overrides;
}

function parseOptions(rawArgs: string[]): ParsedOptions {
  const request: PricingToolRequest = {
    renderTarget: 'markdown',
    uiTheme: 'host',
  };
  let json = false;

  for (let i = 0; i < rawArgs.length; i += 1) {
    const arg = rawArgs[i];
    if (arg === '--refresh') {
      request.refresh = true;
      continue;
    }

    if (arg === '--preset' || arg.startsWith('--preset=')) {
      const value = arg === '--preset' ? rawArgs[i + 1] : arg.split('=')[1];
      if (value) {
        request.preset = value as PricingToolRequest['preset'];
        if (arg === '--preset') i += 1;
      }
      continue;
    }

    if (arg === '--tokens' || arg.startsWith('--tokens=')) {
      const tokenString = arg === '--tokens' ? rawArgs[i + 1] : arg.split('=')[1];
      if (tokenString) {
        request.overrides = parseOverrides(tokenString);
      }
      if (arg === '--tokens') i += 1;
      continue;
    }

    if (arg === '--render' || arg.startsWith('--render=')) {
      const value = arg === '--render' ? rawArgs[i + 1] : arg.split('=')[1];
      if (value) {
        request.renderTarget = value;
      }
      if (arg === '--render') i += 1;
      continue;
    }

    if (arg === '--theme' || arg.startsWith('--theme=')) {
      const value = arg === '--theme' ? rawArgs[i + 1] : arg.split('=')[1];
      if (value) {
        request.uiTheme = value as PricingToolRequest['uiTheme'];
      }
      if (arg === '--theme') i += 1;
      continue;
    }

    if (arg === '--json') {
      json = true;
      continue;
    }

    if (arg === '--help' || arg === '-h') {
      showHelp();
      process.exit(0);
    }
  }

  return { json, request };
}

async function run(): Promise<void> {
  const parsed = parseOptions(args);
  const normalized = normalizePricingToolRequest(parsed.request as unknown as Record<string, unknown>);
  if (normalized.error || !normalized.request) {
    throw new Error(normalized.error ?? 'Unable to parse pricing request');
  }

  const payload = await buildPricingResponsePayload(normalized.request);

  if (parsed.json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  console.log(payload.fallback.markdownTable);
  console.log('');
  console.log(payload.fallback.textSummary);
  console.log('');
  console.log(`Requested renderer: ${payload.render.requestedTarget}`);
  console.log(`Resolved renderer: ${payload.render.resolvedTarget}`);
  console.log(`Requested theme: ${payload.render.requestedTheme}`);
  if (payload.render.resolvedTheme) {
    console.log(`Resolved theme: ${payload.render.resolvedTheme}`);
  }
  if (payload.render.fallbackReason) {
    console.log(`Fallback: ${payload.render.fallbackReason}`);
  }
}

run().catch((err) => {
  console.error('Pricing command failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
