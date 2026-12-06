<!-- Context: development/integration/lookup | Priority: medium | Version: 1.0 | Updated: 2026-03-19 -->

# Lookup: OpenAI Pricing Spot Token Model

**Purpose**: Durable copy of the OpenAI pricing scan used by the pricing payload work, restored outside `.tmp/` so it survives cache cleanup and git mistakes.

**Last Updated**: 2026-03-19

---

## Source Metadata

| Item | Value |
|------|-------|
| Source | Official docs |
| Library | OpenAI Developers |
| Package | `openai-api` |
| Topic | `pricing-spot-token-model` |
| Official Docs | `https://developers.openai.com/api/docs/pricing` |
| Originally Fetched | `2026-03-17T22:21:13Z` |

---

## Spot Pricing and Processing Tiers

For faster processing of API requests, try the priority processing service tier. For lower prices with higher latency, try the flex processing tier. Large numbers of API requests which are not time-sensitive can use the Batch API for additional savings as well.

## Token Units and Model Segmentation

Text tokens are metered per 1M tokens and presented in four processing tiers (Standard, Batch, Flex, Priority) inside the pricing switcher. Each table splits into short-context and long-context columns (Input, Cached input, Output), so consumers can compare the same model across different speeds.

| Model | Short input | Short output | Long input | Long output |
| --- | --- | --- | --- | --- |
| gpt-5.4 | $1.25 | $7.50 | $2.50 | $11.25 |
| gpt-5.4-pro | $15.00 | $90.00 | $30.00 | $135.00 |
| gpt-5.4-mini | $0.375 | $2.25 | — | — |
| gpt-5.4-nano | $0.10 | $0.625 | — | — |

Priority processing increases the short-context input price to $5.00 and output to $30.00 for `gpt-5.4`, while Flex and Batch share the lower-rate spot-style pricing that trades latency for cost.

## Nano vs Large Response Assumptions

Models with a 1.05M context window (`gpt-5.4` and `gpt-5.4-pro`) charge the listed rates only for prompts shorter than 272K input tokens. Sessions that exceed 272K input tokens are billed at 2x the input rate and 1.5x the output rate for Standard, Batch, and Flex tiers. Reasoning tokens remain billed as output, even though they are not explicitly surfaced via the API.

## Selectors for Parsing Table Data

- Scope the pricing table via `div.pricing-switcher-layout` and start from the anchored heading `h2#text-tokens`.
- The visible table follows that heading and exposes the switcher (Standard/Batch/Flex/Priority) via sibling controls inside `div.pricing-switcher-layout .pricing-switcher-header`.
- Column headers appear in `table thead`, with grouped `th` cells named `Short context` and `Long context`, each spanning the three metrics (Input, Cached input, Output).
- Iterate models through `table tbody tr`, where the first `td` is the model name and the remaining cells follow the ordered metrics for short context and then long context.

---

## Related Files

- `src/pricing/payload-builder.ts` - Builds the shared pricing payload
- `src/pricing/request.ts` - Normalizes pricing requests
- `src/pricing/markdown.ts` - Produces markdown fallback output
- `.opencode/context/development/integration/lookup/pricing-response-payload.md` - Renderer and transport contract
