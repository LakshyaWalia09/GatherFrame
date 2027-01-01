import { createHash } from 'node:crypto';
import QRCode from 'qrcode';
import { resolveQrTheme } from './theme.mjs';

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

function truncateTitle(title, max = 32) {
  const clean = String(title || 'Event Album').trim().replace(/\s+/g, ' ');
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + '…' : clean;
}

function rosetteMarkup(cx, cy, size, stroke = '#842a43', centerFill = '#a66d39') {
  const scale = size / 48;
  const angles = [0, 45, 90, 135];
  const petals = angles
    .map(angle =>
      `<g transform="rotate(${angle} 24 24)">`
      + '<ellipse cx="24" cy="12" rx="5" ry="10"/>'
      + '<ellipse cx="24" cy="36" rx="5" ry="10"/>'
      + '</g>',
    )
    .join('');
  return `<g transform="translate(${(cx - size / 2).toFixed(2)} ${(cy - size / 2).toFixed(2)}) scale(${scale.toFixed(4)})" `
    + `fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round">`
    + petals
    + `<circle cx="24" cy="24" r="4.2" fill="${centerFill}" stroke="none"/>`
    + '</g>';
}

function finderMarkup(x, y, cell, theme) {
  const outer = 6 * cell;
  const inner = 3 * cell;
  const { panelFill, finderOuter, finderInner } = theme.colors;
  const rxOuter = (cell * theme.radii.finder).toFixed(2);
  const rxInner = (cell * theme.radii.finderDot).toFixed(2);
  return `<rect x="${(x + cell / 2).toFixed(2)}" y="${(y + cell / 2).toFixed(2)}" `
    + `width="${outer.toFixed(2)}" height="${outer.toFixed(2)}" rx="${rxOuter}" `
    + `fill="${panelFill}" stroke="${finderOuter}" stroke-width="${cell.toFixed(2)}"/>`
    + `<rect x="${(x + 2 * cell).toFixed(2)}" y="${(y + 2 * cell).toFixed(2)}" `
    + `width="${inner.toFixed(2)}" height="${inner.toFixed(2)}" rx="${rxInner}" `
    + `fill="${finderInner}"/>`;
}

export function renderEventQrSvg({ url, title, hasPin = false, theme: rawTheme }) {
  const theme = resolveQrTheme(rawTheme);
  const c = theme.colors;
  const r = theme.radii;
  const f = theme.font;
  const isBold = theme.surfaceStyle === 'bold';
  const isGlow = theme.surfaceStyle === 'glow';
  const isSharp = theme.shape === 'sharp';

  // Unique per-card SVG <defs> IDs prevent gradient/pattern collisions when multiple SVGs share a DOM.
  const idSuffix = createHash('sha256')
    .update(`${theme.themeId}:${c.paper}:${c.accent}:${c.secondary}:${String(url)}`)
    .digest('hex')
    .slice(0, 8);
  const accentGradId = `gf-accent-${idSuffix}`;
  const cardGradId = `gf-card-${idSuffix}`;
  const dotsPatternId = `gf-dots-${idSuffix}`;
  const glowAId = `gf-glow-a-${idSuffix}`;
  const glowBId = `gf-glow-b-${idSuffix}`;

  const qr = QRCode.create(String(url), { errorCorrectionLevel: 'H' });
  const size = qr.modules.size;
  const data = qr.modules.data;

  const width = 540;
  const height = 680;
  const panelSize = 420;
  const panelX = (width - panelSize) / 2;
  const panelY = 122;
  const quiet = 28;
  const qrSize = panelSize - quiet * 2;
  const qrX = panelX + quiet;
  const qrY = panelY + quiet;
  const cell = qrSize / size;

  const center = size / 2;
  const logoRadius = size * 0.115;

  const isFinder = (row, col) =>
    (row < 7 && col < 7)
    || (row < 7 && col >= size - 7)
    || (row >= size - 7 && col < 7);

  const isLogoZone = (row, col) =>
    Math.abs(row + 0.5 - center) < logoRadius && Math.abs(col + 0.5 - center) < logoRadius;

  const dotRatio = isSharp ? 1.0 : 0.9;
  const dotSize = cell * dotRatio;
  const dotOffset = (cell - dotSize) / 2;
  const dotRadius = cell * r.dot;
  const modules = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!data[row * size + col]) continue;
      if (isFinder(row, col) || isLogoZone(row, col)) continue;
      const x = qrX + col * cell + dotOffset;
      const y = qrY + row * cell + dotOffset;
      const rxAttr = dotRadius > 0 ? ` rx="${dotRadius.toFixed(2)}"` : '';
      modules.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" `
        + `width="${dotSize.toFixed(2)}" height="${dotSize.toFixed(2)}"${rxAttr}/>`,
      );
    }
  }

  const badgeSize = logoRadius * 2 * cell;
  const badgeX = width / 2 - badgeSize / 2;
  const badgeY = qrY + qrSize / 2 - badgeSize / 2;
  const rawTitle = truncateTitle(title);
  const safeTitle = escapeXml(f.uppercase ? rawTitle.toUpperCase() : rawTitle);
  const hint = hasPin
    ? 'PIN required · ask your hosts'
    : 'Point your phone camera to open';

  const cardBg = isBold ? c.paper : `url(#${cardGradId})`;
  const outerBorderWidth = isBold ? 5 : isGlow ? 2.5 : 2;
  const innerInset = isBold ? 16 : 14;
  const cardPadRight = isBold ? 8 : 0;
  const cardW = width - cardPadRight;
  const cardH = height - cardPadRight;
  const panelShift = isBold ? -4 : 0;
  const shiftedPanelX = panelX + panelShift;
  const shiftedQrX = qrX + panelShift;
  const shiftedBadgeX = badgeX + panelShift;
  const centerX = width / 2 + panelShift;

  const extraDefs = [
    c.dotPattern
      ? `<pattern id="${dotsPatternId}" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.25" fill="${c.dotPattern}"/></pattern>`
      : '',
    isGlow
      ? `<radialGradient id="${glowAId}" cx="15%" cy="10%" r="50%"><stop offset="0%" stop-color="${c.accent}" stop-opacity="0.22"/><stop offset="100%" stop-color="${c.accent}" stop-opacity="0"/></radialGradient>`
        + `<radialGradient id="${glowBId}" cx="88%" cy="86%" r="52%"><stop offset="0%" stop-color="${c.secondary}" stop-opacity="0.2"/><stop offset="100%" stop-color="${c.secondary}" stop-opacity="0"/></radialGradient>`
      : '',
  ].filter(Boolean).join('\n    ');

  const cardDecor = [
    isBold
      ? `<rect x="8" y="8" width="${cardW}" height="${cardH}" fill="${c.shadowColor}"/>`
      : '',
    `<rect x="0" y="0" width="${cardW}" height="${cardH}" rx="${r.card}" fill="${cardBg}"/>`,
    c.dotPattern
      ? `<rect x="0" y="0" width="${cardW}" height="${cardH}" rx="${r.card}" fill="url(#${dotsPatternId})"/>`
      : '',
    isGlow
      ? `<rect x="0" y="0" width="${cardW}" height="${cardH}" rx="${r.card}" fill="url(#${glowAId})"/>`
        + `<rect x="0" y="0" width="${cardW}" height="${cardH}" rx="${r.card}" fill="url(#${glowBId})"/>`
      : '',
    `<rect x="${outerBorderWidth / 2}" y="${outerBorderWidth / 2}" width="${cardW - outerBorderWidth}" height="${cardH - outerBorderWidth}" rx="${Math.max(0, r.card - 2)}" fill="none" stroke="${c.border}" stroke-width="${outerBorderWidth}"/>`,
    isBold
      ? ''
      : `<rect x="${innerInset}" y="${innerInset}" width="${cardW - innerInset * 2}" height="${cardH - innerInset * 2}" rx="${r.inner}" fill="none" stroke="${c.innerFrame}" stroke-opacity="${isGlow ? '0.6' : '0.42'}" stroke-width="1.25"${isGlow ? ' stroke-dasharray="8 6"' : ''}/>`,
    theme.showSparkles
      ? `<g fill="${c.ornament}" opacity="0.82">`
        + `<path transform="translate(46 42) scale(0.19)" d="M52 3Q55 42 82 44Q55 47 52 85Q49 47 22 44Q49 42 52 3Z"/>`
        + `<path transform="translate(476 42) scale(0.19)" d="M52 3Q55 42 82 44Q55 47 52 85Q49 47 22 44Q49 42 52 3Z"/>`
        + '</g>'
      : '',
  ].filter(Boolean).join('\n  ');

  const eyebrowMarkup = c.eyebrowBg
    ? (isBold ? `<rect x="${centerX - 131}" y="75" width="268" height="28" fill="${c.ink}"/>` : '')
      + `<rect x="${centerX - 134}" y="72" width="268" height="28" rx="${r.inner}" fill="${c.eyebrowBg}" stroke="${isBold ? c.ink : c.accent}" stroke-width="${isBold ? 2.5 : 1}"/>`
      + `<text x="${centerX}" y="90" text-anchor="middle" font-family="${f.sans}" font-size="11.5" font-weight="750" letter-spacing="1.8" fill="${c.eyebrowInk}">SCAN TO FIND YOUR PHOTOS</text>`
    : `<text x="${centerX}" y="92" text-anchor="middle" font-family="${f.sans}" font-size="11.5" font-weight="600" letter-spacing="2.2" fill="${c.eyebrowInk}">SCAN TO FIND YOUR PHOTOS</text>`;

  const panelShadow = isBold
    ? `<rect x="${shiftedPanelX + 7}" y="${panelY + 7}" width="${panelSize}" height="${panelSize}" fill="${c.shadowColor}"/>`
    : '';
  const panelBorderW = isBold ? 3.5 : isGlow ? 2 : 1.5;
  const brandWordmark = f.brandItalic
    ? `Gather<tspan font-style="italic">Frame</tspan>`
    : 'GatherFrame';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Guest invitation QR code for ${safeTitle}">
  <defs>
    <linearGradient id="${accentGradId}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c.qrPrimary}"/>
      <stop offset="100%" stop-color="${c.qrSecondary}"/>
    </linearGradient>
    <linearGradient id="${cardGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${c.cardTop}"/>
      <stop offset="45%" stop-color="${c.cardMid}"/>
      <stop offset="100%" stop-color="${c.cardBottom}"/>
    </linearGradient>
    ${extraDefs}
  </defs>

  ${cardDecor}

  <text x="${centerX}" y="58" text-anchor="middle" font-family="${f.display}" font-size="25" font-weight="${f.headingWeight}" letter-spacing="${f.headingTracking}" fill="${c.ink}">${safeTitle}</text>
  ${eyebrowMarkup}

  ${panelShadow}
  <rect x="${shiftedPanelX}" y="${panelY}" width="${panelSize}" height="${panelSize}" rx="${r.panel}" fill="${c.panelFill}" stroke="${c.panelBorder}" stroke-width="${panelBorderW}"/>

  <g fill="url(#${accentGradId})">
    ${modules.join('\n    ')}
  </g>

  ${finderMarkup(shiftedQrX, panelY + quiet, cell, theme)}
  ${finderMarkup(shiftedQrX + (size - 7) * cell, panelY + quiet, cell, theme)}
  ${finderMarkup(shiftedQrX, panelY + quiet + (size - 7) * cell, cell, theme)}

  <rect x="${shiftedBadgeX.toFixed(2)}" y="${badgeY.toFixed(2)}" width="${badgeSize.toFixed(2)}" height="${badgeSize.toFixed(2)}" rx="${(badgeSize * r.badge).toFixed(2)}" fill="${c.badgeFill}" stroke="${c.badgeStroke}" stroke-width="${isBold ? 2.5 : 1.5}"/>
  ${rosetteMarkup(centerX, qrY + qrSize / 2, badgeSize * 0.72, c.logoStroke, c.logoCenter)}

  <line x1="${88 + panelShift}" y1="572" x2="${256 + panelShift}" y2="572" stroke="${c.divider}" stroke-width="${isBold ? 2.5 : 1.2}"/>
  <rect x="${266 + panelShift}" y="568" width="8" height="8" rx="${isSharp ? 0 : 1.5}" transform="rotate(45 ${centerX} 572)" fill="${c.ornament}"/>
  <line x1="${284 + panelShift}" y1="572" x2="${452 + panelShift}" y2="572" stroke="${c.divider}" stroke-width="${isBold ? 2.5 : 1.2}"/>

  <g transform="translate(${centerX - 96} 606)">
    ${rosetteMarkup(18, -7, 30, c.brandInk, isGlow ? c.secondary : c.brandInk)}
    <text x="41" y="2" font-family="${f.display}" font-size="${f.uppercase ? 21 : 27}" font-weight="${f.headingWeight}" letter-spacing="${f.uppercase ? '0.2' : '-1.1'}" fill="${c.brandInk}">${f.uppercase ? 'GATHERFRAME' : brandWordmark}</text>
  </g>

  <text x="${centerX}" y="638" text-anchor="middle" font-family="${f.sans}" font-size="13" fill="${c.muted}">${hint}</text>
</svg>
`;
}

export function qrFilenameSlug(title) {
  return String(title || 'event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'event';
}
