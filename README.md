# GlowAI

GlowAI is an AI-powered skincare MVP for the Indian market. It uses Sera, a local Ollama-hosted model, to power skincare chat, routine generation, and ingredient conflict analysis while keeping the architecture independent of external AI APIs.

## Current Production Status

Ready for controlled MVP deployment after configuring Supabase (including Storage), Razorpay, and a production Ollama host.

Verified locally:

- `npm run lint`
- `npx tsc --noEmit`
- `npm test -- --runInBand`
- `npm run build`

## Core Features

- Skin quiz to generate AM/PM routines with Sera
- Ingredient conflict scanner with daily rate limits
- Floating Sera skincare assistant
- Supabase authentication and profile storage
- Glow Pro subscription flow with Razorpay
- Pro progress photo upload to private Supabase Storage
- Community, influencer, blog, and dermatologist surfaces

## Honest Capability Boundaries

These surfaces are intentionally safe zero-states until real providers or datasets are connected:

- Barcode image scanning returns `501` until a real scanner such as ZXing is integrated.
- Barcode product lookup returns no product until verified barcode identifiers are added to the catalog.
- Influencer commission reporting returns zero metrics until affiliate tracking is connected.
- Video analytics returns empty metrics until tracking events are collected.
- Security scans and audits do not fabricate findings.
- Virtual Dermatologist photo analysis is clearly marked simulated until a real vision model is integrated.

## AI Architecture

Sera runs through Ollama using `src/lib/sera.ts` and prompts in `src/lib/sera-prompts.ts`. Structured AI responses go through `src/lib/ai/sera-json-client.ts`.

The Ollama integration uses:

- `/api/generate`
- `stream: false`
- JSON mode for structured responses
- Request timeouts
- Configurable model name, token limit, and temperature

## Documentation

See `SETUP.md` for local development, Ollama setup, environment variables, deployment notes, and troubleshooting.