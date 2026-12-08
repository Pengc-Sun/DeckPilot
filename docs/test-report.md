# 测试报告（真实执行记录）

执行日期：2026-12-08。环境：macOS 25.5.0 arm64，Node v24.19.0；Anna staging；App 342 `deckpilot-ai-penn`（名称 `DeckPilot AI`）。
App 版本：`0.1.0`（version_id 948）上执行了首轮真实测试；修复 `upload.inline` 后切版 `0.1.1`（949）；UI 改版后切版 `0.2.0`（953）与 `0.2.1`（954），当前安装 v0.2.1。状态 DRAFT。
云端 Agent：`agent_7f1f026bca8c4b1cb3279bb6418f36aa`，linux-x86_64，online。
真实 AI 调用授权：Phase 0 已授权 ≤50 额度。

结果汇总：**18 项通过，1 项受限，2 项未执行**（T11 受限；T18/T20 未执行）。失败记录保留，不删除。

| ID | 测试 | 方式 | 结果 | 证据 |
|---|---|---|---|---|
| T01 | 单元测试全量 | 本地 `npm test` | ✅ 8 文件 / 64 测试通过 | `executaProtocol` 10、`uploadPayload` 2、`deck` 10、`schemas` 14、`aiOutput` 8、`mockService` 7、`localPptx` 7、`layouts` 6 |
| T02 | 类型 / 构建 / 清单校验 | `tsc --noEmit`、`vite build`、`anna-app validate --strict` | ✅ 全部通过 | `bundle/index.html` + `assets/` 产出；validate 输出 `✓ validate passed` |
| T03 | Mock 中文 6 页 / 英文 4 页 | Vitest（`mockService`） | ✅ 页数、封面/总结布局、校验通过 | 见 tests/mockService.test.ts |
| T04 | 空主题、非法页数、重复点击 | Vitest（`schemas`、`deck`） | ✅ 无远程调用，返回明确错误 | `startOutline/startSlides/startExport/backToCreate` 在 busy 时返回同一状态 |
| T05 | Executa 协议（官方 CLI） | `anna-app executa dev --describe/--health/--invoke` | ✅ 3 页 60163 字节，`PK` | 输出见 docs/anna-verification.md §7 |
| T06 | 归档启动器（安装后形态） | `npm run verify:executa`（含 `--no-executa-home`） | ✅ 两种启动方式均成功导出 | darwin-arm64 归档 39 199 740 字节 |
| T07 | 云端 Agent 安装 | `GET /api/v1/anna-apps/runtime/windows?include_gate=1` | ✅ gate `ready: true`，`tools[tool-penn-…] = available`，agent online | 见下方 JSON |
| T08 | 真实导出（云端 Executa） | 窗口 RPC `tools.invoke build_pptx` | ✅ 4 页，69990 字节，base64 93320 字符 | 文件落盘 sha256 `0fefca22c31880fa9d3193f5fbda997939698dd7909e59c2892fc74ff644cabe` |
| T09 | 真实 LLM（大纲） | 窗口 RPC `llm.complete` | ✅ 通过（修复账号主模型后） | `qwen3.8-flash`，4 条大纲、JSON 可解析；`quotaConsumed=0.1103` CU；usage 225/200 |
| T21 | 真实 AI 全链路（正文→PPTX→上传） | `llm.complete` → `tools.invoke` → `upload.inline` | ✅ 通过 | 4 页，布局 cover/bullets/two-column/summary；74,897 字节；sha256 `8c02ed4c…35fe`；`<p:pic>`=0；正文 quota 0.1862 CU |
| T10 | 真实文件上传 | 窗口 RPC `upload.inline` | ✅ 返回签名 R2 URL；下载后 69990 字节、sha256 一致 | 首轮失败见 T12 |
| T11 | 真实 UI 点击全流程 | 开发者控制台 → 安装 v0.1.0 → 窗口打开 | ⚠️ 受限：bundle 已加载（gate 打开），但宿主窗口是跨域 iframe，当前浏览器工具无法读取/点击 iframe 内部；未完成 UI 点击回归 | 窗口 URL `…/deckpilot-ai-penn/0.1.0/index.html?wid=…`，iframe accessibility 为空 |
| T12 | 上传参数错误复现与修复 | 真实 RPC 反例 | ✅ 复现并修复 | ① `bytes_b64/mime/purpose:'export'` → `APP_INVALID_REQUEST: filename / mime_type / content_b64 required`；② `purpose:'artifact'|'file'|…` → `UPLOAD_PURPOSE_REJECTED`；正确值 `user_artifact`（白名单 `image_input` / `image_reference` / `user_artifact`，见 docs/tools/executa-host-upload.md:188） |
| T13 | 导出内容为「最终编辑内容」 | Vitest（协议测试）+ 真实文件 | ✅ 编辑后的标题/要点出现在 PPTX | tests/executaProtocol.test.ts「exports the final edited content」 |
| T14 | PPTX 可编辑性 | jszip / unzip 检查 | ✅ 4 页均为原生 `<a:t>` 文本，`<p:pic>` 数量 0，含 notesSlides | 见 `/tmp` 检查记录；逐页文本：封面/痛点/方案/总结 |
| T15 | 中英文显示 | Vitest（两种样例）+ 真实中文文件 | ✅ 中文真实文件显示正常；英文由本地样例覆盖 | `layouts` + `localPptx` 测试 |
| T16 | 异常：模型失败保留草稿 | 真实 LLM 失败 + `deck` 状态机 | ✅ 失败不改变已有内容，可手动重试 | `fail` action 测试；真实模式不静默回退 Mock |
| T17 | 重复点击 / 加载态 | Vitest | ✅ 导出中再次点击不触发第二次调用 | `deck` 测试 |
| T18 | 发布后访问 | — | ⛔ 未执行（未提交审核、未发布） | App 342 仍为 draft |
| T19 | 额度消耗 | 真实调用记录 | ✅ 0.2966 CU（大纲 0.1103 + 正文 0.1862）；工具与上传 0 | 合计占已授权 50 的 0.6% |
| T20 | 其他用户可用性 | — | ⛔ 未执行 | 需发布后验证 |

## 云端 gate 证据（T07）

```json
{
  "ready": true,
  "client_id": "agent_7f1f026bca8c4b1cb3279bb6418f36aa",
  "agent_state": "online",
  "tools": { "tool-penn-deckpilot-export-xaamjkef": "available" },
  "install_job": null
}
```

## 真实导出证据（T08 / T10 / T14）

- 工具返回：`success: true`，`file_name: "DeckPilot 真实验证.pptx"`，`slide_count: 4`，`byte_size: 69990`，mime 为标准 PPTX。
- 上传成功后从签名 URL 下载，字节数与 sha256 与本地解码一致。
- `unzip -l`：`ppt/slides/slide1..4.xml` + `ppt/notesSlides/notesSlide1..4.xml`。
- 每页 `<a:t>` 文本（节选）：`['AI 会议纪要助手','产品团队 · 真实链路验证']`、`['背景与痛点','会议记录耗时',…]`、`['产品方案','实时转写与摘要',…]`、`['总结与下一步','先做试点团队',…]`。
- 栅格图片计数：0。

## 失败项分析

### T09 真实 LLM：先失败、后修复（保留记录）

- 首次请求（账号主模型「未设置」，系统默认 `xiaomi/mimo-v2.5`）：`APP_PROVIDER_ERROR`（`-32003`），`xiaomi/mimo-v2.5 is no longer available on OpenRouter`，`quotaConsumed=null`。
- 原因：该默认模型的供应商已下线，属于平台/账号配置问题，不是应用逻辑错误；应用已把该错误映射为 `AI_UNAVAILABLE` 并展示底层原因。
- 修复：在账号 `LLM` 设置中把主模型改为 `Qwen3.8 Flash`（`qwen3.8-flash`，×0.95，128K）。
- 复测：大纲与正文两次真实调用均成功（T09 / T21），JSON 可解析、页数与布局符合契约。

### T21 真实 AI → PPTX 证据

- 大纲（`maxTokens 2048`）：4 条，id `s1–s4`，`stopReason=endTurn`，quota `0.1103`。
- 正文（`maxTokens 4096`）：4 页，布局 `cover / bullets / two-column / summary`，quota `0.1862`。
- 导出：插件 `build_pptx` 成功，74,897 字节；上传后签名 URL 下载，sha256 `8c02ed4cc83ebe4d6b41d95d88f7373698535e08a44e41545d8adbe9b85e35fe`。
- 文本抽查（原生 `<a:t>`）：封面「AI 会议纪要助手：重塑团队沟通效率」+ 副标题；正文页含 AI 生成的 4–5 条要点；`<p:pic>` 计数 0。

### T11 UI 点击全流程受限（工具限制）

- 应用窗口为跨域 iframe（`app-342.apps-staging.anna.page`），当前 browser-use 快照不返回 iframe 内部节点，无法安全模拟点击。
- 已完成的等价验证：同一宿主 RPC（`/api/v1/anna-apps/runtime/rpc`）以窗口 token 调用了 `tools.invoke` 与 `upload.inline`，与窗口内 SDK 走完全相同的服务端路径。
- 仍需人工点击一次「创建 → 大纲 → 正文 → 导出」以覆盖 React 交互层。

## 复测记录

- 2026-12-08 16:07：修复 `upload.inline` 参数后，`npm test` 64/64、`tsc` 通过、`vite build` 通过、`apps push` rev 3 成功（draft）。
- 2026-12-08 16:08：账号主模型由「未设置」改为 `Qwen3.8 Flash`，`PUT /api/v1/user-settings/settings` 返回 200。
- 2026-12-08 16:17–16:18：真实大纲 + 正文 + 导出 + 上传全链路通过（T09/T21），额度合计 0.2966 CU。
- 2026-12-08 16:20：`apps push` rev 4 + `apps cut 0.1.1`（version_id 949）+ 控制台安装 v0.1.1；提示「Tools already on your agent」。
- 2026-12-08 17:05：修复中等宽度（~1130px）下「风格」两枚主题卡溢出配置卡的问题——配置栅格改为固定两列、主题卡文本省略；在 1000 / 1130 / 1201 / 1440 宽度实测主题卡均在卡片内、页面无横向溢出。`apps push` rev 7、`apps cut 0.2.2`（956）、控制台安装 v0.2.2。
- 2026-12-08 16:59：UI 改版修复（模式标识只在首页固定展示，工作台并入顶部信息）→ `apps push` rev 6、`apps cut 0.2.1`（954）、控制台安装 v0.2.1；真实窗口确认新 UI 渲染、草稿恢复与「已自动保存」状态。
- 2026-12-08 16:57：UI 改版（蓝紫品牌设计令牌、三步流程、三栏工作台）——Mock 回归：65 测试通过、`tsc`/`vite build` 通过；1200×800 与 900×620 无横向溢出；创建→大纲（排序/删除）→编辑（主题/预览/缩放/AI 面板）→导出全流程通过。未产生 AI 调用。
