<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero-light.svg">
  <img alt="MoodShaker" src="docs/assets/hero-light.svg" width="100%">
</picture>

<br/>

<p><strong>回答四个问题，拿到一杯属于今晚的酒——中英双语 AI 调酒师，输出校验配方、酒的照片与可带走的酒单卡。</strong></p>

<p>
  <a href="package.json"><img src="https://img.shields.io/badge/Version-2.0.0-D97706?style=flat-square&labelColor=18181B" alt="Version 2.0.0" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-27272A?style=flat-square&labelColor=18181B&logo=nextdotjs&logoColor=E4E4E7" alt="Next.js 16" /></a>
  <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-Drizzle-27272A?style=flat-square&labelColor=18181B&logo=postgresql&logoColor=E4E4E7" alt="PostgreSQL + Drizzle" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-%E2%89%A522-3F3F46?style=flat-square&labelColor=18181B&logo=nodedotjs&logoColor=E4E4E7" alt="Node.js >= 22" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-3F3F46?style=flat-square&labelColor=18181B" alt="MIT License" /></a>
</p>

<p>
  <a href="#核心能力">核心能力</a> &nbsp;&middot;&nbsp;
  <a href="#界面预览">界面预览</a> &nbsp;&middot;&nbsp;
  <a href="#快速开始">快速开始</a> &nbsp;&middot;&nbsp;
  <a href="#工作原理">工作原理</a> &nbsp;&middot;&nbsp;
  <a href="#参考手册">参考手册</a>
</p>

<sub><strong>简体中文</strong> &nbsp;·&nbsp; <a href="README_en.md">English</a></sub>

</div>

---

## 核心能力

MoodShaker 不是鸡尾酒配方搜索页，也不是开放式聊天框。点单与产出全链路都有结构化约束：

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 · 四题封闭式点单</h3>
      心情、烈度、居家基酒与风格均由 <code>lib/domain/vocabulary.ts</code> 定义为封闭代码词表，服务端按 Zod Schema 校验，不依赖脆弱的自由文本解析。
    </td>
    <td width="50%" valign="top">
      <h3>02 · 双语配方单点定义</h3>
      配方结构在 <code>lib/domain/recipe.ts</code> 唯一定义。模型按中英文各写一遍后，服务端检查两版逐项对齐、中文无夹杂英文、基酒合规与无酒精约束，最多执行一次自动修复。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 · 照片驱动的公开酒单</h3>
      生图提示词由服务端基于入库配方拼接，不接受请求传入；生成结果转为 WebP 存入 Cloudflare R2。无照片的酒不可上架，接口返回 <code>IMAGE_REQUIRED</code>（409）。
    </td>
    <td width="50%" valign="top">
      <h3>04 · 默认私有与单次令牌</h3>
      新调出的酒仅凭 <code>editToken</code> 访问。令牌仅在创建时返回一次，数据库只存 SHA-256 哈希，浏览器存于 <code>localStorage</code> 且只通过 POST body 传递，绝不进入 URL。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>05 · PostgreSQL 共享限流</h3>
      调酒（每 IP 每 5 分钟 4 次）、生图（单杯与 IP 双重限流）与上架（每 IP 每小时 10 次）全部基于 Postgres 固定窗口计数，多实例共享预算且拒绝静默降级。
    </td>
    <td width="50%" valign="top">
      <h3>06 · 双语路由与每请求 CSP</h3>
      <code>proxy.ts</code> 根据 Cookie 与 <code>Accept-Language</code> 自动跳转到 <code>/cn</code> 或 <code>/en</code>，同时为每个页面请求生成独立 CSP nonce。
    </td>
  </tr>
</table>

### 点单问卷维度

| 问题 | 可选代码 |
| --- | --- |
| 今晚什么心情 | `unwind` 放松 · `celebrate` 庆祝 · `blue` 低落 · `romantic` 浪漫 · `spark` 兴奋 · `reflect` 安静 |
| 想要多烈 | `none` 无酒精 · `light` · `medium` · `strong` |
| 家里有什么基酒 | `gin` · `vodka` · `rum` · `tequila` · `whiskey` · `brandy` · `sparkling`（可全不选） |
| 要经典还是创意 | `classic` · `creative` |

---

## 界面预览

浅色纸面、大字号，一杯酒就是一张带编号的酒票。首页先挑心情，四个问题在同一屏内顺次推进：

<div align="center">
  <img src="docs/screenshots/home.webp" alt="MoodShaker 首页：左边是六个心情色块，右边是一杯「暮色浆果」的照片" width="900">
</div>

<br/>

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/questions.webp" alt="问卷第一问：六个心情各自配一杯酒的照片与一句解释" width="100%">
      <br/><sub><strong>点单问卷</strong> · 六个心情各自配图与一句风味提示</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/drink.webp" alt="金汤力详情页：照片、中英名、风味描述，右侧是带编号的酒票，列出基酒、酒精度、杯型、用时和风味" width="100%">
      <br/><sub><strong>单杯详情</strong> · 照片、双语名称与带编号酒票</sub>
    </td>
  </tr>
</table>

酒单支持按心情与基酒两行筛选，每格对应一条公开记录：

<div align="center">
  <img src="docs/screenshots/gallery.webp" alt="酒单：第一行按心情筛选，第二行按基酒筛选，下面是每杯酒的照片卡片" width="900">
</div>

<br/>

<div align="center">
  <img src="docs/screenshots/home-mobile.webp" alt="手机上的首页：标题、一杯立在它心情色上的酒，下面是六个心情色块" width="300">
  <br/><sub><strong>移动端首屏</strong> · 窄屏上先看酒，再挑心情</sub>
</div>

---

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

打开 `http://localhost:3000`，语言跳转会自动带到 `/cn` 或 `/en`。答完四个问题后会停在私有酒页面 `/cn/drink/<id>`。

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

> [!TIP]
> 修改 `lib/ai/prompts.ts` 或切换对话模型后，运行 `pnpm eval:recipes` 可用八组差异明显的点单并排输出配方、耗时与是否触发修复，快速评估模型表现。

---

## 工作原理

一次调酒从问卷到上架，每个边界都有明确的数据契约：

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#18181B', 'primaryTextColor': '#F4F4F5', 'primaryBorderColor': '#3F3F46', 'lineColor': '#71717A', 'secondaryColor': '#27272A', 'tertiaryColor': '#09090B', 'fontFamily': 'ui-sans-serif, system-ui, sans-serif'}}}%%
flowchart LR
    A["问卷输入<br/>四个封闭代码字段"] --> B["POST /api/drinks<br/>orderSchema 校验"]
    B --> C["双语配方生成<br/>lib/ai/generate.ts"]
    C --> D["服务端对齐与合规校验<br/>最多 1 次修复"]
    D --> E[("PostgreSQL<br/>私有酒 + editToken 哈希")]
    D --> F["生图并转 WebP<br/>POST /api/drinks/:id/image"]
    F --> G[("Cloudflare R2<br/>WebP 静态图")]
    E --> H["私有酒页面<br/>/drink/:id"]
    G --> I{"主人决定"}
    I -->|"上架"| J["公开酒单<br/>/gallery · /cocktail/:slug"]
    I -->|"重摇"| K["再摇一杯"]

    classDef surface fill:#18181B,stroke:#3F3F46,color:#F4F4F5,stroke-width:1.2px
    classDef accent fill:#D97706,stroke:#D97706,color:#FFFFFF,stroke-width:1.2px
    class A,B,D,E,F,G,H,J,K surface
    class C,I accent
```

> [!WARNING]
> 限流按访客 IP 计数，而代理请求头可被客户端伪造。`docker-compose.yml` 默认设置 `TRUSTED_PROXY_HOPS=1` 与 `TRUST_CLOUDFLARE=true`；若站点不在 Cloudflare 后方，务必将 `TRUST_CLOUDFLARE` 设为 `false`，且启用时源站只应接受 Cloudflare 回源。两项均为关闭时，所有访客共用一个限流桶。

---

## 参考手册

<details>
<summary><strong>API 接口参考</strong></summary>

所有酒相关接口均收发 JSON。读取私有酒、生成图片与上架/撤下均需在请求体中携带 `editToken`：

| Method | Path | 用途 |
| --- | --- | --- |
| `POST` | `/api/drinks` | 调酒：校验问卷、生成配方，返回这杯酒与仅出现一次的 `editToken` |
| `POST` | `/api/drinks/[id]` | 读取私有酒；请求体携带 `editToken` |
| `POST` | `/api/drinks/[id]/image` | 生成照片、转换为 WebP 并上传至 R2 |
| `POST` | `/api/drinks/[id]/publish` | 上架到公开酒单；要求已有照片，否则返回 `IMAGE_REQUIRED`（409） |
| `DELETE` | `/api/drinks/[id]/publish` | 从公开酒单撤下，保留 slug 以便后续再次上架 |
| `GET` | `/api/health` | Postgres 可达时返回 `200`，不可达时返回 `503` |

错误响应统一格式为 `{ error: { code, requestId } }`，常见错误码包括 `IMAGE_REQUIRED`、`RATE_LIMITED`、`INTERNAL`；排查问题时请附上 `requestId`。

</details>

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

在 `openai` 模式下，请求体包含 `model`、`prompt`、`size`（`1024x1024`）、`quality`（`high`）与 `n`（`1`）。客户端超时等待 120 秒，遇到 429 或 5xx 重试两次（超时不重试）。无论返回 `b64_json` 还是临时 URL，都会经相同路径转 WebP 并存入 R2；下载外链仅允许 `IMAGE_API_URL` 同源主机、内置硅基流动主机或 `IMAGE_FETCH_HOST_ALLOWLIST` 中的主机。

</details>

<details>
<summary><strong>开发脚本与数据库迁移</strong></summary>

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
| `pnpm eval:recipes [n …]` | 跑八组差异点单，并排打印配方、耗时与修复次数（产生少量模型费用） |
| `pnpm seeds:build [n …]` | 重新生成示例酒单配方与照片，写入 `scripts/seed-data.ts` 与 `public/drinks/`（产生模型费用） |
| `pnpm seeds:build stages` | 重拍首页两张静物图（产生模型费用） |
| `pnpm seeds:build reframe` | 不调用模型，仅按当前规则重新处理已有照片 |
| `pnpm db:generate` | 根据 Drizzle schema 在 `drizzle/` 生成版本化 SQL 迁移 |
| `pnpm db:init` | 依次执行 `pnpm db:migrate` 与 `pnpm db:seed` |

</details>

<details>
<summary><strong>项目目录结构</strong></summary>

```text
app/[lang]/              页面：首页、问卷、酒单、cocktail/[slug]（公开）、drink/[id]（私有）
app/api/drinks/          POST 调酒 · [id] 读取 · [id]/image 生图 · [id]/publish 上架/撤下
app/api/health/          健康检查（检查 Postgres 连通性）
lib/domain/              封闭词表代码、配方 schema（zod）、点单 schema、slug
lib/ai/                  模型调用、提示词、带最多一次修复的双语生成
lib/db/                  Drizzle schema、酒单查询、基于 Postgres 的固定窗口限流
lib/storage.ts           图片下载 → Sharp 转 WebP → 上传 Cloudflare R2
lib/dictionaries/        中英文案，由同一 TypeScript 接口约束
proxy.ts                 语言检测重定向 + 每请求 CSP nonce
drizzle/                 版本化 SQL 迁移
```

</details>

<details>
<summary><strong>CI/CD 工作流与容器启动流程</strong></summary>

| 触发条件 | Workflow | 执行动作 |
| --- | --- | --- |
| Pull Request | `ci.yml`、`image.yml` | 执行 lint、typecheck、test、build，并针对生产构建跑 Playwright 冒烟测试；试构建镜像但不推送 |
| 推送 `main` | `image.yml` | 检查通过后推送 `sha-<7 位>` 与 `latest` 到 GHCR |
| 推送 `v*` 标签 | `image.yml`、`release.yml` | 检查通过后推送 `<版本>`、`<主>.<次>`，并创建 GitHub Release |

容器启动时会先运行 `pnpm db:migrate`，再同步种子酒单（与 `scripts/seed-data.ts` 保持一致：更新变更条目并清理已移除条目），最后启动 Next.js 服务。

</details>

<details>
<summary><strong>贡献约定</strong></summary>

维护者与 Agent 的工程约束详见 [AGENTS.md](AGENTS.md)，视觉设计规范见 [DESIGN.md](DESIGN.md)。改动须遵守：

- 仅使用 `pnpm`，不引入 npm 或 yarn lockfile；
- 保留 `/cn` 与 `/en` 本地化路由及 `proxy.ts` 语言检测；
- 保持 `editToken` 仅走 POST body、库中仅存 SHA-256 哈希的安全契约；
- 保持基于 PostgreSQL 的共享限流，不引入进程内兜底；
- Schema 变更必须经 `pnpm db:generate` 生成迁移并在本地库验证 `pnpm db:init`。

</details>

---

<div align="center">
  <sub>MIT License &copy; <a href="https://github.com/Tendo33">Simon Sun (Tendo33)</a> · <a href="LICENSE">LICENSE</a></sub>
</div>
