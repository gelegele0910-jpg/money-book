// 六款主題的頁籤圖示（平面可愛風：無外框、粉彩色塊、黑眼睛白反光、粉紅腮紅）
const { LEMON_FLAT } = require('./lemon');
const P = n => +(+n).toFixed(2);
const EYE = '#4a3728', BLUSH = '#ffb3c1';
function face(x, y, s = 1, mood = 'smile') {
  const dx = 4.6 * s;
  const closed = d => [-1, 1].map(k => `<path d="M${P(x + k * dx - 1.9 * s)} ${P(y + (d > 0 ? -0.6 : 0.4) * s)} q${P(1.9 * s)} ${P(d * 2.2 * s)} ${P(3.8 * s)} 0" fill="none" stroke="${EYE}" stroke-width="${P(1.5 * s)}" stroke-linecap="round"/>`).join('');
  const eyes = mood === 'wink' ? closed(-1) : mood === 'sleepy' ? closed(1)
    : [-1, 1].map(k => `<ellipse cx="${P(x + k * dx)}" cy="${P(y)}" rx="${P(1.55 * s)}" ry="${P(1.9 * s)}" fill="${EYE}"/><circle cx="${P(x + k * dx + 0.55 * s)}" cy="${P(y - 0.7 * s)}" r="${P(0.62 * s)}" fill="#fff"/>`).join('');
  const mouth = mood === 'sleepy' ? `<ellipse cx="${P(x)}" cy="${P(y + 3.2 * s)}" rx="${P(1.1 * s)}" ry="${P(0.9 * s)}" fill="${EYE}"/>`
    : `<path d="M${P(x - 1.7 * s)} ${P(y + 2.6 * s)} q${P(1.7 * s)} ${P(1.8 * s)} ${P(3.4 * s)} 0" fill="none" stroke="${EYE}" stroke-width="${P(1.3 * s)}" stroke-linecap="round"/>`;
  return '<g class="fc">' + eyes + mouth + [-1, 1].map(k => `<ellipse cx="${P(x + k * (dx + 3.2 * s))}" cy="${P(y + 2.6 * s)}" rx="${P(2.3 * s)}" ry="${P(1.35 * s)}" fill="${BLUSH}" opacity=".9"/>`).join('') + '</g>';
}
const shine = (cx, cy, rx, ry, rot = -30, op = 0.6) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity="${op}"/>`;
const pt = (cx, cy, r, a) => `${P(cx + r * Math.cos(a))} ${P(cy + r * Math.sin(a))}`;
const wedges = (cx, cy, r, n, rot, fill) => Array.from({ length: n }, (_, i) => {
  const a = rot + i * 2 * Math.PI / n, b = a + 2 * Math.PI / n, g = 0.14;
  return `<path d="M${pt(cx, cy, 2, a + g)} L${pt(cx, cy, r, a + g / 3)} A${r} ${r} 0 0 1 ${pt(cx, cy, r, b - g / 3)} L${pt(cx, cy, 2, b - g)}Z" fill="${fill}"/>`;
}).join('');
const gearD = (cx, cy, r1, r2, n) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, r = i % 2 ? r2 : r1, w = Math.PI / n / 2.3; d += `${i ? 'L' : 'M'}${pt(cx, cy, r, a - w)} L${pt(cx, cy, r, a + w)} `; } return d + 'Z'; };
const svg = s => `<svg viewBox="0 0 48 48">${s}</svg>`;

/** 抱著的小筆記本（右下）；cover 封面色、hand 小手色 */
const notebook = (cover, hand) => `<rect x="26.5" y="24.5" width="16.5" height="19.5" rx="3" fill="${cover}"/><rect x="29" y="26.2" width="12.6" height="16.2" rx="1.8" fill="#fff"/>
  <path d="M31.8 31h7M31.8 35h7M31.8 39h4.5" stroke="${cover}" stroke-opacity=".55" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="27" cy="34.5" r="2.8" fill="${hand}"/><circle cx="42.5" cy="34.5" r="2.8" fill="${hand}"/>`;

/** 圓餅：把圓形圖案切出一塊（-90°～-30°）往外拉；design 以 (24,24) 為中心、半徑 19 */
function pie(id, design, under = '', fy = 28.5, fx = 21.5) {
  const cx = 24, cy = 24, R = 20.5, a0 = -Math.PI / 2, a1 = -Math.PI / 6;
  const mid = (a0 + a1) / 2, dx = P(4.6 * Math.cos(mid)), dy = P(4.6 * Math.sin(mid));
  return svg(`<defs><clipPath id="${id}m"><path d="M${cx} ${cy} L${pt(cx, cy, R, a1)} A${R} ${R} 0 1 1 ${pt(cx, cy, R, a0)}Z"/></clipPath>
    <clipPath id="${id}w"><path d="M${cx} ${cy} L${pt(cx, cy, R, a0)} A${R} ${R} 0 0 1 ${pt(cx, cy, R, a1)}Z"/></clipPath></defs>
    ${under}<g transform="translate(-1.5 1.5)"><g clip-path="url(#${id}m)">${design}</g></g>
    <g transform="translate(${P(-1.5 + dx)} ${P(1.5 + dy)})"><g clip-path="url(#${id}w)">${design}</g></g>${face(fx, fy, 0.9)}`);
}
/** 小豬撲滿：c={body,deep,ear,snout,nose}；top＝頭頂裝飾（畫在身體後面）、over＝身上的花紋 */
function piggy(c, top = '', over = '', coin = true) {
  return svg(`${coin ? `<circle cx="24" cy="7.6" r="5.4" fill="#ffc83d"/><circle cx="24" cy="7.6" r="3.6" fill="#ffe08a"/><path d="M22 6.2 q.9 -1.2 2.3 -1.4" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/>` : ''}
    ${top}
    <path d="M10.5 16.5 Q8.5 10 10 8.5 Q12.5 8.5 17 13Z" fill="${c.deep}"/><path d="M37.5 16.5 Q39.5 10 38 8.5 Q35.5 8.5 31 13Z" fill="${c.deep}"/>
    <path d="M11.7 14 Q10.8 11 11.5 10.3 Q12.9 10.6 14.7 12.6Z" fill="${c.ear}"/><path d="M36.3 14 Q37.2 11 36.5 10.3 Q35.1 10.6 33.3 12.6Z" fill="${c.ear}"/>
    <rect x="12" y="38" width="5" height="7" rx="2.5" fill="${c.deep}"/><rect x="31" y="38" width="5" height="7" rx="2.5" fill="${c.deep}"/>
    <ellipse cx="24" cy="27.5" rx="19.5" ry="14.5" fill="${c.body}"/>
    <path d="M5.5 31 C9 38 16 42 24 42 C33 42 40 38 43 31 C38 36 31 38 24 38 C16 38 10 35.5 5.5 31Z" fill="${c.deep}" opacity=".6"/>
    ${shine(14, 19, 6, 3, -24, 0.55)}${over}
    ${coin ? `<rect x="19.6" y="13.9" width="8.8" height="2.4" rx="1.2" fill="${c.deep}"/>` : ''}
    ${face(18.5, 26, 0.9)}<ellipse cx="32.5" cy="30.5" rx="4.6" ry="3.4" fill="${c.snout}"/><ellipse cx="31" cy="30.5" rx=".95" ry="1.2" fill="${c.nose}"/><ellipse cx="34" cy="30.5" rx=".95" ry="1.2" fill="${c.nose}"/>`);
}
/** 齒輪：c={gear,inner}；deco＝中間的花樣 */
const gearIcon = (c, deco = '', mood = 'wink', extra = '') => svg(`<path d="${gearD(24, 24, 21.5, 17.3, 8)}" fill="${c.gear}"/><circle cx="24" cy="24" r="14.2" fill="${c.inner}"/>${deco}
  ${shine(15.5, 12.5, 4, 1.8, -38, 0.6)}${face(24, 23.5, 0.78, mood)}${extra}`);
const sparkle = (x, y, s, f) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -5 Q.8 -.8 5 0 Q.8 .8 0 5 Q-.8 .8 -5 0 Q-.8 -.8 0 -5Z" fill="${f}"/>`;
const star5 = (x, y, r, f, rot = 0) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + rot, rr = i % 2 ? r * 0.5 : r; d += `${i ? 'L' : 'M'}${pt(x, y, rr, a)} `; } return `<path d="${d}Z" fill="${f}" stroke="${f}" stroke-width="${P(r * 0.28)}" stroke-linejoin="round"/>`; };

/* ---------- 草莓牛奶 ---------- */
const SB = { red: '#ff8fa3', deep: '#f2708a', seed: '#fff3b0', leaf: '#8fd18a', leaf2: '#6fbf6a', milk: '#ffc9d6', cream: '#fff6f8' };
const berry = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -4.5 C5 -4.5 6 0 4.5 4 C3 7 1 8.5 0 9 C-1 8.5 -3 7 -4.5 4 C-6 0 -5 -4.5 0 -4.5Z" fill="${SB.red}"/><path d="M-3.5 -4.5 L0 -7 L3.5 -4.5 L0 -3Z" fill="${SB.leaf}"/></g>`;
const STRAWBERRY = {
  list: svg(`<path d="M24 13 C36 11 44 17 43 26 C42 34 33 41 24 44 C15 41 6 34 5 26 C4 17 12 11 24 13Z" fill="${SB.red}"/>
    <path d="M7 31 C11 38 17 42 24 44 C31 41 38 36 41 30 C35 35 29 37 24 37 C17 37 11 35 7 31Z" fill="${SB.deep}" opacity=".6"/>
    ${shine(14, 19, 5.5, 2.6, -28)}
    <g fill="${SB.seed}"><ellipse cx="10" cy="26" rx=".9" ry="1.3"/><ellipse cx="13" cy="33" rx=".9" ry="1.3"/><ellipse cx="20" cy="38" rx=".9" ry="1.3"/><ellipse cx="22" cy="18" rx=".9" ry="1.3"/><ellipse cx="29" cy="17" rx=".9" ry="1.3"/></g>
    <path d="M24 15 L14 9 L19 15 L13 17 L24 17 L35 17 L29 15 L34 9Z" fill="${SB.leaf}"/><path d="M23 15 Q22 8 25 4" stroke="${SB.leaf2}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    ${face(17, 25.5, 0.95)}${notebook('#9fd3a0', SB.deep)}`),
  report: pie('sbp', `<circle cx="24" cy="24" r="19" fill="${SB.milk}"/><circle cx="24" cy="24" r="15.5" fill="${SB.cream}"/>
    ${[0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3 - Math.PI / 2; return berry(P(24 + 11.5 * Math.cos(a)), P(23 + 11.5 * Math.sin(a)), 0.55); }).join('')}
    <circle cx="24" cy="24" r="19" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="1 3.2" opacity=".9"/>`),
  budget: piggy({ body: SB.red, deep: SB.deep, ear: '#ffd1dc', snout: '#ffc2cc', nose: '#e0607a' },
    '', `<g fill="${SB.seed}"><ellipse cx="9" cy="27" rx=".9" ry="1.3"/><ellipse cx="13" cy="35" rx=".9" ry="1.3"/><ellipse cx="36" cy="22" rx=".9" ry="1.3"/><ellipse cx="40" cy="30" rx=".9" ry="1.3"/><ellipse cx="25" cy="36" rx=".9" ry="1.3"/></g>
    <path d="M24 13.6 L17 10.5 L20 14.5 L28 14.5 L31 10.5Z" fill="${SB.leaf}"/>`),
  accounts: svg(`<ellipse cx="24" cy="45.3" rx="12" ry="2" fill="#f6d5dd"/>
    <rect x="17.5" y="3" width="13" height="6" rx="2.2" fill="${SB.deep}"/><path d="M18.5 9 H29.5 V13 Q37 16 37 24 V40 Q37 44.5 32.5 44.5 H15.5 Q11 44.5 11 40 V24 Q11 16 18.5 13Z" fill="#fbe9ee"/>
    <path d="M11.6 22 H36.4 Q37 23 37 24 V40 Q37 44.5 32.5 44.5 H15.5 Q11 44.5 11 40 V24 Q11 23 11.6 22Z" fill="${SB.milk}"/>
    <rect x="13" y="16" width="2.4" height="24" rx="1.2" fill="#fff" opacity=".7"/>
    <ellipse cx="24" cy="31" rx="9" ry="7.5" fill="#fff"/>${berry(24, 27.5, 0.6)}
    ${face(24, 33.2, 0.72)}`),
  settings: gearIcon({ gear: SB.red, inner: SB.cream }, `${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4; return `<ellipse cx="${P(24 + 11 * Math.cos(a))}" cy="${P(24 + 11 * Math.sin(a))}" rx=".9" ry="1.3" fill="${SB.deep}" opacity=".55"/>`; }).join('')}`)
};

/* ---------- 薄荷蘇打 ---------- */
const MT = { leaf: '#7fd8b8', deep: '#5cc4a0', vein: '#4fb08f', soda: '#c9f4e6', glass: '#bfe9f5', pale: '#e4faf2' };
const MINT = {
  list: svg(`<path d="M24 4 C38 8 44 20 40 32 C37 40 30 44 24 44 C18 44 11 40 8 32 C4 20 10 8 24 4Z" fill="${MT.leaf}"/>
    <path d="M8 32 C11 40 18 44 24 44 C30 44 37 40 40 32 C34 38 29 39.5 24 39.5 C18 39.5 13 37 8 32Z" fill="${MT.deep}" opacity=".6"/>
    <path d="M24 6 V42" stroke="${MT.vein}" stroke-width="1.6" opacity=".55"/><path d="M24 15 L16 11 M24 15 L32 11" stroke="${MT.vein}" stroke-width="1.4" opacity=".5" stroke-linecap="round"/>
    ${shine(15, 16, 5, 2.4, -50)}${face(17.5, 25.5, 0.95)}${notebook('#8fc1f2', MT.deep)}`),
  report: pie('mtp', `<circle cx="24" cy="24" r="19" fill="${MT.deep}"/><circle cx="24" cy="24" r="16.8" fill="${MT.leaf}"/>
    ${Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3 - Math.PI / 2 + 0.3, w = 0.2;
      return `<path d="M24 24 L${pt(24, 24, 16.8, a - w)} A16.8 16.8 0 0 1 ${pt(24, 24, 16.8, a + w)}Z" fill="#fff"/>`; }).join('')}
    <circle cx="24" cy="24" r="5.5" fill="#fff"/>${shine(15, 13, 4.5, 2, -38, 0.7)}`),
  budget: piggy({ body: MT.leaf, deep: MT.deep, ear: '#d5f5ea', snout: '#ffc2cc', nose: '#e58a9a' }, '',
    `<circle cx="38" cy="20" r="2.2" fill="#fff" opacity=".6"/><circle cx="41" cy="25" r="1.3" fill="#fff" opacity=".6"/><path d="M33 12 C35 7 40 6 43 8 C41 12 37 13 33 12Z" fill="${MT.deep}"/>`),
  accounts: svg(`<ellipse cx="24" cy="45.3" rx="11" ry="2" fill="#d3efe6"/>
    <rect x="19" y="2.5" width="10" height="4" rx="1.5" fill="${MT.deep}"/><path d="M20 6.5 H28 V12 Q36 16 36 24 V40 Q36 44.5 31.5 44.5 H16.5 Q12 44.5 12 40 V24 Q12 16 20 12Z" fill="${MT.glass}"/>
    <path d="M13 20 H35 Q36 22 36 24 V40 Q36 44.5 31.5 44.5 H16.5 Q12 44.5 12 40 V24 Q12 22 13 20Z" fill="${MT.soda}"/>
    <rect x="14" y="16" width="2.4" height="24" rx="1.2" fill="#fff" opacity=".75"/>
    <circle cx="31" cy="25" r="1.6" fill="#fff"/><circle cx="29" cy="39" r="1.3" fill="#fff"/><circle cx="18" cy="38" r="1.8" fill="#fff"/><circle cx="24" cy="10" r="1" fill="#fff"/>
    ${face(24, 30.5, 0.85)}`),
  settings: gearIcon({ gear: MT.leaf, inner: MT.pale }, `<circle cx="24" cy="24" r="14.2" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="2 3.5" opacity=".8"/>`, 'wink',
    `<path d="M30 6 C33 1 39 1 42 3 C40 8 35 9 30 6Z" fill="${MT.deep}"/>`)
};

/* ---------- 奶茶布丁 ---------- */
const PD = { custard: '#ffd98a', deep: '#f5c15c', caramel: '#c98a4b', caramel2: '#a86c34', plate: '#f3e6d3', tea: '#e7c49b', boba: '#6b4a36', cookie: '#e8b878' };
const PUDDING = {
  list: svg(`<ellipse cx="22" cy="42" rx="19" ry="4" fill="${PD.plate}"/>
    <path d="M12 14 H32 Q33.5 14 34 16 L38.5 38 Q39 41 36 41 H8 Q5 41 5.5 38 L10 16 Q10.5 14 12 14Z" fill="${PD.custard}"/>
    <path d="M6 33 Q22 37 38 33 L38.5 38 Q39 41 36 41 H8 Q5 41 5.5 38Z" fill="${PD.deep}" opacity=".65"/>
    <path d="M12 14 H32 Q33.5 14 34 16 L34.8 20 Q33 23 31.5 20 Q30 24 27.5 20.5 Q25 24.5 22 20.5 Q19 24 16.5 20.5 Q14.5 23.5 12.5 20.5 Q11 23 9.5 20 L10 16 Q10.5 14 12 14Z" fill="${PD.caramel}"/>
    ${shine(15, 16.5, 3.5, 1.3, -10)}<circle cx="22" cy="10" r="3.2" fill="#ff7a8a"/><path d="M22 7 Q24 3 27 2" stroke="#7cc35a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    ${face(17.5, 28, 0.95)}${notebook('#8fc1f2', PD.deep)}`),
  report: pie('pdp', `<circle cx="24" cy="24" r="19" fill="${PD.custard}"/><circle cx="24" cy="24" r="19" fill="none" stroke="${PD.deep}" stroke-width="3"/>
    <path d="M24 9 C33 9 39 15 39 23 C39 25 37 25 36 27 C35 29 33 27 31 30 C29 33 27 31 24 33 C21 31 19 33 17 30 C15 27 13 29 12 27 C11 25 9 25 9 23 C9 15 15 9 24 9Z" fill="${PD.caramel}"/>`, '', 30),
  budget: piggy({ body: PD.custard, deep: PD.deep, ear: '#ffe9c2', snout: '#ffc2cc', nose: '#e58a9a' },
    '', `<path d="M8 22 C10 15 17 13 24 13 C31 13 38 15 40 22 C37 20 36 23 33 21 C31 24 28 21 26 23.5 C24 21 21 24 19 21.5 C17 24 14 21 12 23.5 C10.5 21 9.5 23 8 22Z" fill="${PD.caramel}"/>`),
  accounts: svg(`<ellipse cx="24" cy="45.3" rx="11" ry="2" fill="${PD.plate}"/>
    <path d="M27 1.5 L25 14" stroke="#c58cff" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M10 11 Q24 3 38 11 Z" fill="#fff"/><rect x="9" y="10.5" width="30" height="4" rx="2" fill="#f5efe6"/>
    <path d="M11 14.5 H37 L34.2 42.3 Q34 44.5 31.6 44.5 H16.4 Q14 44.5 13.8 42.3Z" fill="#fffaf3"/>
    <path d="M11.7 20 H36.3 L34.2 42.3 Q34 44.5 31.6 44.5 H16.4 Q14 44.5 13.8 42.3Z" fill="${PD.tea}"/>
    <g fill="${PD.boba}"><circle cx="17.5" cy="40.5" r="2"/><circle cx="22" cy="41.5" r="2"/><circle cx="26.5" cy="40.8" r="2"/><circle cx="31" cy="41.3" r="2"/><circle cx="19.5" cy="37" r="2"/><circle cx="29" cy="37.4" r="2"/></g>
    <g fill="#fff" opacity=".5"><circle cx="17" cy="39.8" r=".6"/><circle cx="21.4" cy="40.8" r=".6"/><circle cx="26" cy="40.1" r=".6"/><circle cx="30.4" cy="40.6" r=".6"/></g>
    <rect x="13.5" y="16" width="2.2" height="20" rx="1.1" fill="#fff" opacity=".6"/>
    ${face(24, 27, 0.85)}`),
  settings: gearIcon({ gear: PD.cookie, inner: '#f6d7a7' }, `<g fill="${PD.boba}"><circle cx="16" cy="20" r="1.6"/><circle cx="32" cy="18" r="1.5"/><circle cx="30.5" cy="31" r="1.6"/><circle cx="17" cy="31" r="1.4"/><circle cx="24" cy="34" r="1.2"/></g>`)
};

/* ---------- 薰衣草 ---------- */
const LV = { purple: '#c3a8ff', deep: '#a98bf0', pale: '#efe8ff', horn: '#ffd76e', pink: '#ffb3d9', blue: '#a8dcff', peach: '#ffd6a5', mint: '#bdf0d0' };
const horn = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3.4 0 L0 -12 L3.4 0Z" fill="${LV.horn}"/><path d="M-2.4 -3.4 L2.4 -4.6 M-1.6 -7 L1.6 -7.8" stroke="#f5b93b" stroke-width="1.1" stroke-linecap="round"/></g>`;
const LAVENDER = {
  list: svg(`<path d="M15 12 C5 11 1 21 4 30 C5 26 7.5 24.5 10 25 C8 20 10 15 15 15Z" fill="${LV.pink}"/>
    <path d="M13 16 C6 17 3.5 25 6 33 C7 29 9 27.5 11 28 C9.5 24 10.5 19 13 16Z" fill="${LV.blue}"/>
    <path d="M33 13 Q36 5 38.5 4.5 Q39.5 8 37 14.5Z" fill="#fbf8ff"/><path d="M34.3 12 Q36.2 7.4 37.6 6.8 Q38 9 36.6 12.8Z" fill="${LV.pink}"/>
    ${horn(25, 12.5)}
    <circle cx="23" cy="27" r="16.5" fill="#fbf8ff"/><path d="M7.5 32 C10 39 16 43.5 23 43.5 C30 43.5 36 39 38.5 32 C33 37 28 38.5 23 38.5 C17 38.5 12 36.5 7.5 32Z" fill="#e9e1ff"/>
    <path d="M10 15 C15 10 24 9.5 29 12.5 C24 13 19.5 15.5 17.5 19 C15.5 16.5 13 15.5 10 15Z" fill="${LV.purple}"/>
    ${face(18, 26.5, 0.95)}${notebook(LV.deep, '#ffffff')}`),
  report: pie('lvp', `<circle cx="24" cy="24" r="19" fill="${LV.pink}"/><circle cx="24" cy="24" r="15" fill="${LV.peach}"/><circle cx="24" cy="24" r="11" fill="${LV.mint}"/><circle cx="24" cy="24" r="7" fill="${LV.blue}"/><circle cx="24" cy="24" r="3.4" fill="${LV.purple}"/>`,
    `<rect x="21.4" y="38" width="3.4" height="9" rx="1.7" fill="#f0e6d6"/>`, 27, 21.5),
  budget: piggy({ body: LV.purple, deep: LV.deep, ear: LV.pale, snout: '#ffc2e0', nose: '#d77fb0' }, horn(24, 14.5, 0.85),
    `${sparkle(38, 20, 0.5, '#fff')}${sparkle(9, 30, 0.35, '#fff')}`, false),
  accounts: svg(`<ellipse cx="24" cy="45.3" rx="12" ry="2" fill="#e4dcff"/>
    <rect x="20" y="3" width="8" height="5.5" rx="1.6" fill="#d9b38c"/><rect x="19.5" y="8" width="9" height="9" rx="1" fill="#e6f0ff"/>
    <defs><clipPath id="lvpot"><circle cx="24" cy="30" r="14.5"/></clipPath></defs>
    <circle cx="24" cy="30" r="14.5" fill="#e6f0ff"/>
    <g clip-path="url(#lvpot)"><path d="M8 27 Q13 24.5 18 27 T28 27 T40 27 V46 H8Z" fill="${LV.purple}"/><path d="M8 37 Q24 44 40 37 V46 H8Z" fill="${LV.deep}" opacity=".55"/></g>
    ${shine(16, 22, 4, 2, -40)}${sparkle(31, 37, 0.45, '#fff')}${sparkle(17, 38, 0.3, '#fff')}${sparkle(36, 10, 0.55, LV.horn)}
    ${face(24, 31, 0.85)}`),
  settings: gearIcon({ gear: LV.purple, inner: LV.pale }, `${sparkle(32, 32, 0.45, LV.deep)}${sparkle(15.5, 31, 0.3, LV.pink)}`)
};

/* ---------- 星星夜（圖示要在深色底上看得清楚，用亮色） ---------- */
const ST = { moon: '#ffe9a6', deep: '#ffd76b', crater: '#f5d77f', star: '#fff3a6', jar: '#dfe5ff', pig: '#c8c2ff', pig2: '#aaa2f5' };
const STARRY = {
  list: svg(`<path d="M28 4 A20 20 0 1 0 41 38 A16 16 0 1 1 28 4Z" fill="${ST.moon}"/>
    <path d="M6 33 C10 40 17 44 24 44 C31 44 37 41 41 38 C34 40.5 26 40 20 37 C14 34 9 30 6 33Z" fill="${ST.deep}" opacity=".6"/>
    ${shine(11, 17, 4.5, 2, -60)}<circle cx="11" cy="31" r="1.8" fill="${ST.crater}"/><circle cx="17" cy="10" r="1.3" fill="${ST.crater}"/>
    ${face(14.5, 24, 0.9)}${notebook('#8fc1f2', ST.deep)}${star5(38, 9, 3.4, ST.star)}`),
  report: pie('stp', `<circle cx="24" cy="24" r="19" fill="${ST.moon}"/><circle cx="16" cy="15" r="3.4" fill="${ST.crater}"/><circle cx="33" cy="33" r="3" fill="${ST.crater}"/><circle cx="15" cy="34" r="2" fill="${ST.crater}"/><circle cx="34" cy="13" r="2.4" fill="${ST.crater}"/>
    <path d="M6 30 C10 38 17 43 24 43 C33 43 40 37 43 28 C38 36 31 39 24 39 C16 39 10 36 6 30Z" fill="${ST.deep}" opacity=".5"/>`),
  budget: piggy({ body: ST.pig, deep: ST.pig2, ear: '#ece9ff', snout: '#ffc2e0', nose: '#d77fb0' }, '',
    `${star5(37, 21, 2.6, ST.star)}${star5(10, 30, 1.8, ST.star)}${star5(28, 38, 1.6, ST.star)}`),
  accounts: svg(`<ellipse cx="24" cy="45.3" rx="12" ry="2" fill="#4a478a"/>
    <rect x="13" y="5" width="22" height="6" rx="2.5" fill="${ST.pig2}"/><rect x="14.5" y="10" width="19" height="3" fill="#cfd6ff"/>
    <path d="M14 13 H34 Q38 13 38 18 V39 Q38 44.5 32.5 44.5 H15.5 Q10 44.5 10 39 V18 Q10 13 14 13Z" fill="${ST.jar}"/>
    <rect x="12.5" y="17" width="2.4" height="22" rx="1.2" fill="#fff" opacity=".8"/>
    ${star5(19, 37.5, 3, ST.deep)}${star5(29.5, 38.5, 2.4, ST.star)}${star5(32, 20, 2.2, ST.deep, 0.3)}${star5(17, 19, 1.6, ST.deep)}
    ${face(24, 28, 0.85)}`),
  settings: gearIcon({ gear: ST.deep, inner: '#fff3c4' }, '', 'sleepy',
    `<text x="35" y="10" font-size="7" font-weight="bold" fill="#fff3a6" font-family="sans-serif">z</text><text x="40" y="5.5" font-size="5" font-weight="bold" fill="#fff3a6" font-family="sans-serif">z</text>`)
};

module.exports = { ICONS: { strawberry: STRAWBERRY, mint: MINT, pudding: PUDDING, lavender: LAVENDER, lemon: LEMON_FLAT, starry: STARRY } };
