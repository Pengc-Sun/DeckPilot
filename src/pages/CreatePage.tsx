import { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  GraduationCap,
  LineChart,
  Minus,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  MAX_SLIDES,
  MIN_SLIDES,
  THEMES as THEME_IDS,
  type CreateRequest,
  type Language,
  type Theme,
} from '../schemas/presentation';
import { THEMES } from '../templates/themes';
import { Logo } from '../components/Logo';
import { Badge, Banner, Button, Card, Segmented } from '../components/ui';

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
}: {
  busy: boolean;
  error: string | null;
  onSubmit: (input: unknown) => void;
  onDismissError?: () => void;
}) {
  const [topic, setTopic] = useState('');
  const [slideCount, setSlideCount] = useState(6);
  const [language, setLanguage] = useState<Language>('zh-CN');
  const [audience, setAudience] = useState('');
  const [theme, setTheme] = useState<Theme>('business');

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

            <Card className="config-card" padded={false}>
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

              <div className="field">
                <span>风格</span>
                <div className="theme-choices">
                  {THEME_IDS.map((id) => {
                    const spec = THEMES[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        className={theme === id ? 'theme-choice active' : 'theme-choice'}
                        disabled={busy}
                        aria-pressed={theme === id}
                        onClick={() => setTheme(id)}
                      >
                        <span
                          className="theme-swatch"
                          style={{ background: spec.background, borderColor: spec.accent }}
                        />
                        <span className="theme-choice-text">
                          <b>{spec.label[language]}</b>
                          <small>{id === 'business' ? '深色底 · 高对比' : '浅色底 · 简洁'}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>
          </form>

          <p className="submit-note" style={{ justifyContent: 'center', marginTop: 14 }}>
            Mock 模式可离线试用完整流程；Real 模式使用 Anna 原生 AI 与导出 Executa
          </p>
        </section>
      </main>
    </div>
  );
}
