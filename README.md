<div align="center">

<img src="docs/assets/hero.webp" alt="MoodShaker" width="100%" />

<br />

<h3>说说今晚的心情，看着一杯酒的配方被写出来——中英双语 AI 调酒师，输出校验过的配方、酒的照片与可带走的酒单卡。</h3>

<p>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Version-3.9.1-F59E0B?style=flat&labelColor=0D1117" alt="Version 3.9.1" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-1F2937?style=flat&labelColor=0D1117&logo=nextdotjs&logoColor=E5E7EB" alt="Next.js 16" /></a>
  <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-Drizzle-1F2937?style=flat&labelColor=0D1117&logo=postgresql&logoColor=E5E7EB" alt="PostgreSQL + Drizzle" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1F2937?style=flat&labelColor=0D1117" alt="MIT License" /></a>
</p>

<p>
  <a href="#快速开始">快速开始</a> &nbsp;·&nbsp;
  <a href="#核心亮点">核心亮点</a> &nbsp;·&nbsp;
  <a href="#界面预览">界面预览</a> &nbsp;·&nbsp;
  <a href="#工作原理">工作原理</a> &nbsp;·&nbsp;
  <a href="#参考手册">参考手册</a>
</p>

<sub><strong>简体中文</strong> &nbsp;/&nbsp; <a href="README_en.md">English</a></sub>

<br />

<img src="docs/assets/showcase.webp" alt="MoodShaker Showcase" width="100%" />

</div>

## 核心亮点

MoodShaker 不是鸡尾酒配方搜索页，也不是开放式聊天框。点单与产出全链路都有结构化约束：

- **一屏封闭式点单** — 心情、烈度、家里的酒、手艺与风格在一屏内选完，常见答案已预选；选项均由 `lib/domain/vocabulary.ts` 定义为封闭代码词表，服务端按 Zod Schema 校验，不依赖脆弱的自由文本解析。
- **边写边看** — 模型调用是流式的，先写访客的语言。酒名、描述、杯型、原料与步骤逐条推到页面，实测酒名约 5 秒出现，完整双语配方约 45 秒。这些内容是未定稿：无酒精订单的每味原料（含替代品）通过检查才会推送，触发修复时页面会清空重写。
- **双语配方单点定义** — 配方结构在 `lib/domain/recipe.ts` 唯一定义。模型按中英文各写一遍后，服务端校验两版逐项对齐、中文无夹杂英文、基酒合规与无酒精约束，并检查做法（如气泡饮料不进摇壶、原料都被用到、用量与烈度相符），最多执行一次自动修复。
- **照片驱动的公开酒单** — 生图提示词由服务端基于入库配方拼接，不接受请求传入；生成结果转为 WebP 存入 Cloudflare R2。无照片的酒不可上架，接口返回 `IMAGE_REQUIRED`（409）。
- **默认私有与单次令牌** — 新调出的酒仅凭 `editToken` 访问。令牌仅在创建时返回一次，数据库只存 SHA-256 哈希，浏览器存于 `localStorage` 且只通过 POST body 传递，绝不进入 URL。
- **PostgreSQL 共享限流** — 调酒（每 IP 每 5 分钟 4 次）、生图（单杯与 IP 双重限流）与上架（每 IP 每小时 10 次）全部基于 Postgres 固定窗口计数，多实例共享预算且拒绝静默降级。
- **双语路由与每请求 CSP** — `proxy.ts` 根据 Cookie 与 `Accept-Language` 自动跳转到 `/cn` 或 `/en`，同时为每个页面请求生成独立 CSP nonce。

### 点单选项

| 问题 | 可选代码 |
| --- | --- |
| 今晚的心情 | `unwind` 放松 · `celebrate` 庆祝 · `blue` 低落 · `romantic` 浪漫 · `spark` 提神 · `reflect` 独处 |
| 想喝多烈 | `none` 无酒精 · `light` · `medium` · `strong` |
| 家里有的酒 | `gin` · `vodka` · `rum` · `tequila` · `whiskey` · `brandy` · `sparkling`（可全不选） |
| 你的手艺 | `beginner` · `intermediate` · `advanced` |
| 经典还是创意 | `classic` · `creative` |
| 叮嘱一句 | 选填，最多 300 字 |

## 快速开始

> [!IMPORTANT]
> 本项目需要 **Node.js ≥ 22**、**pnpm**（不要引入 npm / yarn lockfile）以及可连接的 **PostgreSQL**。限流计数直接落在 Postgres，没有内存兜底版本。

### 本地开发

```bash
pnpm install
cp .env.example .env
pnpm db:init
pnpm dev
```

在 `.env` 中至少填写 `OPENAI_API_KEY` 与 `DATABASE_URL`；如需生成酒的照片，再填写 `IMAGE_API_KEY` 及 R2 配置。`pnpm db:init` 会执行版本化迁移并写入示例经典酒。

打开 `http://localhost:3000`，语言跳转会自动带到 `/cn` 或 `/en`。下单后会停在私有酒页面 `/cn/drink/<id>`。修改 `lib/ai/prompts.ts` 或切换对话模型后，可运行 `pnpm eval:recipes` 用十二组差异明显的点单并排输出配方、耗时与被退回的原因。

### 生产部署（Docker Compose）

镜像由 CI 构建并推送至 `ghcr.io/tendo33/moodshaker`（支持 `linux/amd64` 与 `linux/arm64`），服务器只需拉取运行：

```bash
cp .env.example .env
docker compose pull && docker compose up -d
```

固定或回滚版本使用 `IMAGE_TAG=sha-abc1234 docker compose up -d`；如需基于当前源码本地构建，叠加 build override：

```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

## 界面预览

一种心情，一间屋子：选中心情，整屏换色。中间一杯大图，两侧是心情的两个大字。

<p align="center">
  <img src="docs/screenshots/home.webp" alt="MoodShaker 首页：绿色的屋子里立着一杯金汤力，两侧是「放」「松」两个大字，下面是六个心情" width="900" />
  <br />
  <sub><strong>首页</strong> — 选心情就是换房间，下方直接按这个心情下单</sub>
</p>

<p align="center">
  <img src="docs/screenshots/questions.webp" alt="点单页：左边一杯酒，右边一屏列出心情、烈度、家里的酒、手艺、风格和叮嘱" width="900" />
  <br />
  <sub><strong>点单</strong> — 一屏问完，常见答案已经选好，不改也能直接下单</sub>
</p>

<p align="center">
  <img src="docs/screenshots/pouring.webp" alt="等待页：左边的杯子按原料一层层装满，右边的配方正在逐条出现" width="900" />
  <br />
  <sub><strong>等待</strong> — 酒名、原料和步骤边写边出现；「加满」没有毫升数，用虚线斜纹表示</sub>
</p>

<p align="center">
  <img src="docs/screenshots/drink.webp" alt="金汤力配方页：左边是抠出来的酒，右边白纸上是名称、描述、跟着调按钮和原料用量" width="900" />
  <br />
  <sub><strong>配方</strong> — 可切换杯数和单位，也可以进入跟着调</sub>
</p>

<p align="center">
  <img src="docs/screenshots/gallery.webp" alt="酒单：每杯酒立在同一条吧台线上，上方是心情筛选、搜索和排序" width="900" />
  <br />
  <sub><strong>公开酒单</strong> — 按心情、基酒、风味和烈度筛选，支持搜索和排序</sub>
</p>

<p align="center">
  <img src="docs/screenshots/home-mobile.webp" alt="手机上的首页" width="300" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/guided-mobile.webp" alt="手机上的跟着调：当前步骤、所需用量和杯中进度" width="300" />
  <br />
  <sub><strong>手机</strong> — 首页；跟着调，每一步都写着这一步要用的量</sub>
</p>

## 工作原理

一次调酒从点单到上架，每个边界都有明确的数据契约：

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#111827', 'primaryTextColor': '#F3F4F6', 'primaryBorderColor': '#374151', 'lineColor': '#6B7280', 'secondaryColor': '#1F2937', 'tertiaryColor': '#0D1117', 'fontFamily': 'ui-sans-serif, system-ui, sans-serif'}}}%%
flowchart LR
    A["点单<br/>封闭代码字段"] --> B["POST /api/drinks<br/>orderSchema 校验"]
    B --> C["双语配方生成<br/>lib/ai/generate.ts"]
    C -.->|"SSE 部分配方"| W["等待页<br/>逐条显示"]
    C --> D["服务端对齐与合规校验<br/>最多 1 次修复"]
    D --> E[("PostgreSQL<br/>私有酒 + editToken 哈希")]
    D --> F["生图并转 WebP<br/>POST /api/drinks/:id/image"]
    F --> G[("Cloudflare R2<br/>WebP 静态图")]
    E --> H["私有酒页面<br/>/drink/:id"]
    G --> I{"主人决定"}
    I -->|"上架"| J["公开酒单<br/>/gallery · /cocktail/:slug"]
    I -->|"不满意"| K["再调一杯"]

    classDef surface fill:#111827,stroke:#374151,color:#F3F4F6,stroke-width:1.2px
    classDef accent fill:#F59E0B,stroke:#F59E0B,color:#0D1117,stroke-width:1.2px
    class A,B,D,E,F,G,H,J,K,W surface
    class C,I accent
```

> [!WARNING]
> 限流按访客 IP 计数，而代理请求头可被客户端伪造。`docker-compose.yml` 默认设置 `TRUSTED_PROXY_HOPS=1` 与 `TRUST_CLOUDFLARE=true`；若站点不在 Cloudflare 后方，务必将 `TRUST_CLOUDFLARE` 设为 `false`，且启用时源站只应接受 Cloudflare 回源。两项均为关闭时，所有访客共用一个限流桶。

### API 接口一览

生图请求最多等 25 秒：到时照片还没好，返回 200 并带 `photoPending: true`，之后以 `watch: true` 再问即可，不会重复生成或计费。进行中的照片记在 `photos` 表里，服务重启后由新进程接着做完。

除 `POST /api/drinks` 可协商为 SSE 外，所有酒相关接口均收发 JSON。读取私有酒、生成图片与上架/撤下均需在请求体中携带 `editToken`；错误响应统一格式为 `{ error: { code, requestId } }`（常见错误码：`IMAGE_REQUIRED`、`RATE_LIMITED`、`INTERNAL`）。

| Method | Path | 用途 |
| --- | --- | --- |
| `POST` | `/api/drinks` | 调酒。`Accept: text/event-stream` 时先推 `accepted`（`id` 与仅出现一次的 `editToken`），再推阶段、`partial`（未定稿的部分配方：`name`、`description`、`servingGlass`、`ingredient`、`step`、`written`，以及要求清空重写的 `reset`）与 `complete`；客户端须立即用 `POST /api/drinks/[id]` 读回一次以认领，之后断线不影响结果，未认领的在断线 5 秒后取消。JSON 请求则等配方完成后一并返回，中途断开即取消 |
| `POST` | `/api/drinks/[id]` | 读取私有酒；请求体携带 `editToken`。还在调时返回 `POUR_PENDING`（409），调失败返回 `POUR_FAILED`（410） |
| `POST` | `/api/drinks/[id]/image` | 生成照片，与抠图一起转为 WebP 并上传至 R2 |
| `POST` | `/api/drinks/[id]/publish` | 上架到公开酒单；要求已有照片，否则返回 `IMAGE_REQUIRED`（409） |
| `DELETE` | `/api/drinks/[id]/publish` | 从公开酒单撤下，保留 slug 以便后续再次上架 |
| `GET` | `/api/health` | Postgres 可达时返回 `200`，不可达时返回 `503` |

## 参考手册

<details>
<summary><strong>环境变量与生图供应商配置</strong></summary>

所有配置项及注释均位于 `.env.example`，下表列出默认取值：

| 变量 | 用途 | 默认值 |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL 连接串 | `postgresql://postgres:postgres@localhost:5432/moodshaker` |
| `OPENAI_API_KEY`、`OPENAI_BASE_URL`、`OPENAI_MODEL` | 任意 OpenAI 兼容对话接口与模型 | `https://api.siliconflow.cn/v1`、`deepseek-ai/DeepSeek-V3.2` |
| `OPENAI_SUPPORTS_JSON_SCHEMA` | 仅在确认接口强制执行 `json_schema` 时开启 | `false` |
| `OPENAI_DISABLE_THINKING` | 发送 `enable_thinking=false`，供 Qwen3 等混合模型使用 | `false` |
| `IMAGE_PROVIDER` | `siliconflow`（Qwen-Image 请求体）或 `openai`（OpenAI Images 请求体） | `siliconflow` |
| `IMAGE_API_URL`、`IMAGE_API_KEY`、`IMAGE_MODEL` | 生图接口地址、密钥与模型 | `https://api.siliconflow.cn/v1/images/generations`、`Qwen/Qwen-Image` |
| `IMAGE_FETCH_HOST_ALLOWLIST` | 图片 URL 额外允许下载的来源主机（逗号分隔） | 空 |
| `R2_ACCOUNT_ID`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`、`R2_BUCKET`、`R2_PUBLIC_BASE_URL` | Cloudflare R2 图片存储 | `moodshaker-images`、`https://img.moodshaker.de` |
| `SITE_URL` | metadata、sitemap 与 JSON-LD 的规范站点地址 | `https://moodshaker.de` |
| `TRUSTED_PROXY_HOPS` | 应用前的反向代理层数；为 `0` 时所有访客共用一个限流桶 | `0`（compose 默认 `1`） |
| `TRUST_CLOUDFLARE` | 是否信任 `cf-connecting-ip`；仅源站屏蔽非 Cloudflare 回源时开启 | `false`（compose 默认 `true`） |

**OpenAI Images 兼容供应商示例：**

```bash
IMAGE_PROVIDER=openai
IMAGE_API_URL="https://c2a.apimux.cc/v1/images/generations"
IMAGE_API_KEY=""
IMAGE_MODEL="gpt-image-2.6"
```

在 `openai` 模式下，请求体包含 `model`、`prompt`、`size`（`1024x1024`）、`quality`（`high`）与 `n`（`1`）。客户端超时等待 120 秒（超时不重试）；5xx 或断线最多共试三次；遇到 429 会降低同时请求数并排队重试，最长五分钟，账户额度用尽（`insufficient_quota`）则立即失败。无论返回 `b64_json` 还是临时 URL，都会经相同路径转 WebP 并存入 R2；下载外链仅允许 `IMAGE_API_URL` 同源主机、内置硅基流动主机或 `IMAGE_FETCH_HOST_ALLOWLIST` 中的主机。

</details>

<details>
<summary><strong>开发脚本、目录结构、CI/CD 与贡献约定</strong></summary>

### 开发与测试脚本

```bash
pnpm test          # 单元测试（node --test，覆盖 tests/**/*.test.ts）
pnpm test:e2e      # Playwright 冒烟测试（自动启动 pnpm dev，可设 E2E_BASE_URL 指向已有服务）
pnpm typecheck     # next typegen && tsc --noEmit
pnpm lint          # ESLint
pnpm build         # 生产构建
```

模型调用与种子维护脚本（标注费用项会真实调用模型）：

| 命令 | 说明 |
| --- | --- |
| `pnpm eval:recipes [n …]` | 跑十二组差异点单，并排打印配方、耗时与被退回的原因（产生少量模型费用）；`--saved` 只检查已存的配方，不调用模型 |
| `pnpm seeds:build [n …]` | 重新生成示例酒单配方与照片，写入 `scripts/seed-data.ts` 与 `public/drinks/`（产生模型费用） |
| `pnpm seeds:build cutouts` | 不调用模型，从已有照片重新抠图，原图不变 |
| `pnpm cutouts:backfill` | 列出 R2 中缺少抠图的旧照片；加 `--write` 才会抠图并上传到 `R2_BUCKET`，原图不变 |
| `pnpm font:headlines` | 按中文词典里的标题重新生成标题字体子集；改了中文标题后运行（会访问 Google Fonts） |
| `pnpm db:generate` | 根据 Drizzle schema 在 `drizzle/` 生成版本化 SQL 迁移 |
| `pnpm db:init` | 依次执行 `pnpm db:migrate` 与 `pnpm db:seed` |

### 项目目录结构

```text
app/[lang]/              页面：首页、点单、酒单、cocktail/[slug]（公开）、drink/[id]（私有）
app/api/drinks/          POST 调酒 · [id] 读取 · [id]/image 生图 · [id]/publish 上架/撤下
app/api/health/          健康检查（检查 Postgres 连通性）
lib/domain/              封闭词表代码、配方 schema（zod）、点单 schema、slug
lib/ai/                  流式模型调用、增量 JSON 解析、提示词、订单与做法校验、双语生成
lib/db/                  Drizzle schema、酒单查询、基于 Postgres 的固定窗口限流
lib/storage.ts           图片下载 → Sharp 转 WebP 并抠图 → 上传 Cloudflare R2
lib/dictionaries/        中英文案，由同一 TypeScript 接口约束
proxy.ts                 语言检测重定向 + 每请求 CSP nonce
drizzle/                 版本化 SQL 迁移
```

### CI/CD 工作流与容器启动

| 触发条件 | Workflow | 执行动作 |
| --- | --- | --- |
| Pull Request | `ci.yml`、`image.yml` | 执行 lint、typecheck、test、build，并针对生产构建跑 Playwright 冒烟测试；试构建镜像但不推送 |
| 推送 `main` | `image.yml` | 检查通过后推送 `sha-<7 位>` 与 `latest` 到 GHCR |
| 推送 `v*` 标签 | `image.yml`、`release.yml` | 检查通过后推送 `<版本>`、`<主>.<次>`，并创建 GitHub Release |

容器启动时会先运行 `pnpm db:migrate`，再同步种子酒单（与 `scripts/seed-data.ts` 保持一致：更新变更条目并清理已移除条目），最后启动 Next.js 服务。

### 贡献约定

维护者与 Agent 的工程约束详见 [AGENTS.md](AGENTS.md)，视觉设计规范见 [DESIGN.md](DESIGN.md)。改动须遵守：

- 仅使用 `pnpm`，不引入 npm 或 yarn lockfile；
- 保留 `/cn` 与 `/en` 本地化路由及 `proxy.ts` 语言检测；
- 保持 `editToken` 仅走 POST body、库中仅存 SHA-256 哈希的安全契约；
- 保持基于 PostgreSQL 的共享限流，不引入进程内兜底；
- Schema 变更必须经 `pnpm db:generate` 生成迁移并在本地库验证 `pnpm db:init`。

</details>

---

<p align="center">
  <sub>MIT License &copy; <a href="https://github.com/Tendo33">Simon Sun (Tendo33)</a> · <a href="LICENSE">LICENSE</a></sub>
</p>
