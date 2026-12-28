import QRCode from 'qrcode';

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

function finderMarkup(x, y, cell) {
  const outer = 6 * cell;
  const inner = 3 * cell;
  return `<rect x="${(x + cell / 2).toFixed(2)}" y="${(y + cell / 2).toFixed(2)}" `
    + `width="${outer.toFixed(2)}" height="${outer.toFixed(2)}" rx="${(cell * 1.45).toFixed(2)}" `
    + `fill="#fffdf9" stroke="#662034" stroke-width="${cell.toFixed(2)}"/>`
    + `<rect x="${(x + 2 * cell).toFixed(2)}" y="${(y + 2 * cell).toFixed(2)}" `
    + `width="${inner.toFixed(2)}" height="${inner.toFixed(2)}" rx="${(cell * 0.7).toFixed(2)}" `
    + 'fill="#842a43"/>';
}

export function renderEventQrSvg({ url, title, hasPin = false }) {
  const qr = QRCode.create(String(url), { errorCorrectionLevel: 'H' });
  const size = qr.modules.size;
  const data = qr.modules.data;

  const width = 540;
  const height = 680;
  const panelSize = 420;
  const panelX = (width - panelSize) / 2;
  const panelY = 114;
  const quiet = 28;
  const qrSize = panelSize - quiet * 2;
  const qrX = panelX + quiet;
  const qrY = panelY + quiet;
  const cell = qrSize / size;

  const center = size / 2;
  const logoRadius = size * 0.115;

  const isFinder = (r, c) =>
    (r < 7 && c < 7)
    || (r < 7 && c >= size - 7)
    || (r >= size - 7 && c < 7);

  const isLogoZone = (r, c) =>
    Math.abs(r + 0.5 - center) < logoRadius && Math.abs(c + 0.5 - center) < logoRadius;

  const dotSize = cell * 0.9;
  const dotOffset = (cell - dotSize) / 2;
  const dotRadius = cell * 0.28;
  const modules = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!data[r * size + c]) continue;
      if (isFinder(r, c) || isLogoZone(r, c)) continue;
      const x = qrX + c * cell + dotOffset;
      const y = qrY + r * cell + dotOffset;
      modules.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" `
        + `width="${dotSize.toFixed(2)}" height="${dotSize.toFixed(2)}" `
        + `rx="${dotRadius.toFixed(2)}"/>`,
      );
    }
  }

  const badgeSize = logoRadius * 2 * cell;
  const badgeX = width / 2 - badgeSize / 2;
  const badgeY = qrY + qrSize / 2 - badgeSize / 2;
  const safeTitle = escapeXml(truncateTitle(title));
  const hint = hasPin
    ? 'PIN required · ask your hosts'
    : 'Point your phone camera to open';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Guest invitation QR code for ${safeTitle}">
  <defs>
    <linearGradient id="gf-wine" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#842a43"/>
      <stop offset="100%" stop-color="#662034"/>
    </linearGradient>
    <linearGradient id="gf-card" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#fffdf9"/>
      <stop offset="42%" stop-color="#fbf6ee"/>
      <stop offset="100%" stop-color="#f6ece4"/>
    </linearGradient>
  </defs>

  <rect x="0" y="0" width="${width}" height="${height}" rx="32" fill="url(#gf-card)"/>
  <rect x="2" y="2" width="${width - 4}" height="${height - 4}" rx="30" fill="none" stroke="#e7d8ce" stroke-width="2"/>
  <rect x="14" y="14" width="${width - 28}" height="${height - 28}" rx="22" fill="none" stroke="#b48358" stroke-opacity="0.42" stroke-width="1.25"/>

  <g fill="#a66d39" opacity="0.82">
    <path transform="translate(46 42) scale(0.19)" d="M52 3Q55 42 82 44Q55 47 52 85Q49 47 22 44Q49 42 52 3Z"/>
    <path transform="translate(476 42) scale(0.19)" d="M52 3Q55 42 82 44Q55 47 52 85Q49 47 22 44Q49 42 52 3Z"/>
  </g>

  <text x="${width / 2}" y="60" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="25" letter-spacing="-0.6" fill="#352027">${safeTitle}</text>
  <text x="${width / 2}" y="86" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="11.5" font-weight="600" letter-spacing="2.2" fill="#842a43">SCAN TO FIND YOUR PHOTOS</text>

  <rect x="${panelX}" y="${panelY}" width="${panelSize}" height="${panelSize}" rx="24" fill="#fffdf9" stroke="#e7d8ce" stroke-width="1.5"/>

  <g fill="url(#gf-wine)">
    ${modules.join('\n    ')}
  </g>

  ${finderMarkup(qrX, qrY, cell)}
  ${finderMarkup(qrX + (size - 7) * cell, qrY, cell)}
  ${finderMarkup(qrX, qrY + (size - 7) * cell, cell)}

  <rect x="${badgeX.toFixed(2)}" y="${badgeY.toFixed(2)}" width="${badgeSize.toFixed(2)}" height="${badgeSize.toFixed(2)}" rx="${(badgeSize * 0.28).toFixed(2)}" fill="#fffdf9" stroke="#e7d8ce" stroke-width="1.5"/>
  ${rosetteMarkup(width / 2, qrY + qrSize / 2, badgeSize * 0.72)}

  <line x1="88" y1="564" x2="256" y2="564" stroke="#e7d8ce" stroke-width="1.2"/>
  <rect x="266" y="560" width="8" height="8" rx="1.5" transform="rotate(45 270 564)" fill="#a66d39"/>
  <line x1="284" y1="564" x2="452" y2="564" stroke="#e7d8ce" stroke-width="1.2"/>

  <g transform="translate(${width / 2 - 96} 598)">
    ${rosetteMarkup(18, -7, 30, '#842a43', '#842a43')}
    <text x="41" y="2" font-family="Georgia, 'Times New Roman', serif" font-size="27" letter-spacing="-1.1" fill="#842a43">Gather<tspan font-style="italic">Frame</tspan></text>
  </g>

  <text x="${width / 2}" y="632" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="13" fill="#69545a">${hint}</text>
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
