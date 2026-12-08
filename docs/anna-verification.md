# Anna 平台验证记录（Phase 0）

状态：**进行中**。本文件只记录已实测或已在官方文档中核对的内容；未验证项集中在第 6 节，不得当作已完成。

验证时间：2026-12-08。验证环境：macOS 25.5.0 (arm64)，Node v24.19.0，npm 11.17.0，uv 0.13.8。

## 1. 本地工具链（实测）

| 项 | 命令 | 实际输出 |
|---|---|---|
| CLI 版本 | `anna-app --version` | `0.1.73`（`@anna-ai/cli`，安装在 `~/.local/lib/node_modules/@anna-ai/cli`） |
| 环境自检 | `anna-app doctor` | `all required checks passed`；`uv 0.13.8`；`nexus not found (uvx mode will be used)`；dev key `~/.anna-app/dev.key` 首次运行自动创建 |
| 登录状态 | `anna-app whoami` | `https://staging.anna.partners (current)`；PAT 存在，scopes `aps:dev`，约 90 天有效；CLI 未显示 user_id |
| 凭据文件 | `ls ~/.config/anna/` | `credentials.json`（`version` / `current` / `accounts`，仅本机，不入库） |

`anna-app` 顶层命令：`init`、`validate`、`dev`、`fixture`、`doctor`、`login`、`logout`、`whoami`、`account`、`executa`、`apps`、`token`、`publish`。

## 2. 官方脚手架结构（实测 `anna-app init`）

在独立临时目录 `/tmp/deckpilot-reference` 生成，仅作结构参考，**不发布**：

```
manifest.json                     # schema 4
app.json                          # 上架元数据
bundle/index.html                 # iframe 入口
bundle/app.js                     # import { AnnaAppRuntime } from "/static/anna-apps/_sdk/latest/index.js"
executas/<name>/<name>_plugin.py  # 本地 stdio 插件（describe / health / invoke）
executas/<name>/pyproject.toml
README.md
```

实测要点：

- 脚手架 `manifest.json` 使用 `"schema": 4`，`required_executas: [{ "tool_id": "tool-dev-<slug>" }]`，`ui.bundle: { format: "static-spa", entry: "index.html", external_origins: [] }`，`ui.views[]` 声明窗口尺寸，`dev` 块仅本地 harness 使用（`anna-app publish` 上传前会剥离）。
- 脚手架 `app.json` 只有 `name / tagline / description / category`，**没有 `slug` 和 `version`**。而 CLI 的 `loadAppManifest`（`dist/manifest-PZRtUI-y.js:94-99`）要求 `app.json`（或 `manifest.json`）提供 `slug`（3–80 字符 kebab-case）与 semver `version`，否则 `apps push` 直接报错。因此本项目必须自行补齐，且 `slug` 必须等于 App 342 的服务端真实 slug。
- 插件 `invoke` 必须返回调度契约信封 `{"success": true, "data": {...}}` / `{"success": false, "error": "..."}`，否则 iframe 侧收到 `tool_failed`。
- SDK 通过 `<script type="module">` 从 `/static/anna-apps/_sdk/latest/index.js` 加载，无全局变量，无需打包器。

## 3. SDK 与 Host API（官方文档核对）

来源：anna-developer-docs `docs/apps/app-ui-sdk.md`、`app-ui-host-api.md`、`llm-and-agent.md`、`app-manifest.md`、`app-publish.md`、`app-quickstart.md`。

### 3.1 连接与运行时对象

```js
import { AnnaAppRuntime } from "/static/anna-apps/_sdk/latest/index.js";
const anna = await AnnaAppRuntime.connect();
// anna.windowUuid / appId / versionId / app{id,slug,name} / viewMeta
// anna.capabilities.host_api_version / entryPayload / runtimeState / geometry
// anna.tools / anna.llm / anna.storage / anna.window / anna.on(event, handler)
// anna.theme / anna.themeMode / anna.locale + onThemeChange / onLocaleChange（SDK ≥ 0.24.0）
```

`connect()` 读取 iframe URL 的 `?wid=&t=`，发送 `window.hello`，之后自动 10s 心跳。独立打开（无宿主）时 `connect()` 抛错 —— 本地预览需自行处理。

### 3.2 工具调用（导出 PPTX 走这里）

```js
const { result } = await anna.tools.invoke({
  tool_id: "tool-...", method: "可选", args: {...}, timeoutMs: 90000,
});
```

- 仅 `required_executas` ∪ `optional_executas` 中的 `tool_id` 可调用，否则 `permission_denied`。
- `timeoutMs` 被钳制在 1 000–90 000 ms，默认 65 000 ms；超过 90 s 的任务必须用 `tools.invokeAsync` / `invokeAsyncAwait`。
- 同步结果上限约 4 MiB（NATS `max_payload`），超限 `result_too_large`；异步 job 结果上限 256 KB。
- 错误码：`agent_unavailable`、`executa_not_deployed`、`agent_waking`（后两者 `details.retriable: true`）、`tool_timeout`、`executa_error`、`permission_denied`。
- `required_executas` 会**门控 UI**：宿主在所有 required Executa 部署到用户 Agent 且 Agent 在线前不会加载 bundle；`optional_executas` 不自动安装、也不门控。

### 3.3 原生 LLM（大纲 / 正文 / 单页优化走这里）

```js
const reply = await anna.llm.complete({
  messages: [{ role: "user", content: { type: "text", text: "..." } }],
  maxTokens: 4096,
});
// reply.content.text / reply.stopReason / reply.usage / reply._meta.quotaConsumed
```

- `llm.complete` 走 held HTTP，输出上限 **8 192 tokens**；`llm.stream` 上限 65 536。`@anna-ai/app-runtime ≥ 0.17.0` 时 `llm.complete` 传 `maxTokens > 8192` 会自动改走流式通道并返回同样的单结果结构。
- `stopReason: "maxTokens"` 表示输出被截断，必须检测。
- `_meta.quotaConsumed` 可用于额度记录。
- 错误：`quota_exceeded`、`invalid_arg`、`not_implemented`（本地 harness `--no-llm`）。
- 无需任何 manifest 声明；消耗的是安装用户的 CU 额度。

### 3.4 Manifest（schema 4）

- 字段：`schema`、`required_executas`、`optional_executas`、`storage.scopes`、`system_prompt_addendum`、`user_message_prefix_template`、`tags`、`ui`、`dev`；`extra="forbid"`，未知字段（含已废弃的 `permissions` / `host_capabilities`）会被拒绝。
- `schema ≥ 2` 时 `required_executas` **可以为空**（纯 Host API 的 bundle-only 应用）；`schema: 1` 必须非空。SPEC 记录的控制台提示「发布前至少绑定一个 required Executa」需在控制台实测确认。
- `tool_id` 必须能在平台 Executa 目录中解析，且可见性为 `app_bundled` 或 `public`；同一 `tool_id` 不可在两个数组中重复。
- 能力声明只有 5 项：`ui.host_api.credentials`、`ui.host_api.share`、`ui.host_api.conversation`、`ui.host_api.agent.tools`、`storage.scopes`。`llm.*` / `tools.*`（已声明的 executa）/ `storage.*`（自身 app scope）无需声明。

### 3.5 发布生命周期

```
DRAFT ──submit-review──▶ PENDING_REVIEW ──admin approve──▶ APPROVED ──publish version──▶ PUBLISHED
```

- `anna-app apps push`：更新可变工作草稿（manifest + bundle），不冻结。
- `anna-app apps cut <version>`：把工作草稿冻结为不可变版本。
- `anna-app apps publish`：`push` + `cut` 的组合，**不会**上架。
- `anna-app apps submit-review`：DRAFT/REJECTED → PENDING_REVIEW，需至少一个 cut 版本。
- `anna-app apps release <version>`：把已存在的远端版本发布上线（要求 app 处于 APPROVED/PUBLISHED）。
- 审核由管理员在服务端完成，无 SLA。

### 3.6 CLI 如何关联已有 App（避免重复创建）

`dist/working-orchestration-_TDG7jEy.js:163-232`（`resolveAppIdentity`）：

1. 读本地 `.anna/app.json`（`{host, app_id, slug, handle}`）；命中且 slug 与 manifest 一致 → 直接用缓存的 `app_id`。
2. 否则按 `manifest.slug`（来自 `app.json`）调用 `findAppBySlug`。
3. **找不到就 `createApp` 新建**。

结论：本地 `app.json` 的 `slug` 必须与 App 342 服务端 slug 完全一致，否则会创建第二个线上 App。登录后需先用 `anna-app apps list` 核对真实 slug / name。

### 3.7 校验与本地 harness

- `anna-app validate`：JSON Schema（`@anna-ai/app-schema`）+ UI 静态检查 + 跨文件 `tool_id` linter（Levenshtein-1 拼写建议）。
- `anna-app validate --strict`：额外扫描 bundle 中 `anna.<ns>.<method>` 调用，核对 Host API 表（本 CLI 版本支持该参数，已由 `--help` 确认）。
- `anna-app dev`：本地 harness，复用生产 dispatcher，静态服务 `bundle/`，自动发现 `executas/<name>/`，mock dashboard 在 `http://localhost:5180/`。`--mock-llm` / `--llm`（需开发者 PAT，见 `local-dev-llm.md`）决定 LLM 是否真实。

## 4. 已确认的命令行事实（`--help` 实测）

- `anna-app init <dir> [--slug <slug>] [--template minimal] [--force]`
- `anna-app validate [--manifest path] [--bundle dir] [--strict]`
- `anna-app dev [--manifest] [--bundle] [--port 5180] [--executa <spec>] [--no-watch]`
- `anna-app login --host <url> [--no-browser]`（device flow，PAT 写入 `~/.config/anna/credentials.json`）
- `anna-app apps list|status <slug>|versions <slug>|push|cut <version>|release <version>|publish|submit-review [slug]|sync-meta|discard|unpublish|archive|unarchive|delete|rename-slug <new-slug>`
- `anna-app apps push` 支持 `--dry-run`、`--no-bundle`、`--executa-id <handle=id>`（把 bundled handle 覆盖为真实 tool_id）、`--skip-executa-publish`、`--bump`、`--if-match`、`--json`。
- `anna-app executa list|status <ref>|versions <ref>|publish|dev|install|register|upload-binaries`

## 5. 本项目对平台的依赖结论

| 需求 | 平台机制 | 状态 |
|---|---|---|
| 大纲 / 正文 / 单页 AI | `anna.llm.complete` | **已验证**：账号主模型切换为 `qwen3.8-flash` 后，大纲与正文各 1 次真实调用成功，JSON 可解析，额度合计 0.2966 CU（此前默认模型 `xiaomi/mimo-v2.5` 已下架） |
| PPTX 导出 | `anna.tools.invoke` 调用自建 `deckpilot-export` Executa | **已验证**：云端 Agent gate `ready:true`、工具 `available`，真实导出 4 页 69990 字节 |
| 文件下载 | 工具返回 base64 → `anna.upload.inline` → 签名 URL | **已验证**：`purpose` 必须为 `user_artifact`；成功拿到签名 URL 并下载校验 sha256 |
| 草稿持久化 | `anna.storage.set/get`（自身 app scope，无需声明；窗口 runtime_state 256 KB） | 文档已核对，待实测 |
| 窗口标题/尺寸 | `anna.window.set_title` / `resize` | 文档已核对 |

## 6. 未验证 / 阻塞项

已解决（本次实测）：

1. App 342 真实身份：`anna-app apps list` → `[DRAFT] deckpilot-ai-penn (id=342)`，名称 `DeckPilot AI`。本地 `app.json.slug` 必须使用 `deckpilot-ai-penn`，否则 CLI 会按新 slug 建第二个 App。
2. 市场候选 Tool 的完整事实与不可绑定原因：见 [tool-registry.md](tool-registry.md)。**没有任何市场 PPTX 导出工具可绑定**，这是需求阻塞，不能宣称已复用市场工具。
3. App 342「快速选择为空」的原因：账号名下 Executa 列表为 `[]`（`GET /api/v1/executas/my/tools`），市场目录里的 PPT 工具全部 `private` 或属于别的 App。
4. 控制台强制「至少一个 required Executa」：Executas 页明确提示「发布前至少需要一个必需 Executa。」；UI 页提示「发布前至少需要一个视图」。本地 `manifest.json` 已据此配置。
5. 本地导出链路：自建 Executa 的协议、PPTX 内容、归档启动器均已实测（见第 7 节）。

仍待授权后实测：

1. 真实 UI 点击全流程：宿主窗口是跨域 iframe，当前浏览器工具无法读取/点击内部节点；已用同一宿主 RPC 覆盖 `llm.complete` / `tools.invoke` / `upload.inline`，React 交互层仍需人工点一次。
2. 导出 PPTX 在 PowerPoint 中的可编辑性人工验收（本地与真实文件均已断言原生文本、无栅格图）。
3. 额度余额与单次调用成本（已记录 `quotaConsumed`：合计 0.2966 CU）。
4. `apps submit-review` 服务端是否强制 required Executa；审核时效与其他用户访问。

## 7. 自建导出 Executa 与 App 配置（本地实测证据）

2026-12-08，本机 macOS arm64，Node v24.19.0。

| 检查 | 命令 | 结果 |
|---|---|---|
| 协议 describe | `anna-app executa dev --dir executas/deckpilot-export --describe --json` | 返回 `deckpilot-export` v0.1.0，1 个工具 `build_pptx`，`host_capabilities: []` |
| 协议 health | `anna-app executa dev --dir … --health --json` | `{"status":"ready"}` |
| 真实导出 | `anna-app executa dev --dir … --invoke build_pptx --args '…' --json` | `success: true`，3 页，60163 字节，base64 解码为 `PK` |
| 单元/协议测试 | `npm test` | 7 个文件、62 个测试全部通过（含 10 个 Executa 协议测试） |
| 类型检查 | `npm run typecheck` | 通过 |
| 构建 | `npm run build` | `bundle/index.html` + `assets/`（Vite，base `./`） |
| 清单校验 | `anna-app validate --strict` | ✓ passed（一次修正：注释里的 `tool-id` 被 linter 判为 `tool-ids` 拼写错误） |
| 归档（darwin-arm64） | `npm run build:executa -- --platform …` | 39 199 740 字节，sha256 `fa6fcf81…b7750`，入口 `bin/deckpilot-export` |
| 归档（linux-x86_64） | 同上 | 44 454 437 字节，sha256 `78265e90…6f6f6`（**未在本机运行**） |
| 归档启动器 | `npm run verify:executa -- …tar.gz`（含 `--no-executa-home`） | 两种模式均：initialize 2.0 → describe → health → invoke 成功，3 页，`PK` 通过 |

Node 二进制来源：`https://nodejs.org/dist/v24.19.0/`，`SHASUMS256.txt` 校验一致（darwin `8294b7aa…381d`，linux `14b342e7…9647`）。归档结构见 `executas/deckpilot-export/README.md`。

## 8. 真实平台链路实测（staging，2026-12-08 15:57–16:07）

| 步骤 | 命令 / 接口 | 结果 |
|---|---|---|
| Executa 发布 | `anna-app executa publish` | tool_id `tool-penn-deckpilot-export-xaamjkef`（executa_id 431），v0.1.0 frozen（executa_version 610），visibility `app_bundled`；两个平台归档上传成功 |
| 二进制落库 | `GET /api/v1/executas/hub/431` | `binary_urls` 含 darwin-arm64 / linux-x86_64 的 CDN URL、sha256、size、`entrypoint: bin/deckpilot-export` |
| App 绑定 | `anna-app apps push`（rev 1 → rev 3） | `bundled:deckpilot-export → tool-penn-…`；写入 `.anna/executas.lock.json` 与 `bundle/anna-tool-ids.js`；bundle 4 个文件 staged |
| 切版 | `anna-app apps cut 0.1.0` | version_id 948，冻结 executa_version 610 |
| 安装 | 控制台「安装 v0.1.0」 | 出现「Deploying bundled tools to your agent…」，随后 App 窗口正常打开 |
| 部署门控 | `GET /api/v1/anna-apps/runtime/windows?include_gate=1` | `gate.ready=true`、`agent_state=online`、`tools["tool-penn-deckpilot-export-xaamjkef"]="available"` → 云端 linux-x86_64 **安装成功** |
| 真实导出 | 窗口 RPC `tools.invoke build_pptx` | `success:true`，4 页，69990 字节；下载后 sha256 `0fefca22…cabe`，4 个 slide + 4 个 notesSlide，`<p:pic>`=0 |
| 真实上传 | 窗口 RPC `upload.inline` | 正确契约 `{filename, mime_type, content_b64, purpose:'user_artifact'}`；返回签名 R2 URL，下载字节一致 |
| 真实 LLM | 窗口 RPC `llm.complete` | 首次失败：默认模型 `xiaomi/mimo-v2.5` 已下架（`APP_PROVIDER_ERROR / -32003`）；把账号主模型改为 `Qwen3.8 Flash` 后**成功**：大纲 4 条（quota 0.1103）、正文 4 页（quota 0.1862），JSON 可解析 |
| 真实 AI 全链路 | `llm.complete` × 2 → `tools.invoke` → `upload.inline` | **成功**：AI 生成 4 页 → 导出 74,897 字节 → 上传签名 URL → 下载 sha256 `8c02ed4c…35fe`，原生文本、无图片 |
| 修复版切版 | `apps cut 0.1.1` + 控制台安装 | version_id 949，已安装 v0.1.1（提示 Tools already on your agent） |
| v1.2 Executa 重建 | `executa publish`（0.2.0） | 两平台归档上传，executa_version 611；12 套主题进入导出链路 |
| v1.2 全屏权限 | `anna-app validate --strict` | 新增 `ui.browser_permissions: ["fullscreen"]` 后校验通过（此前提示会被 Permissions-Policy 拒绝） |
| v1.2 App 交付版本 | `apps cut 1.2.1` + 控制台安装 | version_id 959；1.2.0（958）为缺少全屏权限的中间切版 |
| v1.2 真实 AI | 宿主 RPC `llm.complete` | Copilot 0.0655、讲稿 0.2466、审查 0.1431 CU，均为 `qwen3.8-flash` 合法结构化输出 |
| v1.2 主题导出 | 宿主 RPC `tools.invoke build_pptx` | 科技蓝紫：背景 #0B1026、强调 #8B5CF6、Microsoft YaHei、无栅格图 |
| v1.2 提交审核 | `apps submit-review deckpilot-ai-penn` | `pending_review`，锁定 v1.2.1；API `review_candidate_version=1.2.1` |
| v1.2 发布尝试 | `apps release 1.2.1` | 平台拒绝：`cannot release until APPROVED`；需管理员审核，无 SLA |

### 由真实调用发现并修复的问题

1. `upload.inline` 参数：官方 Host API 文档表格写 `{bytes_b64, mime, purpose}`，但线上 dispatcher 与 SDK 0.33.0 注释一致要求 `{filename, mime_type, content_b64, purpose}`。已按线上契约修正 `src/runtime/anna.ts`，并加 `tests/uploadPayload.test.ts` 防回归。
2. `purpose` 白名单只有 `image_input` / `image_reference` / `user_artifact`（`docs/tools/executa-host-upload.md:188`），`export` / `artifact` 等均被拒；交付文件改用 `user_artifact`。
3. Hub 字段 `supports_protocol` 为 `false`（未在 executa.json 声明），不影响实际调用：协议握手与 `invoke` 均正常。

## 9. 官方依据

- Quickstart：https://github.com/Anna-Partners/anna-developer-docs/blob/main/docs/apps/app-quickstart.md
- Manifest：https://github.com/Anna-Partners/anna-developer-docs/blob/main/docs/apps/app-manifest.md
- Host API：https://github.com/Anna-Partners/anna-developer-docs/blob/main/docs/apps/app-ui-host-api.md
- SDK：https://github.com/Anna-Partners/anna-developer-docs/blob/main/docs/apps/app-ui-sdk.md
- LLM & Agent：https://github.com/Anna-Partners/anna-developer-docs/blob/main/docs/apps/llm-and-agent.md
- Publishing：https://github.com/Anna-Partners/anna-developer-docs/blob/main/docs/apps/app-publish.md
- CLI 包内 README：`~/.local/lib/node_modules/@anna-ai/cli/README.md`
