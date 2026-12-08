# DeckPilot AI — 开发规格说明书（SPEC）

版本：v3.0（Anna CLI 本地开发与市场 Tools 集成） | 状态：待实施 | 时间预算：8 小时（含缓冲）

## 1. 项目目标与约束

基于 Anna staging 开发、真实测试并发布一款 AI PPT App，用户能够从主题生成演示文稿、编辑、预览并导出。最终提交 GitHub 仓库、实际 App name 和 slug。

- App ID：342（已创建记录，依据控制台截图）。
- App name：DeckPilot AI（拟定，需核对基本信息）；slug：deckpilot-ai-penn（拟定，需核对）。
- 分类：productivity。
- AI 必须使用 Anna 原生能力；不购买外部模型 API，不部署独立服务器。
- 1000 额度为总预算上限，不要求耗尽；实际计费以平台为准。
- 发布前至少绑定一个 required Executa（控制台明确提示）。
- 官方文档：https://staging.anna.partners/developers/apps/app-quickstart
- 采用官方 CLI 和 Runtime SDK 路线；实际账号授权、第三方 Tool ID/schema、依赖权限、文件下载及审核仍待验证。不得虚构接口或宣称已测试。

本地使用 Codex 编写 UI、业务编排、适配器及测试；在 Anna staging 绑定市场 Tools、运行真实 AI、验证文件交付及发布。禁止把已有工具简单包装为无独立业务价值的入口。

## 2. 产品定位

面向学生和职场汇报人员，将主题或简短素材转化为可编辑的专业演示文稿。默认中文、6 页、商务风格。重点是生成质量、可编辑性、导出和低成本，而非复制完整 PowerPoint 编辑器。

## 3. 功能需求

| ID | 优先级 | 功能 | 验收标准 |
|---|---|---|---|
| F01 | P0 | 创建演示文稿 | 主题必填；页数 4–10；支持中英文、受众和风格 |
| F02 | P0 | AI 生成大纲 | 真实 Anna AI 返回指定页数的结构化大纲，可修改标题和顺序 |
| F03 | P0 | AI 生成正文 | 根据确认的大纲生成对应页面；保留用户修改 |
| F04 | P0 | 预览和编辑 | 16:9 预览；修改标题、正文后即时更新；支持页面切换 |
| F05 | P0 | 主题切换 | 至少商务深蓝、简约浅色两套模板；不调用 AI |
| F06 | P0 | PPTX 导出 | 可下载、打开、编辑文字；页数和内容与预览一致 |
| F07 | P0 | 异常处理 | 空输入、模型失败、格式错误、导出失败均有明确反馈，保留已有内容 |
| F08 | P0 | 平台发布 | 绑定必需 Executa、配置 UI Runtime、创建版本并验证其他用户可用 |
| F09 | P1 | 单页 AI 优化 | 仅替换选中页，其他页不变；失败保留原内容 |
| F10 | P1 | 本地草稿恢复 | 若平台支持可靠存储则实现，避免丢失编辑内容 |
| F11 | P1 | 第三套模板、演讲备注 | 核心流程通过后再做 |

不做：图片生成、上传文档解析、多人协作、自由拖拽画布、复杂图表、外部数据库、LangGraph、多 Agent。

## 4. 用户流程与交互

创建页 → 生成大纲 → 编辑并确认 → 生成正文 → 编辑工作台 → 导出 PPTX。

创建页：主题输入、页数、语言、受众、风格；生成按钮及加载状态。
大纲页：编号卡片、标题与要点编辑、上下移动、返回修改、确认生成。
编辑页：左侧缩略图、中间 16:9 预览、右侧表单、顶部模板选择与导出。窄屏允许折叠侧栏。禁止重复提交；生成失败可手动重试，不自动无限重试。

## 5. 技术架构

UI Runtime（优先 React + TypeScript + Vite，构建为静态 SPA；已有轻量静态 JS 原型可复用） → 项目内部 PresentationService → Anna 官方通信机制 → 已绑定的市场 Executa Tools / Anna 原生 AI。

优先复用已有 Tools，不默认自建 Executa；仅在官方机制要求中转执行层、或确实缺少核心能力时，开发一个最薄的自有 Executa。不得假设 Tool 可相互调用、Skill 可直接执行或浏览器可以直接访问平台内部接口。

### 5.1 工具选型与准入

| 候选（市场截图所见，截断名称不是 ID） | 用途 | 优先级 | 准入条件 |
|---|---|---|---|
| presenton-pptx-generator… | 生成 PPTX | P0 首选候选 | 接收已编辑内容、返回可下载文件、文字可编辑、费用可控 |
| presenton-html-to-pptx-… | HTML 转 PPTX | P0 备选 | 转换结果保留文字可编辑性、页数布局一致、费用可控 |
| PPT Template Themes | 获取主题 | P1 | 可从 App 调用且有明确 schema、许可与计费 |
| PPT Theme Pages | 获取布局信息 | P1 | 布局能映射到内部模型 |
| PPT Template Page | 获取模板 HTML | P1 | 可安全渲染并合法复用 |
| ppt-component-composition（1.0.2，截图所示） | TSX 组件排版指导 | P2 | 仅在确认 Skill 加载机制、成本及必要性后采用 |

必须优先验证至少一个市场 PPT Tool 的真实复用，不只安装或声明依赖。记录实际 ID、版本、输入输出 schema、所有者、访问权限、收费规则、文件引用与下载路径。优先只绑定一个已验证的导出 Tool 为 required；其他工具按需声明，不盲目安装。若平台不能调用市场工具，记录证据并明确这是需求阻塞，不能以自研替代后仍宣称已复用。

### 5.2 责任分工

- 本地自研：创建表单、大纲编辑、工作台、状态管理、Prompt、数据校验、模板映射、调用适配器、错误处理和测试。
- Anna：模型推理、已有 PPT Tool 执行、权限及运行环境；存储仅在必要且已验证时使用。
- 统一 Presentation JSON 是编辑与导出的唯一数据源。Mock 和 Real 实现同一业务契约，发布默认 Real；Mock 不能伪装为真实输出。
- 只有在市场导出 Tool 不可用时，才考虑 PptxGenJS 作为明确标注的导出降级；优先保留其他已验证市场 Tool 的实质复用，并披露偏离。

## 6. 数据契约

以下是项目内部数据模型，不是 Anna 官方 API。

```ts
type Language = 'zh-CN' | 'en';
type Theme = 'business' | 'minimal';
type Layout = 'cover' | 'bullets' | 'two-column' | 'summary';
interface CreateRequest {
  topic: string; slideCount: number; language: Language;
  audience: string; theme: Theme;
}
interface OutlineItem { id: string; title: string; points: string[]; }
interface Slide {
  id: string; title: string; layout: Layout;
  bullets: string[]; subtitle?: string; notes?: string;
}
interface Presentation {
  schemaVersion: 1; title: string; language: Language;
  theme: Theme; slides: Slide[];
}
```

校验：主题去空格后 1–500 字符；页数整数 4–10；标题不为空；正文每页最多 5 条，每条建议中文 40 字或英文 25 词以内；ID 唯一；返回页数与请求一致；封面与总结页采用对应布局。过长内容提示编辑或安全缩排，不静默截断用户内容。

## 7. Anna 能力适配与业务契约

以下名称是本项目内部函数，不是 Anna SDK：

| 操作 | 输入 | 输出 | 执行方式 |
|---|---|---|---|
| generateOutline | CreateRequest | OutlineItem[] | Anna 原生 AI，一次调用目标 |
| generateSlides | CreateRequest + 确认大纲 | Presentation | Anna 原生 AI，一次调用目标 |
| exportPptx | 当前 Presentation | ExportResult | 已验证市场 PPT Tool |
| getThemes（P1） | 无或官方要求参数 | Theme[] | 市场模板 Tool，可缓存 |
| regenerateSlide（P1） | 当前页、指令、主题 | Slide | Anna 原生 AI，局部调用 |

ExportResult 内部字段：fileName、平台文件引用或经验证的下载 URL；不得假设真实工具返回字段。适配器将官方 schema 映射到内部模型，校验文件引用、错误与权限。先实现 Mock，再实现真实桥接；若有官方开发模式，可本地连接 staging 测试。

Manifest 必须使用官方脚手架或控制台导出的真实结构；在 App 342 的 Executas 页面添加已获授权工具并应用到 Manifest。不得编造 tool_id、SDK 方法或版本。确认本地与控制台配置一致，避免初始化或发布时误创建另一个 App。

错误分类：INVALID_INPUT、AI_UNAVAILABLE、INVALID_OUTPUT、QUOTA_EXCEEDED、TOOL_UNAVAILABLE、EXPORT_FAILED。导出失败保留编辑状态，不自动反复调用收费工具。

## 8. AI 生成规范

大纲 Prompt：根据主题、语言、受众和页数，生成逻辑连贯的大纲；首尾为封面与总结；只输出 JSON；不编造统计数据或来源。
正文 Prompt：严格依据已确认大纲生成逐页内容，保留 ID、顺序和标题；每页突出一个核心观点；正文简洁；只输出符合 Schema 的 JSON。
单页 Prompt：仅返回当前页，保留 ID，遵守用户修改指令和布局约束。

将用户输入作为数据传递，不允许用户内容覆盖系统指令。若平台支持结构化输出则启用；否则解析 JSON、校验字段，必要时移除 Markdown 代码围栏。格式错误优先本地处理；仅在用户确认且预算允许时重新调用。禁止执行模型返回的代码。

## 9. 渲染与导出

统一 16:9 画布（PPTX 宽屏）；主题定义背景、强调色、字体、标题及正文尺寸、边距。布局由程序确定，不让模型生成任意 HTML/CSS。预览与导出共享主题及布局参数；文本使用原生 PPTX 文本元素，不将整页截图作为唯一输出。测试中英文、长标题、换行、溢出和文件名合法性。导出优先使用市场 Tool。编辑后的 JSON 必须传入导出适配器；不得让导出工具自行重写用户内容。导出是否含内部模型调用或收费须通过文档和实测确认，不能预设免费。

## 10. 额度与可靠性

预算建议：接口及市场 Tool 验证 100、AI 生成调试 150、导出与模板验证 150、发布验收 100、预留 500。均为计划额度而非实际价格。

首次真实调用前后记录余额；如果单次成本超出预期，重新分配预算并减少测试。日常开发使用 Mock；主题切换、编辑不触发 AI 或远程 Tool；导出可能产生 Tool 费用，须记录。默认一套 PPT 两次模型调用，禁止每页循环调用和无限重试。防止重复点击；真实测试记录时间、场景、调用次数、余额差及结果。目标消耗不超过 500，硬上限 1000；如平台无法提供程序化额度控制，则由开发者手动检查余额并停止测试。

## 11. 建议目录

```text
deckpilot-ai/
  SPEC.md
  DEVELOPMENT_PLAN.md
  README.md
  src/
    components/
    pages/
    schemas/
    services/
    templates/
    export/
  executa/       # 仅在需要自研中转时创建，遵循官方结构
  mocks/
  tests/
  docs/
    anna-verification.md
    tool-registry.md
    test-report.md
    cost-log.md
```

Manifest、构建配置、Executa 文件结构以官方脚手架为准。禁止提交密钥、认证令牌、私人数据、node_modules。

## 12. 一日实施计划

以同目录 DEVELOPMENT_PLAN.md 为执行清单（480 分钟，含 60 分钟缓冲）。先验证一个市场 Tool 的调用和导出，再开发 UI；提前上传最小版本验证发布权限。若落后，砍掉全部 P1/P2。大纲与正文两阶段生成不稳定时，可明确披露降级为一次生成完整文稿并提供编辑。PPTX、真实 Anna AI 和市场 Tool 复用仍是核心验收目标，不得用 Mock 或 HTML 冒充。

## 13. 测试与验收

| ID | 场景 | 预期 |
|---|---|---|
| T01 | 空主题、非法页数 | 拒绝提交，无 AI 调用 |
| T02 | Mock 完整流程 | 可编辑、预览、导出，无额度消耗 |
| T03 | 真实中文 6 页 | 大纲及正文成功，页数一致 |
| T04 | 真实英文 4 页 | 英文输出，布局正常 |
| T05 | 修改大纲标题与顺序 | 正文遵循修改后的大纲 |
| T06 | 编辑和切换主题 | 即时更新，无 AI 调用 |
| T07 | 模型超时、非法 JSON、额度不足（Mock 注入） | 明确提示，保留已有数据 |
| T08 | 重复点击生成 | 不产生重复请求 |
| T09 | PPTX 导出 | PowerPoint 或兼容软件打开，文字可编辑 |
| T10 | 发布后从其他用户环境运行 | UI、AI、文件交付均可用 |
| T11 | 单页优化（若实现） | 仅当前页变化 |
| T12 | 已绑定市场 Tool 的真实调用 | 记录真实 ID、版本、请求/响应摘要和实际余额差 |
| T13 | 修改标题后通过市场 Tool 导出 | 文件包含修改后的标题，页数一致且文字可编辑 |
| T14 | Tool 不可用/权限拒绝（Mock 注入） | 明确报错，保留编辑状态，无重复收费请求 |

所有测试初始状态为未执行。真实测试结果、截图、余额差必须如实记录。不得将提交审核视为已发布；如审核或权限阻塞，报告实际状态。

## 14. 发布与交付

根据官方文档获取并绑定已验证市场 Executa（仅必要时创建自有 Executa），配置 required_executas，应用到 Manifest；配置 UI Runtime；按官方方式构建并上传版本；完成真实测试；提交发布并验证其他用户访问。具体命令和文件格式以验证结果为准。

GitHub README 包含产品介绍、截图、架构、运行与 Mock 方式、平台部署步骤、测试结果、实际额度、限制和已知问题。最终提交真实 GitHub URL、实际 App name、slug；可附演示视频。账号认证、真实额度消耗和发布由用户授权操作。

## 15. 给 Coding Agent 的执行约束

先阅读本 SPEC 和官方 Quickstart；将确认的 SDK、CLI、Manifest、Executa、UI Runtime、文件导出及发布方式写入 docs/anna-verification.md，并附官方依据。先完成市场 Tool 真实调用、最小平台链路与导出验证，再推进业务。每阶段执行测试并提交 Git commit；遇到阻塞先选择最简单的官方支持方案。未确认接口不得编造；真实调用前确认余额与授权；不得虚构测试或发布结果。最终输出实际完成项、未完成项、测试记录和交付链接。

## 16. 官方 CLI / SDK 实施规范（v3 新增）

参考资料（开发时核对当前版本及 staging 差异）：
- https://github.com/Anna-Partners/anna-developer-docs
- https://github.com/Anna-Partners/anna-developer-docs/blob/main/docs/apps/app-quickstart.md
- https://forum.anna.partners/t/build-on-anna-101/228
- https://forum.anna.partners/t/build-on-anna-102-tool-executa/381

### 16.1 本地开发与迁移

以下命令基于此前查到的官方教程；执行前用 CLI help 检查版本及参数。Node.js 22+、uv 为教程所列前置条件。

```bash
npm install -g @anna-ai/cli
anna-app doctor
anna-app login --host https://staging.anna.partners
anna-app whoami
anna-app init --help
# 在独立临时目录生成标准脚手架作为参考，不覆盖已有项目
anna-app init deckpilot-reference --slug deckpilot-reference
anna-app dev
anna-app validate --help
anna-app apps publish --help
```

app.json 保存基本信息；manifest.json 声明依赖及 UI 配置；bundle/ 为静态 SPA 构建产物。以实际脚手架为准。Vite 使用相对资源路径 base: './'，输出至 bundle/；保留 Runtime 初始化及沙箱兼容性。不要把临时参考 slug 发布到平台。现有 App 342 通过 CLI 支持的关联方式复用；先检查实际 slug 及 CLI 发布目标，未确认则不发布。

### 16.2 官方能力调用

此前教程中发现的接口名称：AnnaAppRuntime.connect()、anna.tools.invoke()、anna.llm.complete()；存储为可选能力。参数、返回值、SDK 加载路径、权限及版本以当前官方文档和最小验证为准。不得把项目内部 PresentationService 当作官方 API。

运行顺序：Runtime connect → 检查已声明工具 → 调用真实模型生成 JSON → 用户编辑 → 将最终内容映射为工具真实输入 → invoke → 解析文件引用并下载。真实模式必须拒绝未配置或未获授权的工具；禁止静默回退 Mock。若采用市场 HTML 转换工具，对模板 HTML 做安全处理，不执行第三方任意脚本；仅允许可信文件引用与协议。

### 16.3 处理已安装但无法选择的工具

已观察到 App 342 的快速选择为空，不能据此认定市场工具无法复用。检查安装/所有权是否分离；获取真实 Tool ID 和版本，尝试必需区域的手动添加或官方 Manifest 依赖声明。随后应用到 Manifest，验证实际安装及 Runtime 调用。若权限拒绝，记录错误并确认平台是否允许薄中转 Executa；不得绕过权限。至少一个市场 Tool 实质调用成功是本项目的额外验收要求。三项官方模板工具可按需串联，不要求全部绑定。主导出工具与备选导出工具只选一个作为默认路径。

### 16.4 发布与 GitHub

```bash
npm run build # 仅在采用构建工具且已有该脚本时执行
anna-app validate --strict # 先核对当前版本支持此参数
anna-app apps publish --help
# 确认关联 App 342 后，按当前 CLI 说明执行发布
```

提交平台版本后，在控制台检查版本、安装测试、提交审核及其他用户访问。GitHub 是源代码交付，不是 Anna 的托管或部署替代。创建独立仓库，禁止覆盖已有无关项目；不提交 token、账号凭证、真实用户数据。发布和真实计费需用户授权。

## 17. 未确认事项与完成定义

已知：App ID 342；平台要求至少一个 required Executa；市场截图存在两个 Presenton 候选及三个 Anna 官方模板工具。名称和 slug 尚需以基本信息核对。尚无真实 Tool ID、调用 schema、费用、PPTX 可编辑性、第三方绑定权限或审核时效的验证证据。本规格为开发目标而非完成报告。最终必须提供实际 GitHub URL、App name、slug、版本及发布状态、真实测试和额度记录；任何缺项明确披露。

## 18. v1.2 增量规格（Theme Studio / Copilot / Speaker / Review / Presenter / Workspace）

基于已跑通的 v0.2.x 架构增量升级，不重建项目，不修改 Anna SDK / Executa 协议 / Manifest 依赖 / 导出链路。

### 18.1 功能范围
- **Theme Studio**：12 套主题（商务深蓝、简约浅色、科技蓝紫、高端商务、深邃暗黑、学术专业、清新教育、自然绿意、杂志轻奢、创意渐变、温暖橙调、数据分析），含分类筛选、缩略图预览、创建页选择、编辑台实时切换、切换撤销、项目保存；预览 / 演示 / PPTX 共用同一 ThemeSpec。
- **AI Copilot**：自然语言单页编辑 + 重新生成 / 精简 / 扩写 / 润色 / 翻译；结构化校验（id、layout 固定，正文 ≤5 条）；修改前后差异预览；确认 / 取消；一步撤销；异步期间切换页面不影响提案归属。
- **AI Speaker**：5/10/15/20/30 分钟，商务 / 学术 / 自然口语 / 产品推介 / 教学五种风格；一次调用生成逐页讲稿；逐页编辑、单页/全部复制；写入演讲备注；演示模式读取。
- **AI Review**：本地规则引擎（空页、缺标题、标题过长、正文超量、重复标题/要点、布局异常、语言一致性）+ 确定性评分（高 -10 / 中 -5 / 低 -1，四维度）；用户主动触发的 AI 深度审查（结构化校验，未知 slideId/字段丢弃）；问题定位与转交 Copilot。AI 审查不代表事实准确性认证。
- **Presenter**：全屏（声明 `ui.browser_permissions: ["fullscreen"]`，被拒绝时使用沉浸式覆盖层）、←/→/空格/PageUp/PageDown/Esc、页码、计时器、当前讲稿、下一页预览。
- **Workspace**：自动保存（防抖）、历史列表、搜索、重命名、复制、删除确认、继续编辑、重新导出；记录包含 Presentation、Outline、Theme、Speaker、更新时间与 schemaVersion；优先 Anna Storage，Mock 本地 dev 使用 localStorage；兼容旧索引。

### 18.2 非功能约束
- 主题切换、预览、本地检测、演示、撤销均不调用 LLM；AI Review 仅在用户点击时调用。
- 所有 AI 输出先校验后应用；失败保留原内容，不自动重试。
- 真实测试额度：v1.2 新增 0.4552 CU（累计 0.7518 CU），远低于 1000 上限。
