<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero-light.svg">
  <img alt="MoodShaker" src="docs/assets/hero-light.svg" width="100%">
</picture>

<br/>

<p><strong>Answer four questions, get a drink for tonight — a bilingual AI bartender producing a verified recipe, a photograph, and a shareable menu card.</strong></p>

<p>
  <a href="package.json"><img src="https://img.shields.io/badge/Version-2.0.0-D97706?style=flat-square&labelColor=18181B" alt="Version 2.0.0" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-27272A?style=flat-square&labelColor=18181B&logo=nextdotjs&logoColor=E4E4E7" alt="Next.js 16" /></a>
  <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-Drizzle-27272A?style=flat-square&labelColor=18181B&logo=postgresql&logoColor=E4E4E7" alt="PostgreSQL + Drizzle" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-%E2%89%A522-3F3F46?style=flat-square&labelColor=18181B&logo=nodedotjs&logoColor=E4E4E7" alt="Node.js >= 22" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-3F3F46?style=flat-square&labelColor=18181B" alt="MIT License" /></a>
</p>

<p>
  <a href="#capabilities">Capabilities</a> &nbsp;&middot;&nbsp;
  <a href="#preview">Preview</a> &nbsp;&middot;&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;&middot;&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;&middot;&nbsp;
  <a href="#reference">Reference</a>
</p>

<sub><a href="README.md">简体中文</a> &nbsp;·&nbsp; <strong>English</strong></sub>

</div>

---

## Capabilities

MoodShaker is neither a cocktail search engine nor an open-ended chat box. Every step from order intake to public menu is enforced by typed contracts:

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 · Four-Question Closed Order</h3>
      Mood, strength, shelf spirits, and style are closed vocabularies defined in <code>lib/domain/vocabulary.ts</code> and validated via Zod on the server — no brittle free-text parsing.
    </td>
    <td width="50%" valign="top">
      <h3>02 · Single-Source Bilingual Recipes</h3>
      The recipe shape lives once in <code>lib/domain/recipe.ts</code>. The model drafts Chinese and English versions separately; the server checks alignment, Chinese text purity, spirit ownership, and mocktail compliance with at most one repair turn.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 · Photo-First Public Menu</h3>
      Image prompts are assembled server-side from the stored recipe, never accepted from the client. Generated images are converted to WebP and stored in Cloudflare R2; publishing without a photo returns <code>IMAGE_REQUIRED</code> (409).
    </td>
    <td width="50%" valign="top">
      <h3>04 · Private by Default</h3>
      New drinks are reachable only with their one-time <code>editToken</code>. The server stores only its SHA-256 hash; the browser keeps it in <code>localStorage</code> and transmits it exclusively in POST bodies, never in URLs.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>05 · Shared Postgres Rate Limits</h3>
      Pours (4 per IP per 5 minutes), image generation (per-drink and per-IP), and publishing (10 per IP per hour) are counted in Postgres fixed windows so every instance shares one budget without silent in-memory fallback.
    </td>
    <td width="50%" valign="top">
      <h3>06 · Bilingual Routing &amp; Per-Request CSP</h3>
      <code>proxy.ts</code> resolves <code>/cn</code> and <code>/en</code> from cookie preference and <code>Accept-Language</code>, injecting a fresh Content Security Policy nonce on every localized request.
    </td>
  </tr>
</table>

### Questionnaire Dimensions

| Question | Options |
| --- | --- |
| Tonight's mood | `unwind` · `celebrate` · `blue` · `romantic` · `spark` · `reflect` |
| How strong | `none` · `light` · `medium` · `strong` |
| What's on your shelf | `gin` · `vodka` · `rum` · `tequila` · `whiskey` · `brandy` · `sparkling` (or none) |
| Classic or creative | `classic` · `creative` |

---

## Preview

Light paper, generous typography, and every drink presented as a numbered order ticket. The home page starts with mood selection and advances all four questions inside one screen:

<div align="center">
  <img src="docs/screenshots/home.webp" alt="The MoodShaker home page: six mood swatches on the left, a Dusk Berries cocktail on the right" width="900">
</div>

<br/>

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/questions.webp" alt="The first question: six moods, each paired with a drink photo and a one-line explanation" width="100%">
      <br/><sub><strong>Questionnaire</strong> · Six moods paired with photography and flavor cues</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/drink.webp" alt="The Gin & Tonic page: photo, name in both languages, tasting note, and an order ticket listing base spirit, strength, glass, time and flavour" width="100%">
      <br/><sub><strong>Drink Detail</strong> · Photo, bilingual title, and numbered order ticket</sub>
    </td>
  </tr>
</table>

The public menu filters across two rows — by mood and by base spirit — with one photo card per drink:

<div align="center">
  <img src="docs/screenshots/gallery.webp" alt="The menu: one row filters by mood, the next by base spirit, with a photo card for each drink" width="900">
</div>

<br/>

<div align="center">
  <img src="docs/screenshots/home-mobile.webp" alt="The home page on a phone: the title, one drink standing on its mood's colour, and the six mood swatches below" width="300">
  <br/><sub><strong>Mobile Home</strong> · The drink leads on narrow viewports, followed by mood swatches</sub>
</div>

---

## Quick Start

> [!IMPORTANT]
> Requires **Node.js ≥ 22**, **pnpm** (do not introduce npm or yarn lockfiles), and a reachable **PostgreSQL** instance. Rate limits live in Postgres with no in-memory fallback.

### Local Development

```bash
pnpm install
cp .env.example .env
pnpm db:init
pnpm dev
```

Fill in at least `OPENAI_API_KEY` and `DATABASE_URL` in `.env`, plus `IMAGE_API_KEY` and R2 credentials if you want generated photographs. `pnpm db:init` applies SQL migrations and seeds the classic drinks.

Open `http://localhost:3000`; locale routing redirects you to `/cn` or `/en`. Completing the four questions lands on a private drink page at `/en/drink/<id>`.

### Production Deployment (Docker Compose)

CI builds and publishes multi-arch images to `ghcr.io/tendo33/moodshaker` (`linux/amd64`, `linux/arm64`). Production hosts only pull:

```bash
cp .env.example .env
docker compose pull && docker compose up -d
```

Pin or roll back with `IMAGE_TAG=sha-abc1234 docker compose up -d`. To build and run your local checkout instead, layer the build override:

```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

> [!TIP]
> After modifying `lib/ai/prompts.ts` or switching chat models, run `pnpm eval:recipes` to pour eight contrasting orders side by side with latency and repair-turn stats.

---

## Architecture

One pour from questionnaire to public menu, with strict validation boundaries at every stage:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#18181B', 'primaryTextColor': '#F4F4F5', 'primaryBorderColor': '#3F3F46', 'lineColor': '#71717A', 'secondaryColor': '#27272A', 'tertiaryColor': '#09090B', 'fontFamily': 'ui-sans-serif, system-ui, sans-serif'}}}%%
flowchart LR
    A["Questionnaire<br/>4 closed code fields"] --> B["POST /api/drinks<br/>orderSchema check"]
    B --> C["Bilingual Generation<br/>lib/ai/generate.ts"]
    C --> D["Server Validation<br/>at most 1 repair turn"]
    D --> E[("PostgreSQL<br/>private drink + editToken hash")]
    D --> F["Image Gen & WebP<br/>POST /api/drinks/:id/image"]
    F --> G[("Cloudflare R2<br/>WebP object")]
    E --> H["Private Drink Page<br/>/drink/:id"]
    G --> I{"Owner decides"}
    I -->|"Publish"| J["Public Menu<br/>/gallery · /cocktail/:slug"]
    I -->|"Retry"| K["Shake another"]

    classDef surface fill:#18181B,stroke:#3F3F46,color:#F4F4F5,stroke-width:1.2px
    classDef accent fill:#D97706,stroke:#D97706,color:#FFFFFF,stroke-width:1.2px
    class A,B,D,E,F,G,H,J,K surface
    class C,I accent
```

> [!WARNING]
> Rate limits key on visitor IP addresses, and proxy headers can be forged by clients. `docker-compose.yml` defaults to `TRUSTED_PROXY_HOPS=1` and `TRUST_CLOUDFLARE=true`; set `TRUST_CLOUDFLARE=false` whenever the app is not behind Cloudflare, and keep the origin closed to non-Cloudflare traffic when enabled. With neither configured, all visitors share a single bucket.

---

## Reference

<details>
<summary><strong>API Reference</strong></summary>

All drink endpoints accept and return JSON. Reading a private drink, generating its photo, and publishing/unpublishing require `editToken` in the request body:

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/drinks` | Pour: validate the order, generate the recipe, return the drink and its one-time `editToken` |
| `POST` | `/api/drinks/[id]` | Read a private drink; body carries `editToken` |
| `POST` | `/api/drinks/[id]/image` | Generate the photograph, convert to WebP, and store in R2 |
| `POST` | `/api/drinks/[id]/publish` | Publish to the public menu; requires a photo or returns `IMAGE_REQUIRED` (409) |
| `DELETE` | `/api/drinks/[id]/publish` | Unpublish from the menu while preserving the slug for later re-publish |
| `GET` | `/api/health` | Returns `200` when Postgres answers, `503` otherwise |

Errors return `{ error: { code, requestId } }` with codes such as `IMAGE_REQUIRED`, `RATE_LIMITED`, or `INTERNAL`; include `requestId` when reporting issues.

</details>

<details>
<summary><strong>Environment Variables &amp; Image Providers</strong></summary>

All variables are documented in `.env.example`; defaults below match that template:

| Variable | Purpose | Default |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/moodshaker` |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL` | Any OpenAI-compatible chat endpoint and model | `https://api.siliconflow.cn/v1`, `deepseek-ai/DeepSeek-V3.2` |
| `OPENAI_SUPPORTS_JSON_SCHEMA` | Enable `json_schema` only once the endpoint enforces it | `false` |
| `OPENAI_DISABLE_THINKING` | Sends `enable_thinking=false` for hybrid models such as Qwen3 | `false` |
| `IMAGE_PROVIDER` | `siliconflow` (Qwen-Image payload) or `openai` (OpenAI Images payload) | `siliconflow` |
| `IMAGE_API_URL`, `IMAGE_API_KEY`, `IMAGE_MODEL` | Image generation endpoint, key, and model | `https://api.siliconflow.cn/v1/images/generations`, `Qwen/Qwen-Image` |
| `IMAGE_FETCH_HOST_ALLOWLIST` | Extra allowed hosts for returned image URLs (comma-separated) | empty |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL` | Cloudflare R2 object storage | `moodshaker-images`, `https://img.moodshaker.de` |
| `SITE_URL` | Canonical site URL for metadata, sitemap, and JSON-LD | `https://moodshaker.de` |
| `TRUSTED_PROXY_HOPS` | Reverse proxies in front of the app; `0` places all visitors in one bucket | `0` (`1` in compose) |
| `TRUST_CLOUDFLARE` | Trust `cf-connecting-ip`; enable only when the origin is closed to direct traffic | `false` (`true` in compose) |

**OpenAI Images-compatible provider example:**

```bash
IMAGE_PROVIDER=openai
IMAGE_API_URL="https://c2a.apimux.cc/v1/images/generations"
IMAGE_API_KEY=""
IMAGE_MODEL="gpt-image-2.6"
```

In `openai` mode, requests send `model`, `prompt`, `size` (`1024x1024`), `quality` (`high`), and `n` (`1`). The client waits up to 120 seconds and retries 429 or 5xx responses twice (timeouts are not retried). Both `b64_json` and temporary URL payloads pass through the same WebP/R2 pipeline; external URL downloads are restricted to the host of `IMAGE_API_URL`, built-in SiliconFlow hosts, or `IMAGE_FETCH_HOST_ALLOWLIST`.

</details>

<details>
<summary><strong>Scripts &amp; Database Migrations</strong></summary>

```bash
pnpm test          # Unit tests (node --test across tests/**/*.test.ts)
pnpm test:e2e      # Playwright smoke test (starts pnpm dev automatically; set E2E_BASE_URL for an existing server)
pnpm typecheck     # next typegen && tsc --noEmit
pnpm lint          # ESLint
pnpm build         # Production build
```

Model-calling and seed maintenance scripts:

| Command | Purpose |
| --- | --- |
| `pnpm eval:recipes [n …]` | Pours eight contrasting orders and prints recipes, timing, and repair turns (incurs small model cost) |
| `pnpm seeds:build [n …]` | Regenerates seed menu recipes and photos into `scripts/seed-data.ts` and `public/drinks/` (incurs model cost) |
| `pnpm seeds:build stages` | Reshoots the two still lifes on the home page (incurs model cost) |
| `pnpm seeds:build reframe` | Re-processes stored photographs without calling a model |
| `pnpm db:generate` | Generates versioned SQL migrations in `drizzle/` from Drizzle schema changes |
| `pnpm db:init` | Runs `pnpm db:migrate` followed by `pnpm db:seed` |

</details>

<details>
<summary><strong>Project Layout</strong></summary>

```text
app/[lang]/              Pages: home, questions, gallery, cocktail/[slug] (public), drink/[id] (private)
app/api/drinks/          POST pour · [id] read · [id]/image · [id]/publish (POST / DELETE)
app/api/health/          Health endpoint verifying Postgres connectivity
lib/domain/              Closed vocabulary codes, Zod recipe schema, order schema, slugs
lib/ai/                  Provider clients, prompts, bilingual generation with single repair turn
lib/db/                  Drizzle schema, drink queries, Postgres fixed-window rate limiter
lib/storage.ts           Image download → Sharp WebP conversion → Cloudflare R2 upload
lib/dictionaries/        CN / EN copy constrained by one TypeScript interface
proxy.ts                 Locale detection redirect + per-request CSP nonce
drizzle/                 Versioned SQL migrations
```

</details>

<details>
<summary><strong>CI/CD Workflows &amp; Container Startup</strong></summary>

| Trigger | Workflow | Result |
| --- | --- | --- |
| Pull request | `ci.yml`, `image.yml` | Runs lint, typecheck, test, build, and Playwright smoke tests against the production build; test-builds image without pushing |
| Push to `main` | `image.yml` | After checks pass, pushes `sha-<7 chars>` and `latest` to GHCR |
| Push a `v*` tag | `image.yml`, `release.yml` | After checks pass, pushes `<version>` and `<major>.<minor>`, and creates a GitHub Release |

On startup, the container runs `pnpm db:migrate`, reconciles seed drinks against `scripts/seed-data.ts` (updating modified seeds and removing retired ones), and starts Next.js.

</details>

<details>
<summary><strong>Contributing</strong></summary>

Working conventions for maintainers and agents are documented in [AGENTS.md](AGENTS.md); visual standards live in [DESIGN.md](DESIGN.md). Contributions must preserve:

- `pnpm` only (never introduce npm or yarn lockfiles);
- `/cn` and `/en` localized routes and `proxy.ts` locale detection;
- `editToken` transmitted exclusively in POST bodies and stored hashed (SHA-256);
- Postgres-backed shared rate limiting with no in-memory fallback;
- Schema changes generated via `pnpm db:generate` and verified locally with `pnpm db:init`.

</details>

---

<div align="center">
  <sub>MIT License &copy; <a href="https://github.com/Tendo33">Simon Sun (Tendo33)</a> · <a href="LICENSE">LICENSE</a></sub>
</div>
