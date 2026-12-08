# 市场 PPT Tool 核查记录（Phase 0）

核查时间：2026-12-08。核查人：DeckPilot 开发（账号 `penn`）。
方法：staging 只读接口 + 控制台页面 + 官方文档，**未调用任何收费工具，未产生额度消耗**。

- `GET /api/v1/executas/hub?limit=200`（市场目录，56 条）
- `GET /api/v1/executas/hub/409`（ppt-engine 详情）
- `GET /api/v1/executas/my/tools`（本人拥有的 Executa）
- `GET /api/v1/apps/260`（`@anna/anna-deck` 的 `bundled_executas`）
- 控制台 App 342 → Executas / UI 页面
- 官方文档 `docs/apps/app-manifest.md`、`docs/tools/executa-binary.md`

## 1. 结论（先看这一段）

**没有任何市场 PPTX 导出 Tool 可以绑定到 App 342。** 因此：

- SPEC 5.1「必须优先验证至少一个市场 PPT Tool 的真实复用」与 SPEC 16.3「至少一个市场 Tool 实质调用成功是本项目的额外验收要求」**未达成，属于需求阻塞**，在此明确披露。
- 按 SPEC 5「仅在官方机制要求中转执行层、或确实缺少核心能力时，开发一个最薄的自有 Executa」与 SPEC 5.2「只有在市场导出 Tool 不可用时，才考虑 PptxGenJS 作为明确标注的导出降级」，本项目自建一个**最薄的导出 Executa**（`executas/deckpilot-export`），内部用 PptxGenJS 生成原生文本框 PPTX。
- **不得**把自建 Executa 的导出结果称为「市场工具导出」。应用内 `ExportResult.source` 因此新增 `'executa'`，与 `'local'`（浏览器本地生成）区分，UI 明确标注来源。

## 2. 候选工具事实表（实测字段）

| id | 名称 | tool_id | 版本 | 类型 | visibility | distribution | is_published | 作者 | 可绑定到 App 342？ |
|---|---|---|---|---|---|---|---|---|---|
| 168 | presenton-pptx-generator-plugin | 无（目录未暴露） | `null` | tool | `private` | `local` | false | `whtcjdtc2007` | ❌ private 被拒；local 指向他人机器路径 |
| 167 | presenton-html-to-pptx-model-plugin | 无 | `null` | tool | `private` | `local` | false | `whtcjdtc2007` | ❌ 同上 |
| 166 | presenton-template-engine-plugin | 无 | `null` | tool | `private` | `local` | false | `whtcjdtc2007` | ❌ 同上 |
| 100 | PPT Template Themes | 无 | `1.0.0` | tool | `private` | `null` | false | `anna` | ❌ private；无分发方式；无 tool_id；只返回模板主题 |
| 101 | PPT Theme Pages | 无 | `1.0.0` | tool | `private` | `null` | false | `anna` | ❌ 同上 |
| 102 | PPT Template Page | 无 | `1.0.0` | tool | `private` | `null` | false | `anna` | ❌ 同上 |
| 409 | ppt-engine | `tool-u6fb6d33-ppt-engine-akftwrst` | `6.1.16` | tool | `app_bundled` | `binary` | false | `anna`（author_id 20） | ❌ 已被 App 260 占用；仅 `linux-x86_64`；本机 Agent 安装失败 |

补充实测字段：

- 168/167/166 的 `package_name` 是 `/Users/leyouming/anna-workspace/ppt/bin/...`，即**另一位开发者本机路径**；`distribution_type: local` 的 Executa 不会在用户 Agent 上自动安装（需「Rediscover Local」），因此即使可见性允许也无法服务已发布应用的 `required_executas`。
- 100/101/102 的 `skill_metadata` 为 `{namespace: "ppt-template", method: "list_themes" | "get_theme_pages" | "get_page"}`，`distribution_type: null`、`package_name: null`；Hub 详情弹窗只显示版本 1.0.0 / 能力 / 作者，**没有输入输出 schema、没有计费信息、没有 tool_id**。它们只提供模板 HTML，**不产出 PPTX**。
- 409 `ppt-engine`：`binary_urls` 只有 `linux-x86_64`（`entrypoint: "ppt-engine"`，`size: 145277685`，`binary_source: "mirror"`），`capabilities: ["host.upload"]`，`manifest_cache.host_capabilities: ["host.upload", "aps.files"]`；其工具是 `app_invoke_transport` / `app_invoke_async_transport` 这类**面向 anna-deck App 的传输层**，不是通用「传内容→拿 PPTX」接口。
- `GET /api/v1/apps/260` 的 `bundled_executas` 显示：`{id: 409, tool_id: "tool-u6fb6d33-ppt-engine-akftwrst", is_required: true, platforms: ["linux-x86_64"]}`，App 260 = `@anna/anna-deck`（slug `anna-deck`，name `PPT`，status `published`，latest_version `2.1.16`）。
- `GET /api/v1/executas/my/tools` 返回 `[]`：账号 `penn` 名下没有任何 Executa，这解释了控制台 App 342「快速选择」为空。

## 3. 平台规则依据（为什么都绑不上）

来自官方 `docs/apps/app-manifest.md`（2026-12-08 抓取版本）：

- 第 130 行：`tool_id` 必须能在平台 Executa 目录中解析，且 `visibility` 必须是 `app_bundled` 或 `public`；**`private` 与 `archived` 会被拒绝**。→ 168/167/166/100/101/102 全部 `private`，直接出局。
- 第 131 行：`min_version` 只存储、**当前不做校验**（不能靠它绕过可见性限制）。
- 第 139–142 行：「A bundled Executa belongs to one App.」第二个 App 引用会被 push 拒绝，报错原文：
  `Executa '<tool_id>' belongs to app '<slug>'. An app-bundled Executa can be referenced by exactly one app. To share it between apps, set its visibility to 'public'; otherwise register a separate Executa for this app.`
  → 409 `ppt-engine` 属于 App 260，且作者是 `anna`（不是 `penn`），`penn` 无权把它的可见性改成 `public`。
- 第 191 行：`required_executas` 非空是 `schema: 1` 的要求，`schema ≥ 2` 可为空。**但控制台 App 342 的 Executas 页明确提示「发布前至少需要一个必需 Executa。」**，因此本项目仍需绑定至少一个 required Executa（这正是自建导出 Executa 的第二个正当理由）。
- 第 193–194 行：存在性 + 可见性校验；同一 `tool_id` 不可在两个数组中重复。

## 4. 市场里其他可绑定的公开工具（均非 PPTX 导出）

Hub 中 `visibility: public` 且 `distribution_type: binary` 的 tool 共 10 个，逐一核对描述后**没有一个能导出 PPTX**：

`331 AnnaVisual Brand MVP`（品牌视觉，能力 `brand-profile` / `visual-brief` / `compliance-check` / `save-reference`）、`308 Youtube-Manager`、`350 test-aps`、`292 Excel-tools`（xlsx/csv）、`249 word-tools`（docx）、`305 outlook-tool`、`306 gws-executa`、`376 Researcher Python Executa`、`391 Document Extractor`（抽取纯文本）、`354 inbox`。

另有一批 PPT 相关条目是 **skill（提示词）**，不是可被 App 调用的 Executa：`322 ppt-workflow`、`323 ppt-manifest-spec`、`324 ppt-tsx-authoring`、`325 ppt-tsx-export-rules`、`327 ppt-component-composition`、`329 ppt-task-state-work`、`224 PPT-Master-v6`、`64 pptx-generate`（`skill_execution_mode: python`，matrix-bundled）、`72 pptx-web-assembler`（同上）。SPEC 5 已明确「不得假设 Skill 可直接执行」，因此不作为导出路径。

## 5. 本项目实际采用的导出路径

| 项 | 值 |
|---|---|
| Executa | 自建 `deckpilot-export`（`executas/deckpilot-export`） |
| 工具方法 | `build_pptx`（参数 `presentation`、可选 `file_name`） |
| 内部实现 | 复用应用内同一份 `src/templates/layouts.ts` + `src/export/localPptx.ts`（PptxGenJS 原生文本框），保证预览与导出一致 |
| 模型调用 | 无（`host_capabilities: []`），导出本身不消耗额度 |
| 分发 | `distribution.type: binary` + `binary_artifacts`（`darwin-arm64`、`linux-x86_64`），多文件归档：`bin/deckpilot-export`（POSIX sh 启动器）+ `bin/node`（官方 Node 二进制）+ `lib/plugin.cjs` + 归档根 `manifest.json`（`runtime.binary.entrypoint` / `permissions`） |
| 可见性 | `app_bundled`（`executa publish` 默认），仅供 App 342 使用 |

选择 `binary_artifacts` 的依据（`docs/tools/executa-binary.md`）：私有仓库/CI 无公开 URL 时用本地归档直传，`anna-app executa publish` 会在冻结版本前上传，`apps cut` 会自动上传；`local` 分发不会在用户 Agent 上自动安装，无法支撑已发布应用的 required Executa；`npm`/`uv`/`pipx`/`homebrew` 需要公共 registry 发布。

## 6. 后续实测结果（2026-12-08 16:00 更新）

1. ✅ 自建 Executa 在云端 Agent（linux-x86_64）**安装成功**：宿主 gate 返回 `ready:true`、`tools["tool-penn-deckpilot-export-xaamjkef"]="available"`、`agent_state=online`；真实导出 4 页 69990 字节，原生文本框、无栅格图（详见 test-report.md T07/T08/T14）。
2. ✅ `tools.invoke` → `upload.inline` 全链路打通并拿到签名 URL；真实调用中发现 `upload.inline` 的真实参数契约与文档表格不一致，已按线上契约修复应用代码。
3. ⚠️ PPTX 可编辑性：本地与真实文件均已断言为原生 `<a:t>` 文本、`<p:pic>` 为 0；尚待在 PowerPoint 中人工打开确认。
4. ⛔ 真实 LLM 仍不可用：账号默认模型 `xiaomi/mimo-v2.5` 已在 OpenRouter 下架（`APP_PROVIDER_ERROR / -32003`），需切换账号默认模型后重测。
5. ⛔ `apps submit-review` 服务端是否强制 required Executa、审核时效、其他用户访问——未执行（尚未送审）。
6. ⛔ 额度余额与单次调用成本——未查询；已发生的真实调用未观察到计费。
