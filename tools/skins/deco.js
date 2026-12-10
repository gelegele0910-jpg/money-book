// 各主題不同的背景、卡片邊框、頂端與頁籤裝飾（CSS；圖案是 SVG data URI）
// 背景圖樣畫在 html 上，才會鋪滿整個畫面（內容不到一頁時也一樣）
const u = s => `url("data:image/svg+xml,${encodeURIComponent(s.replace(/\s+/g, ' ').trim())}")`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
// 波浪、扇貝、雲朵邊（橫向重複的小條）
const scallop = (c, w = 20, h = 10, up = false) => u(svg(w, h, up ? `<path d="M0 ${h} A${w / 2} ${h} 0 0 1 ${w} ${h}Z" fill="${c}"/>` : `<path d="M0 0 A${w / 2} ${h} 0 0 0 ${w} 0Z" fill="${c}"/>`));
const wave = (c, w = 40, h = 10) => u(svg(w, h, `<path d="M0 0 H${w} V${h * 0.45} C${w * 0.75} ${h} ${w * 0.75} 0 ${w / 2} ${h * 0.45} C${w / 4} ${h} ${w / 4} 0 0 ${h * 0.45}Z" fill="${c}"/>`));
const drip = (c, w = 90, h = 16) => u(svg(w, h, `<path d="M0 0 H${w} V5 C84 5 83 7 83 10 C83 14 77 14 77 10 C77 6 72 5 64 6 C56 7 55 8 55 12 C55 16 48 16 48 12 C48 7 44 5 36 6 C28 7 27 5 22 6 C18 7 18 9 18 13 C18 17 12 17 12 13 C12 7 8 5 0 5Z" fill="${c}"/>`));
const cloud = (c, w = 56, h = 14) => u(svg(w, h, `<path d="M0 0 H${w} V4 C${w} 10 46 13 40 9 C36 14 26 14 22 9 C18 13 8 13 6 8 C3 9 0 7 0 4Z" fill="${c}"/>`));
const awning = (a, b, w = 44, h = 16) => u(svg(w, h, `<rect width="${w / 2}" height="${h - 6}" fill="${a}"/><rect x="${w / 2}" width="${w / 2}" height="${h - 6}" fill="${b}"/>
  <path d="M0 ${h - 6} A${w / 4} 6 0 0 0 ${w / 2} ${h - 6}Z" fill="${a}"/><path d="M${w / 2} ${h - 6} A${w / 4} 6 0 0 0 ${w} ${h - 6}Z" fill="${b}"/>`));
const leaf = u(svg(26, 22, `<path d="M3 19 C3 9 10 3 23 3 C23 14 15 20 3 19Z" fill="#9bd77a"/><path d="M5 17 C10 12 14 9 20 6" stroke="#7cc35a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`));
const sparkle = (c, s = 1) => `<path transform="scale(${s})" d="M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9Z" fill="${c}"/>`;

// 背景磁磚
const T = {
  strawberry: u(svg(150, 150, `
    <g transform="translate(34 40) rotate(-14)"><path d="M0 -7 C8 -7 10 0 8 6 C6 11 2 14 0 15 C-2 14 -6 11 -8 6 C-10 0 -8 -7 0 -7Z" fill="#ffb8c9"/>
      <path d="M-6 -7 L-2 -10 L0 -12 L2 -10 L6 -7 L0 -5Z" fill="#9fdc93"/><g fill="#fff6c9"><circle cx="-3" cy="0" r="1"/><circle cx="3" cy="1" r="1"/><circle cx="0" cy="6" r="1"/><circle cx="-4" cy="8" r=".9"/><circle cx="4" cy="8" r=".9"/></g></g>
    <g transform="translate(110 108) rotate(16) scale(.8)"><path d="M0 -7 C8 -7 10 0 8 6 C6 11 2 14 0 15 C-2 14 -6 11 -8 6 C-10 0 -8 -7 0 -7Z" fill="#ffb8c9"/>
      <path d="M-6 -7 L-2 -10 L0 -12 L2 -10 L6 -7 L0 -5Z" fill="#9fdc93"/><g fill="#fff6c9"><circle cx="-3" cy="0" r="1"/><circle cx="3" cy="1" r="1"/><circle cx="0" cy="6" r="1"/></g></g>
    <path transform="translate(112 34) scale(.75)" d="M0 5 C-7 -1 -11 -6 -7 -10 C-4 -12 0 -9 0 -7 C0 -9 4 -12 7 -10 C11 -6 7 -1 0 5Z" fill="#ffc9d6"/>
    <path transform="translate(36 116) scale(.55)" d="M0 5 C-7 -1 -11 -6 -7 -10 C-4 -12 0 -9 0 -7 C0 -9 4 -12 7 -10 C11 -6 7 -1 0 5Z" fill="#ffc9d6"/>`)),
  mint: u(svg(130, 200, `<g fill="none" stroke="#a9e3d1" stroke-width="2">
    <circle cx="26" cy="160" r="12"/><circle cx="38" cy="112" r="7"/><circle cx="30" cy="76" r="4"/><circle cx="96" cy="60" r="15"/><circle cx="104" cy="16" r="6"/><circle cx="84" cy="150" r="5"/></g>
    <g fill="#fff" opacity=".9"><circle cx="21" cy="155" r="3"/><circle cx="35" cy="109" r="1.8"/><circle cx="90" cy="54" r="4"/><circle cx="102" cy="14" r="1.5"/></g>`)),
  pudding: u(svg(120, 120, `
    <g transform="translate(30 32)"><path d="M-9 -4 H9 L12 9 H-12Z" fill="#f6e4c4"/><path d="M-9 -4 C-9 -9 9 -9 9 -4 L8 0 C5 2 3 -1 1 1 C-1 3 -4 0 -6 1 C-8 2 -9 0 -9 -4Z" fill="#e8c49a"/>
      <ellipse cx="0" cy="10" rx="15" ry="2.5" fill="#efd9bb"/><circle cx="0" cy="-9" r="2.6" fill="#ffc2cc"/></g>
    <path transform="translate(92 88) scale(.7)" d="M0 5 C-7 -1 -11 -6 -7 -10 C-4 -12 0 -9 0 -7 C0 -9 4 -12 7 -10 C11 -6 7 -1 0 5Z" fill="#f3d6b4"/>
    <circle cx="92" cy="30" r="2.5" fill="#efdcc0"/><circle cx="30" cy="92" r="2" fill="#efdcc0"/>`)),
  lavender: u(svg(170, 170, `
    <path transform="translate(40 120)" d="M-22 8 a10 10 0 0 1 6 -15 a14 14 0 0 1 26 1 a10 10 0 0 1 10 14z" fill="#fff" opacity=".85"/>
    <path transform="translate(130 46) scale(.7)" d="M-22 8 a10 10 0 0 1 6 -15 a14 14 0 0 1 26 1 a10 10 0 0 1 10 14z" fill="#fff" opacity=".85"/>
    <g transform="translate(46 34)">${sparkle('#d8c8ff')}</g><g transform="translate(132 132)">${sparkle('#ffc4e1', .7)}</g>
    <g transform="translate(96 92)">${sparkle('#d8c8ff', .45)}</g><circle cx="150" cy="96" r="2" fill="#d8c8ff"/><circle cx="16" cy="70" r="1.8" fill="#ffc4e1"/>`)),
  lemon: u(svg(140, 140, `
    <g transform="translate(34 36)"><circle r="14" fill="#fff0a8"/><circle r="11" fill="#fffbe0"/>
      ${[0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3; return `<line x1="0" y1="0" x2="${(11 * Math.cos(a)).toFixed(1)}" y2="${(11 * Math.sin(a)).toFixed(1)}" stroke="#fff0a8" stroke-width="2"/>`; }).join('')}</g>
    <g transform="translate(104 100) rotate(-25)"><path d="M-15 0 C-12 -9 -5 -10 0 -10 S12 -9 15 0 C12 9 5 10 0 10 S-12 9 -15 0Z" fill="#fff0a8"/>
      <path d="M4 -10 c2 -5 8 -6 11 -4 c-2 4 -7 5 -11 4z" fill="#d6efc4"/><ellipse cx="-5" cy="-4" rx="4" ry="2" fill="#fff" opacity=".6"/></g>`)),
  starry: u(svg(160, 160, `
    <path transform="translate(30 32)" d="M0 -8 L2.2 -2.4 L8 -2.4 L3.4 1.4 L5 7.6 L0 4.2 L-5 7.6 L-3.4 1.4 L-8 -2.4 L-2.2 -2.4Z" fill="#fff3a6" opacity=".85"/>
    <path transform="translate(118 104)" d="M5 -10 A11 11 0 1 0 5 10 A8.5 8.5 0 1 1 5 -10Z" fill="#ffe9a6" opacity=".6"/>
    <g transform="translate(110 30)">${sparkle('#c9c2ff', .5)}</g><g transform="translate(46 120)">${sparkle('#ffb8d9', .45)}</g>
    <g fill="#fff"><circle cx="80" cy="70" r="1.2" opacity=".8"/><circle cx="148" cy="62" r="1" opacity=".6"/><circle cx="14" cy="86" r="1.3" opacity=".7"/><circle cx="76" cy="146" r="1" opacity=".6"/><circle cx="140" cy="150" r="1.4" opacity=".7"/></g>`))
};

const css = `html.cute .card{ position:relative; }
html.cute #top{ position:sticky; }
html.cute #top::after, html.cute #tabs::before, html.cute .card::before, html.cute .card::after, html.cute .list::before{ content:""; position:absolute; pointer-events:none; }

/* 1 草莓牛奶：白色圓點＋小草莓、卡片有縫線、頂端蕾絲邊 */
html[data-skin="strawberry"]{ background-image:${T.strawberry}, radial-gradient(#ffe0e8 22%, transparent 23%), radial-gradient(#ffe0e8 22%, transparent 23%);
  background-size:150px 150px, 26px 26px, 26px 26px; background-position:0 0, 0 0, 13px 13px; }
html[data-skin="strawberry"] .card, html[data-skin="strawberry"] .list{ outline:2px dashed #ffc2d1; outline-offset:-7px; }
html[data-skin="strawberry"] #top::after{ left:0; right:0; bottom:-11px; height:12px; background:${scallop('#ffe3ea', 22, 12)} repeat-x; }
html[data-skin="strawberry"] #top{ background:#ffe3ea; }
html[data-skin="strawberry"] #tabs::before{ left:0; right:0; top:-12px; height:12px; background:${scallop('#ffffff', 22, 12, true)} repeat-x; }
html[data-skin="strawberry"] #tabs{ border-top:0; border-radius:0; box-shadow:0 -2px 0 #ffd6e0; }

/* 2 薄荷蘇打：往上漸層的汽水＋泡泡、玻璃感卡片、波浪頂端 */
html[data-skin="mint"]{ background-image:${T.mint}, linear-gradient(180deg, #effcf7 0%, #d2f3ec 60%, #c6eef6 100%); background-size:130px 200px, 100% 100%; background-attachment:scroll, fixed; }
html[data-skin="mint"] .card, html[data-skin="mint"] .list{ background:rgba(255,255,255,.82); border:2px solid #fff; box-shadow:0 0 0 2px #bfe9db, 0 5px 0 2px #bfe9db; }
html[data-skin="mint"] .card::after{ right:12px; top:10px; width:18px; height:18px; background:${u(svg(18, 18, `<circle cx="7" cy="11" r="5.5" fill="none" stroke="#9fe0cc" stroke-width="1.6"/><circle cx="14" cy="4" r="2.6" fill="none" stroke="#9fe0cc" stroke-width="1.4"/><circle cx="5.5" cy="9" r="1.4" fill="#fff"/>`))} no-repeat; }
html[data-skin="mint"] #top{ background:#d7f5ea; }
html[data-skin="mint"] #top::after{ left:0; right:0; bottom:-10px; height:10px; background:${wave('#d7f5ea', 40, 10)} repeat-x; }
html[data-skin="mint"] #tabs{ border-top:0; background:#fff; }
html[data-skin="mint"] #tabs::before{ left:0; right:0; top:-10px; height:10px; background:${wave('#ffffff', 40, 10)} repeat-x; transform:scaleY(-1); }

/* 3 奶茶布丁：淡淡的野餐格紋＋小布丁、卡片頂端淋焦糖 */
html[data-skin="pudding"]{ background-image:${T.pudding}, linear-gradient(90deg, rgba(232,203,160,.2) 50%, transparent 50%), linear-gradient(rgba(232,203,160,.2) 50%, transparent 50%);
  background-size:120px 120px, 40px 40px, 40px 40px; }
html[data-skin="pudding"] .card, html[data-skin="pudding"] .list{ padding-top:22px; border:0; box-shadow:0 5px 0 #ecd6b6; }
html[data-skin="pudding"] .list{ padding-top:12px; background:var(--card); }
html[data-skin="pudding"] .card::before, html[data-skin="pudding"] .list::before{ left:0; right:0; top:0; height:16px; border-radius:var(--r) var(--r) 0 0; background:${drip('#d9a066')} repeat-x; }
html[data-skin="pudding"] .list{ position:relative; }
html[data-skin="pudding"] #top{ background:#fbf3e6; border-bottom:3px dotted #e6c9a0; }
html[data-skin="pudding"] #tabs{ border-top:3px dotted #e6c9a0; }

/* 4 薰衣草：粉紫漸層天空＋雲朵與星光、點點邊框、角落小星星 */
html[data-skin="lavender"]{ background-image:${T.lavender}, linear-gradient(170deg, #f1ecff 0%, #f7eefe 55%, #ffeef7 100%); background-size:170px 170px, 100% 100%; background-attachment:scroll, fixed; }
html[data-skin="lavender"] .card, html[data-skin="lavender"] .list{ border:2.5px dotted #c9b6ff; box-shadow:0 4px 14px rgba(139,108,240,.12); }
html[data-skin="lavender"] .card::after{ right:-6px; top:-8px; width:24px; height:24px; background:${u(svg(24, 24, `<g transform="translate(12 12)">${sparkle('#ffc4e1', 1.25)}</g>`))} no-repeat; }
html[data-skin="lavender"] #top{ background:#e9e1ff; }
html[data-skin="lavender"] #top::after{ left:0; right:0; bottom:-13px; height:14px; background:${cloud('#e9e1ff')} repeat-x; }

/* 5 檸檬汽水：斜條紋＋檸檬片、頂端條紋遮陽篷、卡片角落葉子 */
html[data-skin="lemon"]{ background-image:${T.lemon}, repeating-linear-gradient(135deg, #fffbe0 0 22px, #fff6c8 22px 44px); background-size:140px 140px, auto; }
html[data-skin="lemon"] #top{ background:#fffbe0; padding-top:calc(26px + env(safe-area-inset-top)); }
html[data-skin="lemon"] #top::after{ left:0; right:0; top:env(safe-area-inset-top); height:16px; background:${awning('#ffd84d', '#ffffff')} repeat-x; filter:drop-shadow(0 2px 0 rgba(224,168,0,.35)); }
html[data-skin="lemon"] .card, html[data-skin="lemon"] .list{ border:2px solid #f5e39a; box-shadow:0 4px 0 #f5e39a; }
html[data-skin="lemon"] .card::after{ left:-6px; top:-9px; width:26px; height:22px; background:${leaf} no-repeat; transform:rotate(-12deg); }
html[data-skin="lemon"] #tabs{ border-top:0; box-shadow:0 -3px 0 #ffd84d; }

/* 6 星星夜：深藍到紫的夜空＋星星月亮、發光的卡片、角落閃光 */
html[data-skin="starry"]{ background-image:${T.starry}, radial-gradient(1.2px 1.2px at 20px 30px, #fff 50%, transparent 51%), linear-gradient(180deg, #17163a 0%, #241f55 60%, #33245e 100%);
  background-size:160px 160px, 53px 47px, 100% 100%; background-attachment:scroll, scroll, fixed; }
html[data-skin="starry"] .card, html[data-skin="starry"] .list{ background:rgba(40,39,80,.88); border:1.5px solid rgba(201,194,255,.35); box-shadow:0 0 0 1px rgba(255,158,199,.12), 0 0 22px rgba(140,120,255,.22); }
html[data-skin="starry"] .card::after{ right:10px; top:8px; width:16px; height:16px; background:${u(svg(16, 16, `<g transform="translate(8 8)">${sparkle('#fff3a6', .8)}</g>`))} no-repeat; opacity:.9; }
html[data-skin="starry"] #top{ background:#17163a; }
html[data-skin="starry"] #tabs{ background:#22204a; border-top:1.5px solid rgba(201,194,255,.35); box-shadow:0 -6px 20px rgba(140,120,255,.18); }
`;
module.exports = { css };
