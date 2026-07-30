<div align="center">

# ✨ GlowAI

### AI-powered skincare, built for the Indian market

_Sera — your local, private, always-on skincare companion_

[![Made with Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Ollama](https://img.shields.io/badge/Ollama-000000?style=for-the-badge&logo=ollama&logoColor=white)](https://ollama.com/)
[![Razorpay](https://img.shields.io/badge/Razorpay-0C2451?style=for-the-badge&logo=razorpay&logoColor=white)](https://razorpay.com/)

[![Stars](https://img.shields.io/github/stars/Ayushi-ninja/GlowAI?style=flat-square&color=ff69b4)](https://github.com/Ayushi-ninja/GlowAI/stargazers)
[![Forks](https://img.shields.io/github/forks/Ayushi-ninja/GlowAI?style=flat-square&color=blue)](https://github.com/Ayushi-ninja/GlowAI/forks)
[![Last Commit](https://img.shields.io/github/last-commit/Ayushi-ninja/GlowAI?style=flat-square)](https://github.com/Ayushi-ninja/GlowAI/commits/main/)
[![License](https://img.shields.io/badge/license-unspecified-lightgrey?style=flat-square)](#)

</div>

---

## 📖 Table of Contents

- [About](#-about)
- [Production Status](#-production-status)
- [Core Features](#-core-features)
- [Honest Capability Boundaries](#-honest-capability-boundaries)
- [AI Architecture](#-ai-architecture)
- [Tech Stack](#-tech-stack)
- [Documentation](#-documentation)

---

## 💡 About

**GlowAI** is an AI-powered skincare MVP tailored for the Indian market. At its core is **Sera**, a locally-hosted [Ollama](https://ollama.com/) model that powers skincare chat, personalized routine generation, and ingredient conflict analysis — all without relying on external AI APIs, keeping the architecture self-contained and private.

---

## 🚦 Production Status

> **Status:** Ready for controlled MVP deployment after configuring Supabase (including Storage), Razorpay, and a production Ollama host.

Verified locally:

| Check | Command |
|---|---|
| ✅ Lint | `npm run lint` |
| ✅ Type check | `npx tsc --noEmit` |
| ✅ Tests | `npm test -- --runInBand` |
| ✅ Build | `npm run build` |

---

## 🌟 Core Features

| Feature | Description |
|---|---|
| 🧴 **Skin Quiz** | Generates personalized AM/PM routines with Sera |
| ⚗️ **Ingredient Conflict Scanner** | Flags conflicts, with daily rate limits |
| 💬 **Floating Sera Assistant** | Always-available skincare chat companion |
| 🔐 **Auth & Profiles** | Supabase-backed authentication and storage |
| 💳 **Glow Pro Subscription** | Razorpay-powered payment flow |
| 📸 **Pro Progress Photos** | Private uploads to Supabase Storage |
| 🌐 **Community Surfaces** | Community, influencer, blog & dermatologist areas |

---

## 🔍 Honest Capability Boundaries

GlowAI is transparent about what's real and what's a safe placeholder — no fabricated data, no fake results:

- 🚫 Barcode image scanning → returns `501` until a real scanner (e.g. ZXing) is integrated
- 🚫 Barcode product lookup → returns no product until verified identifiers are catalogued
- 📊 Influencer commission reporting → zero metrics until affiliate tracking is connected
- 📊 Video analytics → empty metrics until tracking events are collected
- 🛡️ Security scans & audits → never fabricate findings
- 🩺 Virtual Dermatologist photo analysis → clearly marked **simulated** until a real vision model is integrated

---

## 🧠 AI Architecture

Sera runs through **Ollama**, orchestrated via:

```
src/lib/sera.ts              → core Sera logic
src/lib/sera-prompts.ts      → prompt templates
src/lib/ai/sera-json-client.ts → structured AI responses
```

The Ollama integration includes:

- 🔗 `/api/generate` endpoint
- ⏱️ `stream: false`
- 🧩 JSON mode for structured responses
- ⏳ Request timeouts
- ⚙️ Configurable model name, token limit & temperature

---

## 🛠️ Tech Stack

<div align="center">

| Layer | Technology |
|---|---|
| Framework | Next.js |
| Styling | Tailwind CSS |
| Backend / Auth / Storage | Supabase |
| Payments | Razorpay |
| Local AI Model | Ollama (Sera) |
| Mobile | `mobile/` directory |

</div>

---

## 📚 Documentation

Full setup instructions — local development, Ollama configuration, environment variables, deployment notes, and troubleshooting — live in **`SETUP.md`**.

---

<div align="center">

Made with 🧴 + 🤖 by [Ayushi-ninja](https://github.com/Ayushi-ninja)

</div>
