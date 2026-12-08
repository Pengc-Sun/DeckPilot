import { Plus, X } from 'lucide-react';
import { LAYOUTS, type Layout, type Slide } from '../schemas/presentation';
import { IconButton } from './ui';

const LAYOUT_LABEL: Record<Layout, string> = {
  cover: '封面',
  bullets: '要点',
  'two-column': '双栏',
  summary: '总结',
};

export function SlideForm({
  slide,
  warnings,
  disabled,
  onChange,
}: {
  slide: Slide;
  warnings: string[];
  disabled: boolean;
  onChange: (patch: Partial<Slide>) => void;
}) {
  const updateBullet = (index: number, value: string) => {
    const bullets = [...slide.bullets];
    bullets[index] = value;
    onChange({ bullets });
  };

  const addBullet = () => onChange({ bullets: [...slide.bullets, ''] });
  const removeBullet = (index: number) =>
    onChange({ bullets: slide.bullets.filter((_, i) => i !== index) });

  return (
    <div className="panel-section">
      <span className="panel-section-title">页面内容</span>

      <label className="field">
        <span>标题</span>
        <input
          className="input"
          value={slide.title}
          disabled={disabled}
          onChange={(e) => onChange({ title: e.target.value })}
          maxLength={200}
        />
      </label>

      <label className="field">
        <span>副标题（可选）</span>
        <input
          className="input"
          value={slide.subtitle ?? ''}
          disabled={disabled}
          onChange={(e) => onChange({ subtitle: e.target.value })}
          maxLength={200}
          placeholder="封面页建议填写一句副标题"
        />
      </label>

      <label className="field">
        <span>布局</span>
        <select
          className="select"
          value={slide.layout}
          disabled={disabled}
          onChange={(e) => onChange({ layout: e.target.value as Layout })}
        >
          {LAYOUTS.map((layout) => (
            <option key={layout} value={layout}>
              {LAYOUT_LABEL[layout]}
            </option>
          ))}
        </select>
      </label>

      <div className="field">
        <span>正文要点</span>
        {slide.bullets.map((bullet, index) => (
          <div className="bullet-row" key={index}>
            <input
              className="input"
              value={bullet}
              disabled={disabled}
              onChange={(e) => updateBullet(index, e.target.value)}
              placeholder={`要点 ${index + 1}`}
            />
            <IconButton
              label="删除要点"
              icon={X}
              tone="danger"
              disabled={disabled}
              onClick={() => removeBullet(index)}
            />
          </div>
        ))}
        <button type="button" className="bullet-add" onClick={addBullet} disabled={disabled}>
          <Plus size={14} aria-hidden /> 添加要点
        </button>
      </div>

      <label className="field">
        <span>演讲备注（可选）</span>
        <textarea
          className="textarea"
          value={slide.notes ?? ''}
          disabled={disabled}
          rows={4}
          placeholder="导出时会写入 PPTX 备注页"
          onChange={(e) => onChange({ notes: e.target.value })}
        />
      </label>

      {warnings.length > 0 ? (
        <ul className="warnings">
          {warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
