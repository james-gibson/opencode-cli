import type {
  PricingRenderDescriptor,
  PricingToolRequest,
  RenderTarget,
  ResolvedTheme,
  UITheme,
} from './types.js';

const DEFAULT_RENDER_TARGET: RenderTarget = 'react-card';
const DEFAULT_THEME: UITheme = 'host';

const SUPPORTED_RENDER_TARGETS = new Set<RenderTarget>([
  'react-card',
  'web-component',
  'markdown',
]);

const SUPPORTED_UI_THEMES = new Set<UITheme>(['host', 'light', 'dark', 'system']);

export function isUiTheme(value: string): value is UITheme {
  return SUPPORTED_UI_THEMES.has(value as UITheme);
}

export function resolveTheme(requestedTheme?: UITheme): {
  requestedTheme: UITheme;
  resolvedTheme?: ResolvedTheme;
} {
  const theme = requestedTheme ?? DEFAULT_THEME;
  if (theme === 'light' || theme === 'dark') {
    return { requestedTheme: theme, resolvedTheme: theme };
  }
  return { requestedTheme: theme };
}

export function resolveRenderTarget(requestedTarget?: string): {
  requestedTarget: string;
  resolvedTarget: RenderTarget;
  fallbackReason?: string;
} {
  const target = requestedTarget ?? DEFAULT_RENDER_TARGET;
  if (SUPPORTED_RENDER_TARGETS.has(target as RenderTarget)) {
    return {
      requestedTarget: target,
      resolvedTarget: target as RenderTarget,
    };
  }

  return {
    requestedTarget: target,
    resolvedTarget: 'markdown',
    fallbackReason: `Unknown render target \`${target}\`; falling back to markdown.`,
  };
}

export function buildRenderDescriptor(request: PricingToolRequest): PricingRenderDescriptor {
  const target = resolveRenderTarget(request.renderTarget);
  const theme = resolveTheme(request.uiTheme);

  const descriptor: PricingRenderDescriptor = {
    requestedTarget: target.requestedTarget,
    resolvedTarget: target.resolvedTarget,
    requestedTheme: theme.requestedTheme,
  };

  if (target.fallbackReason) {
    descriptor.fallbackReason = target.fallbackReason;
  }

  if (theme.resolvedTheme) {
    descriptor.resolvedTheme = theme.resolvedTheme;
  }

  if (descriptor.resolvedTarget === 'react-card') {
    descriptor.componentType = 'PricingComparisonCard';
  }

  if (descriptor.resolvedTarget === 'web-component') {
    descriptor.elementName = 'ocd-pricing-comparison-card';
  }

  return descriptor;
}
