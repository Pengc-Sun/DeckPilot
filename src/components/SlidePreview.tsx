import { useEffect, useRef, useState } from 'react';
import { computeLayout, CANVAS, type TextSpec } from '../templates/layouts';
import type { Language, Slide, Theme } from '../schemas/presentation';

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(960);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth || 960);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

const FONT_STACKS: Record<string, string> = {
  'Microsoft YaHei': '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif',
  SimHei: '"SimHei", "Heiti SC", "Microsoft YaHei", sans-serif',
  SimSun: '"SimSun", "Songti SC", "Noto Serif CJK SC", serif',
  Georgia: 'Georgia, "Times New Roman", "Songti SC", serif',
  Arial: 'Arial, "Helvetica Neue", sans-serif',
};

function fontStack(font: string): string {
  return FONT_STACKS[font] ?? 'Arial, "Helvetica Neue", sans-serif';
}

function pct(value: number, total: number): string {
  return `${(value / total) * 100}%`;
}

function TextBlock({ spec, width, bullets }: { spec: TextSpec; width: number; bullets: boolean }) {
  const pxPerInch = width / CANVAS.w;
  const fontSize = (spec.sizePt / 72) * pxPerInch;
  const lineHeight = (spec.lineSpacingPt / 72) * pxPerInch;

  return (
    <div
      className="slide-text"
      style={{
        left: pct(spec.box.x, CANVAS.w),
        top: pct(spec.box.y, CANVAS.h),
        width: pct(spec.box.w, CANVAS.w),
        height: pct(spec.box.h, CANVAS.h),
        color: spec.color,
        fontSize: `${fontSize}px`,
        lineHeight: `${lineHeight}px`,
        fontWeight: spec.bold ? 700 : 400,
        textAlign: spec.align,
        fontFamily: fontStack(spec.font),
      }}
    >
      {spec.lines.map((line, index) => (
        <div key={index} className={bullets ? 'slide-bullet' : 'slide-line'}>
          {bullets ? <span className="bullet-dot">•</span> : null}
          <span>{line}</span>
        </div>
      ))}
    </div>
  );
}

export function SlidePreview({
  slide,
  theme,
  language,
  compact = false,
}: {
  slide: Slide;
  theme: Theme;
  language: Language;
  compact?: boolean;
}) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const spec = computeLayout(slide, theme, language);

  return (
    <div
      ref={ref}
      className={compact ? 'slide-canvas compact' : 'slide-canvas'}
      style={{ background: spec.background }}
      data-layout={slide.layout}
    >
      {spec.accentBar ? (
        <div
          className="slide-accent"
          style={{
            left: pct(spec.accentBar.box.x, CANVAS.w),
            top: pct(spec.accentBar.box.y, CANVAS.h),
            width: pct(spec.accentBar.box.w, CANVAS.w),
            height: pct(spec.accentBar.box.h, CANVAS.h),
            background: spec.accentBar.color,
          }}
        />
      ) : null}
      <TextBlock spec={spec.title} width={width} bullets={false} />
      {spec.subtitle ? <TextBlock spec={spec.subtitle} width={width} bullets={false} /> : null}
      {spec.body.map((block, index) => (
        <TextBlock key={index} spec={block} width={width} bullets />
      ))}
    </div>
  );
}
