import React, { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type {
  PresetId,
  PricingResponsePayload,
  PricingScenarioPayload,
  ResolvedTheme,
  UITheme,
} from './types.js';
import {
  formatCacheAge,
  formatInteger,
  formatMoney,
  formatRatio,
  getInitialScenarioId,
  getScenarioById,
  resolveVisualTheme,
} from './view-model.js';

interface PricingComparisonCardProps {
  payload: PricingResponsePayload;
  initialScenarioId?: PresetId;
  themeOverride?: UITheme | ResolvedTheme;
}

interface Palette {
  name: ResolvedTheme;
  background: string;
  panel: string;
  panelAlt: string;
  text: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  border: string;
  success: string;
}

function getPalette(theme: ResolvedTheme): Palette {
  if (theme === 'dark') {
    return {
      name: 'dark',
      background: 'linear-gradient(180deg, #101828 0%, #0b1220 100%)',
      panel: 'rgba(15, 23, 42, 0.88)',
      panelAlt: 'rgba(18, 32, 58, 0.88)',
      text: '#e5eef9',
      textMuted: '#9fb0c8',
      accent: '#6ee7b7',
      accentSoft: 'rgba(110, 231, 183, 0.16)',
      border: 'rgba(148, 163, 184, 0.25)',
      success: '#86efac',
    };
  }

  return {
    name: 'light',
    background: 'linear-gradient(180deg, #fff9f0 0%, #f4f8fc 100%)',
    panel: 'rgba(255, 255, 255, 0.92)',
    panelAlt: 'rgba(242, 248, 255, 0.92)',
    text: '#152033',
    textMuted: '#5d6b7e',
    accent: '#0f766e',
    accentSoft: 'rgba(15, 118, 110, 0.12)',
    border: 'rgba(37, 99, 235, 0.12)',
    success: '#15803d',
  };
}

function sectionTitleStyle(palette: Palette): CSSProperties {
  return {
    color: palette.textMuted,
    fontSize: '0.8rem',
    fontWeight: 700,
    letterSpacing: '0.08em',
    margin: 0,
    textTransform: 'uppercase',
  };
}

function cardSurface(palette: Palette): CSSProperties {
  return {
    background: palette.panel,
    border: `1px solid ${palette.border}`,
    borderRadius: 20,
    boxShadow: palette.name === 'dark'
      ? '0 20px 60px rgba(0, 0, 0, 0.28)'
      : '0 20px 60px rgba(15, 23, 42, 0.08)',
  };
}

function metricCard(
  label: string,
  value: string,
  helper: string,
  palette: Palette,
): React.JSX.Element {
  return (
    <div
      style={{
        ...cardSurface(palette),
        background: palette.panelAlt,
        padding: '1rem',
      }}
    >
      <p style={sectionTitleStyle(palette)}>{label}</p>
      <p style={{ color: palette.text, fontSize: '1.65rem', fontWeight: 700, margin: '0.45rem 0 0.25rem' }}>
        {value}
      </p>
      <p style={{ color: palette.textMuted, margin: 0 }}>{helper}</p>
    </div>
  );
}

function scenarioButton(
  scenario: PricingScenarioPayload,
  selected: boolean,
  palette: Palette,
  onClick: () => void,
): React.JSX.Element {
  return (
    <button
      key={scenario.id}
      type="button"
      onClick={onClick}
      style={{
        appearance: 'none',
        background: selected ? palette.accent : 'transparent',
        border: `1px solid ${selected ? palette.accent : palette.border}`,
        borderRadius: 999,
        color: selected ? '#ffffff' : palette.text,
        cursor: 'pointer',
        fontSize: '0.92rem',
        fontWeight: 600,
        padding: '0.65rem 0.95rem',
        transition: 'all 180ms ease',
      }}
    >
      {scenario.id}
    </button>
  );
}

function pricingRow(
  label: string,
  value: string,
  palette: Palette,
): React.JSX.Element {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
      <span style={{ color: palette.textMuted }}>{label}</span>
      <span style={{ color: palette.text, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

export function PricingComparisonCard({
  payload,
  initialScenarioId,
  themeOverride,
}: PricingComparisonCardProps): React.JSX.Element {
  const effectiveTheme = useMemo(() => {
    const requested = (themeOverride ?? payload.render.requestedTheme) as UITheme | ResolvedTheme;
    if (requested === 'light' || requested === 'dark') {
      return requested;
    }
    return resolveVisualTheme(payload.render.requestedTheme, payload.render.resolvedTheme);
  }, [payload.render.requestedTheme, payload.render.resolvedTheme, themeOverride]);

  const palette = useMemo(() => getPalette(effectiveTheme), [effectiveTheme]);
  const [selectedScenarioId, setSelectedScenarioId] = useState<PresetId>(
    getInitialScenarioId(payload, initialScenarioId),
  );

  const scenario = getScenarioById(payload, selectedScenarioId) ?? payload.scenarios[0];

  return (
    <section
      data-pricing-card="true"
      data-theme={effectiveTheme}
      style={{
        background: palette.background,
        border: `1px solid ${palette.border}`,
        borderRadius: 28,
        color: palette.text,
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        overflow: 'hidden',
        padding: '1.25rem',
      }}
    >
      <div
        style={{
          alignItems: 'flex-start',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '1rem',
          justifyContent: 'space-between',
          marginBottom: '1rem',
        }}
      >
        <div style={{ maxWidth: 680 }}>
          <p style={sectionTitleStyle(palette)}>Pricing Response</p>
          <h2 style={{ fontSize: '1.9rem', lineHeight: 1.1, margin: '0.35rem 0 0.5rem' }}>
            Multi-host pricing card for scheduling and batch decisions
          </h2>
          <p style={{ color: palette.textMuted, margin: 0 }}>
            Shared remote HTTP MCP payload with scenario toggles, model guidance, and markdown-safe fallback.
          </p>
        </div>

        <div
          style={{
            ...cardSurface(palette),
            alignItems: 'flex-start',
            display: 'grid',
            gap: '0.4rem',
            minWidth: 240,
            padding: '0.9rem 1rem',
          }}
        >
          <strong style={{ color: palette.text }}>Source freshness</strong>
          <span style={{ color: palette.textMuted }}>{payload.snapshot.url}</span>
          <span style={{ color: palette.text }}>
            {payload.snapshot.usedCache ? 'Cache hit' : 'Fresh fetch'} · {formatCacheAge(payload.snapshot.cacheAgeMs)}
          </span>
        </div>
      </div>

      <div
        style={{
          alignItems: 'center',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        {payload.scenarios.map((entry) =>
          scenarioButton(entry, entry.id === selectedScenarioId, palette, () => setSelectedScenarioId(entry.id)),
        )}
      </div>

      {scenario ? (
        <>
          <div
            style={{
              display: 'grid',
              gap: '1rem',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              marginBottom: '1rem',
            }}
          >
            {metricCard(
              'Cloud / month',
              scenario.result ? formatMoney(scenario.result.monthlyCloudCost) : 'n/a',
              scenario.description,
              palette,
            )}
            {metricCard(
              'Self-host / month',
              scenario.result ? formatMoney(scenario.result.selfHostCost) : 'n/a',
              'A100 baseline with storage + bandwidth',
              palette,
            )}
            {metricCard(
              'Cloud vs self-host',
              scenario.result ? formatRatio(scenario.result.cloudVsSelfHostRatio) : 'n/a',
              'Below 1.0x means API is cheaper than the self-host baseline',
              palette,
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gap: '1rem',
              gridTemplateColumns: 'minmax(0, 1.4fr) minmax(280px, 1fr)',
              marginBottom: '1rem',
            }}
          >
            <div style={{ ...cardSurface(palette), padding: '1rem' }}>
              <p style={sectionTitleStyle(palette)}>Selected Scenario</p>
              <h3 style={{ fontSize: '1.3rem', margin: '0.35rem 0 0.5rem' }}>{scenario.label}</h3>
              <p style={{ color: palette.textMuted, marginTop: 0 }}>{scenario.description}</p>

              <div style={{ display: 'grid', gap: '0.55rem' }}>
                {pricingRow('Context', scenario.context, palette)}
                {pricingRow('Tokens / call', formatInteger(scenario.tokensPerRequest), palette)}
                {pricingRow('Requests / day', formatInteger(scenario.requestsPerDay), palette)}
                {pricingRow(
                  'Token range',
                  scenario.tokensRange ? `${formatInteger(scenario.tokensRange[0])}–${formatInteger(scenario.tokensRange[1])}` : 'n/a',
                  palette,
                )}
                {pricingRow('Best model', scenario.result ? `${scenario.result.model} (${scenario.result.tier})` : 'n/a', palette)}
              </div>
            </div>

            <div style={{ ...cardSurface(palette), padding: '1rem' }}>
              <p style={sectionTitleStyle(palette)}>Resolution</p>
              <div style={{ display: 'grid', gap: '0.65rem' }}>
                {pricingRow('Requested renderer', payload.render.requestedTarget, palette)}
                {pricingRow('Resolved renderer', payload.render.resolvedTarget, palette)}
                {pricingRow('Requested theme', payload.render.requestedTheme, palette)}
                {pricingRow('Resolved theme', payload.render.resolvedTheme ?? 'host-driven', palette)}
                {payload.render.fallbackReason ? pricingRow('Fallback', payload.render.fallbackReason, palette) : null}
              </div>
            </div>
          </div>
        </>
      ) : null}

      <div style={{ ...cardSurface(palette), marginBottom: '1rem', overflowX: 'auto', padding: '1rem' }}>
        <p style={sectionTitleStyle(palette)}>Spot Pricing</p>
        <table style={{ borderCollapse: 'collapse', minWidth: 860, width: '100%' }}>
          <thead>
            <tr>
              {['Model', 'Tier', 'Short Input', 'Short Output', 'Long Input', 'Long Output', 'Notes'].map((heading) => (
                <th
                  key={heading}
                  style={{
                    borderBottom: `1px solid ${palette.border}`,
                    color: palette.textMuted,
                    fontSize: '0.85rem',
                    padding: '0.7rem 0.5rem',
                    textAlign: 'left',
                    textTransform: 'uppercase',
                  }}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {payload.spotModels.map((model) => (
              <tr key={`${model.model}-${model.tier}`}>
                <td style={{ borderBottom: `1px solid ${palette.border}`, padding: '0.7rem 0.5rem' }}>{model.model}</td>
                <td style={{ borderBottom: `1px solid ${palette.border}`, padding: '0.7rem 0.5rem' }}>{model.tier}</td>
                <td style={{ borderBottom: `1px solid ${palette.border}`, padding: '0.7rem 0.5rem' }}>
                  {model.contexts.short.input == null ? 'n/a' : formatMoney(model.contexts.short.input)}
                </td>
                <td style={{ borderBottom: `1px solid ${palette.border}`, padding: '0.7rem 0.5rem' }}>
                  {model.contexts.short.output == null ? 'n/a' : formatMoney(model.contexts.short.output)}
                </td>
                <td style={{ borderBottom: `1px solid ${palette.border}`, padding: '0.7rem 0.5rem' }}>
                  {model.contexts.long.input == null ? 'n/a' : formatMoney(model.contexts.long.input)}
                </td>
                <td style={{ borderBottom: `1px solid ${palette.border}`, padding: '0.7rem 0.5rem' }}>
                  {model.contexts.long.output == null ? 'n/a' : formatMoney(model.contexts.long.output)}
                </td>
                <td style={{ borderBottom: `1px solid ${palette.border}`, color: palette.textMuted, padding: '0.7rem 0.5rem' }}>
                  {model.note}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: 'grid',
          gap: '1rem',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(240px, 0.8fr)',
        }}
      >
        <div style={{ ...cardSurface(palette), padding: '1rem' }}>
          <p style={sectionTitleStyle(palette)}>Fallback Summary</p>
          <p style={{ color: palette.text, lineHeight: 1.5, marginBottom: 0 }}>{payload.fallback.textSummary}</p>
        </div>

        <div style={{ ...cardSurface(palette), padding: '1rem' }}>
          <p style={sectionTitleStyle(palette)}>Self-host assumptions</p>
          <div style={{ display: 'grid', gap: '0.55rem' }}>
            {pricingRow('GPU rate', formatMoney(payload.assumptions.selfHost.gpuHourlyRate), palette)}
            {pricingRow('Utilization', `${Math.round(payload.assumptions.selfHost.utilization * 100)}%`, palette)}
            {pricingRow('Storage / month', formatMoney(payload.assumptions.selfHost.storageMonthly), palette)}
            {pricingRow('Bandwidth / month', formatMoney(payload.assumptions.selfHost.bandwidthMonthly), palette)}
          </div>
        </div>
      </div>

      <div style={{ color: palette.success, fontSize: '0.86rem', marginTop: '1rem' }}>
        Payload version {payload.version} · fetched {payload.snapshot.fetchedAt}
      </div>
    </section>
  );
}

export default PricingComparisonCard;
