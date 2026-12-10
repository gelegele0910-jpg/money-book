// 產生記帳本的 App 圖示：node tools/make-icons.js
// 改圖示請改下面的 SVG，再重新執行。
//  icon-512.png / icon-192.png：一般圖示（圓角，四角透明）
//  icon-maskable-512.png：Android 自適應圖示（滿版背景，圖案在中間 6 成的安全範圍內）
//  apple-touch-icon.png（180）、favicon-32.png
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

// 圖案：藍底、白色帳本（有橫線）、右下一枚金幣；全部畫在 512 座標內，中心在 (256,256)
function art(scale) {
  // scale：圖案縮小比例（maskable 要縮小到安全範圍）
  const t = `translate(256 256) scale(${scale}) translate(-256 -256)`;
  return `<g transform="${t}">
    <rect x="128" y="104" width="232" height="290" rx="26" fill="#ffffff"/>
    <rect x="128" y="104" width="40" height="290" rx="20" fill="#cfe2fb"/>
    <rect x="148" y="104" width="20" height="290" fill="#cfe2fb"/>
    <rect x="198" y="164" width="128" height="16" rx="8" fill="#9dc8f7"/>
    <rect x="198" y="214" width="128" height="16" rx="8" fill="#9dc8f7"/>
    <rect x="198" y="264" width="84" height="16" rx="8" fill="#9dc8f7"/>
    <circle cx="352" cy="362" r="78" fill="#1757ac"/>
    <circle cx="352" cy="356" r="78" fill="#fbb315"/>
    <circle cx="352" cy="356" r="58" fill="none" stroke="#f59e0b" stroke-width="8"/>
    <text x="352" y="388" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="92" fill="#7c4a03">$</text>
  </g>`;
}
const svg = (round, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#338ced"/><stop offset="1" stop-color="#1b64be"/></linearGradient></defs>
  <rect width="512" height="512" rx="${round ? 112 : 0}" fill="url(#g)"/>${art(scale)}</svg>`;

const OUT = [
  ['icon-512.png', 512, true, 1],
  ['icon-192.png', 192, true, 1],
  ['icon-maskable-512.png', 512, false, 0.78],
  ['apple-touch-icon.png', 180, false, 0.92],
  ['favicon-32.png', 32, true, 1.08]
];

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [file, size, round, scale] of OUT) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg(round, scale).replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
    await p.screenshot({ path: path.join(ROOT, file), omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
    console.log('寫入 ' + file);
  }
  if (process.argv.includes('--preview')) {
    await p.setViewportSize({ width: 700, height: 260 });
    await p.setContent(`<body style="margin:0;padding:20px;background:#ddd;display:flex;gap:20px;align-items:center">
      <img src="data:image/svg+xml,${encodeURIComponent(svg(true, 1))}" width="200">
      <div style="width:200px;height:200px;border-radius:50%;overflow:hidden"><img src="data:image/svg+xml,${encodeURIComponent(svg(false, 0.78))}" width="200"></div>
      <img src="data:image/svg+xml,${encodeURIComponent(svg(true, 1.08))}" width="48"></body>`);
    await p.screenshot({ path: path.join(ROOT, 'tests/output/icons-preview.png') });
  }
  await b.close();
})();
