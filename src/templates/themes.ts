import type { Language, Theme } from '../schemas/presentation';

export interface ThemeSpec {
  id: Theme;
  label: Record<Language, string>;
  background: string;
  surface: string;
  titleColor: string;
  bodyColor: string;
  accent: string;
  muted: string;
  titleSizePt: number;
  coverTitleSizePt: number;
  bodySizePt: number;
  subtitleSizePt: number;
  marginIn: number;
}

export const THEMES: Record<Theme, ThemeSpec> = {
  business: {
    id: 'business',
    label: { 'zh-CN': '商务深蓝', en: 'Business Navy' },
    background: '#0F2744',
    surface: '#16355C',
    titleColor: '#FFFFFF',
    bodyColor: '#DCE7F5',
    accent: '#4DA3FF',
    muted: '#8FA9C7',
    titleSizePt: 30,
    coverTitleSizePt: 44,
    bodySizePt: 18,
    subtitleSizePt: 20,
    marginIn: 0.8,
  },
  minimal: {
    id: 'minimal',
    label: { 'zh-CN': '简约浅色', en: 'Minimal Light' },
    background: '#FFFFFF',
    surface: '#F3F5F8',
    titleColor: '#16202E',
    bodyColor: '#3B4758',
    accent: '#2F6FED',
    muted: '#8894A6',
    titleSizePt: 30,
    coverTitleSizePt: 44,
    bodySizePt: 18,
    subtitleSizePt: 20,
    marginIn: 0.8,
  },
};

/** Fonts that PowerPoint / Keynote / WPS resolve on both Windows and macOS. */
export function fontFor(language: Language): string {
  return language === 'zh-CN' ? 'Microsoft YaHei' : 'Arial';
}
