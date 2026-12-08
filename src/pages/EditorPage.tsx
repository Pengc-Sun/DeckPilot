import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Download,
  Eye,
  Minus,
  Palette,
  Plus,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import { slideWarnings, THEMES as THEME_IDS, type Presentation, type Slide, type Theme } from '../schemas/presentation';
import { THEMES } from '../templates/themes';
import type { ExportResult } from '../services/types';
import type { ServiceMode } from '../services/types';
import type { SaveState } from '../state/useDeckPilot';
import { SlidePreview } from '../components/SlidePreview';
import { ThumbnailList } from '../components/ThumbnailList';
import { SlideForm } from '../components/SlideForm';
import { Logo } from '../components/Logo';
import { Badge, Banner, Button, EmptyState, IconButton, Tabs } from '../components/ui';

const ZOOM_MIN = 60;
const ZOOM_MAX = 140;
const ZOOM_STEP = 10;

type PanelTab = 'content' | 'design' | 'ai';

function SaveChip({ state }: { state: SaveState }) {
  const text =
    state === 'saving'
      ? '保存中…'
      : state === 'saved'
        ? '已自动保存'
        : state === 'error'
          ? '保存失败'
          : state === 'off'
            ? '本地预览 · 不自动保存'
            : '待保存';

  return (
    <span className={`save-chip ${state}`.trim()} role="status">
      {state === 'saving' ? (
        <span className="spinner dark" style={{ width: 12, height: 12, borderWidth: 1.5 }} aria-hidden />
      ) : state === 'error' ? (
        <AlertCircle size={13} aria-hidden />
      ) : state === 'off' ? (
        <CloudOff size={13} aria-hidden />
      ) : (
        <span className="badge-dot" style={{ background: 'var(--ok)' }} aria-hidden />
      )}
      {text}
    </span>
  );
}

export function EditorPage({
  mode,
  presentation,
  selected,
  busy,
  error,
  exportResult,
  saveState,
  onSelect,
  onUpdateSlide,
  onTheme,
  onRegenerate,
  onExport,
  onBack,
  onDismissError,
}: {
  mode: ServiceMode;
  presentation: Presentation;
  selected: Slide | null;
  busy: string | null;
  error: string | null;
  exportResult: ExportResult | null;
  saveState: SaveState;
  onSelect: (id: string) => void;
  onUpdateSlide: (id: string, patch: Partial<Slide>) => void;
  onTheme: (theme: Theme) => void;
  onRegenerate: (instruction: string) => void;
  onExport: () => void;
  onBack: () => void;
  onDismissError?: () => void;
}) {
  const [tab, setTab] = useState<PanelTab>('content');
  const [zoom, setZoom] = useState(100);
  const [instruction, setInstruction] = useState('');
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStageSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const warnings = selected ? slideWarnings(selected, presentation.language) : [];
  const busyFlag = busy !== null;
  const selectedIndex = selected ? presentation.slides.findIndex((s) => s.id === selected.id) : -1;

  useEffect(() => {
    if (previewIndex === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewIndex(null);
      if (event.key === 'ArrowLeft') setPreviewIndex((i) => (i === null ? i : Math.max(0, i - 1)));
      if (event.key === 'ArrowRight')
        setPreviewIndex((i) => (i === null ? i : Math.min(presentation.slides.length - 1, i + 1)));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewIndex, presentation.slides.length]);

  const previewSlide = previewIndex !== null ? presentation.slides[previewIndex] : null;

  // Fit the 16:9 canvas inside the stage at 100%, then scale by the zoom control.
  const fitWidth = stageSize.h > 0 ? Math.min(stageSize.w - 32, (stageSize.h - 90) * (16 / 9)) : 0;
  const canvasWidth = fitWidth > 0 ? Math.max(160, Math.round((fitWidth * zoom) / 100)) : undefined;

  return (
    <div className="editor-shell">
      <header className="editor-topbar">
        <div className="topbar-left">
          <IconButton label="返回大纲" icon={ArrowLeft} onClick={onBack} disabled={busyFlag} />
          <Logo size={26} showName={false} />
          <div className="deck-name">
            <b title={presentation.title}>{presentation.title}</b>
            <small>
              {presentation.slides.length} 页 · 16:9 · {THEMES[presentation.theme].label[presentation.language]} ·{' '}
              {mode === 'mock' ? 'Mock' : 'Real'}
            </small>
          </div>
          <SaveChip state={saveState} />
        </div>
        <div className="topbar-right">
          <Button
            size="sm"
            icon={Eye}
            disabled={busyFlag || presentation.slides.length === 0}
            onClick={() => setPreviewIndex(selectedIndex >= 0 ? selectedIndex : 0)}
          >
            预览
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Download}
            loading={busy === 'export'}
            disabled={busyFlag}
            onClick={onExport}
          >
            {busy === 'export' ? '正在导出' : '导出 PPTX'}
          </Button>
        </div>
      </header>

      {error || exportResult ? (
        <div className="editor-notices">
          {error ? (
            <Banner tone="error" onDismiss={onDismissError}>
              {error}
            </Banner>
          ) : null}
          {exportResult ? (
            <div className="export-result" role="status">
              <span>
                已生成{' '}
                <a href={exportResult.url} download={exportResult.fileName}>
                  {exportResult.fileName}
                </a>
                {exportResult.bytes ? ` · ${(exportResult.bytes / 1024).toFixed(0)} KB` : ''}
              </span>
              <span className="export-source">
                {exportResult.source === 'executa'
                  ? `来源：导出 Executa（${exportResult.toolId}）`
                  : '来源：浏览器本地生成（未调用平台工具）'}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="editor-grid">
        <aside className="thumbs-pane">
          <div className="pane-title">
            <span>幻灯片</span>
            <Badge>{presentation.slides.length}</Badge>
          </div>
          <ThumbnailList
            slides={presentation.slides}
            selectedId={selected?.id ?? null}
            theme={presentation.theme}
            language={presentation.language}
            onSelect={onSelect}
          />
        </aside>

        <main className="stage" aria-label="幻灯片预览" ref={stageRef}>
          {selected ? (
            <div className="canvas-wrap">
              <div className="canvas-inner" style={{ width: canvasWidth ? `${canvasWidth}px` : `${zoom}%` }}>
                <SlidePreview slide={selected} theme={presentation.theme} language={presentation.language} />
              </div>
            </div>
          ) : (
            <EmptyState icon={Type} title="请选择一页">
              从左侧缩略图中选择要编辑的页面
            </EmptyState>
          )}

          <div className="zoom-bar" role="group" aria-label="缩放">
            <IconButton
              label="缩小"
              icon={Minus}
              disabled={zoom <= ZOOM_MIN}
              onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))}
            />
            <span className="zoom-value">{zoom}%</span>
            <IconButton
              label="放大"
              icon={Plus}
              disabled={zoom >= ZOOM_MAX}
              onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))}
            />
          </div>
        </main>

        <aside className="right-pane">
          <div className="right-pane-head">
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { id: 'content', label: '内容', icon: Type },
                { id: 'design', label: '设计', icon: Palette },
                { id: 'ai', label: 'AI', icon: Sparkles },
              ]}
            />
          </div>

          <div className="right-pane-body">
            {!selected ? (
              <EmptyState icon={Type} title="未选择页面">
                选择左侧任意一页后即可编辑
              </EmptyState>
            ) : tab === 'content' ? (
              <SlideForm
                slide={selected}
                warnings={warnings}
                disabled={busyFlag}
                onChange={(patch) => onUpdateSlide(selected.id, patch)}
              />
            ) : tab === 'design' ? (
              <div className="panel-section">
                <span className="panel-section-title">演示主题</span>
                <div className="theme-grid">
                  {THEME_IDS.map((id) => {
                    const spec = THEMES[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        className={presentation.theme === id ? 'theme-card selected' : 'theme-card'}
                        aria-pressed={presentation.theme === id}
                        disabled={busyFlag}
                        onClick={() => onTheme(id)}
                      >
                        <span className="theme-thumb" style={{ background: spec.background }}>
                          <i style={{ background: spec.titleColor, width: '70%' }} />
                          <i style={{ background: spec.bodyColor, width: '90%', opacity: 0.6 }} />
                          <i style={{ background: spec.accent, width: '40%' }} />
                        </span>
                        <span className="theme-meta">
                          <b>{spec.label[presentation.language]}</b>
                          <small>{spec.background.toUpperCase()} · 强调色 {spec.accent.toUpperCase()}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="ai-panel-note">切换主题会立即应用到所有页面与导出文件，不调用 AI。</p>
                <hr className="divider" />
                <div className="summary-row">
                  <span className="summary-label">画布</span>
                  <span className="summary-value">16:9 · 13.333 × 7.5 in</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">语言</span>
                  <span className="summary-value">{presentation.language === 'zh-CN' ? '简体中文' : 'English'}</span>
                </div>
              </div>
            ) : (
              <div className="panel-section">
                <span className="panel-section-title">AI 优化当前页</span>
                <p className="ai-panel-note">
                  只重写第 {selectedIndex + 1} 页，其他页面保持不变；页数与布局不变。
                </p>
                <label className="field">
                  <span>优化指令</span>
                  <input
                    className="input"
                    value={instruction}
                    disabled={busyFlag}
                    placeholder="例如：更简洁 / 面向非技术受众"
                    onChange={(e) => setInstruction(e.target.value)}
                  />
                </label>
                <Button
                  variant="secondary"
                  icon={Sparkles}
                  loading={busy === 'regenerate'}
                  disabled={busyFlag || !instruction.trim()}
                  onClick={() => {
                    onRegenerate(instruction.trim());
                    setInstruction('');
                  }}
                >
                  {busy === 'regenerate' ? '正在优化' : '仅重写本页'}
                </Button>
                <hr className="divider" />
                <div className="summary-row">
                  <span className="summary-label">当前页</span>
                  <span className="summary-value">
                    第 {selectedIndex + 1} / {presentation.slides.length} 页 · {selected.layout}
                  </span>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {previewSlide && previewIndex !== null ? (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="全屏预览" onClick={() => setPreviewIndex(null)}>
          <div className="preview-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="preview-head">
              <strong>
                {presentation.title} · 第 {previewIndex + 1} / {presentation.slides.length} 页
              </strong>
              <IconButton label="关闭预览" icon={X} onClick={() => setPreviewIndex(null)} />
            </div>
            <div className="preview-slide">
              <SlidePreview slide={previewSlide} theme={presentation.theme} language={presentation.language} />
            </div>
            <div className="preview-foot">
              <Button
                size="sm"
                icon={ChevronLeft}
                disabled={previewIndex === 0}
                onClick={() => setPreviewIndex((i) => Math.max(0, (i ?? 0) - 1))}
              >
                上一页
              </Button>
              <span>
                {previewIndex + 1} / {presentation.slides.length}
              </span>
              <Button
                size="sm"
                icon={ChevronRight}
                disabled={previewIndex === presentation.slides.length - 1}
                onClick={() => setPreviewIndex((i) => Math.min(presentation.slides.length - 1, (i ?? 0) + 1))}
              >
                下一页
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
