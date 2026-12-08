# DeckPilot AI

在 Anna 平台上用一句话生成可编辑的演示文稿：输入主题、受众、页数与风格，由 **Anna 原生 LLM** 生成大纲与正文，在工作台中编辑、切换主题，最后导出 **16:9、文字可原生编辑的 PPTX**。

> 状态：v1.2.1（App 342，version_id 959，DRAFT）。本地回归、Anna 真实 AI / Executa / 主题导出均已验证；正式发布待审核授权。累计额度 0.7518 CU，见 [docs/cost-log.md](docs/cost-log.md)。

## 功能

- **Theme Studio**：12 套专业主题（商务/学术/创意/数据分类），创建页与编辑台实时切换、缩略图预览、切换撤销；预览、演示、PPTX 共用同一套主题与布局规则。
- **AI Copilot**：自然语言单页编辑，重新生成 / 精简 / 扩写 / 润色 / 翻译；结构化校验后给出差异预览，确认才应用，可一步撤销。
- **AI Speaker**：5/10/15/20/30 分钟与 5 种风格，一次生成逐页讲稿；可编辑、复制、写入演讲备注，演示模式直接读取。
- **AI Review**：本地规则检测 + 确定性评分（结构/内容/语言/完整度）与用户主动触发的 AI 深度审查；问题可定位页面或转交 Copilot。AI 审查不代表事实认证。
- **Presenter**：全屏或沉浸式演示、键盘翻页、页码、计时器、讲稿与下一页预览。
- **Workspace**：项目自动保存、历史列表、搜索、重命名、复制、删除确认、继续编辑；Anna Storage 优先，Mock 使用本地存储。
- 界面：蓝紫品牌设计令牌（天空蓝 → 品牌蓝 → 科技紫），三步流程指示器，首页 AI 创作 Hero，大纲双栏卡片，三栏编辑工作台（缩略图 / 16:9 预览 / 内容·设计·AI 面板），全屏预览、缩放、自动保存状态与响应式布局。
- 创建页：主题（≤500 字）、页数 4–10、中文/英文、受众、商务深蓝 / 简约浅色两套主题；4 个快捷主题确定性填充，不调用 AI。
- 大纲页：可编辑标题与要点、可排序；页数与请求严格一致。
- 编辑工作台：缩略图、16:9 预览、标题/正文编辑、主题切换、演讲备注、单页 AI 优化（P1）。
- 导出：把**最终编辑后的内容**交给 `deckpilot-export` Executa，返回真实 PPTX；每页都是原生文本框（无栅格化），中英文均可编辑。
- 异常处理：`INVALID_INPUT` / `AI_UNAVAILABLE` / `INVALID_OUTPUT` / `QUOTA_EXCEEDED` / `TOOL_UNAVAILABLE` / `EXPORT_FAILED`；失败保留草稿，不静默回退 Mock。

## 架构

```
UI Runtime（React + TS + Vite，静态 SPA，bundle/）
  └─ PresentationService（mock | real）
       ├─ Anna 原生 AI：anna.llm.complete（大纲 / 正文 / 单页）
       ├─ 导出：anna.tools.invoke → deckpilot-export Executa（自建，stdio JSON-RPC v2）
       └─ 文件交付：anna.upload.inline → 平台 URL
```

- **统一 Presentation JSON 是编辑与导出的唯一数据源**；预览与 PPTX 共用 `src/templates/layouts.ts`，不会出现两套排版。
- Mock 与 Real 实现同一业务契约；Mock 模式在 UI 中明确标识，且导出结果标注为「浏览器本地生成」。

### 关于「复用市场 PPT Tool」

SPEC 要求优先复用市场 Tool。本次逐项核查了 staging 市场里的 Presenton 三个工具、Anna 官方三个模板工具与 `ppt-engine`，结论是**没有一个可以绑定到 App 342**（private 可见性、`local` 分发指向他人机器、已被其他 App 占用、或只提供模板 HTML）。逐项字段、官方规则与报错原文见 [docs/tool-registry.md](docs/tool-registry.md)。

因此按 SPEC 5 / 5.2 的降级条款自建了**最薄的导出 Executa**（仅 1 个方法），并**不声称**已复用市场工具；SPEC 16.3 的「至少一个市场 Tool 实质调用成功」额外验收要求**未达成**，属于需求阻塞。

## 目录

```
app.json                  上架元数据（slug: deckpilot-ai-penn，bundled_executas）
manifest.json             App manifest（schema 4，required_executas: bundled:deckpilot-export，UI 视图）
index.html                SPA 入口（含 anna-tool-ids.js sidecar 引用）
src/                      应用代码（schemas / services / templates / export / state / pages / runtime）
tests/                    Vitest：62 个测试
executas/deckpilot-export 自建导出 Executa（executa.json / describe manifest / plugin.ts / README）
scripts/                  Executa 打包与归档端到端验证脚本
bundle/                   静态构建产物（Vite 输出，入库存档）
docs/                     平台验证、市场工具核查、额度记录、测试报告
```

## 本地开发

```sh
npm install
npm run dev          # 无宿主时自动进入 Mock；强制 Mock 用 ?deckpilot=mock
npm run typecheck
npm test             # 62 个测试（含 10 个 Executa 协议测试）
npm run build        # tsc --noEmit + vite build → bundle/
```

真实模式需要在 Anna 窗口内打开（`AnnaAppRuntime.connect()` 读取 `?wid=&t=`）。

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
npm run verify:executa -- executas/deckpilot-export/dist/deckpilot-export-0.1.0-darwin-arm64.tar.gz
```

细节见 [executas/deckpilot-export/README.md](executas/deckpilot-export/README.md)。`dist/` 不入库，发布前需重新构建。

## 部署到 Anna（命令按官方 CLI）

```sh
anna-app validate --strict
anna-app apps push            # 发布 bundled Executa、写入 anna-tool-ids.js、更新草稿（不发布）
anna-app apps cut 0.1.0
anna-app apps submit-review
anna-app apps release 0.1.0   # 审核通过后
```

`app.json.slug` 必须是 `deckpilot-ai-penn`（App 342 的现有 slug），否则 CLI 会按新 slug 创建第二个 App。以上平台写操作**尚未执行**，需账号所有者授权。

## 验证结果（2026-12-08，本机 macOS arm64 / Node 24.19.0；v1.2.1）

| 检查 | 结果 |
|---|---|
| `npm test` | 7 个文件、62 个测试通过 |
| `npm run typecheck` | 通过 |
| `npm run build` | 通过 |
| `anna-app validate --strict` | ✓ passed |
| UI 改版回归（Mock） | 通过：65 个测试、`tsc`、`vite build`；1200×800 与 900×620 无横向溢出；创建→大纲（排序/删除）→编辑（主题/预览/缩放/AI 面板）→导出全流程可用 |
| 官方 CLI `executa dev --describe/--health/--invoke` | 均成功，返回 3 页、60163 字节的 `PK` 文件 |
| darwin-arm64 归档端到端（解压 → symlink 启动 → 导出） | 通过（`EXECUTA_HOME` 与仅 symlink 两种方式） |
| linux-x86_64 归档 | 已构建并上传；**已在云端 Agent 实装**（gate `ready:true`，工具 `available`） |
| 真实导出（云端 Executa） | 通过：4 页、69,990 字节，刷新后 sha256 一致，原生文本框、无栅格图 |
| 真实文件上传 | 通过：`upload.inline` 返回签名 URL 并可下载 |
| 真实 LLM | 通过（账号主模型改为 `qwen3.8-flash` 后）：大纲 + 正文 2 次调用成功，合计 0.2966 CU |
| 真实 AI → PPTX 全链路 | 通过：AI 生成 4 页 → 导出 74,897 字节 → 上传签名 URL → 下载 sha256 一致；原生文本、无栅格图 |
| v1.2 回归 | 109 个测试通过（12 主题、Copilot 13、Speaker 6、Review 12、Workspace 6 等）；`tsc`、`vite build`、`validate --strict` 通过 |
| 真实 Copilot / 讲稿 / 审查 | 通过：`qwen3.8-flash`；0.0655 + 0.2466 + 0.1431 = 0.4552 CU；Copilot 结构化单页修改、讲稿 4 页共 180 秒、审查 2 条结构化问题 |
| 真实主题导出（科技蓝紫） | 通过：Executa 0.2.0 输出 #0B1026 背景 / #8B5CF6 强调、Microsoft YaHei、原生文本；69,976 字节 |

## 已知限制

1. 真实 UI 点击全流程未自动化：宿主窗口是跨域 iframe，当前浏览器工具无法操作其内部节点；v1.2 的 Copilot / 讲稿 / 审查均通过真实宿主 RPC 验证，React 交互层仍需人工点一次。
2. App 342 尚未提交审核、未发布，其他用户访问未验证（当前 v1.2.1，version_id 959）。
3. 市场 Tool 复用未达成（需求阻塞，详见 docs/tool-registry.md）。
4. PPTX 尚未在 PowerPoint 中人工打开验收（已用 XML 断言原生文本、无 `<p:pic>`）。
5. 额度余额无可用查询接口（`/user/quota` 等仅超管可用）；按 `_meta.quotaConsumed` 记账，累计 0.7518 CU。
6. 真实调用中发现并已修复 `upload.inline` 参数契约问题（详见 docs/test-report.md T12）。

## 安全

仓库不含 PAT、账号凭证、私人数据与 `node_modules`；`dist/`、`.anna/`、`bundle/anna-tool-ids.js`、`.env*` 均被忽略。真实计费、发布与 GitHub 相关操作由账号所有者授权后执行。
