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

export const PRESET_THEMES = Object.freeze({
  weddings: Object.freeze({
    mood: 'light',
    shape: 'pill',
    surfaceStyle: 'soft',
    fontStyle: 'editorial',
    heroFrame: 'arch',
    colors: Object.freeze({
      paper: '#fbf6ee',
      surface: '#fffdf9',
      ink: '#352027',
      accent: '#842a43',
      tint: '#f5e7e8',
      secondary: '#a66d39',
    }),
  }),
  campus: Object.freeze({
    mood: 'light',
    shape: 'sharp',
    surfaceStyle: 'bold',
    fontStyle: 'bold',
    heroFrame: 'square',
    colors: Object.freeze({
      paper: '#fff7d6',
      surface: '#ffffff',
      ink: '#111111',
      accent: '#1d4ed8',
      tint: '#ffe14d',
      secondary: '#d6005e',
    }),
  }),
  business: Object.freeze({
    mood: 'light',
    shape: 'soft',
    surfaceStyle: 'flat',
    fontStyle: 'modern',
    heroFrame: 'rounded',
    colors: Object.freeze({
      paper: '#f4f7fb',
      surface: '#ffffff',
      ink: '#142133',
      accent: '#0f4c81',
      tint: '#e6eff8',
      secondary: '#2f6f6a',
    }),
  }),
  concerts: Object.freeze({
    mood: 'dark',
    shape: 'angular',
    surfaceStyle: 'glow',
    fontStyle: 'cyber',
    heroFrame: 'frame',
    colors: Object.freeze({
      paper: '#090914',
      surface: '#13132b',
      ink: '#eef1ff',
      accent: '#00e5ff',
      tint: '#1f1942',
      secondary: '#ff2a85',
    }),
  }),
  gala: Object.freeze({
    mood: 'dark',
    shape: 'soft',
    surfaceStyle: 'flat',
    fontStyle: 'editorial',
    heroFrame: 'arch',
    colors: Object.freeze({
      paper: '#0e1915',
      surface: '#162620',
      ink: '#f4eee2',
      accent: '#d9b56c',
      tint: '#21362d',
      secondary: '#a88446',
    }),
  }),
});

const FONT_STACKS = Object.freeze({
  editorial: Object.freeze({
    display: "Georgia, 'Times New Roman', serif",
    sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    headingWeight: 400,
    headingTracking: '-0.6',
    uppercase: false,
    brandItalic: true,
  }),
  modern: Object.freeze({
    display: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    headingWeight: 700,
    headingTracking: '-0.5',
    uppercase: false,
    brandItalic: false,
  }),
  bold: Object.freeze({
    display: "'Arial Black', Impact, system-ui, sans-serif",
    sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    headingWeight: 900,
    headingTracking: '-0.4',
    uppercase: true,
    brandItalic: false,
  }),
  cyber: Object.freeze({
    display: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    headingWeight: 700,
    headingTracking: '0.4',
    uppercase: true,
    brandItalic: false,
  }),
});

function hexToRgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(c => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('');
}

export function mixHex(a, b, ratio) {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const t = Math.max(0, Math.min(1, ratio));
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(channel => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function ensureQrContrast(fgHex, bgHex, fallbackDark = '#111827', minRatio = 5.2) {
  if (contrastRatio(fgHex, bgHex) >= minRatio) return fgHex;
  for (let step = 0.2; step <= 0.85; step += 0.15) {
    const darker = mixHex(fgHex, '#05080d', step);
    if (contrastRatio(darker, bgHex) >= minRatio) return darker;
  }
  return fallbackDark;
}

export function resolveQrTheme(raw) {
  const normalized = normalizeEventTheme(raw);
  const spec = normalized.themeId === 'custom'
    ? normalized.custom
    : (PRESET_THEMES[normalized.themeId] || PRESET_THEMES.weddings);
  const font = FONT_STACKS[spec.fontStyle] || FONT_STACKS.editorial;
  const { colors, mood, shape, surfaceStyle, heroFrame } = spec;
  const isDark = mood === 'dark';
  const isBold = surfaceStyle === 'bold';
  const isGlow = surfaceStyle === 'glow';

  // Keep the QR matrix on a bright panel so phone cameras always scan reliably (even in dark venues).
  const panelFill = isDark ? '#ffffff' : colors.surface;
  const qrPrimary = isDark
    ? ensureQrContrast(mixHex(colors.paper, colors.accent, 0.22), panelFill, '#0d1424', 8.5)
    : ensureQrContrast(colors.accent, panelFill, colors.ink, 5.2);
  const qrSecondary = isDark
    ? ensureQrContrast(mixHex(colors.paper, colors.secondary, 0.35), panelFill, qrPrimary, 6.2)
    : ensureQrContrast(mixHex(colors.accent, '#000000', 0.22), panelFill, colors.ink, 6.0);

  const finderOuter = isDark
    ? ensureQrContrast(colors.accent, panelFill, qrPrimary, 5.2)
    : qrSecondary;
  const finderInner = qrPrimary;

  const cardTop = isDark ? mixHex(colors.surface, colors.paper, 0.25) : colors.surface;
  const cardMid = colors.paper;
  const cardBottom = isDark
    ? mixHex(colors.paper, colors.tint, 0.55)
    : mixHex(colors.paper, colors.tint, 0.42);

  const borderStroke = isBold
    ? colors.ink
    : isGlow
      ? colors.accent
      : isDark
        ? mixHex(colors.accent, colors.paper, 0.55)
        : mixHex(colors.ink, colors.surface, 0.8);

  const innerFrameStroke = isBold
    ? colors.ink
    : isGlow
      ? colors.secondary
      : mixHex(colors.secondary, colors.paper, isDark ? 0.15 : 0.22);

  const mutedInk = mixHex(colors.ink, colors.paper, isDark ? 0.34 : 0.34);
  const eyebrowBg = isBold ? colors.tint : isGlow ? mixHex(colors.surface, colors.accent, 0.14) : null;
  const eyebrowInk = isBold
    ? (contrastRatio(colors.ink, colors.tint) >= 4.5 ? colors.ink : '#111111')
    : isGlow
      ? colors.accent
      : colors.accent;

  const radii = {
    pill: { card: 32, inner: 22, panel: 24, dot: 0.28, finder: 1.45, finderDot: 0.7, badge: 0.28 },
    soft: { card: 18, inner: 12, panel: 14, dot: 0.18, finder: 0.9, finderDot: 0.4, badge: 0.2 },
    sharp: { card: 0, inner: 0, panel: 0, dot: 0, finder: 0, finderDot: 0, badge: 0 },
    angular: { card: 4, inner: 2, panel: 4, dot: 0.06, finder: 0.2, finderDot: 0.1, badge: 0.08 },
  }[shape] || { card: 32, inner: 22, panel: 24, dot: 0.28, finder: 1.45, finderDot: 0.7, badge: 0.28 };

  return {
    themeId: normalized.themeId,
    mood,
    shape,
    surfaceStyle,
    showSparkles: heroFrame === 'arch' && !isBold && !isGlow,
    font,
    radii,
    colors: {
      cardTop,
      cardMid,
      cardBottom,
      paper: colors.paper,
      surface: colors.surface,
      ink: colors.ink,
      muted: mutedInk,
      accent: colors.accent,
      tint: colors.tint,
      secondary: colors.secondary,
      border: borderStroke,
      innerFrame: innerFrameStroke,
      panelFill,
      panelBorder: isBold ? colors.ink : isGlow ? colors.accent : borderStroke,
      qrPrimary,
      qrSecondary,
      finderOuter,
      finderInner,
      eyebrowBg,
      eyebrowInk,
      badgeFill: panelFill,
      badgeStroke: isBold ? colors.ink : isGlow ? colors.accent : borderStroke,
      logoStroke: isDark ? qrPrimary : colors.accent,
      logoCenter: isDark ? ensureQrContrast(colors.secondary, panelFill, qrSecondary, 3.2) : colors.secondary,
      brandInk: isDark ? colors.accent : colors.accent,
      divider: isBold ? colors.ink : isGlow ? mixHex(colors.accent, colors.paper, 0.5) : borderStroke,
      ornament: colors.secondary,
      dotPattern: isBold ? mixHex(colors.ink, colors.paper, 0.72) : null,
      shadowColor: isBold ? colors.ink : null,
    },
  };
}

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
