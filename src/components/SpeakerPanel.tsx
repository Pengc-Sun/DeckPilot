import { useState } from 'react';
import { Check, ClipboardCheck, Copy, Mic, Sparkles, X } from 'lucide-react';
import type { Presentation } from '../schemas/presentation';
import type { SpeakerScript, SpeakerStyle } from '../schemas/speaker';
import { SPEAKER_STYLES } from '../schemas/speaker';
import type { PresentationService } from '../services/types';
import { errorMessage } from '../services/errors';
import { copyText } from '../utils/clipboard';
import { Banner, Button, IconButton } from './ui';

const DURATIONS = [5, 10, 15, 20, 30];

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function SpeakerPanel({
  presentation,
  service,
  script,
  durationMin,
  style,
  onDuration,
  onStyle,
  onScript,
  onApplyNotes,
  onClose,
}: {
  presentation: Presentation;
  service: PresentationService;
  script: SpeakerScript | null;
  durationMin: number;
  style: SpeakerStyle;
  onDuration: (minutes: number) => void;
  onStyle: (style: SpeakerStyle) => void;
  onScript: (script: SpeakerScript) => void;
  onApplyNotes: () => void;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  const markCopied = (key: string) => {
    setCopied(key);
    window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1600);
  };

  const generate = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      onScript(await service.generateSpeakerScript(presentation, durationMin, style));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const updateEntry = (slideId: string, text: string) => {
    if (!script) return;
    const entries = script.entries.map((entry) => (entry.slideId === slideId ? { ...entry, text } : entry));
    onScript({ ...script, entries });
  };

  const copyAll = async () => {
    if (!script) return;
    const all = script.entries
      .map((entry, index) => {
        const title = presentation.slides[index]?.title ?? '';
        return `【第 ${index + 1} 页 · ${title}】\n${entry.text}`;
      })
      .join('\n\n');
    if (await copyText(all)) markCopied('all');
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="演讲稿">
      <div className="speaker-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="speaker-head">
          <div>
            <strong>
              <Mic size={16} aria-hidden /> 演讲稿
            </strong>
            <small>与页面逐一绑定，生成后可手动编辑</small>
          </div>
          <IconButton label="关闭" icon={X} onClick={onClose} />
        </div>

        <div className="speaker-controls">
          <div className="field">
            <span>目标时长</span>
            <div className="theme-filter">
              {DURATIONS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  className={minutes === durationMin ? 'chip active' : 'chip'}
                  disabled={loading}
                  onClick={() => onDuration(minutes)}
                >
                  {minutes} 分钟
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>演讲风格</span>
            <div className="theme-filter">
              {SPEAKER_STYLES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={item.id === style ? 'chip active' : 'chip'}
                  disabled={loading}
                  onClick={() => onStyle(item.id)}
                  title={item.hint}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="speaker-generate">
            <Button variant="primary" icon={Sparkles} loading={loading} onClick={generate} disabled={loading}>
              {loading ? '正在生成' : script ? '重新生成全部' : '生成逐页讲稿'}
            </Button>
            {script ? (
              <span className="speaker-total">
                合计 <b>{clock(script.totalSeconds)}</b> · 目标 {durationMin}:00
              </span>
            ) : null}
          </div>
        </div>

        {error ? (
          <Banner tone="error" onDismiss={() => setError(null)}>
            {error}
          </Banner>
        ) : null}

        <div className="speaker-list">
          {!script ? (
            <div className="empty-state">
              <Mic size={22} aria-hidden />
              <strong>还没有演讲稿</strong>
              <span>选择时长与风格后生成，一次调用覆盖全部页面。</span>
            </div>
          ) : (
            script.entries.map((entry, index) => {
              const slide = presentation.slides.find((item) => item.id === entry.slideId);
              return (
                <div key={entry.slideId} className="speaker-entry">
                  <div className="speaker-entry-head">
                    <span className="outline-index">{index + 1}</span>
                    <b>{slide?.title ?? entry.slideId}</b>
                    <span className="speaker-seconds">{clock(entry.seconds)}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={copied === entry.slideId ? Check : Copy}
                      onClick={async () => {
                        if (await copyText(entry.text)) markCopied(entry.slideId);
                      }}
                    >
                      {copied === entry.slideId ? '已复制' : '复制'}
                    </Button>
                  </div>
                  <textarea
                    className="textarea"
                    rows={3}
                    value={entry.text}
                    onChange={(event) => updateEntry(entry.slideId, event.target.value)}
                  />
                </div>
              );
            })
          )}
        </div>

        <div className="speaker-foot">
          <span className="ai-panel-note">
            {applied ? '已写入幻灯片备注，导出 PPTX 时包含。' : '写入备注会更新每页演讲备注，可继续手动修改。'}
          </span>
          <span style={{ display: 'inline-flex', gap: 8 }}>
            <Button variant="ghost" icon={ClipboardCheck} disabled={!script} onClick={copyAll}>
              {copied === 'all' ? '已复制全部' : '复制全部'}
            </Button>
            <Button
              icon={Check}
              disabled={!script}
              onClick={() => {
                onApplyNotes();
                setApplied(true);
              }}
            >
              写入演讲备注
            </Button>
          </span>
        </div>
      </div>
    </div>
  );
}
