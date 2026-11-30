export const ACCENT_COLOR_PRESETS = [
  { id: '#f59e0b', name: 'Cave Amber' },
  { id: '#06b6d4', name: 'Electric Cyan' },
  { id: '#10b981', name: 'Emerald' },
  { id: '#f43f5e', name: 'Crimson Rose' },
  { id: '#a855f7', name: 'Violet' },
  { id: '#3b82f6', name: 'Cobalt Blue' },
  { id: '#f97316', name: 'Solar Flare' },
  { id: '#e2e8f0', name: 'Moonlight' },
  { id: 'rainbow', name: 'Spectrum' },
] as const;

export function normalizeHexColor(input: string, fallback = '#f59e0b'): string {
  const trimmed = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex);
  const num = parseInt(clean.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbaFromHex(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function brightenHex(hex: string, amount = 0.45): string {
  const { r, g, b } = hexToRgb(hex);
  const nr = Math.round(r + (255 - r) * amount);
  const ng = Math.round(g + (255 - g) * amount);
  const nb = Math.round(b + (255 - b) * amount);
  return `rgb(${nr}, ${ng}, ${nb})`;
}

export function applyCaveAccentColor(color: string, syncPlayer: boolean) {
  if (typeof document === 'undefined') return;
  const resolved = !syncPlayer || color === 'rainbow' ? '#f59e0b' : normalizeHexColor(color);
  const { r, g, b } = hexToRgb(resolved);
  const root = document.documentElement.style;
  root.setProperty('--cave-accent', resolved);
  root.setProperty('--cave-accent-rgb', `${r}, ${g}, ${b}`);
  root.setProperty('--cave-accent-bright', brightenHex(resolved, 0.35));
}
