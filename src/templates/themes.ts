import type { Language, Theme } from '../schemas/presentation';

export type ThemeCategory = 'business' | 'academic' | 'creative' | 'data';

export interface ThemeSpec {
  id: Theme;
  label: Record<Language, string>;
  description: Record<Language, string>;
  category: ThemeCategory;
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
  /** Optional: title/body font override (falls back to the language font). */
  titleFont?: string;
  bodyFont?: string;
  accentShape?: 'short' | 'wide' | 'none';
  coverAlign?: 'center' | 'left';
}

const base = {
  titleSizePt: 30,
  coverTitleSizePt: 44,
  bodySizePt: 18,
  subtitleSizePt: 20,
  marginIn: 0.8,
};

export const THEMES: Record<Theme, ThemeSpec> = {
  business: {
    ...base,
    id: 'business',
    category: 'business',
    label: { 'zh-CN': '商务深蓝', en: 'Business Navy' },
    description: { 'zh-CN': '深蓝底 · 稳重汇报', en: 'Deep navy, boardroom ready' },
    background: '#0F2744',
    surface: '#16355C',
    titleColor: '#FFFFFF',
    bodyColor: '#DCE7F5',
    accent: '#4DA3FF',
    muted: '#8FA9C7',
  },
  minimal: {
    ...base,
    id: 'minimal',
    category: 'business',
    label: { 'zh-CN': '简约浅色', en: 'Minimal Light' },
    description: { 'zh-CN': '白底 · 克制留白', en: 'Clean white with quiet accents' },
    background: '#FFFFFF',
    surface: '#F3F5F8',
    titleColor: '#16202E',
    bodyColor: '#3B4758',
    accent: '#2F6FED',
    muted: '#8894A6',
    accentShape: 'short',
  },
  tech: {
    ...base,
    id: 'tech',
    category: 'creative',
    label: { 'zh-CN': '科技蓝紫', en: 'Tech Violet' },
    description: { 'zh-CN': '深空底 · 霓虹强调', en: 'Deep space with neon accents' },
    background: '#0B1026',
    surface: '#151B3B',
    titleColor: '#FFFFFF',
    bodyColor: '#CBD5F5',
    accent: '#8B5CF6',
    muted: '#8B93B8',
    accentShape: 'wide',
  },
  executive: {
    ...base,
    id: 'executive',
    category: 'business',
    label: { 'zh-CN': '高端商务', en: 'Executive Gold' },
    description: { 'zh-CN': '墨绿底 · 金色细节', en: 'Dark green with gold detail' },
    background: '#0F1A17',
    surface: '#16241F',
    titleColor: '#F6F1E7',
    bodyColor: '#CFE0D8',
    accent: '#C6A15B',
    muted: '#8FA39A',
    accentShape: 'short',
  },
  dark: {
    ...base,
    id: 'dark',
    category: 'creative',
    label: { 'zh-CN': '深邃暗黑', en: 'Deep Dark' },
    description: { 'zh-CN': '近黑底 · 高对比', en: 'Near-black with high contrast' },
    background: '#0A0A0B',
    surface: '#17171A',
    titleColor: '#FFFFFF',
    bodyColor: '#C4C4CC',
    accent: '#A855F7',
    muted: '#8A8A96',
    accentShape: 'wide',
  },
  academic: {
    ...base,
    id: 'academic',
    category: 'academic',
    label: { 'zh-CN': '学术专业', en: 'Academic Serif' },
    description: { 'zh-CN': '宋体正文 · 答辩风格', en: 'Serif body for defense decks' },
    background: '#FFFFFF',
    surface: '#F3F6FB',
    titleColor: '#0F172A',
    bodyColor: '#334155',
    accent: '#1D4ED8',
    muted: '#64748B',
    titleFont: 'SimHei',
    bodyFont: 'SimSun',
    accentShape: 'short',
  },
  education: {
    ...base,
    id: 'education',
    category: 'academic',
    label: { 'zh-CN': '清新教育', en: 'Fresh Education' },
    description: { 'zh-CN': '浅绿底 · 课堂友好', en: 'Soft green, classroom friendly' },
    background: '#F2FBF6',
    surface: '#E3F6EC',
    titleColor: '#0B3B2E',
    bodyColor: '#2F5D50',
    accent: '#10B981',
    muted: '#5C8577',
    accentShape: 'wide',
  },
  nature: {
    ...base,
    id: 'nature',
    category: 'creative',
    label: { 'zh-CN': '自然绿意', en: 'Natural Green' },
    description: { 'zh-CN': '米绿底 · 环保主题', en: 'Earthy green for sustainability' },
    background: '#F5F9F1',
    surface: '#E8F1DE',
    titleColor: '#1F3D2B',
    bodyColor: '#3E5C48',
    accent: '#4D7C0F',
    muted: '#6B8060',
    accentShape: 'short',
  },
  magazine: {
    ...base,
    id: 'magazine',
    category: 'creative',
    label: { 'zh-CN': '杂志轻奢', en: 'Editorial Luxe' },
    description: { 'zh-CN': '暖白底 · 衬线标题', en: 'Warm paper with serif titles' },
    background: '#FAF7F1',
    surface: '#F1E9DD',
    titleColor: '#2B2118',
    bodyColor: '#4A3F35',
    accent: '#B08968',
    muted: '#8A7A6A',
    titleFont: 'Georgia',
    accentShape: 'wide',
    coverAlign: 'left',
  },
  gradient: {
    ...base,
    id: 'gradient',
    category: 'creative',
    label: { 'zh-CN': '创意渐变', en: 'Creative Gradient' },
    description: { 'zh-CN': '紫底 · 青色强调', en: 'Violet canvas with cyan accents' },
    background: '#1B1035',
    surface: '#2A1B4E',
    titleColor: '#FFFFFF',
    bodyColor: '#E9D5FF',
    accent: '#22D3EE',
    muted: '#A5A0C0',
    accentShape: 'wide',
    coverAlign: 'left',
  },
  warm: {
    ...base,
    id: 'warm',
    category: 'creative',
    label: { 'zh-CN': '温暖橙调', en: 'Warm Ember' },
    description: { 'zh-CN': '奶油底 · 橙色强调', en: 'Cream canvas, ember accents' },
    background: '#FFF7ED',
    surface: '#FFEDD5',
    titleColor: '#431407',
    bodyColor: '#7C2D12',
    accent: '#EA580C',
    muted: '#9A6B4F',
    accentShape: 'short',
  },
  data: {
    ...base,
    id: 'data',
    category: 'data',
    label: { 'zh-CN': '数据分析', en: 'Data Review' },
    description: { 'zh-CN': '浅灰底 · 图表思维', en: 'Cool grey for analytics' },
    background: '#F8FAFC',
    surface: '#EEF2F7',
    titleColor: '#0F172A',
    bodyColor: '#334155',
    accent: '#0891B2',
    muted: '#64748B',
    accentShape: 'wide',
  },
};

export const THEME_IDS = Object.keys(THEMES) as Theme[];

export const THEME_CATEGORIES: { id: ThemeCategory | 'all'; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'business', label: '商务' },
  { id: 'academic', label: '学术' },
  { id: 'creative', label: '创意' },
  { id: 'data', label: '数据' },
];

/** Fonts that PowerPoint / Keynote / WPS resolve on both Windows and macOS. */
export function fontFor(language: Language): string {
  return language === 'zh-CN' ? 'Microsoft YaHei' : 'Arial';
}
