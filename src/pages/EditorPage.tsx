import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Download,
  Eye,
  Mic,
  Minus,
  Palette,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import {
  MAX_SLIDES,
  MIN_SLIDES,
  slideWarnings,
  type Presentation,
  type Slide,
  type Theme,
} from '../schemas/presentation';
import { THEMES } from '../templates/themes';
import type { ExportResult } from '../services/types';
import type { PresentationService } from '../services/types';
import type { SpeakerScript, SpeakerStyle } from '../schemas/speaker';
import type { ReviewIssue } from '../schemas/review';
import { errorMessage } from '../services/errors';
import type { SaveState } from '../state/useDeckPilot';
import { SlidePreview } from '../components/SlidePreview';
import { ThumbnailList } from '../components/ThumbnailList';
import { SlideForm } from '../components/SlideForm';
import { Logo } from '../components/Logo';
import { ThemeSelector } from '../components/ThemeSelector';
import { CopilotPanel } from '../components/CopilotPanel';
import { SpeakerPanel } from '../components/SpeakerPanel';
import { ReviewPanel } from '../components/ReviewPanel';
import { PresenterOverlay } from '../components/PresenterOverlay';
import { Badge, Banner, Button, EmptyState, IconButton, Tabs } from '../components/ui';

const ZOOM_MIN = 60;
const ZOOM_MAX = 140;
const ZOOM_STEP = 10;

type PanelTab = 'content' | 'design' | 'copilot' | 'review';

function newSlideId(): string {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `s-${random.slice(0, 8)}`;
}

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
  service,
  presentation,
  selected,
  busy,
  error,
  exportResult,
  saveState,
  lastEdit,
  lastTheme,
  speaker,
  onSpeaker,
  onSelect,
  onUpdateSlide,
  onTheme,
  onUndoTheme,
  onUndoEdit,
  onAddSlide,
  onRemoveSlide,
  onMoveSlide,
  onApplySlide,
  onApplyNotes,
  onExport,
  onBack,
  onDismissError,
}: {
  mode: 'mock' | 'real';
  service: PresentationService;
  presentation: Presentation;
  selected: Slide | null;
  busy: string | null;
  error: string | null;
  exportResult: ExportResult | null;
  saveState: SaveState;
  lastEdit: { slideId: string } | null;
  lastTheme: Theme | null;
  speaker: SpeakerScript | null;
  onSpeaker: (script: SpeakerScript | null) => void;
  onSelect: (id: string) => void;
  onUpdateSlide: (id: string, patch: Partial<Slide>) => void;
  onTheme: (theme: Theme) => void;
  onUndoTheme: () => void;
  onUndoEdit: () => void;
  onAddSlide: (slide: Slide, afterId: string) => void;
  onRemoveSlide: (id: string) => void;
  onMoveSlide: (id: string, direction: -1 | 1) => void;
  onApplySlide: (slide: Slide) => void;
  onApplyNotes: (notes: { id: string; text: string }[]) => void;
  onExport: () => void;
  onBack: () => void;
  onDismissError?: () => void;
}) {
  const [tab, setTab] = useState<PanelTab>('content');
  const [zoom, setZoom] = useState(100);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [speakerOpen, setSpeakerOpen] = useState(false);
  const [presenterOpen, setPresenterOpen] = useState(false);
  const [speakerDuration, setSpeakerDuration] = useState(10);
  const [speakerStyle, setSpeakerStyle] = useState<SpeakerStyle>('business');
  const [aiIssues, setAiIssues] = useState<ReviewIssue[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copilotSeed, setCopilotSeed] = useState<{ text: string; key: number } | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });

  const warnings = selected ? slideWarnings(selected, presentation.language) : [];
  const busyFlag = busy !== null;
  const selectedIndex = selected ? presentation.slides.findIndex((s) => s.id === selected.id) : -1;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStageSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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
  const fitWidth = stageSize.h > 0 ? Math.min(stageSize.w - 32, (stageSize.h - 190) * (16 / 9)) : 0;
  const canvasWidth = fitWidth > 0 ? Math.max(160, Math.round((fitWidth * zoom) / 100)) : undefined;

  const runAiReview = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      setAiIssues(await service.reviewWithAi(presentation));
    } catch (err) {
      setAiError(errorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  const sendIssueToCopilot = (issue: ReviewIssue) => {
    const suggestion = issue.suggestion ? `。建议：${issue.suggestion}` : '';
    setCopilotSeed({ text: `根据质量检测结果优化这一页：${issue.message}${suggestion}`, key: Date.now() });
    setTab('copilot');
  };

  const addSlide = () => {
    if (presentation.slides.length >= MAX_SLIDES) return;
    const afterId = selected?.id ?? presentation.slides[presentation.slides.length - 2]?.id ?? presentation.slides[0].id;
    onAddSlide(
      { id: newSlideId(), title: '新页面', layout: 'bullets', bullets: [''] },
      afterId,
    );
  };

  const undoVisible = Boolean(lastEdit) || Boolean(lastTheme);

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
            icon={ShieldCheck}
            onClick={() => setTab('review')}
            className={tab === 'review' ? 'btn-active' : undefined}
            title="质量检测"
          >
            <span className="toolbar-opt-label">检测</span>
          </Button>
          <Button size="sm" icon={Mic} onClick={() => setSpeakerOpen(true)} title="演讲稿">
            <span className="toolbar-opt-label">讲稿</span>
          </Button>
          <Button size="sm" icon={Play} onClick={() => setPresenterOpen(true)} title="全屏演示">
            <span className="toolbar-opt-label">演示</span>
          </Button>
          <Button
            size="sm"
            icon={Eye}
            disabled={busyFlag || presentation.slides.length === 0}
            onClick={() => setPreviewIndex(selectedIndex >= 0 ? selectedIndex : 0)}
            title="预览"
          >
            <span className="toolbar-opt-label">预览</span>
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
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Badge>{presentation.slides.length}</Badge>
              <IconButton
                label="新增页面"
                icon={Plus}
                disabled={busyFlag || presentation.slides.length >= MAX_SLIDES}
                onClick={addSlide}
              />
            </span>
          </div>
          <ThumbnailList
            slides={presentation.slides}
            selectedId={selected?.id ?? null}
            theme={presentation.theme}
            language={presentation.language}
            onSelect={onSelect}
          />
          <div className="page-ops">
            <IconButton
              label="上移本页"
              icon={ArrowUp}
              disabled={busyFlag || selectedIndex <= 1}
              onClick={() => selected && onMoveSlide(selected.id, -1)}
            />
            <IconButton
              label="下移本页"
              icon={ArrowDown}
              disabled={busyFlag || selectedIndex < 1 || selectedIndex >= presentation.slides.length - 2}
              onClick={() => selected && onMoveSlide(selected.id, 1)}
            />
            <IconButton
              label={presentation.slides.length <= MIN_SLIDES ? `至少保留 ${MIN_SLIDES} 页` : '删除本页'}
              icon={X}
              tone="danger"
              disabled={
                busyFlag ||
                presentation.slides.length <= MIN_SLIDES ||
                selectedIndex <= 0 ||
                selectedIndex >= presentation.slides.length - 1
              }
              onClick={() => selected && onRemoveSlide(selected.id)}
            />
          </div>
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

          {selected ? (
            <div className="stage-notes">
              <span className="field-label">演讲备注</span>
              <textarea
                className="textarea"
                rows={2}
                value={selected.notes ?? ''}
                disabled={busyFlag}
                placeholder="这一页的演讲备注，会写入 PPTX 备注页"
                onChange={(event) => onUpdateSlide(selected.id, { notes: event.target.value })}
              />
            </div>
          ) : null}
        </main>

        <aside className="right-pane">
          <div className="right-pane-head">
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { id: 'content', label: '内容', icon: Type },
                { id: 'design', label: '主题', icon: Palette },
                { id: 'copilot', label: 'Copilot', icon: Sparkles },
                { id: 'review', label: '审查', icon: ShieldCheck },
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
                <span className="panel-section-title">主题设计</span>
                <ThemeSelector
                  value={presentation.theme}
                  language={presentation.language}
                  onChange={onTheme}
                  disabled={busyFlag}
                  columns={2}
                />
                <p className="ai-panel-note">切换主题会即时应用到预览、演示与导出文件，不调用 AI，也不修改正文与讲稿。</p>
                <hr className="divider" />
                <div className="summary-row">
                  <span className="summary-label">画布</span>
                  <span className="summary-value">16:9 · 13.333 × 7.5 in</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">语言</span>
                  <span className="summary-value">{presentation.language === 'zh-CN' ? '简体中文' : 'English'}</span>
                </div>
                <Button
                  variant="secondary"
                  icon={Sparkles}
                  disabled={busyFlag}
                  onClick={() => {
                    setCopilotSeed({ text: '更简洁、更专业地重写本页', key: Date.now() });
                    setTab('copilot');
                  }}
                >
                  到 Copilot 优化本页
                </Button>
              </div>
            ) : tab === 'copilot' ? (
              <CopilotPanel
                service={service}
                presentation={presentation}
                slide={selected}
                seed={copilotSeed}
                onApply={onApplySlide}
                disabled={busyFlag}
              />
            ) : (
              <ReviewPanel
                presentation={presentation}
                aiIssues={aiIssues}
                aiLoading={aiLoading}
                aiError={aiError}
                onRunAi={runAiReview}
                onDismissAiError={() => setAiError(null)}
                onSelectSlide={onSelect}
                onSendToCopilot={sendIssueToCopilot}
              />
            )}
          </div>
        </aside>
      </div>

      {undoVisible ? (
        <div className="undo-bar" role="status">
          {lastEdit ? <span>已应用 AI 修改（第 {presentation.slides.findIndex((s) => s.id === lastEdit.slideId) + 1} 页）</span> : null}
          {!lastEdit && lastTheme ? <span>已切换主题为 {THEMES[lastTheme].label[presentation.language]}</span> : null}
          <Button
            variant="secondary"
            size="sm"
            icon={Undo2}
            onClick={() => (lastEdit ? onUndoEdit() : onUndoTheme())}
          >
            撤销
          </Button>
        </div>
      ) : null}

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

      {speakerOpen ? (
        <SpeakerPanel
          presentation={presentation}
          service={service}
          script={speaker}
          durationMin={speakerDuration}
          style={speakerStyle}
          onDuration={setSpeakerDuration}
          onStyle={setSpeakerStyle}
          onScript={onSpeaker}
          onApplyNotes={() =>
            speaker &&
            onApplyNotes(speaker.entries.map((entry) => ({ id: entry.slideId, text: entry.text })))
          }
          onClose={() => setSpeakerOpen(false)}
        />
      ) : null}

      {presenterOpen ? (
        <PresenterOverlay
          presentation={presentation}
          startIndex={selectedIndex >= 0 ? selectedIndex : 0}
          script={speaker}
          onClose={() => setPresenterOpen(false)}
        />
      ) : null}
    </div>
  );
}
