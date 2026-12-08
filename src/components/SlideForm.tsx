import { LAYOUTS, type Layout, type Slide } from '../schemas/presentation';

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
    <div className="slide-form">
      <label className="field">
        <span>标题</span>
        <input
          value={slide.title}
          disabled={disabled}
          onChange={(e) => onChange({ title: e.target.value })}
          maxLength={200}
        />
      </label>

      <label className="field">
        <span>副标题（可选）</span>
        <input
          value={slide.subtitle ?? ''}
          disabled={disabled}
          onChange={(e) => onChange({ subtitle: e.target.value })}
          maxLength={200}
        />
      </label>

      <label className="field">
        <span>布局</span>
        <select
          value={slide.layout}
          disabled={disabled}
          onChange={(e) => onChange({ layout: e.target.value as Layout })}
        >
          {LAYOUTS.map((layout) => (
            <option key={layout} value={layout}>
              {layout}
            </option>
          ))}
        </select>
      </label>

      <div className="field">
        <span>正文</span>
        {slide.bullets.map((bullet, index) => (
          <div className="bullet-row" key={index}>
            <input
              value={bullet}
              disabled={disabled}
              onChange={(e) => updateBullet(index, e.target.value)}
              placeholder={`要点 ${index + 1}`}
            />
            <button type="button" onClick={() => removeBullet(index)} disabled={disabled} aria-label="删除要点">
              ×
            </button>
          </div>
        ))}
        <button type="button" onClick={addBullet} disabled={disabled}>
          + 添加要点
        </button>
      </div>

      <label className="field">
        <span>演讲备注（可选）</span>
        <textarea
          value={slide.notes ?? ''}
          disabled={disabled}
          rows={3}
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
