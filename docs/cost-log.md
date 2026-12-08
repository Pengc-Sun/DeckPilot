# 额度消耗记录（cost-log）

预算：硬上限 1000，目标 ≤500（SPEC 第 1 节 / DEVELOPMENT_PLAN 第 7 节）。
记录规则：每次真实调用记录时间、功能、Tool/模型、调用次数、余额前后、实际差额、结果。
未验证余额前不得发起真实调用。

## 累计

| 项 | 值 |
|---|---|
| 真实 LLM 调用次数 | 1（失败：平台默认模型已下架，未观察到计费） |
| 真实 Tool 调用次数 | 3（自建 Executa，无 host_capabilities，不调用模型） |
| 真实文件上传次数 | 2（1 次参数错误、1 次成功） |
| 已消耗额度 | 0（LLM 失败返回 `_meta.quotaConsumed = null`；工具与上传不调用模型） |
| 剩余额度 | **未查询**（下次真实调用前后各查一次） |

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
| 2026-12-08 | 市场 Tool 核查（只读） | 无 | 0 | 未查询 | 未查询 | 0 | 只读接口 `GET /api/v1/executas/hub*`、`GET /api/v1/apps/260`，未调用任何收费工具 |
| 2026-12-08 | 自建导出 Executa 本地验证 | 本地 `node`（无平台调用） | 0 | — | — | 0 | `anna-app executa dev` 走本地 stdio，不经平台计费 |

## 授权记录

| 时间 | 事项 | 用户决定 |
|---|---|---|
| 2026-12-08 | CLI 登录 | 已授权执行 `anna-app login` |
| 2026-12-08 | 市场 Tool 信息获取 | 已授权用浏览器只读查看 |
| 2026-12-08 | Phase 0 真实调用额度 | 已授权 ≤50 额度（实际已用 0，1 次 LLM 调用失败未计费） |
| 2026-12-08 | `executa publish` / `upload-binaries`、`apps push`、`apps cut`、草稿安装 | 已授权并已执行 |
| — | 真实 LLM 重试（需先换可用默认模型）、`submit-review`、正式发布 | **待授权** |

## 待确认

1. 额度余额与单次 LLM / Tool 调用成本（首个真实调用前后各查一次）。
2. 自建导出 Executa 调用是否计费：3 次真实调用均未见计费字段，预期为 0，仍以余额为准。
3. 真实 LLM 因账号默认模型 `xiaomi/mimo-v2.5` 下架而失败；切换可用模型后才可能产生真实消耗。
4. 若剩余额度不足下一次调用的可信上限，停止真实测试并请用户授权。
