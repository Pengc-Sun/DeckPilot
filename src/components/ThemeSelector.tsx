import { useState } from 'react';
import { Check } from 'lucide-react';
import type { Language, Slide, Theme } from '../schemas/presentation';
import { THEMES, THEME_CATEGORIES, THEME_IDS, type ThemeCategory } from '../templates/themes';
import { SlidePreview } from './SlidePreview';

const PREVIEW_SLIDE: Slide = {
  id: 'theme-preview',
  title: '标题层级 Aa',
  layout: 'bullets',
  bullets: ['关键要点示例', '原生可编辑文本'],
  subtitle: '主题预览',
};

export function ThemeSelector({
  value,
  language,
  onChange,
  disabled,
  columns = 4,
}: {
  value: Theme;
  language: Language;
  onChange: (theme: Theme) => void;
  disabled?: boolean;
  columns?: number;
}) {
  const [category, setCategory] = useState<ThemeCategory | 'all'>('all');
  const visible = THEME_IDS.filter((id) => category === 'all' || THEMES[id].category === category);

  return (
    <div className="theme-selector">
      <div className="theme-filter" role="group" aria-label="主题分类">
        {THEME_CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === category ? 'chip active' : 'chip'}
            onClick={() => setCategory(item.id)}
            disabled={disabled}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="theme-tiles" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {visible.map((id) => {
          const theme = THEMES[id];
          const selected = id === value;
          return (
            <button
              key={id}
              type="button"
              className={selected ? 'theme-tile selected' : 'theme-tile'}
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => onChange(id)}
              title={theme.description[language]}
            >
              <span className="theme-tile-preview">
                <SlidePreview slide={PREVIEW_SLIDE} theme={id} language={language} compact />
                {selected ? (
                  <span className="theme-tile-check" aria-hidden>
                    <Check size={12} />
                  </span>
                ) : null}
              </span>
              <span className="theme-tile-meta">
                <b>{theme.label[language]}</b>
                <small>{theme.description[language]}</small>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
