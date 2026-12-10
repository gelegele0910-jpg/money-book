// 產生可愛風外觀的頁籤圖示與背景圖樣，寫進 index.html 標記之間：node tools/make-skins.js
// 圖示原稿在 tools/skins/：icons.js（各主題）、lemon.js（檸檬）、hand.js（手繪筆觸）、patterns.js（背景）。
// 改圖請改原稿再重新執行，不要直接改 index.html 裡產生的那一段。
const fs = require('fs'), path = require('path');
const { ICONS } = require('./skins/icons');
const { PATTERNS } = require('./skins/patterns');
const { handDrawn } = require('./skins/hand');

const HAND = 3.4;                    // 手繪筆觸強度（使用者選的「中等」）
const ORDER = ['strawberry', 'mint', 'pudding', 'lavender', 'lemon', 'starry'];
const TABS = ['list', 'report', 'budget', 'accounts', 'settings'];

// 每個圖示裡的 id（clipPath、濾鏡）加上前綴，同一頁出現兩次也不會撞名
function uniq(svg, pre) {
  const ids = [...svg.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  for (const id of ids) svg = svg.split(`id="${id}"`).join(`id="${pre}${id}"`).split(`url(#${id})`).join(`url(#${pre}${id})`);
  return svg.replace(/\s*\n\s*/g, ' ').replace(/>\s+</g, '><');
}

function build() {
const tabs = {}, pick = {};
ORDER.forEach((t, ti) => {
  tabs[t] = {};
  TABS.forEach((k, ki) => {
    const seed = ti * 10 + ki + 1;
    tabs[t][k] = uniq(handDrawn(ICONS[t][k], seed, HAND), `t${t[0]}${ki}`);
  });
  pick[t] = uniq(handDrawn(ICONS[t].list, ti * 10 + 7, HAND), `p${t[0]}`);
});
return { tabs, pick, pat: Object.fromEntries(ORDER.map(t => [t, PATTERNS[t]])) };
}
module.exports = { build, ORDER, TABS };
if (require.main === module) {
const { tabs, pick } = build();

const file = path.join(__dirname, '..', 'index.html');
let html = fs.readFileSync(file, 'utf8');
function put(begin, end, body) {
  const a = html.indexOf(begin), b = html.indexOf(end);
  if (a < 0 || b < a) throw new Error('index.html 找不到標記 ' + begin);
  html = html.slice(0, a + begin.length) + '\n' + body + '\n' + html.slice(b);
}
put('/* SKIN-PAT-BEGIN */', '/* SKIN-PAT-END */',
  ORDER.map(t => `html[data-skin="${t}"]{ --pat:${PATTERNS[t]}; }`).join('\n'));
put('/* SKIN-ART-BEGIN */', '/* SKIN-ART-END */',
  `const SKIN_TABS = ${JSON.stringify(tabs)};\nconst SKIN_PICK = ${JSON.stringify(pick)};`);
fs.writeFileSync(file, html);
console.log('已更新 index.html：', ORDER.length, '款 ×', TABS.length, '個圖示');
}
