import test from 'node:test';
import assert from 'node:assert/strict';
import { renderEventQrSvg } from './qr.mjs';
import { contrastRatio, resolveQrTheme } from './theme.mjs';

test('resolveQrTheme guarantees scannable QR contrast for dark and light custom themes', () => {
  const presets = ['weddings', 'campus', 'business', 'concerts', 'gala'];
  for (const themeId of presets) {
    const resolved = resolveQrTheme({ themeId });
    assert.ok(
      contrastRatio(resolved.colors.qrPrimary, resolved.colors.panelFill) >= 5.0,
      `${themeId} primary QR contrast too low`,
    );
    assert.ok(
      contrastRatio(resolved.colors.finderOuter, resolved.colors.panelFill) >= 5.0,
      `${themeId} finder contrast too low`,
    );
  }

  // Low-contrast bright yellow custom accent on white background must auto-darken for scannability.
  const brightCustom = resolveQrTheme({
    themeId: 'custom',
    custom: {
      mood: 'light',
      shape: 'sharp',
      surfaceStyle: 'bold',
      fontStyle: 'bold',
      heroFrame: 'square',
      colors: {
        paper: '#fff7d6',
        surface: '#ffffff',
        ink: '#111111',
        accent: '#ffee55',
        tint: '#ffdd00',
        secondary: '#ff0066',
      },
    },
  });
  assert.ok(contrastRatio(brightCustom.colors.qrPrimary, brightCustom.colors.panelFill) >= 5.0);

  // Dark custom theme must keep a pure white inner QR panel for camera scanners.
  const darkCustom = resolveQrTheme({
    themeId: 'custom',
    custom: {
      mood: 'dark',
      shape: 'angular',
      surfaceStyle: 'glow',
      fontStyle: 'cyber',
      heroFrame: 'frame',
      colors: {
        paper: '#0a0a1a',
        surface: '#161633',
        ink: '#f0f4ff',
        accent: '#33ffaa',
        tint: '#231f4d',
        secondary: '#ff3399',
      },
    },
  });
  assert.equal(darkCustom.colors.panelFill, '#ffffff');
  assert.ok(contrastRatio(darkCustom.colors.qrPrimary, darkCustom.colors.panelFill) >= 5.0);
});

test('renderEventQrSvg reflects preset styling and escapes titles safely', () => {
  const url = 'https://example.com/#/campusInviteCode12345678';

  const campusSvg = renderEventQrSvg({ url, title: 'Spring <Fest> & Night', theme: { themeId: 'campus' } });
  assert.ok(campusSvg.includes('SPRING &lt;FEST&gt; &amp; NIGHT'));
  assert.ok(campusSvg.includes('id="gf-dots-'));
  assert.ok(campusSvg.includes('fill="#fff7d6"'));
  assert.ok(campusSvg.includes('rx="0"'));

  const concertsSvg = renderEventQrSvg({ url, title: 'Neon Live', hasPin: true, theme: { themeId: 'concerts' } });
  assert.ok(concertsSvg.includes('NEON LIVE'));
  assert.ok(concertsSvg.includes('id="gf-glow-a-'));
  assert.ok(concertsSvg.includes('stroke-dasharray="8 6"'));
  assert.ok(concertsSvg.includes('PIN required'));
  assert.ok(concertsSvg.includes('#ffffff'));

  const galaSvg = renderEventQrSvg({ url, title: 'Annual Gala', theme: { themeId: 'gala' } });
  assert.ok(galaSvg.includes('#0e1915'));
  assert.ok(galaSvg.includes('#d9b56c'));
  assert.ok(galaSvg.includes('Gather<tspan font-style="italic">Frame</tspan>'));

  const defaultSvg = renderEventQrSvg({ url, title: 'Aisha & Rohan' });
  assert.ok(defaultSvg.includes('#842a43'));
  assert.ok(defaultSvg.includes('rx="32"'));
});
