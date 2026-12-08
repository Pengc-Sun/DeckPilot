import { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Copy,
  FolderOpen,
  GraduationCap,
  LineChart,
  Minus,
  Pencil,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  MAX_SLIDES,
  MIN_SLIDES,
  type CreateRequest,
  type Language,
  type Theme,
} from '../schemas/presentation';
import { Logo } from '../components/Logo';
import { THEMES } from '../templates/themes';
import type { ProjectSummary } from '../workspace/store';
import { ThemeSelector } from '../components/ThemeSelector';
import { Badge, Banner, Button, Card, EmptyState, IconButton, Segmented } from '../components/ui';

const QUICK_TOPICS: {
  label: string;
  icon: typeof Briefcase;
  topic: string;
  audience: string;
}[] = [
  {
    label: '工作汇报',
    icon: Briefcase,
    topic: '2026 年第三季度业务复盘与下一步计划',
    audience: '公司管理层',
  },
  {
    label: '学术答辩',
    icon: GraduationCap,
    topic: '基于深度学习的图像分割方法研究',
    audience: '答辩委员会',
  },
  {
    label: '商业计划',
    icon: LineChart,
    topic: 'AI 效率工具的商业化计划',
    audience: '投资人与合伙人',
  },
  {
    label: '产品介绍',
    icon: Rocket,
    topic: 'AI 会议纪要助手产品介绍',
    audience: '潜在客户与合作伙伴',
  },
];

export function CreatePage({
  busy,
  error,
  onSubmit,
  onDismissError,
  projects,
  onOpenProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
}: {
  busy: boolean;
  error: string | null;
  onSubmit: (input: unknown) => void;
  onDismissError?: () => void;
  projects: ProjectSummary[];
  onOpenProject: (id: string) => void;
  onRenameProject: (id: string, title: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}) {
  const [topic, setTopic] = useState('');
  const [slideCount, setSlideCount] = useState(6);
  const [language, setLanguage] = useState<Language>('zh-CN');
  const [audience, setAudience] = useState('');
  const [theme, setTheme] = useState<Theme>('business');
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const visibleProjects = projects.filter((project) =>
    project.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const formatTime = (value: number) =>
    new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

  const setCount = (next: number) => {
    const clamped = Math.min(MAX_SLIDES, Math.max(MIN_SLIDES, next));
    setSlideCount(clamped);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const request: CreateRequest = { topic, slideCount, language, audience, theme };
    onSubmit(request);
  };

  const activeQuick = QUICK_TOPICS.find((item) => item.topic === topic)?.label;

  return (
    <div className="create-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <Logo size={34} showName={false} />
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span className="logo-name" style={{ fontSize: 16 }}>
              DeckPilot AI
            </span>
            <span className="logo-tag">AI 演示文稿工作台</span>
          </div>
        </div>
        <div className="topbar-actions">
          <Badge tone="brand">Anna 原生 AI</Badge>
          <Badge>可编辑 PPTX</Badge>
        </div>
      </header>

      <main className="create-main">
        <section className="hero">
          <span className="hero-eyebrow">
            <Sparkles size={13} aria-hidden /> 从一句话开始
          </span>
          <h1 className="hero-title">
            从灵感<span className="grad">到精彩演示</span>
          </h1>
          <p className="hero-sub">让 AI 完成你的下一份 PPT</p>

          <form onSubmit={submit}>
            <div className="composer">
              <textarea
                value={topic}
                rows={2}
                maxLength={500}
                placeholder="描述你的演示主题，例如：新能源汽车市场季度复盘"
                aria-label="演示主题"
                onChange={(e) => setTopic(e.target.value)}
                disabled={busy}
              />
              <div className="composer-bar">
                <span className="composer-hint">
                  <ShieldCheck size={13} aria-hidden /> 先生成大纲，确认后再写入正文
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <span className="counter">{topic.length}/500</span>
                  <Button type="submit" variant="primary" loading={busy} icon={ArrowRight}>
                    {busy ? '正在生成大纲' : '生成大纲'}
                  </Button>
                </span>
              </div>
            </div>

            <div className="quick-topics">
              {QUICK_TOPICS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className={activeQuick === item.label ? 'quick-topic active' : 'quick-topic'}
                  disabled={busy}
                  onClick={() => {
                    setTopic(item.topic);
                    setAudience(item.audience);
                  }}
                >
                  <item.icon size={14} aria-hidden />
                  {item.label}
                </button>
              ))}
            </div>

            {error ? (
              <div style={{ marginTop: 16, textAlign: 'left' }}>
                <Banner tone="error" onDismiss={onDismissError}>
                  {error}
                </Banner>
              </div>
            ) : null}

            <Card className="config-card config-card-3" padded={false}>
              <label className="field">
                <span>页数</span>
                <div className="slide-count">
                  <button
                    type="button"
                    className="count-btn"
                    aria-label="减少页数"
                    disabled={busy || slideCount <= MIN_SLIDES}
                    onClick={() => setCount(slideCount - 1)}
                  >
                    <Minus size={14} />
                  </button>
                  <input
                    className="input"
                    type="number"
                    min={MIN_SLIDES}
                    max={MAX_SLIDES}
                    value={slideCount}
                    aria-label="页数"
                    onChange={(e) => setCount(Number(e.target.value) || MIN_SLIDES)}
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="count-btn"
                    aria-label="增加页数"
                    disabled={busy || slideCount >= MAX_SLIDES}
                    onClick={() => setCount(slideCount + 1)}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </label>

              <div className="field">
                <span>语言</span>
                <Segmented
                  label="语言"
                  value={language}
                  disabled={busy}
                  onChange={(value) => setLanguage(value)}
                  options={[
                    { value: 'zh-CN', label: '简体中文' },
                    { value: 'en', label: 'English' },
                  ]}
                />
              </div>

              <label className="field">
                <span>受众（可选）</span>
                <input
                  className="input"
                  value={audience}
                  maxLength={200}
                  placeholder="公司管理层 / 客户 / 学生"
                  onChange={(e) => setAudience(e.target.value)}
                  disabled={busy}
                />
              </label>
            </Card>

            <Card className="config-theme-card" padded={false}>
              <div className="field">
                <span>风格主题 · 12 套专业模板</span>
                <ThemeSelector
                  value={theme}
                  language={language}
                  onChange={setTheme}
                  disabled={busy}
                  columns={4}
                />
              </div>
            </Card>
          </form>

          <p className="submit-note" style={{ justifyContent: 'center', marginTop: 14 }}>
            Mock 模式可离线试用完整流程；Real 模式使用 Anna 原生 AI 与导出 Executa
          </p>
        </section>

        <section className="projects-section" aria-label="最近项目">
          <div className="projects-head">
            <h2>
              最近项目 <Badge>{projects.length}</Badge>
            </h2>
            <label className="projects-search">
              <Search size={14} aria-hidden />
              <input
                className="input"
                value={query}
                placeholder="搜索项目"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>

          {projects.length === 0 ? (
            <Card>
              <EmptyState icon={FolderOpen} title="还没有历史项目">
                生成并编辑一份演示文稿后会自动保存，可在这里继续编辑或重新导出。
              </EmptyState>
            </Card>
          ) : visibleProjects.length === 0 ? (
            <Card>
              <EmptyState icon={Search} title="没有匹配的项目">
                换个关键词再试，或清空搜索。
              </EmptyState>
            </Card>
          ) : (
            <div className="project-list">
              {visibleProjects.map((project) => (
                <Card key={project.id} className="project-item" padded={false}>
                  <div className="project-main">
                    <b title={project.title}>{project.title}</b>
                    <small>
                      {project.slideCount} 页 · {THEMES[project.theme].label[project.language]} ·{' '}
                      {formatTime(project.updatedAt)}
                    </small>
                    {project.hasSpeaker ? <Badge tone="brand">含讲稿</Badge> : null}
                  </div>

                  {renamingId === project.id ? (
                    <div className="project-rename">
                      <input
                        className="input"
                        value={renameDraft}
                        autoFocus
                        onChange={(event) => setRenameDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            onRenameProject(project.id, renameDraft);
                            setRenamingId(null);
                          }
                          if (event.key === 'Escape') setRenamingId(null);
                        }}
                      />
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          onRenameProject(project.id, renameDraft);
                          setRenamingId(null);
                        }}
                      >
                        保存
                      </Button>
                      <IconButton label="取消重命名" icon={Pencil} onClick={() => setRenamingId(null)} />
                    </div>
                  ) : confirmId === project.id ? (
                    <div className="project-actions">
                      <span className="project-confirm">删除后不可恢复</span>
                      <Button
                        size="sm"
                        variant="danger"
                        icon={Trash2}
                        onClick={() => {
                          onDeleteProject(project.id);
                          setConfirmId(null);
                        }}
                      >
                        确认删除
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>
                        取消
                      </Button>
                    </div>
                  ) : (
                    <div className="project-actions">
                      <Button size="sm" variant="primary" icon={FolderOpen} onClick={() => onOpenProject(project.id)}>
                        继续编辑
                      </Button>
                      <IconButton
                        label="重命名"
                        icon={Pencil}
                        onClick={() => {
                          setRenameDraft(project.title);
                          setRenamingId(project.id);
                        }}
                      />
                      <IconButton label="复制项目" icon={Copy} onClick={() => onDuplicateProject(project.id)} />
                      <IconButton label="删除项目" icon={Trash2} tone="danger" onClick={() => setConfirmId(project.id)} />
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
