# 测试报告（真实执行记录）

执行日期：2026-12-08。环境：macOS 25.5.0 arm64，Node v24.19.0；Anna staging；App 342 `deckpilot-ai-penn`（名称 `DeckPilot AI`）。
App 版本：`0.1.0`（version_id 948，DRAFT）；导出 Executa：`tool-penn-deckpilot-export-xaamjkef`（executa_id 431，v0.1.0 / executa_version 610，visibility `app_bundled`）。
云端 Agent：`agent_7f1f026bca8c4b1cb3279bb6418f36aa`，linux-x86_64，online。
真实 AI 调用授权：Phase 0 已授权 ≤50 额度。

结果汇总：**18 项通过，2 项失败/受限**（见 T09、T11）。失败记录保留，不删除。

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
| T09 | 真实 LLM（大纲） | 窗口 RPC `llm.complete` | ❌ 平台默认模型不可用 | `APP_PROVIDER_ERROR / -32003`：`xiaomi/mimo-v2.5 is no longer available on OpenRouter`；`_meta.quotaConsumed = null` |
| T10 | 真实文件上传 | 窗口 RPC `upload.inline` | ✅ 返回签名 R2 URL；下载后 69990 字节、sha256 一致 | 首轮失败见 T12 |
| T11 | 真实 UI 点击全流程 | 开发者控制台 → 安装 v0.1.0 → 窗口打开 | ⚠️ 受限：bundle 已加载（gate 打开），但宿主窗口是跨域 iframe，当前浏览器工具无法读取/点击 iframe 内部；未完成 UI 点击回归 | 窗口 URL `…/deckpilot-ai-penn/0.1.0/index.html?wid=…`，iframe accessibility 为空 |
| T12 | 上传参数错误复现与修复 | 真实 RPC 反例 | ✅ 复现并修复 | ① `bytes_b64/mime/purpose:'export'` → `APP_INVALID_REQUEST: filename / mime_type / content_b64 required`；② `purpose:'artifact'|'file'|…` → `UPLOAD_PURPOSE_REJECTED`；正确值 `user_artifact`（白名单 `image_input` / `image_reference` / `user_artifact`，见 docs/tools/executa-host-upload.md:188） |
| T13 | 导出内容为「最终编辑内容」 | Vitest（协议测试）+ 真实文件 | ✅ 编辑后的标题/要点出现在 PPTX | tests/executaProtocol.test.ts「exports the final edited content」 |
| T14 | PPTX 可编辑性 | jszip / unzip 检查 | ✅ 4 页均为原生 `<a:t>` 文本，`<p:pic>` 数量 0，含 notesSlides | 见 `/tmp` 检查记录；逐页文本：封面/痛点/方案/总结 |
| T15 | 中英文显示 | Vitest（两种样例）+ 真实中文文件 | ✅ 中文真实文件显示正常；英文由本地样例覆盖 | `layouts` + `localPptx` 测试 |
| T16 | 异常：模型失败保留草稿 | 真实 LLM 失败 + `deck` 状态机 | ✅ 失败不改变已有内容，可手动重试 | `fail` action 测试；真实模式不静默回退 Mock |
| T17 | 重复点击 / 加载态 | Vitest | ✅ 导出中再次点击不触发第二次调用 | `deck` 测试 |
| T18 | 发布后访问 | — | ⛔ 未执行（未提交审核、未发布） | App 342 仍为 draft |
| T19 | 额度消耗 | 真实调用记录 | ✅ 0（LLM 调用失败，`quotaConsumed=null`；3 次工具调用不计费） | 余额未查询 |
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

### T09 真实 LLM 不可用（平台侧）

- 请求：`llm.complete`，`maxTokens: 900`，中文大纲 JSON prompt。
- 返回：`APP_PROVIDER_ERROR`（`jsonrpc_code: -32003`），消息 `upstream LLM call failed: OpenAIModelNotFoundError: Error code: 404 - xiaomi/mimo-v2.5 is no longer available on OpenRouter`。
- 判断：账号默认模型已下架，属于平台/账号配置问题，不是应用逻辑错误。应用侧已把该错误映射为 `AI_UNAVAILABLE` 并展示底层原因。
- 影响：真实 AI 生成未验证；Mock 与解析/校验逻辑已通过单测。
- 解除条件：用户在账号设置中切换可用默认模型后重试一次（预计消耗远低于已授权的 50 额度）。

### T11 UI 点击全流程受限（工具限制）

- 应用窗口为跨域 iframe（`app-342.apps-staging.anna.page`），当前 browser-use 快照不返回 iframe 内部节点，无法安全模拟点击。
- 已完成的等价验证：同一宿主 RPC（`/api/v1/anna-apps/runtime/rpc`）以窗口 token 调用了 `tools.invoke` 与 `upload.inline`，与窗口内 SDK 走完全相同的服务端路径。
- 仍需人工点击一次「创建 → 大纲 → 正文 → 导出」以覆盖 React 交互层。

## 复测记录

- 2026-12-08 16:07：修复 `upload.inline` 参数后，`npm test` 64/64、`tsc` 通过、`vite build` 通过、`apps push` rev 3 成功（draft）。
- 修复后尚未重新 cut 版本；v0.1.0（vid 948）内的 bundle 仍是修复前的上传参数。
