import { useState } from 'react';
import {
  MAX_SLIDES,
  MIN_SLIDES,
  THEMES as THEME_IDS,
  type CreateRequest,
  type Language,
  type Theme,
} from '../schemas/presentation';
import { THEMES } from '../templates/themes';

export function CreatePage({
  busy,
  error,
  onSubmit,
}: {
  busy: boolean;
  error: string | null;
  onSubmit: (input: unknown) => void;
}) {
  const [topic, setTopic] = useState('');
  const [slideCount, setSlideCount] = useState(6);
  const [language, setLanguage] = useState<Language>('zh-CN');
  const [audience, setAudience] = useState('');
  const [theme, setTheme] = useState<Theme>('business');

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const request: CreateRequest = { topic, slideCount, language, audience, theme };
    onSubmit(request);
  };

  return (
    <form className="page create-page" onSubmit={submit}>
      <header className="page-header">
        <h1>DeckPilot AI</h1>
        <p>输入主题，先生成大纲，确认后再生成正文，最后导出可编辑的 PPTX。</p>
      </header>

      <label className="field">
        <span>主题 *</span>
        <textarea
          value={topic}
          rows={3}
          maxLength={500}
          placeholder="例如：新能源汽车市场季度复盘"
          onChange={(e) => setTopic(e.target.value)}
          disabled={busy}
        />
      </label>

      <div className="field-row">
        <label className="field">
          <span>页数（{MIN_SLIDES}–{MAX_SLIDES}）</span>
          <input
            type="number"
            min={MIN_SLIDES}
            max={MAX_SLIDES}
            value={slideCount}
            onChange={(e) => setSlideCount(Number(e.target.value))}
            disabled={busy}
          />
        </label>

        <label className="field">
          <span>语言</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value as Language)} disabled={busy}>
            <option value="zh-CN">简体中文</option>
            <option value="en">English</option>
          </select>
        </label>

        <label className="field">
          <span>风格</span>
          <select value={theme} onChange={(e) => setTheme(e.target.value as Theme)} disabled={busy}>
            {THEME_IDS.map((id) => (
              <option key={id} value={id}>
                {THEMES[id].label[language]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>受众（可选）</span>
        <input
          value={audience}
          maxLength={200}
          placeholder="例如：公司管理层 / 客户 / 学生"
          onChange={(e) => setAudience(e.target.value)}
          disabled={busy}
        />
      </label>

      {error ? <p className="error">{error}</p> : null}

      <button type="submit" className="primary" disabled={busy}>
        {busy ? '正在生成大纲…' : '生成大纲'}
      </button>
    </form>
  );
}
