export interface CarColorOption {
  hex: string;
  zh: string;
  en: string;
}

export const CAR_COLORS: readonly CarColorOption[] = [
  { hex: '#ef4444', zh: '烈焰红', en: 'Blaze Red' },
  { hex: '#38bdf8', zh: '极光蓝', en: 'Aurora Cyan' },
  { hex: '#facc15', zh: '闪电黄', en: 'Bolt Yellow' },
  { hex: '#a855f7', zh: '幻影紫', en: 'Phantom Violet' },
  { hex: '#22c55e', zh: '疾风绿', en: 'Nitro Green' },
  { hex: '#f8fafc', zh: '极地白', en: 'Arctic White' },
] as const;

export const DEFAULT_CAR_COLOR = CAR_COLORS[0].hex;
export const CAR_COLOR_STORAGE_KEY = 'duomi_neon_racer_color_v1';

export function findCarColor(color: string | null | undefined): CarColorOption | undefined {
  if (!color) return undefined;
  const normalized = color.trim().toLowerCase();
  return CAR_COLORS.find((c) => c.hex.toLowerCase() === normalized);
}

export function getSavedCarColor(): string {
  if (typeof window === 'undefined') return DEFAULT_CAR_COLOR;
  try {
    const queryColor = findCarColor(new URLSearchParams(window.location.search).get('color'));
    if (queryColor) return queryColor.hex;

    const stored = findCarColor(localStorage.getItem(CAR_COLOR_STORAGE_KEY));
    if (stored) return stored.hex;
  } catch {
    // Ignore storage or URL restrictions
  }
  return DEFAULT_CAR_COLOR;
}

export function saveCarColor(color: string): void {
  const matched = findCarColor(color);
  if (typeof window === 'undefined' || !matched) return;
  try {
    localStorage.setItem(CAR_COLOR_STORAGE_KEY, matched.hex);
  } catch {
    // Ignore storage restrictions
  }
}
