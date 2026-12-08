import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Timer, X } from 'lucide-react';
import type { Presentation } from '../schemas/presentation';
import type { SpeakerScript } from '../schemas/speaker';
import { SlidePreview } from './SlidePreview';
import { Button, IconButton } from './ui';

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function PresenterOverlay({
  presentation,
  startIndex,
  script,
  onClose,
}: {
  presentation: Presentation;
  startIndex: number;
  script: SpeakerScript | null;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(Math.min(Math.max(0, startIndex), presentation.slides.length - 1));
  const [elapsed, setElapsed] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const slide = presentation.slides[index];
  const next = presentation.slides[index + 1] ?? null;
  const scriptEntry = useMemo(
    () => script?.entries.find((entry) => entry.slideId === slide?.id) ?? null,
    [script, slide?.id],
  );

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight' || event.key === ' ' || event.key === 'PageDown') {
        event.preventDefault();
        setIndex((value) => Math.min(presentation.slides.length - 1, value + 1));
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        setIndex((value) => Math.max(0, value - 1));
      } else if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentation.slides.length, onClose]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await containerRef.current?.requestFullscreen?.();
      }
    } catch {
      // Anna iframe may block the Fullscreen API; the overlay itself is already immersive.
    }
  };

  if (!slide) return null;

  return (
    <div className="presenter" ref={containerRef} role="dialog" aria-modal="true" aria-label="演示模式">
      <div className="presenter-stage">
        <div className="presenter-slide">
          <SlidePreview slide={slide} theme={presentation.theme} language={presentation.language} />
        </div>
      </div>

      <aside className="presenter-side">
        <div className="presenter-timer">
          <Timer size={14} aria-hidden />
          <b>{clock(elapsed)}</b>
          {scriptEntry ? <small>本页建议 {clock(scriptEntry.seconds)}</small> : null}
        </div>

        <div className="presenter-notes">
          <h4>演讲备注</h4>
          <p>{scriptEntry?.text || slide.notes || '这一页还没有讲稿，可在「讲稿」面板生成。'}</p>
        </div>

        <div className="presenter-next">
          <h4>下一页</h4>
          {next ? (
            <SlidePreview slide={next} theme={presentation.theme} language={presentation.language} compact />
          ) : (
            <span className="ai-panel-note">已是最后一页</span>
          )}
        </div>
      </aside>

      <div className="presenter-bar">
        <span className="presenter-progress">
          {index + 1} / {presentation.slides.length}
        </span>
        <div className="presenter-nav">
          <Button
            size="sm"
            icon={ChevronLeft}
            disabled={index === 0}
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
          >
            上一页
          </Button>
          <Button
            size="sm"
            icon={ChevronRight}
            disabled={index === presentation.slides.length - 1}
            onClick={() => setIndex((value) => Math.min(presentation.slides.length - 1, value + 1))}
          >
            下一页
          </Button>
        </div>
        <div style={{ display: 'inline-flex', gap: 6 }}>
          <IconButton label={fullscreen ? '退出全屏' : '全屏'} icon={fullscreen ? Minimize2 : Maximize2} onClick={toggleFullscreen} />
          <IconButton label="退出演示" icon={X} onClick={onClose} />
        </div>
      </div>
    </div>
  );
}
