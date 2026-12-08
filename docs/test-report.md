# 测试报告（真实执行记录）

执行日期：2026-12-08。环境：macOS 25.5.0 arm64，Node v24.19.0；Anna staging；App 342 `deckpilot-ai-penn`（名称 `DeckPilot AI`）。
App 版本：v1.2 系列最终为 `1.2.1`（version_id 959，DRAFT），导出 Executa `0.2.0`（executa_version 611）。此前的 0.1.0（948）/0.1.1（949）/0.2.0（953）/0.2.1（954）/0.2.2（956）/1.2.0（958）切版均保留。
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
| T18 | 发布后访问 | — | ⏳ 审核中 | 已提交审核（PENDING_REVIEW，锁定 v1.2.1）；`apps release 1.2.1` 返回 `cannot release until APPROVED` |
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


## v1.2 增量测试（2026-12-08，Anna staging + 本地）

| ID | 测试 | 方式 | 结果 | 证据 |
|---|---|---|---|---|
| V01 | 12 套主题注册与布局 | Vitest | ✅ 12 个唯一 id、双语元数据、每主题 × 两种样例 × 全部页面均在画布内 | tests/themes.test.ts |
| V02 | 主题切换不改正文 + 撤销 | Vitest + Mock UI | ✅ 切换后 slides 深度相等；撤销恢复旧主题 | deck.test / UI 实测「已切换主题为 商务深蓝 → 撤销」 |
| V03 | 主题导出一致性 | 真实 Executa 调用 | ✅ 科技蓝紫导出 slide XML：背景 #0B1026、强调 #8B5CF6、Microsoft YaHei、无 `<p:pic>` | 69,976 字节，sha256 `7efa1bee…852a` |
| V04 | Copilot 差异/确认/取消/撤销 | Mock UI | ✅ 润色提案展示前后差异；确认后状态更新；撤销恢复；取消不变 | 截图与 DOM 断言 |
| V05 | Copilot 真实单页编辑 | 宿主 RPC `llm.complete` | ✅ `qwen3.8-flash` 返回 id/layout 合法、3 条要点；quota 0.0655 CU | 输出 JSON 校验通过 |
| V06 | Copilot 非法输出拒绝 | Vitest | ✅ id/布局变更、>5 条、空标题均被拒绝 | tests/copilot.test.ts |
| V07 | 讲稿生成与备注写入 | Mock UI | ✅ 5 分钟/自然口语 → 6 页、合计 5:00；写入后中间备注更新 | DOM 断言 |
| V08 | 讲稿真实生成 | 宿主 RPC `llm.complete` | ✅ 4 页 ids s1–s4，40/50/50/40=180 秒；quota 0.2466 CU | 输出条目校验 |
| V09 | 本地质量检测与评分 | Vitest | ✅ 重复标题/要点、超量、语言混用、缺备注均被检出；评分确定性（100 − 固定扣分） | tests/review.test.ts |
| V10 | AI 深度审查真实调用 | 宿主 RPC `llm.complete` | ✅ 返回 2 条结构化问题（severity/slideId/field/suggestion 合法）；quota 0.1431 CU | 首条定位 s3 双栏布局建议 |
| V11 | 问题定位与转交 Copilot | Mock UI | ✅ 定位选中对应页；转交后自动切到 Copilot 并预填建议 | DOM 断言 |
| V12 | 演示模式 | Mock UI | ✅ 打开为第 2/6 页；→ 到 3/6；Esc 退出；计时与本页建议时长显示 | 截图 |
| V13 | 页面新增/删除/排序 | Vitest + UI | ✅ 新增后 7 页并选中；删除回 6 页；封面/总结不可移出、<4 页不可删 | deck.test / UI |
| V14 | Workshop 历史管理 | Vitest + UI | ✅ 自动保存（保存中→已自动保存）；搜索/重命名/复制/删除确认/继续编辑全部通过 | tests/workspace.test.ts + UI |
| V15 | 全量回归 | `npm test` / `tsc` / `vite build` / `validate --strict` | ✅ 13 个文件、109 个测试通过；构建与校验通过（fullscreen 权限已声明） | 命令输出 |
| V16 | 原有生成与导出链路 | Mock + 真实 | ✅ 创建→大纲（编辑/排序/删除）→正文→编辑→导出未被破坏 | 见 T01–T21 |

### v1.2 额度

| 调用 | 模型 | quotaConsumed |
|---|---|---:|
| Copilot 单页润色 | qwen3.8-flash | 0.0655 CU |
| Speaker 3 分钟 4 页 | qwen3.8-flash | 0.2466 CU |
| AI Review 4 页 | qwen3.8-flash | 0.1431 CU |
| **v1.2 新增合计** | | **0.4552 CU** |
| 累计 | | **0.7518 CU** |

余额接口（`/api/v1/user/quota`、`/api/v1/user/credits`）返回 403（仅超管），无法程序化读取剩余额度；上表按返回的 `_meta.quotaConsumed` 记账。


## 发布状态（2026-12-08 17:40）

| 步骤 | 命令 | 结果 |
|---|---|---|
| 提交审核 | `anna-app apps submit-review deckpilot-ai-penn` | ✅ `submitted for review`；status `pending_review`，锁定 `v1.2.1` |
| API 校验 | `GET /api/v1/apps/342` | `status=pending_review`、`review_candidate_version=1.2.1`、`latest_version=null`、`installable_version=null` |
| 控制台 | Developer Console 应用卡片 | 显示 “In review”，安装按钮为 `安装 v1.2.1` |
| 尝试发布 | `anna-app apps release 1.2.1` | ⛔ 平台拒绝：`app status is pending_review; release not permitted — awaiting admin approval — cannot release until APPROVED` |
| 开发者自装 | Console 安装 v1.2.1 | ✅ `user_installation.installed_version=1.2.1`（developer playground） |

结论：**已提交审核，尚未发布**。管理员审核无 SLA；审核通过（APPROVED）后执行 `anna-app apps release 1.2.1`，再验证其他用户可安装与运行。
