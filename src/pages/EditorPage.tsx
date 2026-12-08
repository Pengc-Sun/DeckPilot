import { useState } from 'react';
import { slideWarnings, THEMES as THEME_IDS, type Presentation, type Slide, type Theme } from '../schemas/presentation';
import { THEMES } from '../templates/themes';
import type { ExportResult } from '../services/types';
import { SlidePreview } from '../components/SlidePreview';
import { ThumbnailList } from '../components/ThumbnailList';
import { SlideForm } from '../components/SlideForm';

export function EditorPage({
  presentation,
  selected,
  busy,
  error,
  exportResult,
  onSelect,
  onUpdateSlide,
  onTheme,
  onRegenerate,
  onExport,
  onBack,
}: {
  presentation: Presentation;
  selected: Slide | null;
  busy: string | null;
  error: string | null;
  exportResult: ExportResult | null;
  onSelect: (id: string) => void;
  onUpdateSlide: (id: string, patch: Partial<Slide>) => void;
  onTheme: (theme: Theme) => void;
  onRegenerate: (instruction: string) => void;
  onExport: () => void;
  onBack: () => void;
}) {
  const [instruction, setInstruction] = useState('');
  const warnings = selected ? slideWarnings(selected, presentation.language) : [];
  const busyFlag = busy !== null;

  return (
    <div className="page editor-page">
      <header className="editor-toolbar">
        <div className="toolbar-left">
          <button type="button" onClick={onBack} disabled={busyFlag}>
            ← 大纲
          </button>
          <h1 className="deck-title">{presentation.title}</h1>
        </div>
        <div className="toolbar-right">
          <label className="theme-picker">
            <span>模板</span>
            <select
              value={presentation.theme}
              disabled={busyFlag}
              onChange={(e) => onTheme(e.target.value as Theme)}
            >
              {THEME_IDS.map((id) => (
                <option key={id} value={id}>
                  {THEMES[id].label[presentation.language]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="primary" onClick={onExport} disabled={busyFlag}>
            {busy === 'export' ? '正在导出…' : '导出 PPTX'}
          </button>
        </div>
      </header>

      {error ? <p className="error">{error}</p> : null}

      {exportResult ? (
        <p className="export-result">
          已生成 <a href={exportResult.url} download={exportResult.fileName}>{exportResult.fileName}</a>
          <span className="export-source">
            {exportResult.source === 'executa'
              ? `（导出 Executa：${exportResult.toolId}）`
              : '（浏览器本地生成，未调用平台工具）'}
          </span>
        </p>
      ) : null}

      <div className="editor-body">
        <aside className="editor-left">
          <ThumbnailList
            slides={presentation.slides}
            selectedId={selected?.id ?? null}
            theme={presentation.theme}
            language={presentation.language}
            onSelect={onSelect}
          />
        </aside>

        <main className="editor-center">
          {selected ? (
            <SlidePreview slide={selected} theme={presentation.theme} language={presentation.language} />
          ) : (
            <p className="empty">请选择一页</p>
          )}
        </main>

        <aside className="editor-right">
          {selected ? (
            <>
              <SlideForm
                slide={selected}
                warnings={warnings}
                disabled={busyFlag}
                onChange={(patch) => onUpdateSlide(selected.id, patch)}
              />
              <div className="regenerate">
                <label className="field">
                  <span>AI 优化当前页</span>
                  <input
                    value={instruction}
                    disabled={busyFlag}
                    placeholder="例如：更简洁 / 面向非技术受众"
                    onChange={(e) => setInstruction(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  disabled={busyFlag || !instruction.trim()}
                  onClick={() => {
                    onRegenerate(instruction.trim());
                    setInstruction('');
                  }}
                >
                  {busy === 'regenerate' ? '优化中…' : '仅重写本页'}
                </button>
              </div>
            </>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
