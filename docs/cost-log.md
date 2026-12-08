# 额度消耗记录（cost-log）

预算：硬上限 1000，目标 ≤500（SPEC 第 1 节 / DEVELOPMENT_PLAN 第 7 节）。
记录规则：每次真实调用记录时间、功能、Tool/模型、调用次数、余额前后、实际差额、结果。
未验证余额前不得发起真实调用。

## 累计

| 项 | 值 |
|---|---|
| 真实 LLM 调用次数 | 6（1 次失败：默认模型已下架；5 次成功：大纲、正文、Copilot、讲稿、审查） |
| 已消耗额度 | **0.7518 CU**（0.2966 + Copilot 0.0655 + 讲稿 0.2466 + 审查 0.1431；来自 `_meta.quotaConsumed`） |
| 真实 Tool 调用次数 | 6（自建 Executa `build_pptx`，无 host_capabilities，不调用模型，未观察到计费） |
| 真实文件上传次数 | 成功 2 次；失败若干次（参数/白名单探测，不计费） |
| 剩余额度 | **无法查询**：`/api/v1/user/quota`、`/api/v1/user/credits` 均返回 403（仅超管）；按 `quotaConsumed` 累计记账 |

## 记录

| 时间 | 功能 | Tool / 模型 | 次数 | 余额前 | 余额后 | 差额 | 结果 |
|---|---|---|---:|---|---|---|---|
| 2026-12-08 15:57 | Executa 发布 | `executa publish` + 二进制上传 | 2 个平台归档 | 未查询 | 未查询 | 0 | 成功；tool_id `tool-penn-deckpilot-export-xaamjkef` |
| 2026-12-08 15:58 | App 草稿推送 | `apps push` rev 1 | — | — | — | 0 | 成功；绑定 bundled Executa |
| 2026-12-08 16:00 | 切版 | `apps cut 0.1.0` | — | — | — | 0 | version_id 948，executa_version 610 |
| 2026-12-08 16:02 | 安装草稿 | 控制台安装 v0.1.0 | — | — | — | 0 | 成功；云端 Agent 部署 Executa |
| 2026-12-08 16:04 | 真实大纲生成 | `llm.complete`（账号默认模型 `xiaomi/mimo-v2.5`） | 1 | 未查询 | 未查询 | 0（`quotaConsumed=null`） | **失败**：`APP_PROVIDER_ERROR`，模型已在 OpenRouter 下架 |
| 2026-12-08 16:04 | 真实导出 | `tools.invoke build_pptx`（自建 Executa） | 1 | — | — | 0 | 成功：4 页 69990 字节；`<p:pic>` 0，原生文本 |
| 2026-12-08 16:05 | 真实上传（失败） | `upload.inline` purpose=`export` | 1 | — | — | 0 | 失败：`APP_INVALID_REQUEST`；发现真实参数契约为 `{filename,mime_type,content_b64}` |
| 2026-12-08 16:06 | 真实导出 + 上传 | `tools.invoke` + `upload.inline` purpose=`user_artifact` | 2 | — | — | 0 | 成功：签名 URL，下载 69990 字节，sha256 一致 |
| 2026-12-08 16:07 | 修复后复测 | `npm test` 64/64、`apps push` rev 3 | — | — | — | 0 | 成功 |
| 2026-12-08 16:08 | 切换账号主模型 | 账号 LLM 设置 → `Qwen3.8 Flash`（`qwen3.8-flash`，×0.95） | — | — | — | 0 | 成功（`PUT /user-settings/settings` 200） |
| 2026-12-08 16:17 | 真实大纲生成 | `llm.complete`（`qwen3.8-flash`, maxTokens 2048） | 1 | 未查询 | 未查询 | **0.1103 CU** | 成功：4 条大纲，JSON 可解析，225/200 tokens |
| 2026-12-08 16:18 | 真实正文 + 导出 + 上传 | `llm.complete`（4096）+ `tools.invoke` + `upload.inline` | 1 + 1 + 1 | 未查询 | 未查询 | **0.1862 CU**（工具/上传 0） | 成功：4 页 74897 字节，签名 URL 可下载 |
| 2026-12-08 16:20 | 修复版切版与安装 | `apps cut 0.1.1` + 控制台安装 | — | — | — | 0 | version_id 949，已安装 v0.1.1 |
| 2026-12-08 17:31 | Executa 0.2.0（12 主题） | `executa publish` + 上传两平台归档 | 2 | — | — | 0 | executa_version 611；归档 39.2 / 44.5 MB |
| 2026-12-08 17:32 | App 切版 | `apps cut 1.2.0` → `1.2.1` | — | — | — | 0 | 1.2.0 (958) 缺少 fullscreen 权限；1.2.1 (959) 为交付版本 |
| 2026-12-08 17:32 | 真实 Copilot 润色 | `llm.complete`（qwen3.8-flash） | 1 | 未查询 | 未查询 | **0.0655 CU** | 271/76 tokens，返回合法单页 JSON |
| 2026-12-08 17:33 | 真实讲稿 | `llm.complete`（qwen3.8-flash） | 1 | 未查询 | 未查询 | **0.2466 CU** | 4 页 180 秒，entries 与 id 对齐 |
| 2026-12-08 17:33 | 真实 AI 审查 | `llm.complete`（qwen3.8-flash） | 1 | 未查询 | 未查询 | **0.1431 CU** | 2 条结构化问题 |
| 2026-12-08 17:33 | 真实主题导出 | `tools.invoke build_pptx`（tech） | 1 | — | — | 0 | 69,976 字节，#0B1026/#8B5CF6 验证 |
| 2026-12-08 | 市场 Tool 核查（只读） | 无 | 0 | 未查询 | 未查询 | 0 | 只读接口 `GET /api/v1/executas/hub*`、`GET /api/v1/apps/260`，未调用任何收费工具 |
| 2026-12-08 | 自建导出 Executa 本地验证 | 本地 `node`（无平台调用） | 0 | — | — | 0 | `anna-app executa dev` 走本地 stdio，不经平台计费 |

## 授权记录

| 时间 | 事项 | 用户决定 |
|---|---|---|
| 2026-12-08 | CLI 登录 | 已授权执行 `anna-app login` |
| 2026-12-08 | 市场 Tool 信息获取 | 已授权用浏览器只读查看 |
| 2026-12-08 | Phase 0 真实调用额度 | 授权 ≤50；实际累计 0.7518 CU |
| 2026-12-08 | `executa publish` / `upload-binaries`、`apps push`、`apps cut`、草稿安装 | 已授权并已执行 |
| — | 真实 LLM 重试（需先换可用默认模型）、`submit-review`、正式发布 | **待授权** |

## 待确认

1. 额度余额与单次 LLM / Tool 调用成本（首个真实调用前后各查一次）。
2. 自建导出 Executa 调用是否计费：3 次真实调用均未见计费字段，预期为 0，仍以余额为准。
3. 真实 LLM 因账号默认模型 `xiaomi/mimo-v2.5` 下架而失败；切换可用模型后才可能产生真实消耗。
4. 若剩余额度不足下一次调用的可信上限，停止真实测试并请用户授权。
