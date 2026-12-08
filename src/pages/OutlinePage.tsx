import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ListChecks, Sparkles, Trash2 } from 'lucide-react';
import {
  MIN_SLIDES,
  type CreateRequest,
  type OutlineItem,
} from '../schemas/presentation';
import type { ServiceMode } from '../services/types';
import { THEMES } from '../templates/themes';
import { Logo } from '../components/Logo';
import { Badge, Banner, Button, Card, EmptyState, IconButton, Stepper } from '../components/ui';

const LANGUAGE_LABEL: Record<string, string> = { 'zh-CN': '简体中文', en: 'English' };

export function OutlinePage({
  mode,
  request,
  outline,
  busy,
  error,
  onChange,
  onMove,
  onRemove,
  onBack,
  onConfirm,
  onDismissError,
}: {
  mode: ServiceMode;
  request: CreateRequest | null;
  outline: OutlineItem[];
  busy: boolean;
  error: string | null;
  onChange: (id: string, patch: Partial<OutlineItem>) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onRemove: (id: string) => void;
  onBack: () => void;
  onConfirm: () => void;
  onDismissError?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(outline[0]?.id ?? null);
  const themeLabel = request ? THEMES[request.theme].label[request.language] : '—';
  const canRemove = outline.length > MIN_SLIDES;

  return (
    <div className="workspace">
      <header className="workspace-topbar">
        <div className="topbar-left">
          <Logo size={26} showName={false} />
          <span className="page-title">DeckPilot AI</span>
          <span className="topbar-divider" aria-hidden />
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span className="page-title">大纲确认</span>
            <span className="page-sub">
              编辑、排序或删除后生成正文 · {mode === 'mock' ? 'Mock' : 'Real'}
            </span>
          </div>
        </div>
        <div className="topbar-right">
          <Stepper current={2} />
          <span className="topbar-divider" aria-hidden />
          <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack} disabled={busy}>
            返回
          </Button>
        </div>
      </header>

      <main className="outline-main">
        <div className="outline-grid">
          <Card className="settings-card" padded={false}>
            <h2>演示设置</h2>
            <p>生成正文时沿用这些设置</p>
            <div className="summary-list">
              <div className="summary-row">
                <span className="summary-label">主题</span>
                <span className="summary-value">{request?.topic || '—'}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">页数</span>
                <span className="summary-value">
                  {outline.length} 页{request && request.slideCount !== outline.length ? `（原定 ${request.slideCount} 页）` : ''}
                </span>
              </div>
              <div className="summary-row">
                <span className="summary-label">语言</span>
                <span className="summary-value">{request ? LANGUAGE_LABEL[request.language] : '—'}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">受众</span>
                <span className="summary-value">{request?.audience || '未指定'}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">风格</span>
                <span className="summary-value">{themeLabel}</span>
              </div>
            </div>
            <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack} disabled={busy} block>
              返回修改需求
            </Button>
          </Card>

          <section>
            <div className="outline-toolbar">
              <h2>结构化大纲</h2>
              <Badge>{outline.length} 页</Badge>
            </div>

            {error ? (
              <div style={{ marginBottom: 12 }}>
                <Banner tone="error" onDismiss={onDismissError}>
                  {error}
                </Banner>
              </div>
            ) : null}

            {outline.length === 0 ? (
              <Card>
                <EmptyState icon={ListChecks} title="还没有大纲">
                  返回上一步重新生成，或调整需求后再试。
                </EmptyState>
              </Card>
            ) : (
              <ol className="outline-list">
                {outline.map((item, index) => (
                  <li
                    key={item.id}
                    className={item.id === selectedId ? 'outline-card selected' : 'outline-card'}
                    onFocusCapture={() => setSelectedId(item.id)}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <div className="outline-head">
                      <span className="outline-index" aria-hidden>
                        {index + 1}
                      </span>
                      <input
                        className="outline-title-input"
                        value={item.title}
                        disabled={busy}
                        onChange={(e) => onChange(item.id, { title: e.target.value })}
                        aria-label={`第 ${index + 1} 页标题`}
                      />
                      <div className="outline-actions">
                        <IconButton
                          label="上移"
                          icon={ArrowUp}
                          disabled={busy || index === 0}
                          onClick={() => onMove(item.id, -1)}
                        />
                        <IconButton
                          label="下移"
                          icon={ArrowDown}
                          disabled={busy || index === outline.length - 1}
                          onClick={() => onMove(item.id, 1)}
                        />
                        <IconButton
                          label={canRemove ? '删除该页' : `至少保留 ${MIN_SLIDES} 页`}
                          icon={Trash2}
                          tone="danger"
                          disabled={busy || !canRemove}
                          onClick={() => onRemove(item.id)}
                        />
                      </div>
                    </div>
                    <textarea
                      className="outline-textarea"
                      rows={3}
                      value={item.points.join('\n')}
                      disabled={busy}
                      placeholder="每行一个要点"
                      onChange={(e) =>
                        onChange(item.id, {
                          points: e.target.value.split('\n').map((line) => line.trim()),
                        })
                      }
                      onBlur={() => onChange(item.id, { points: item.points.filter((p) => p.trim()) })}
                      aria-label={`第 ${index + 1} 页要点`}
                    />
                  </li>
                ))}
              </ol>
            )}

            <div className="outline-footer">
              <span className="outline-footer-note">
                <Sparkles size={14} aria-hidden /> 确认后将按当前 {outline.length} 页生成正文
              </span>
              <span style={{ display: 'inline-flex', gap: 10 }}>
                <Button variant="ghost" onClick={onBack} disabled={busy}>
                  返回修改
                </Button>
                <Button
                  variant="primary"
                  icon={ArrowRight}
                  loading={busy}
                  onClick={onConfirm}
                  disabled={outline.length < 1}
                >
                  {busy ? '正在生成正文' : '确认并生成正文'}
                </Button>
              </span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
