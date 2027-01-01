export const THEME_STORAGE_KEY = 'gatherframe:theme';
export const THEME_CACHE_KEY = 'gatherframe:theme-paint';
export const DEFAULT_THEME_ID = 'weddings';

export const BUTTON_SHAPES = [
  { id: 'pill', label: 'Pill', radiusBtn: '999px', radiusCard: '22px', radiusSm: '12px', radiusInput: '11px', radiusPill: '999px' },
  { id: 'soft', label: 'Soft', radiusBtn: '8px', radiusCard: '12px', radiusSm: '8px', radiusInput: '7px', radiusPill: '6px' },
  { id: 'sharp', label: 'Sharp', radiusBtn: '0px', radiusCard: '0px', radiusSm: '0px', radiusInput: '0px', radiusPill: '0px' },
  { id: 'angular', label: 'Angular', radiusBtn: '2px', radiusCard: '4px', radiusSm: '2px', radiusInput: '2px', radiusPill: '2px' },
];

export const SURFACE_STYLES = [
  { id: 'soft', label: 'Soft' },
  { id: 'flat', label: 'Clean' },
  { id: 'bold', label: 'Neo-brutal' },
  { id: 'glow', label: 'Neon glow' },
];

export const FONT_STYLES = [
  {
    id: 'editorial',
    label: 'Editorial serif',
    display: 'Georgia, "Times New Roman", serif',
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    headingWeight: '400',
    headingTracking: '-0.037em',
    headingTransform: 'none',
    btnTransform: 'none',
    btnTracking: 'normal',
  },
  {
    id: 'modern',
    label: 'Modern sans',
    display: '"Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    headingWeight: '650',
    headingTracking: '-0.03em',
    headingTransform: 'none',
    btnTransform: 'none',
    btnTracking: '-0.01em',
  },
  {
    id: 'bold',
    label: 'Bold display',
    display: '"Space Grotesk", "Arial Black", Impact, system-ui, sans-serif',
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    headingWeight: '900',
    headingTracking: '-0.035em',
    headingTransform: 'uppercase',
    btnTransform: 'uppercase',
    btnTracking: '0.04em',
  },
  {
    id: 'cyber',
    label: 'Tech mono',
    display: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    headingWeight: '700',
    headingTracking: '-0.02em',
    headingTransform: 'uppercase',
    btnTransform: 'uppercase',
    btnTracking: '0.06em',
  },
];

export const HERO_FRAMES = [
  { id: 'arch', label: 'Arch', coverRadius: '50% 50% 9px 9px / 34% 34% 9px 9px', frameRadius: '50% 50% 14px 14px / 34% 34% 14px 14px', showStars: true },
  { id: 'rounded', label: 'Rounded', coverRadius: '12px', frameRadius: '16px', showStars: false },
  { id: 'square', label: 'Poster', coverRadius: '0px', frameRadius: '0px', showStars: false },
  { id: 'frame', label: 'Bevel', coverRadius: '4px', frameRadius: '6px', showStars: false },
];

export const PRESET_THEMES = [
  {
    id: 'weddings',
    name: 'Weddings & Celebrations',
    badge: 'Classic',
    description: 'Warm ivory, deep wine, serif headings, pill buttons, and an arched portrait frame.',
    mood: 'light',
    shape: 'pill',
    surfaceStyle: 'soft',
    fontStyle: 'editorial',
    heroFrame: 'arch',
    colors: {
      paper: '#fbf6ee',
      surface: '#fffdf9',
      ink: '#352027',
      accent: '#842a43',
      tint: '#f5e7e8',
      secondary: '#a66d39',
    },
  },
  {
    id: 'campus',
    name: 'Campus Fests',
    badge: 'Neo-brutalist',
    description: 'Cream paper, bold cobalt and acid yellow, thick black borders, sharp edges, and hard shadows.',
    mood: 'light',
    shape: 'sharp',
    surfaceStyle: 'bold',
    fontStyle: 'bold',
    heroFrame: 'square',
    colors: {
      paper: '#fff7d6',
      surface: '#ffffff',
      ink: '#111111',
      accent: '#1d4ed8',
      tint: '#ffe14d',
      secondary: '#d6005e',
    },
  },
  {
    id: 'business',
    name: 'Business & Trainings',
    badge: 'Professional',
    description: 'Crisp slate-white surfaces, royal navy accents, clean sans typography, and tailored corners.',
    mood: 'light',
    shape: 'soft',
    surfaceStyle: 'flat',
    fontStyle: 'modern',
    heroFrame: 'rounded',
    colors: {
      paper: '#f4f7fb',
      surface: '#ffffff',
      ink: '#142133',
      accent: '#0f4c81',
      tint: '#e6eff8',
      secondary: '#2f6f6a',
    },
  },
  {
    id: 'concerts',
    name: 'Concerts & Nightlife',
    badge: 'Cyberpunk',
    description: 'Deep midnight stage tones, electric cyan and magenta glow, angular edges, and tech type.',
    mood: 'dark',
    shape: 'angular',
    surfaceStyle: 'glow',
    fontStyle: 'cyber',
    heroFrame: 'frame',
    colors: {
      paper: '#090914',
      surface: '#13132b',
      ink: '#eef1ff',
      accent: '#00e5ff',
      tint: '#1f1942',
      secondary: '#ff2a85',
    },
  },
  {
    id: 'gala',
    name: 'Galas & Reunions',
    badge: 'Evening',
    description: 'Midnight emerald and champagne gold with refined serif type and subtle tailored edges.',
    mood: 'dark',
    shape: 'soft',
    surfaceStyle: 'flat',
    fontStyle: 'editorial',
    heroFrame: 'arch',
    colors: {
      paper: '#0e1915',
      surface: '#162620',
      ink: '#f4eee2',
      accent: '#d9b56c',
      tint: '#21362d',
      secondary: '#a88446',
    },
  },
];

export const DEFAULT_CUSTOM_CONFIG = {
  mood: 'light',
  shape: 'soft',
  surfaceStyle: 'soft',
  fontStyle: 'modern',
  heroFrame: 'rounded',
  colors: {
    paper: '#f7f5f2',
    surface: '#ffffff',
    ink: '#1f2328',
    accent: '#0f766e',
    tint: '#e6f4f1',
    secondary: '#b45309',
  },
};

function clampByte(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function normalizeHex(input, fallback = '#000000') {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

function hexToRgb(hex) {
  const safe = normalizeHex(hex);
  return [
    parseInt(safe.slice(1, 3), 16),
    parseInt(safe.slice(3, 5), 16),
    parseInt(safe.slice(5, 7), 16),
  ];
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(c => clampByte(c).toString(16).padStart(2, '0')).join('');
}

export function mixHex(a, b, ratio) {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const t = Math.max(0, Math.min(1, ratio));
  return rgbToHex(
    ar + (br - ar) * t,
    ag + (bg - ag) * t,
    ab + (bb - ab) * t,
  );
}

export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(channel => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function readableInkOn(bgHex) {
  const dark = '#0b1016';
  const light = '#ffffff';
  return contrastRatio(bgHex, dark) >= contrastRatio(bgHex, light) ? dark : light;
}

export function getPreset(id) {
  return PRESET_THEMES.find(theme => theme.id === id) || PRESET_THEMES[0];
}

export function sanitizeCustomConfig(raw) {
  const base = DEFAULT_CUSTOM_CONFIG;
  if (!raw || typeof raw !== 'object') return structuredClone ? structuredClone(base) : JSON.parse(JSON.stringify(base));
  const rawColors = raw.colors && typeof raw.colors === 'object' ? raw.colors : {};
  const validShape = BUTTON_SHAPES.some(item => item.id === raw.shape) ? raw.shape : base.shape;
  const validSurface = SURFACE_STYLES.some(item => item.id === raw.surfaceStyle) ? raw.surfaceStyle : base.surfaceStyle;
  const validFont = FONT_STYLES.some(item => item.id === raw.fontStyle) ? raw.fontStyle : base.fontStyle;
  const validFrame = HERO_FRAMES.some(item => item.id === raw.heroFrame) ? raw.heroFrame : base.heroFrame;
  return {
    mood: raw.mood === 'dark' ? 'dark' : 'light',
    shape: validShape,
    surfaceStyle: validSurface,
    fontStyle: validFont,
    heroFrame: validFrame,
    colors: {
      paper: normalizeHex(rawColors.paper, base.colors.paper),
      surface: normalizeHex(rawColors.surface, base.colors.surface),
      ink: normalizeHex(rawColors.ink, base.colors.ink),
      accent: normalizeHex(rawColors.accent, base.colors.accent),
      tint: normalizeHex(rawColors.tint, base.colors.tint),
      secondary: normalizeHex(rawColors.secondary, base.colors.secondary),
    },
  };
}

export function configFromPreset(preset) {
  const safe = getPreset(preset?.id || preset);
  return {
    mood: safe.mood,
    shape: safe.shape,
    surfaceStyle: safe.surfaceStyle,
    fontStyle: safe.fontStyle,
    heroFrame: safe.heroFrame,
    colors: { ...safe.colors },
  };
}

export function buildThemeVars(config) {
  const safe = sanitizeCustomConfig(config);
  const { mood, shape, surfaceStyle, fontStyle, heroFrame, colors } = safe;
  const isDark = mood === 'dark';
  const shapeTokens = BUTTON_SHAPES.find(item => item.id === shape) || BUTTON_SHAPES[1];
  const fontTokens = FONT_STYLES.find(item => item.id === fontStyle) || FONT_STYLES[1];
  const frameTokens = HERO_FRAMES.find(item => item.id === heroFrame) || HERO_FRAMES[1];

  const accentInk = readableInkOn(colors.accent);
  const accentDeep = isDark
    ? mixHex(colors.accent, '#ffffff', 0.16)
    : mixHex(colors.accent, '#000000', 0.22);
  const tintInk = contrastRatio(colors.tint, colors.ink) >= 4.5
    ? colors.ink
    : readableInkOn(colors.tint);
  const muted = mixHex(colors.ink, colors.paper, isDark ? 0.34 : 0.32);
  const line = surfaceStyle === 'bold'
    ? colors.ink
    : surfaceStyle === 'glow'
      ? mixHex(colors.accent, colors.paper, 0.52)
      : mixHex(colors.ink, colors.surface, isDark ? 0.72 : 0.8);
  const controlLine = surfaceStyle === 'bold'
    ? colors.ink
    : mixHex(colors.ink, colors.surface, isDark ? 0.58 : 0.58);
  const inputBg = isDark ? mixHex(colors.paper, colors.surface, 0.55) : '#ffffff';
  const focusColor = isDark ? mixHex(colors.accent, '#ffffff', 0.15) : mixHex(colors.accent, '#0f172a', 0.28);

  const isBold = surfaceStyle === 'bold';
  const isGlow = surfaceStyle === 'glow';
  const isFlat = surfaceStyle === 'flat';

  const borderW = isBold ? '2.5px' : '1px';
  const btnBorderW = isBold ? '2.5px' : isGlow ? '1.5px' : '1px';
  const cardShadow = isBold
    ? `5px 5px 0 ${colors.ink}`
    : isGlow
      ? `0 0 0 1px color-mix(in oklab, ${colors.accent} 24%, transparent), 0 12px 32px -18px color-mix(in oklab, ${colors.accent} 52%, transparent)`
      : isFlat
        ? `0 1px 2px color-mix(in oklab, ${colors.ink} 6%, transparent)`
        : `0 1px 2px color-mix(in oklab, ${colors.ink} 6%, transparent), 0 8px 24px -16px color-mix(in oklab, ${colors.ink} 18%, transparent)`;
  const btnShadow = isBold
    ? `4px 4px 0 ${colors.ink}`
    : isGlow
      ? `0 0 18px -6px color-mix(in oklab, ${colors.accent} 70%, transparent)`
      : isFlat
        ? 'none'
        : '0 1px 0 #ffffff40 inset';
  const btnShadowHover = isBold
    ? `6px 6px 0 ${colors.ink}`
    : isGlow
      ? `0 0 24px -4px color-mix(in oklab, ${colors.accent} 85%, transparent)`
      : isFlat
        ? 'none'
        : '0 1px 0 #ffffff40 inset';
  const btnPressTransform = isBold ? 'translate(2px, 2px)' : 'scale(0.982)';
  const btnPressShadow = isBold ? `1px 1px 0 ${colors.ink}` : btnShadow;
  const dialogShadow = isBold
    ? `8px 8px 0 ${colors.ink}`
    : isGlow
      ? `0 0 0 1px color-mix(in oklab, ${colors.accent} 45%, transparent), 0 24px 70px -16px #000000cc`
      : '0 24px 70px -20px #0f172a66';

  return {
    '--color-scheme': mood,
    '--paper': colors.paper,
    '--surface': colors.surface,
    '--input-bg': inputBg,
    '--ink': colors.ink,
    '--muted': muted,
    '--wine': colors.accent,
    '--wine-deep': accentDeep,
    '--accent-ink': accentInk,
    '--accent-soft-ink': isDark ? colors.accent : accentDeep,
    '--rose': colors.tint,
    '--rose-ink': tintInk,
    '--gold': colors.secondary,
    '--line': line,
    '--control-line': controlLine,
    '--focus': focusColor,
    '--hero-frame': isBold ? colors.ink : isGlow ? colors.secondary : mixHex(colors.secondary, colors.paper, 0.15),
    '--hero-placeholder': mixHex(colors.paper, colors.ink, 0.08),
    '--backdrop': isDark ? 'rgb(5 7 14 / 0.78)' : `color-mix(in oklab, ${colors.ink} 58%, transparent)`,
    '--header-bg': isBold ? colors.surface : `color-mix(in oklab, ${colors.paper} 90%, transparent)`,
    '--header-backdrop': isBold ? 'none' : 'blur(10px)',
    '--guest-search-bg': isBold || isFlat || isGlow
      ? colors.surface
      : `linear-gradient(130deg, ${colors.surface} 42%, ${mixHex(colors.tint, colors.surface, 0.45)})`,
    '--radius': shapeTokens.radiusCard,
    '--radius-sm': shapeTokens.radiusSm,
    '--radius-btn': shapeTokens.radiusBtn,
    '--radius-input': shapeTokens.radiusInput,
    '--radius-pill': shapeTokens.radiusPill,
    '--border-w': borderW,
    '--btn-border-w': btnBorderW,
    '--card-shadow': cardShadow,
    '--btn-shadow': btnShadow,
    '--btn-shadow-hover': btnShadowHover,
    '--btn-press-transform': btnPressTransform,
    '--btn-press-shadow': btnPressShadow,
    '--dialog-shadow': dialogShadow,
    '--display': fontTokens.display,
    '--sans': fontTokens.sans,
    '--heading-weight': fontTokens.headingWeight,
    '--heading-tracking': fontTokens.headingTracking,
    '--heading-transform': fontTokens.headingTransform,
    '--btn-transform': fontTokens.btnTransform,
    '--btn-tracking': fontTokens.btnTracking,
    '--cover-radius': frameTokens.coverRadius,
    '--cover-frame-radius': frameTokens.frameRadius,
    '--stars-display': frameTokens.showStars ? 'block' : 'none',
    '--selection-bg': colors.accent,
    '--selection-ink': accentInk,
    '--scrollbar-track': colors.paper,
    '--scrollbar-thumb': mixHex(colors.ink, colors.paper, isDark ? 0.5 : 0.6),
    '--success-bg': isDark ? '#123124' : '#e7f2e8',
    '--success-ink': isDark ? '#7ef0b5' : '#1e4d2d',
    '--success-line': isDark ? '#256c4b' : '#b7d7bc',
    '--error-bg': isDark ? '#3a1423' : '#fde8ec',
    '--error-ink': isDark ? '#ff99b8' : '#851c35',
    '--error-line': isDark ? '#7d2848' : '#efb8c4',
    '--info-bg': isDark ? mixHex(colors.surface, colors.accent, 0.14) : mixHex(colors.paper, colors.secondary, 0.12),
    '--info-ink': isDark ? colors.ink : mixHex(colors.ink, colors.secondary, 0.28),
    '--info-line': isDark ? mixHex(colors.surface, colors.accent, 0.35) : mixHex(colors.paper, colors.secondary, 0.28),
    '--paper-pattern': isBold
      ? `radial-gradient(${mixHex(colors.ink, colors.paper, 0.72)} 1.25px, transparent 1.25px)`
      : isGlow
        ? `radial-gradient(circle at 12% 10%, color-mix(in oklab, ${colors.accent} 14%, transparent), transparent 40%), radial-gradient(circle at 88% 82%, color-mix(in oklab, ${colors.secondary} 14%, transparent), transparent 42%)`
        : 'none',
    '--paper-pattern-size': isBold ? '18px 18px' : 'auto',
    '--star-fill': colors.secondary,
    '--card-hover-shadow': isBold
      ? `6px 6px 0 ${colors.ink}`
      : isGlow
        ? `0 0 0 1px ${colors.accent}, 0 12px 26px -14px color-mix(in oklab, ${colors.accent} 55%, transparent)`
        : `0 8px 20px -14px color-mix(in oklab, ${colors.ink} 28%, transparent)`,
    '--card-hover-transform': isBold ? 'translate(-1px, -1px)' : 'translateY(-1px)',
    '--hero-frame-border': isBold ? `3px solid ${colors.ink}` : `1px solid ${isGlow ? colors.secondary : mixHex(colors.secondary, colors.paper, 0.15)}`,
    '--hero-frame-shadow': isBold ? `8px 8px 0 ${colors.ink}` : isGlow ? `0 0 36px -12px color-mix(in oklab, ${colors.accent} 55%, transparent)` : 'none',
    '--hero-stars-opacity': frameTokens.showStars ? '1' : '0',
    '--badge-surface': isDark ? colors.surface : '#ffffff',
  };
}

export function loadThemeState() {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) {
      return { themeId: DEFAULT_THEME_ID, custom: sanitizeCustomConfig(DEFAULT_CUSTOM_CONFIG) };
    }
    const parsed = JSON.parse(raw);
    const validIds = new Set([...PRESET_THEMES.map(theme => theme.id), 'custom']);
    const themeId = validIds.has(parsed?.themeId) ? parsed.themeId : DEFAULT_THEME_ID;
    return { themeId, custom: sanitizeCustomConfig(parsed?.custom) };
  } catch {
    return { themeId: DEFAULT_THEME_ID, custom: sanitizeCustomConfig(DEFAULT_CUSTOM_CONFIG) };
  }
}

export function saveThemeState(state) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({
      themeId: state.themeId,
      custom: sanitizeCustomConfig(state.custom),
    }));
  } catch {
    // Ignore storage quota or private-mode errors while keeping the in-memory theme active.
  }
}

const CUSTOM_VAR_KEYS = Object.keys(buildThemeVars(DEFAULT_CUSTOM_CONFIG));

export function applyThemeToDocument(themeId, customConfig, { cachePaint = true } = {}) {
  const root = document.documentElement;
  const isCustom = themeId === 'custom';
  const preset = isCustom ? null : getPreset(themeId);
  const resolvedId = isCustom ? 'custom' : preset.id;
  const activeConfig = isCustom ? sanitizeCustomConfig(customConfig) : configFromPreset(preset);
  const vars = buildThemeVars(activeConfig);

  root.dataset.theme = resolvedId;
  root.dataset.mood = activeConfig.mood;
  root.dataset.shape = activeConfig.shape;
  root.dataset.surface = activeConfig.surfaceStyle;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (resolvedId === DEFAULT_THEME_ID) {
    for (const key of CUSTOM_VAR_KEYS) {
      root.style.removeProperty(key);
    }
    if (metaTheme) metaTheme.setAttribute('content', preset.colors.paper);
  } else {
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
    if (metaTheme) metaTheme.setAttribute('content', vars['--paper']);
  }

  if (!cachePaint) return;
  try {
    if (resolvedId === DEFAULT_THEME_ID) {
      localStorage.removeItem(THEME_CACHE_KEY);
    } else {
      localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({
        theme: resolvedId,
        mood: activeConfig.mood,
        shape: activeConfig.shape,
        surface: activeConfig.surfaceStyle,
        vars,
      }));
    }
  } catch {
    // Cache is optional and only prevents an initial paint flash.
  }
}

export function serializeEventTheme(themeId, customConfig) {
  if (themeId === 'custom') {
    return { themeId: 'custom', custom: sanitizeCustomConfig(customConfig) };
  }
  return { themeId: getPreset(themeId).id };
}

export function hydrateEventTheme(raw, fallbackCustom = DEFAULT_CUSTOM_CONFIG) {
  const validIds = new Set([...PRESET_THEMES.map(theme => theme.id), 'custom']);
  const themeId = raw && typeof raw === 'object' && validIds.has(raw.themeId)
    ? raw.themeId
    : DEFAULT_THEME_ID;
  return {
    themeId,
    custom: themeId === 'custom'
      ? sanitizeCustomConfig(raw.custom)
      : sanitizeCustomConfig(fallbackCustom),
  };
}

export function getActiveThemeMeta(themeId, customConfig) {
  if (themeId === 'custom') {
    const safe = sanitizeCustomConfig(customConfig);
    return {
      id: 'custom',
      name: 'Custom Theme',
      badge: 'Custom',
      description: 'Your personalized colors, edges, borders, and typography.',
      ...safe,
    };
  }
  return getPreset(themeId);
}

const SHARE_CODE_PREFIX = 'GFT1.';
const SHARE_COLOR_KEYS = ['paper', 'surface', 'ink', 'accent', 'tint', 'secondary'];

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded) {
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error('Invalid share code characters.');
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeThemeShareCode(customConfig, name = '') {
  const safe = sanitizeCustomConfig(customConfig);
  const cleanName = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ').slice(0, 50) : '';
  const payload = {
    v: 1,
    ...(cleanName ? { n: cleanName } : {}),
    m: safe.mood,
    sh: safe.shape,
    su: safe.surfaceStyle,
    f: safe.fontStyle,
    h: safe.heroFrame,
    c: SHARE_COLOR_KEYS.map(key => safe.colors[key].slice(1)),
  };
  return SHARE_CODE_PREFIX + toBase64Url(JSON.stringify(payload));
}

export function buildThemeShareUrl(customConfig, name = '', origin = location.origin) {
  return `${origin}/#host?theme=${encodeURIComponent(encodeThemeShareCode(customConfig, name))}`;
}

export function extractShareCodeFromInput(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith(SHARE_CODE_PREFIX)) return trimmed;
  const match = trimmed.match(/[?#&]theme=([^&#\s]+)/);
  if (match) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return trimmed;
}

export function decodeThemeShareCode(rawInput) {
  const code = extractShareCodeFromInput(rawInput);
  if (!code || !code.startsWith(SHARE_CODE_PREFIX) || code.length > 512) {
    throw new Error('Paste a valid GatherFrame theme code (starts with GFT1.) or share link.');
  }
  let parsed;
  try {
    parsed = JSON.parse(fromBase64Url(code.slice(SHARE_CODE_PREFIX.length)));
  } catch {
    throw new Error('This theme code is damaged or incomplete.');
  }
  if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) {
    throw new Error('This theme code version is not supported.');
  }
  if (!['light', 'dark'].includes(parsed.m)) throw new Error('Theme code has an invalid color mood.');
  if (!BUTTON_SHAPES.some(item => item.id === parsed.sh)) throw new Error('Theme code has an invalid edge style.');
  if (!SURFACE_STYLES.some(item => item.id === parsed.su)) throw new Error('Theme code has an invalid border style.');
  if (!FONT_STYLES.some(item => item.id === parsed.f)) throw new Error('Theme code has an invalid typography style.');
  if (!HERO_FRAMES.some(item => item.id === parsed.h)) throw new Error('Theme code has an invalid photo frame.');
  if (!Array.isArray(parsed.c) || parsed.c.length !== SHARE_COLOR_KEYS.length) {
    throw new Error('Theme code is missing required colors.');
  }

  const colors = {};
  for (let i = 0; i < SHARE_COLOR_KEYS.length; i++) {
    const rawHex = parsed.c[i];
    if (typeof rawHex !== 'string' || !/^[0-9a-fA-F]{6}$/.test(rawHex)) {
      throw new Error(`Theme code has an invalid color for ${SHARE_COLOR_KEYS[i]}.`);
    }
    colors[SHARE_COLOR_KEYS[i]] = '#' + rawHex.toLowerCase();
  }

  const name = typeof parsed.n === 'string'
    ? parsed.n.trim().replace(/\s+/g, ' ').slice(0, 50)
    : '';

  return {
    name,
    custom: {
      mood: parsed.m,
      shape: parsed.sh,
      surfaceStyle: parsed.su,
      fontStyle: parsed.f,
      heroFrame: parsed.h,
      colors,
    },
  };
}
