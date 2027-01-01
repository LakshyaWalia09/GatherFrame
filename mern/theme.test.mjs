import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CUSTOM_CONFIG,
  DEFAULT_EVENT_THEME,
  normalizeEventTheme,
  validateEventTheme,
} from './theme.mjs';

test('normalizeEventTheme handles legacy or malformed stored docs safely', () => {
  assert.deepEqual(normalizeEventTheme(undefined), DEFAULT_EVENT_THEME);
  assert.deepEqual(normalizeEventTheme(null), DEFAULT_EVENT_THEME);
  assert.deepEqual(normalizeEventTheme('campus'), DEFAULT_EVENT_THEME);
  assert.deepEqual(normalizeEventTheme({ themeId: 'unknown' }), DEFAULT_EVENT_THEME);
  assert.deepEqual(normalizeEventTheme({ themeId: 'concerts' }), { themeId: 'concerts' });

  const normalizedCustom = normalizeEventTheme({
    themeId: 'custom',
    custom: {
      mood: 'dark',
      shape: 'sharp',
      colors: { paper: '#000', accent: 'not-a-color' },
    },
  });
  assert.equal(normalizedCustom.themeId, 'custom');
  assert.equal(normalizedCustom.custom.mood, 'dark');
  assert.equal(normalizedCustom.custom.shape, 'sharp');
  assert.equal(normalizedCustom.custom.surfaceStyle, DEFAULT_CUSTOM_CONFIG.surfaceStyle);
  assert.equal(normalizedCustom.custom.colors.paper, '#000000');
  assert.equal(normalizedCustom.custom.colors.accent, DEFAULT_CUSTOM_CONFIG.colors.accent);
});

test('validateEventTheme accepts presets and strips extra keys', () => {
  for (const id of ['weddings', 'campus', 'business', 'concerts', 'gala']) {
    assert.deepEqual(validateEventTheme({ themeId: id, extra: 'ignored' }), { themeId: id });
  }
});

test('validateEventTheme accepts valid custom themes and normalizes hex colors', () => {
  const result = validateEventTheme({
    themeId: 'custom',
    extra: 'drop-me',
    custom: {
      mood: 'dark',
      shape: 'angular',
      surfaceStyle: 'glow',
      fontStyle: 'cyber',
      heroFrame: 'frame',
      injectedCss: 'body{display:none}',
      colors: {
        paper: '#090',
        surface: '#112233',
        ink: '#EEF1FF',
        accent: '#0ff',
        tint: '#1A1A2E',
        secondary: '#F0F',
        evil: 'url(javascript:alert(1))',
      },
    },
  });

  assert.deepEqual(result, {
    themeId: 'custom',
    custom: {
      mood: 'dark',
      shape: 'angular',
      surfaceStyle: 'glow',
      fontStyle: 'cyber',
      heroFrame: 'frame',
      colors: {
        paper: '#009900',
        surface: '#112233',
        ink: '#eef1ff',
        accent: '#00ffff',
        tint: '#1a1a2e',
        secondary: '#ff00ff',
      },
    },
  });
});

test('validateEventTheme rejects invalid payloads with 400 status', () => {
  const badInputs = [
    null,
    'weddings',
    [],
    {},
    { themeId: 'neon-banana' },
    { themeId: 'custom' },
    { themeId: 'custom', custom: [] },
    { themeId: 'custom', custom: { ...DEFAULT_CUSTOM_CONFIG, mood: 'sepia' } },
    { themeId: 'custom', custom: { ...DEFAULT_CUSTOM_CONFIG, shape: 'blob' } },
    { themeId: 'custom', custom: { ...DEFAULT_CUSTOM_CONFIG, surfaceStyle: 'glass' } },
    { themeId: 'custom', custom: { ...DEFAULT_CUSTOM_CONFIG, fontStyle: 'comic' } },
    { themeId: 'custom', custom: { ...DEFAULT_CUSTOM_CONFIG, heroFrame: 'star' } },
    { themeId: 'custom', custom: { ...DEFAULT_CUSTOM_CONFIG, colors: null } },
    {
      themeId: 'custom',
      custom: {
        ...DEFAULT_CUSTOM_CONFIG,
        colors: { ...DEFAULT_CUSTOM_CONFIG.colors, accent: 'red;position:fixed' },
      },
    },
    {
      themeId: 'custom',
      custom: {
        ...DEFAULT_CUSTOM_CONFIG,
        colors: { ...DEFAULT_CUSTOM_CONFIG.colors, paper: '#12345' },
      },
    },
  ];

  for (const input of badInputs) {
    assert.throws(
      () => validateEventTheme(input),
      (err) => err.status === 400,
      `Expected 400 error for ${JSON.stringify(input)}`,
    );
  }
});
