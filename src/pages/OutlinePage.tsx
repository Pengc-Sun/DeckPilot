import type { OutlineItem } from '../schemas/presentation';

export function OutlinePage({
  outline,
  busy,
  error,
  onChange,
  onMove,
  onBack,
  onConfirm,
}: {
  outline: OutlineItem[];
  busy: boolean;
  error: string | null;
  onChange: (id: string, patch: Partial<OutlineItem>) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onBack: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="page outline-page">
      <header className="page-header">
        <h1>确认大纲</h1>
        <p>可以直接修改标题和要点，或调整顺序。确认后据此生成正文。</p>
      </header>

      <ol className="outline-list">
        {outline.map((item, index) => (
          <li key={item.id} className="outline-card">
            <div className="outline-card-head">
              <span className="outline-index">{index + 1}</span>
              <input
                value={item.title}
                disabled={busy}
                onChange={(e) => onChange(item.id, { title: e.target.value })}
                aria-label={`第 ${index + 1} 页标题`}
              />
              <div className="outline-actions">
                <button type="button" onClick={() => onMove(item.id, -1)} disabled={busy || index === 0} aria-label="上移">
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onMove(item.id, 1)}
                  disabled={busy || index === outline.length - 1}
                  aria-label="下移"
                >
                  ↓
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              value={item.points.join('\n')}
              disabled={busy}
              placeholder="每行一个要点"
              onChange={(e) =>
                onChange(item.id, {
                  points: e.target.value.split('\n').map((line) => line.trim()).filter(Boolean),
                })
              }
              aria-label={`第 ${index + 1} 页要点`}
            />
          </li>
        ))}
      </ol>

      {error ? <p className="error">{error}</p> : null}

      <div className="page-footer">
        <button type="button" onClick={onBack} disabled={busy}>
          返回修改
        </button>
        <button type="button" className="primary" onClick={onConfirm} disabled={busy}>
          {busy ? '正在生成正文…' : '确认并生成正文'}
        </button>
      </div>
    </div>
  );
}
