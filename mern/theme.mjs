export const DEFAULT_THEME_ID = 'weddings';

export const PRESET_THEME_IDS = new Set([
  'weddings',
  'campus',
  'business',
  'concerts',
  'gala',
]);

export const VALID_THEME_IDS = new Set([...PRESET_THEME_IDS, 'custom']);
export const VALID_MOODS = new Set(['light', 'dark']);
export const VALID_SHAPES = new Set(['pill', 'soft', 'sharp', 'angular']);
export const VALID_SURFACE_STYLES = new Set(['soft', 'flat', 'bold', 'glow']);
export const VALID_FONT_STYLES = new Set(['editorial', 'modern', 'bold', 'cyber']);
export const VALID_HERO_FRAMES = new Set(['arch', 'rounded', 'square', 'frame']);

export const COLOR_KEYS = ['paper', 'surface', 'ink', 'accent', 'tint', 'secondary'];

export const DEFAULT_CUSTOM_CONFIG = Object.freeze({
  mood: 'light',
  shape: 'soft',
  surfaceStyle: 'soft',
  fontStyle: 'modern',
  heroFrame: 'rounded',
  colors: Object.freeze({
    paper: '#f7f5f2',
    surface: '#ffffff',
    ink: '#1f2328',
    accent: '#0f766e',
    tint: '#e6f4f1',
    secondary: '#b45309',
  }),
});

export const DEFAULT_EVENT_THEME = Object.freeze({ themeId: DEFAULT_THEME_ID });

function normalizeHexStrict(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

/**
 * Leniently normalize any stored event theme for API responses (handles legacy events without a theme field).
 */
export function normalizeEventTheme(raw) {
  if (!raw || typeof raw !== 'object') return { themeId: DEFAULT_THEME_ID };
  const themeId = VALID_THEME_IDS.has(raw.themeId) ? raw.themeId : DEFAULT_THEME_ID;
  if (themeId !== 'custom') return { themeId };

  const src = raw.custom && typeof raw.custom === 'object' ? raw.custom : {};
  const srcColors = src.colors && typeof src.colors === 'object' ? src.colors : {};
  const colors = {};
  for (const key of COLOR_KEYS) {
    colors[key] = normalizeHexStrict(srcColors[key]) || DEFAULT_CUSTOM_CONFIG.colors[key];
  }
  return {
    themeId: 'custom',
    custom: {
      mood: VALID_MOODS.has(src.mood) ? src.mood : DEFAULT_CUSTOM_CONFIG.mood,
      shape: VALID_SHAPES.has(src.shape) ? src.shape : DEFAULT_CUSTOM_CONFIG.shape,
      surfaceStyle: VALID_SURFACE_STYLES.has(src.surfaceStyle) ? src.surfaceStyle : DEFAULT_CUSTOM_CONFIG.surfaceStyle,
      fontStyle: VALID_FONT_STYLES.has(src.fontStyle) ? src.fontStyle : DEFAULT_CUSTOM_CONFIG.fontStyle,
      heroFrame: VALID_HERO_FRAMES.has(src.heroFrame) ? src.heroFrame : DEFAULT_CUSTOM_CONFIG.heroFrame,
      colors,
    },
  };
}

/**
 * Strictly validate an incoming theme payload from a client request.
 * Returns a clean, allow-listed theme object or throws a 400 error.
 */
export function validateEventTheme(raw) {
  const fail = (message) => Object.assign(new Error(message), { status: 400, extra: {} });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw fail('Provide a valid event theme.');
  }
  if (!VALID_THEME_IDS.has(raw.themeId)) {
    throw fail('Choose a supported event theme.');
  }
  if (raw.themeId !== 'custom') {
    return { themeId: raw.themeId };
  }

  const src = raw.custom;
  if (!src || typeof src !== 'object' || Array.isArray(src)) {
    throw fail('Provide custom theme settings.');
  }
  if (!VALID_MOODS.has(src.mood)) throw fail('Choose a light or dark color mood.');
  if (!VALID_SHAPES.has(src.shape)) throw fail('Choose a supported button edge style.');
  if (!VALID_SURFACE_STYLES.has(src.surfaceStyle)) throw fail('Choose a supported border and shadow style.');
  if (!VALID_FONT_STYLES.has(src.fontStyle)) throw fail('Choose a supported typography style.');
  if (!VALID_HERO_FRAMES.has(src.heroFrame)) throw fail('Choose a supported photo frame style.');

  if (!src.colors || typeof src.colors !== 'object' || Array.isArray(src.colors)) {
    throw fail('Provide custom theme colors.');
  }
  const colors = {};
  for (const key of COLOR_KEYS) {
    const normalized = normalizeHexStrict(src.colors[key]);
    if (!normalized) throw fail(`Choose a valid hex color for ${key}.`);
    colors[key] = normalized;
  }

  return {
    themeId: 'custom',
    custom: {
      mood: src.mood,
      shape: src.shape,
      surfaceStyle: src.surfaceStyle,
      fontStyle: src.fontStyle,
      heroFrame: src.heroFrame,
      colors,
    },
  };
}
