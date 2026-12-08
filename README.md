# DeckPilot AI

**一句话生成可编辑演示文稿的 AI 工作台。** 输入主题与受众，Anna 原生 AI 产出大纲与正文，在工作台里换主题、改单页、写讲稿、做质量检查、全屏演示，最后导出 **16:9、文字可原生编辑的 PPTX**。

面向学生答辩、工作汇报、商业计划与产品介绍：默认中文 6 页，也可以切换英文、4–10 页与 12 套专业主题。

> **状态**：`v1.2.1`（Anna App 342 · `deckpilot-ai-penn` · version_id 959 · **PENDING_REVIEW**，已提交审核并锁定 1.2.1）。
> 本地回归、Anna 真实 AI（Copilot / 讲稿 / 审查）、Executa 实装与主题导出均已实测通过；正式发布仍在等待管理员审核（`release` 在 APPROVED 前被平台拒绝）。累计额度 `0.7518 CU`（上限 1000），详见 [docs/cost-log.md](docs/cost-log.md)。

## 核心能力

| 模块 | 能力 |
|---|---|
| **创作** | 主题 / 页数 / 中英文 / 受众配置，4 个快捷主题确定性填充；先生成大纲，确认后再写正文 |
| **Theme Studio** | 12 套主题（商务 / 学术 / 创意 / 数据四类），缩略图预览、分类筛选、实时切换与撤销；预览、演示、PPTX 共用同一套配色、字体与布局规则 |
| **AI Copilot** | 自然语言修改当前页，或一键重新生成 / 精简 / 扩写 / 润色 / 翻译；结构化校验后展示改动前后差异，确认才生效，可一步撤销 |
| **AI Speaker** | 5–30 分钟目标时长与商务 / 学术 / 自然口语 / 产品推介 / 教学五种风格；一次生成逐页讲稿，可编辑、复制、写入演讲备注 |
| **AI Review** | 本地规则检测（空页、缺标题、超长、超量、重复、布局、语言一致性）+ 确定性评分（结构 / 内容 / 语言 / 完整度）；按需触发 AI 深度审查，问题可定位或转交 Copilot |
| **Presenter** | 全屏或沉浸式演示、←/→/空格/Esc 翻页、页码、计时器、当前讲稿与下一页预览 |
| **Workspace** | 自动保存、历史项目列表、搜索、重命名、复制、删除确认、继续编辑；Anna Storage 优先，Mock 使用本地存储 |
| **导出** | 最终编辑内容交给 `deckpilot-export` Executa，生成真实 PPTX：每页原生文本框（无栅格化），中英文可编辑，备注页保留 |

异常处理统一为 `INVALID_INPUT` / `AI_UNAVAILABLE` / `INVALID_OUTPUT` / `QUOTA_EXCEEDED` / `TOOL_UNAVAILABLE` / `EXPORT_FAILED`；AI 结果先校验后应用，失败保留原有内容，不静默回退、不自动重试、不循环调用。

## 架构

```
UI Runtime（React + TS + Vite，静态 SPA → bundle/）
  ├─ 页面：Create（Hero + 12 主题 + 最近项目） / Outline（双栏卡片） / Editor（三栏工作台）
  │    └─ 右栏：内容 · 主题 · Copilot · 审查；工具栏：检测 · 讲稿 · 演示 · 预览 · 导出
  ├─ PresentationService（mock | real，同一业务契约）
  │    ├─ Anna 原生 AI：anna.llm.complete（大纲 / 正文 / Copilot / 讲稿 / 审查）
  │    ├─ 导出：anna.tools.invoke → deckpilot-export Executa（stdio JSON-RPC v2）
  │    └─ 文件交付：anna.upload.inline → 平台签名 URL
  ├─ Theme Registry（12 套 ThemeSpec）→ 预览 / 演示 / PPTX 同源
  └─ ProjectStore（Anna Storage / localStorage）→ 自动保存与历史管理
```

- **统一 Presentation JSON 是编辑与导出的唯一数据源**；预览与 PPTX 共用 `src/templates/layouts.ts`，不会出现两套排版。
- Mock 与 Real 实现同一接口；Mock 在界面中明确标识，导出结果标注为「浏览器本地生成」。
- 不引入独立后端、外部数据库或外部模型 API；主题切换、预览、本地检测、演示、撤销均不调用 LLM。

### 关于「复用市场 PPT Tool」

我们逐项核查了 staging 市场的 Presenton 三个工具、Anna 官方三个模板工具与 `ppt-engine`，结论是**没有一个可以绑定到 App 342**（private 可见性、`local` 分发指向他人机器、已被其他 App 占用、或只提供模板 HTML）。逐项字段与官方规则见 [docs/tool-registry.md](docs/tool-registry.md)。

因此按 SPEC 的降级条款自建了**最薄的导出 Executa**（仅 `build_pptx` 一个方法），并**不声称**已复用市场工具；「至少一个市场 Tool 实质调用成功」这一额外验收要求**未达成**，属于需求阻塞。

## 目录

```
app.json                       上架元数据（slug: deckpilot-ai-penn，bundled_executas）
manifest.json                  App manifest（schema 4，required_executas + UI 视图 + fullscreen 权限）
index.html                     SPA 入口（含 anna-tool-ids.js sidecar 引用）
src/
  schemas/                     Presentation / Copilot / Speaker / Review 契约与校验
  services/                    Anna 真实服务、Mock 服务、Prompt、错误映射
  templates/                   12 套主题注册表与 16:9 布局规则
  export/                      本地 PPTX 生成、Executa 适配器、文件交付
  state/                       reducer（生成、编辑、AI 撤销、页面增删排序、讲稿）
  workspace/                   项目持久化与历史（Anna Storage / localStorage）
  components/                  Logo、UI 原语、主题选择器、Copilot、讲稿、审查、演示
  pages/                       创建、大纲、编辑工作台
executas/deckpilot-export      自建导出 Executa（executa.json / manifest / plugin / README）
scripts/                       Executa 打包与归档端到端验证
bundle/                        静态构建产物（Vite 输出，入库存档）
docs/                          anna-verification / tool-registry / test-report / cost-log
tests/                         Vitest：109 个测试
```

## 本地开发

```sh
npm install
npm run dev          # 无宿主时自动进入 Mock；强制 Mock 用 ?deckpilot=mock
npm run typecheck
npm test             # 109 个测试（含 Executa 协议、12 主题、Copilot、讲稿、审查、Workspace）
npm run build        # tsc --noEmit + vite build → bundle/
```

真实模式需在 Anna 窗口内打开（`AnnaAppRuntime.connect()` 读取 `?wid=&t=`）。

### 导出 Executa

```sh
npm run build:executa -- --bundle-only          # dist/plugin.cjs
anna-app executa dev --dir executas/deckpilot-export --describe
anna-app executa dev --dir executas/deckpilot-export --invoke build_pptx --args '{"presentation":{…}}'
```

打包成多文件归档（官方 Node 二进制 + 启动器 + 插件），再本地走一遍安装后的启动方式：

```sh
npm run build:executa -- \
  --platform darwin-arm64=/path/to/node-v24.19.0-darwin-arm64/bin/node \
  --platform linux-x86_64=/path/to/node-v24.19.0-linux-x64/bin/node
npm run verify:executa -- executas/deckpilot-export/dist/deckpilot-export-0.2.0-darwin-arm64.tar.gz
```

细节见 [executas/deckpilot-export/README.md](executas/deckpilot-export/README.md)。`dist/` 不入库，发布前需重新构建。

## 部署到 Anna（命令按官方 CLI）

```sh
anna-app validate --strict
anna-app executa publish      # 发布/更新 deckpilot-export 并上传二进制
anna-app apps push            # 绑定 bundled Executa、写入 anna-tool-ids.js、更新草稿
anna-app apps cut 1.2.1       # 当前交付版本（version_id 959）
anna-app apps submit-review   # 已提交（PENDING_REVIEW，锁定 v1.2.1）
anna-app apps release 1.2.1   # 等待管理员 APPROVED 后执行
```

- 已完成：`validate --strict`、`executa publish`（0.2.0）、`apps push`、`apps cut 1.2.1`、`submit-review`（PENDING_REVIEW）、控制台安装。
- 未完成：`release`（平台要求管理员审核通过，报错 `cannot release until APPROVED`）。
- `app.json.slug` 必须是 `deckpilot-ai-penn`，否则 CLI 会按新 slug 创建第二个 App。

## 验证结果（2026-12-08，macOS arm64 / Node 24.19.0；v1.2.1）

| 检查 | 结果 |
|---|---|
| `npm test` | 13 个文件、**109 个测试通过** |
| `npm run typecheck` / `npm run build` | 通过（`bundle/` 产出） |
| `anna-app validate --strict` | ✓ passed（含 `ui.browser_permissions: ["fullscreen"]`） |
| 云端 Agent 实装 | 通过：gate `ready:true`、`tools["tool-penn-deckpilot-export-xaamjkef"]="available"` |
| 真实 AI（`qwen3.8-flash`） | 大纲 + 正文 0.2966 CU；Copilot 0.0655 CU；讲稿 0.2466 CU；审查 0.1431 CU |
| 真实导出（云端 Executa 0.2.0） | 4 页原生文本 PPTX，签名 URL 下载，sha256 一致；无 `<p:pic>` |
| 真实主题导出（科技蓝紫） | 背景 `#0B1026`、强调 `#8B5CF6`、Microsoft YaHei，主题与预览一致 |
| UI 全流程（Mock） | 创建 → 大纲（编辑/排序/删除）→ 编辑（12 主题/Copilot 差异确认/撤销/讲稿/审查/演示/页面增删）→ 导出 |
| 响应式 | 1200×800 与 900×620 无横向溢出；编辑台窄屏自动堆叠 |

测试明细（含失败与复测记录）见 [docs/test-report.md](docs/test-report.md)。

## 已知限制

1. 真实 UI 点击全流程未自动化：Anna 宿主窗口是跨域 iframe，浏览器工具无法操作内部节点；v1.2 的 AI 能力已通过同一宿主 RPC 实测，React 交互层仍需人工点一次。
2. App 342 已提交审核（`pending_review`，候选版本 1.2.1），但**尚未发布**；管理员审核通过前 `release` 被平台拒绝，其他用户访问未验证。
3. 市场 Tool 复用未达成（需求阻塞，见 docs/tool-registry.md）。
4. PPTX 尚未在 PowerPoint 中人工打开验收（已用 XML 断言原生文本、无 `<p:pic>`）。
5. 余额接口 `/user/quota`、`/user/credits` 仅超管可用；额度按 `_meta.quotaConsumed` 记账，累计 0.7518 CU。
6. AI 审查只评估表达与结构，不代表事实准确性认证。

## 安全

仓库不含 PAT、账号凭证、私人数据与 `node_modules`；`dist/`、`.anna/`、`bundle/anna-tool-ids.js`、`.env*` 均被忽略。真实计费、发布与 GitHub 相关操作由账号所有者授权后执行。
