<div align="center">

<img src="docs/assets/hero.webp" alt="MoodShaker" width="100%" />

<br />

<h3>Name tonight's mood and watch the recipe being written — a bilingual AI bartender producing a checked recipe, a photograph, and a shareable menu card.</h3>

<p>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Version-3.8.0-F59E0B?style=flat&labelColor=0D1117" alt="Version 3.8.0" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-1F2937?style=flat&labelColor=0D1117&logo=nextdotjs&logoColor=E5E7EB" alt="Next.js 16" /></a>
  <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-Drizzle-1F2937?style=flat&labelColor=0D1117&logo=postgresql&logoColor=E5E7EB" alt="PostgreSQL + Drizzle" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1F2937?style=flat&labelColor=0D1117" alt="MIT License" /></a>
</p>

<p>
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#highlights">Highlights</a> &nbsp;·&nbsp;
  <a href="#preview">Preview</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#reference">Reference</a>
</p>

<sub><a href="README.md">简体中文</a> &nbsp;/&nbsp; <strong>English</strong></sub>

<br />

<img src="docs/assets/showcase.webp" alt="MoodShaker Showcase" width="100%" />

</div>

## Highlights

MoodShaker is neither a cocktail search engine nor an open-ended chat box. Every step from order intake to public menu is enforced by typed contracts:

- **One-Screen Closed Order** — Mood, strength, bottles at home, skill, and style fit one screen with common answers already chosen. They are closed vocabularies defined in `lib/domain/vocabulary.ts` and validated via Zod on the server — no brittle free-text parsing.
- **Watch It Being Written** — The model call is streamed and writes the guest's language first. Name, description, glass, ingredients, and steps reach the page one by one: in our runs the name took about 5 seconds and the full bilingual recipe about 45. This text is provisional: on a no-alcohol order every ingredient (and substitute) is checked before it is sent, and a repair clears the page and starts over.
- **Single-Source Bilingual Recipes** — The recipe shape lives once in `lib/domain/recipe.ts`. The model drafts Chinese and English versions separately; the server verifies alignment, Chinese text purity, spirit ownership, mocktail compliance, and the method (no fizz in the shaker, every ingredient used, amounts that match the strength), with at most one repair turn.
- **Photo-First Public Menu** — Image prompts are assembled server-side from the stored recipe, never accepted from the client. Generated images are converted to WebP and stored in Cloudflare R2; publishing without a photo returns `IMAGE_REQUIRED` (409).
- **Private by Default** — New drinks are reachable only with their one-time `editToken`. The server stores only its SHA-256 hash; the browser keeps it in `localStorage` and transmits it exclusively in POST bodies, never in URLs.
- **Shared Postgres Rate Limits** — Pours (4 per IP per 5 minutes), image generation (per-drink and per-IP), and publishing (10 per IP per hour) are counted in Postgres fixed windows so every instance shares one budget without silent in-memory fallback.
- **Bilingual Routing & Per-Request CSP** — `proxy.ts` resolves `/cn` and `/en` from cookie preference and `Accept-Language`, injecting a fresh Content Security Policy nonce on every localized request.

### Order Options

| Question | Options |
| --- | --- |
| Tonight's mood | `unwind` · `celebrate` · `blue` · `romantic` · `spark` · `reflect` |
| How strong | `none` · `light` · `medium` · `strong` |
| What's on your shelf | `gin` · `vodka` · `rum` · `tequila` · `whiskey` · `brandy` · `sparkling` (or none) |
| Your skill | `beginner` · `intermediate` · `advanced` |
| Classic or creative | `classic` · `creative` |
| A note | optional, up to 300 characters |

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

Open `http://localhost:3000`; locale routing redirects you to `/cn` or `/en`. Placing an order lands on a private drink page at `/en/drink/<id>`. After modifying `lib/ai/prompts.ts` or switching chat models, run `pnpm eval:recipes` to pour twelve contrasting orders side by side with timings and the reason for every send-back.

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

## Preview

One mood, one room: picking a mood recolours the whole screen, with one large drink in the middle and the mood set in large type.

<p align="center">
  <img src="docs/screenshots/home.webp" alt="The MoodShaker home page: a gin and tonic standing in a green room between two large characters, six moods below" width="900" />
  <br />
  <sub><strong>Home</strong> — Choosing a mood changes the room; order for that mood right below</sub>
</p>

<p align="center">
  <img src="docs/screenshots/questions.webp" alt="The order page: a drink on the left; mood, strength, bottles, skill, style and a note on one screen" width="900" />
  <br />
  <sub><strong>Order</strong> — One screen, with common answers already chosen</sub>
</p>

<p align="center">
  <img src="docs/screenshots/pouring.webp" alt="The waiting page: the glass fills layer by layer on the left while the recipe appears on the right" width="900" />
  <br />
  <sub><strong>Waiting</strong> — Name, ingredients and steps appear as they are written; a top-up has no volume, so it is hatched rather than measured</sub>
</p>

<p align="center">
  <img src="docs/screenshots/drink.webp" alt="The gin and tonic page: the cut-out drink on the left, the recipe on white paper on the right" width="900" />
  <br />
  <sub><strong>Recipe</strong> — Switch servings and units, or start the guided mix</sub>
</p>

<p align="center">
  <img src="docs/screenshots/gallery.webp" alt="The menu: drinks standing on one bar line, with mood filters, search and sorting above" width="900" />
  <br />
  <sub><strong>Public Menu</strong> — Filter by mood, spirit, flavour and strength; search and sort</sub>
</p>

<p align="center">
  <img src="docs/screenshots/home-mobile.webp" alt="The home page on a phone" width="300" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/guided-mobile.webp" alt="The guided mix on a phone: the current step, its amounts and the glass so far" width="300" />
  <br />
  <sub><strong>Phone</strong> — Home; the guided mix, with the amounts beside every step</sub>
</p>

## Architecture

One pour from order to public menu, with strict validation boundaries at every stage:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#111827', 'primaryTextColor': '#F3F4F6', 'primaryBorderColor': '#374151', 'lineColor': '#6B7280', 'secondaryColor': '#1F2937', 'tertiaryColor': '#0D1117', 'fontFamily': 'ui-sans-serif, system-ui, sans-serif'}}}%%
flowchart LR
    A["Order<br/>closed code fields"] --> B["POST /api/drinks<br/>orderSchema check"]
    B --> C["Bilingual Generation<br/>lib/ai/generate.ts"]
    C -.->|"SSE partial recipe"| W["Waiting page<br/>line by line"]
    C --> D["Server Validation<br/>at most 1 repair turn"]
    D --> E[("PostgreSQL<br/>private drink + editToken hash")]
    D --> F["Image Gen & WebP<br/>POST /api/drinks/:id/image"]
    F --> G[("Cloudflare R2<br/>WebP object")]
    E --> H["Private Drink Page<br/>/drink/:id"]
    G --> I{"Owner decides"}
    I -->|"Publish"| J["Public Menu<br/>/gallery · /cocktail/:slug"]
    I -->|"Retry"| K["Shake another"]

    classDef surface fill:#111827,stroke:#374151,color:#F3F4F6,stroke-width:1.2px
    classDef accent fill:#F59E0B,stroke:#F59E0B,color:#0D1117,stroke-width:1.2px
    class A,B,D,E,F,G,H,J,K,W surface
    class C,I accent
```

> [!WARNING]
> Rate limits key on visitor IP addresses, and proxy headers can be forged by clients. `docker-compose.yml` defaults to `TRUSTED_PROXY_HOPS=1` and `TRUST_CLOUDFLARE=true`; set `TRUST_CLOUDFLARE=false` whenever the app is not behind Cloudflare, and keep the origin closed to non-Cloudflare traffic when enabled. With neither configured, all visitors share a single bucket.

### API Overview

All drink endpoints accept and return JSON, except that `POST /api/drinks` can also answer as SSE. Reading a private drink, generating its photo, and publishing/unpublishing require `editToken` in the request body. Errors return `{ error: { code, requestId } }` with codes such as `IMAGE_REQUIRED`, `RATE_LIMITED`, or `INTERNAL`.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/drinks` | Pour. With `Accept: text/event-stream` it first sends `accepted` (the `id` and the one-time `editToken`), then stages, `partial` (the provisional recipe: `name`, `description`, `servingGlass`, `ingredient`, `step`, `written`, and `reset`, which clears what was shown) and `complete`; the client must read the pour back once through `POST /api/drinks/[id]` to claim it, after which a dropped connection loses nothing, while an unclaimed pour is cancelled 5 s after the connection drops. A JSON request waits for the finished drink and is cancelled if it disconnects |
| `POST` | `/api/drinks/[id]` | Read a private drink; body carries `editToken`. Answers `POUR_PENDING` (409) while it is still being made and `POUR_FAILED` (410) if it failed |
| `POST` | `/api/drinks/[id]/image` | Generate the photograph and its cut-out, convert to WebP, and store in R2 |
| `POST` | `/api/drinks/[id]/publish` | Publish to the public menu; requires a photo or returns `IMAGE_REQUIRED` (409) |
| `DELETE` | `/api/drinks/[id]/publish` | Unpublish from the menu while preserving the slug for later re-publish |
| `GET` | `/api/health` | Returns `200` when Postgres answers, `503` otherwise |

## Reference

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
<summary><strong>Scripts, Project Layout, CI/CD &amp; Contributing</strong></summary>

### Development & Test Scripts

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
| `pnpm eval:recipes [n …]` | Pours twelve contrasting orders and prints recipes, timing, and send-back reasons (incurs small model cost); `--saved` only checks stored recipes and calls no model |
| `pnpm seeds:build [n …]` | Regenerates seed menu recipes and photos into `scripts/seed-data.ts` and `public/drinks/` (incurs model cost) |
| `pnpm seeds:build cutouts` | Cuts the stored photographs out again without calling a model; originals are untouched |
| `pnpm cutouts:backfill` | Lists older R2 photographs with no cut-out; only `--write` cuts and uploads them to `R2_BUCKET`, originals untouched |
| `pnpm db:generate` | Generates versioned SQL migrations in `drizzle/` from Drizzle schema changes |
| `pnpm db:init` | Runs `pnpm db:migrate` followed by `pnpm db:seed` |

### Project Layout

```text
app/[lang]/              Pages: home, order, gallery, cocktail/[slug] (public), drink/[id] (private)
app/api/drinks/          POST pour · [id] read · [id]/image · [id]/publish (POST / DELETE)
app/api/health/          Health endpoint verifying Postgres connectivity
lib/domain/              Closed vocabulary codes, Zod recipe schema, order schema, slugs
lib/ai/                  Streaming model calls, incremental JSON parsing, prompts, order and method checks, bilingual generation
lib/db/                  Drizzle schema, drink queries, Postgres fixed-window rate limiter
lib/storage.ts           Image download → Sharp WebP conversion and cut-out → Cloudflare R2 upload
lib/dictionaries/        CN / EN copy constrained by one TypeScript interface
proxy.ts                 Locale detection redirect + per-request CSP nonce
drizzle/                 Versioned SQL migrations
```

### CI/CD Workflows & Container Startup

| Trigger | Workflow | Result |
| --- | --- | --- |
| Pull request | `ci.yml`, `image.yml` | Runs lint, typecheck, test, build, and Playwright smoke tests against the production build; test-builds image without pushing |
| Push to `main` | `image.yml` | After checks pass, pushes `sha-<7 chars>` and `latest` to GHCR |
| Push a `v*` tag | `image.yml`, `release.yml` | After checks pass, pushes `<version>` and `<major>.<minor>`, and creates a GitHub Release |

On startup, the container runs `pnpm db:migrate`, reconciles seed drinks against `scripts/seed-data.ts` (updating modified seeds and removing retired ones), and starts Next.js.

### Contributing

Working conventions for maintainers and agents are documented in [AGENTS.md](AGENTS.md); visual standards live in [DESIGN.md](DESIGN.md). Contributions must preserve:

- `pnpm` only (never introduce npm or yarn lockfiles);
- `/cn` and `/en` localized routes and `proxy.ts` locale detection;
- `editToken` transmitted exclusively in POST bodies and stored hashed (SHA-256);
- Postgres-backed shared rate limiting with no in-memory fallback;
- Schema changes generated via `pnpm db:generate` and verified locally with `pnpm db:init`.

</details>

---

<p align="center">
  <sub>MIT License &copy; <a href="https://github.com/Tendo33">Simon Sun (Tendo33)</a> · <a href="LICENSE">LICENSE</a></sub>
</p>
