import type { Language, Slide, Theme } from '../schemas/presentation';
import { SlidePreview } from './SlidePreview';

export function ThumbnailList({
  slides,
  selectedId,
  theme,
  language,
  onSelect,
}: {
  slides: Slide[];
  selectedId: string | null;
  theme: Theme;
  language: Language;
  onSelect: (id: string) => void;
}) {
  return (
    <nav className="thumbs" aria-label="页面列表">
      {slides.map((slide, index) => (
        <button
          key={slide.id}
          type="button"
          className={slide.id === selectedId ? 'thumb selected' : 'thumb'}
          onClick={() => onSelect(slide.id)}
          aria-current={slide.id === selectedId}
        >
          <span className="thumb-index">{index + 1}</span>
          <SlidePreview slide={slide} theme={theme} language={language} compact />
          <span className="thumb-title">{slide.title || '未命名页面'}</span>
        </button>
      ))}
    </nav>
  );
}
