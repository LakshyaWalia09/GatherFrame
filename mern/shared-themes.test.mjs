import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildThemeShareUrl,
  decodeThemeShareCode,
  encodeThemeShareCode,
} from '../frontend/src/themes.js';

const sampleCustom = {
  mood: 'dark',
  shape: 'angular',
  surfaceStyle: 'glow',
  fontStyle: 'cyber',
  heroFrame: 'frame',
  colors: {
    paper: '#0b0c1a',
    surface: '#171936',
    ink: '#f1f5ff',
    accent: '#22d3ee',
    tint: '#241f54',
    secondary: '#f43f5e',
  },
};

test('share code and share link round-trip cleanly and reject tampering', () => {
  const code = encodeThemeShareCode(sampleCustom, 'Midnight Stage ✨');
  assert.ok(code.startsWith('GFT1.'));

  const fromCode = decodeThemeShareCode(code);
  assert.equal(fromCode.name, 'Midnight Stage ✨');
  assert.deepEqual(fromCode.custom, sampleCustom);

  const url = buildThemeShareUrl(sampleCustom, 'Midnight Stage ✨', 'https://photos.example.com');
  assert.ok(url.startsWith('https://photos.example.com/#host?theme=GFT1.'));
  const fromUrl = decodeThemeShareCode(url);
  assert.equal(fromUrl.name, 'Midnight Stage ✨');
  assert.deepEqual(fromUrl.custom, sampleCustom);

  assert.throws(() => decodeThemeShareCode('not-a-code'));
  assert.throws(() => decodeThemeShareCode('GFT1.!!!invalid!!!'));

  const badColorCode = 'GFT1.' + Buffer.from(JSON.stringify({
    v: 1, m: 'dark', sh: 'sharp', su: 'glow', f: 'cyber', h: 'frame',
    c: ['000000', '111111', 'ffffff', 'zzzzzz', '222222', '333333'],
  })).toString('base64url');
  assert.throws(() => decodeThemeShareCode(badColorCode), /invalid color/);
});
