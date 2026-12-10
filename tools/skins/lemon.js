// 平面可愛風（無外框、粉彩色塊、黑眼睛白反光、粉紅腮紅）的檸檬頁籤
const C = { body: '#ffe36e', deep: '#ffd23f', light: '#fff6c2', pulp: '#fff6c9', seg: '#ffe680', rind: '#ffd84d',
  leaf: '#9bd77a', leaf2: '#7cc35a', eye: '#4a3728', blush: '#ffb3c1' };
const P = n => +n.toFixed(2);
function face(x, y, s = 1, mood = 'smile') {
  const dx = 4.6 * s;
  const eyes = mood === 'wink'
    ? [-1, 1].map(k => `<path d="M${P(x + k * dx - 1.9 * s)} ${P(y + 0.4 * s)} q${P(1.9 * s)} ${P(-2.2 * s)} ${P(3.8 * s)} 0" fill="none" stroke="${C.eye}" stroke-width="${P(1.5 * s)}" stroke-linecap="round"/>`).join('')
    : [-1, 1].map(k => `<ellipse cx="${P(x + k * dx)}" cy="${y}" rx="${P(1.55 * s)}" ry="${P(1.9 * s)}" fill="${C.eye}"/><circle cx="${P(x + k * dx + 0.55 * s)}" cy="${P(y - 0.7 * s)}" r="${P(0.62 * s)}" fill="#fff"/>`).join('');
  return '<g class="fc">' + eyes +
    `<path d="M${P(x - 1.7 * s)} ${P(y + 2.6 * s)} q${P(1.7 * s)} ${P(1.8 * s)} ${P(3.4 * s)} 0" fill="none" stroke="${C.eye}" stroke-width="${P(1.3 * s)}" stroke-linecap="round"/>` +
    [-1, 1].map(k => `<ellipse cx="${P(x + k * (dx + 3.2 * s))}" cy="${P(y + 2.6 * s)}" rx="${P(2.3 * s)}" ry="${P(1.35 * s)}" fill="${C.blush}" opacity=".9"/>`).join('') + '</g>';
}
// 檸檬身體：兩端尖尖、底部略深、左上亮面
const body = (tf = '') => `<g transform="${tf}">
  <path d="M3.5 26 C5.5 16.5 13.5 11 24 11 C34.5 11 42.5 16.5 44.5 26 C42.5 35.5 34.5 41 24 41 C13.5 41 5.5 35.5 3.5 26Z" fill="${C.body}"/>
  <path d="M6 30 C10 37 17 41 24 41 C34.5 41 42.5 35.5 44.5 26 C43.5 31 37 36 28 36.5 C19 37 11 34.5 6 30Z" fill="${C.deep}" opacity=".55"/>
  <ellipse cx="15" cy="17.5" rx="6" ry="3" transform="rotate(-24 15 17.5)" fill="#fff" opacity=".55"/></g>`;
const wedges = (cx, cy, r, n, rot = 0, fill = C.seg) => Array.from({ length: n }, (_, i) => {
  const a = rot + i * 2 * Math.PI / n, b = a + 2 * Math.PI / n, g = 0.14;
  const p = (t, rr) => `${P(cx + rr * Math.cos(t))} ${P(cy + rr * Math.sin(t))}`;
  return `<path d="M${p(a + g, 2)} L${p(a + g / 3, r)} A${r} ${r} 0 0 1 ${p(b - g / 3, r)} L${p(b - g, 2)}Z" fill="${fill}"/>`;
}).join('');
const gear = (cx, cy, r1, r2, n) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, r = i % 2 ? r2 : r1, w = Math.PI / n / 2.3; d += `${i ? 'L' : 'M'}${P(cx + r * Math.cos(a - w))} ${P(cy + r * Math.sin(a - w))} L${P(cx + r * Math.cos(a + w))} ${P(cy + r * Math.sin(a + w))} `; } return d + 'Z'; };

const LEMON_FLAT = {
  list: `<svg viewBox="0 0 48 48">
    <path d="M26 11.5 C26.5 6 32 3 38 4.5 C36.5 9.5 31.5 12.5 26 11.5Z" fill="${C.leaf}"/><path d="M27.5 10.5 C30.5 8.5 33 7 36 5.8" stroke="${C.leaf2}" stroke-width="1.1" fill="none" stroke-linecap="round"/>
    ${body()}${face(17.5, 24, 0.95)}
    <rect x="26.5" y="24.5" width="16.5" height="19.5" rx="3" fill="#8fc1f2"/><rect x="29" y="26.2" width="12.6" height="16.2" rx="1.8" fill="#ffffff"/>
    <path d="M31.8 31h7M31.8 35h7M31.8 39h4.5" stroke="#a9cff5" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="27" cy="34.5" r="2.8" fill="${C.deep}"/><circle cx="42.5" cy="34.5" r="2.8" fill="${C.deep}"/></svg>`,
  report: `<svg viewBox="0 0 48 48"><g transform="translate(-1.5 1.5)"><circle cx="24" cy="24" r="19" fill="${C.rind}"/><circle cx="24" cy="24" r="15.8" fill="${C.pulp}"/>
    ${wedges(24, 24, 14, 6, -Math.PI / 6)}<ellipse cx="15" cy="12" rx="5" ry="2.2" transform="rotate(-35 15 12)" fill="#fff" opacity=".6"/></g>
    <g transform="translate(4.2 -4.2)"><path d="M24 24 L24 5 A19 19 0 0 1 40.45 14.5Z" fill="${C.rind}"/><path d="M24.7 20.2 L25 8.3 A15.8 15.8 0 0 1 37.3 15.2Z" fill="${C.seg}"/></g>
    ${face(21.5, 28.5, 0.9)}</svg>`,
  budget: `<svg viewBox="0 0 48 48">
    <circle cx="24" cy="7.6" r="5.4" fill="#ffc83d"/><circle cx="24" cy="7.6" r="3.6" fill="#ffe08a"/><path d="M22 6.2 q.9 -1.2 2.3 -1.4" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    <path d="M11 15.5 Q9 9 10.5 7.5 Q13 7.5 17.5 12Z" fill="${C.deep}"/><path d="M37 15.5 Q39 9 37.5 7.5 Q35 7.5 30.5 12Z" fill="${C.deep}"/>
    <path d="M12.2 13 Q11.3 10 12 9.3 Q13.4 9.6 15.2 11.6Z" fill="#ffc2cc"/><path d="M35.8 13 Q36.7 10 36 9.3 Q34.6 9.6 32.8 11.6Z" fill="#ffc2cc"/>
    <rect x="12" y="38" width="5" height="7" rx="2.5" fill="${C.deep}"/><rect x="31" y="38" width="5" height="7" rx="2.5" fill="${C.deep}"/>
    ${body('translate(0 1.5)')}
    <rect x="19.6" y="13.6" width="8.8" height="2.4" rx="1.2" fill="#d9a400" opacity=".75"/>
    ${face(18.5, 26, 0.9)}<ellipse cx="32.5" cy="30.5" rx="4.6" ry="3.4" fill="#ffc2cc"/><ellipse cx="31" cy="30.5" rx=".95" ry="1.2" fill="#e58a9a"/><ellipse cx="34" cy="30.5" rx=".95" ry="1.2" fill="#e58a9a"/></svg>`,
  accounts: `<svg viewBox="0 0 48 48">
    <ellipse cx="23" cy="45.3" rx="13" ry="2" fill="#f2e7b5" opacity=".9"/>
    <path d="M31.5 2 L26.8 19" stroke="#ff8fb3" stroke-width="3.2" stroke-linecap="round"/><path d="M31.5 2 L26.8 19" stroke="#fff" stroke-width="3.2" stroke-dasharray="1.6 3.2"/>
    <path d="M9 14 H37 L34.2 42.5 Q33.9 44.6 31.7 44.6 H14.3 Q12.1 44.6 11.8 42.5Z" fill="#bfe4fa"/>
    <path d="M10 16.5 H36 L33.4 41.6 Q33.1 43.2 31.4 43.2 H14.6 Q12.9 43.2 12.6 41.6Z" fill="#e6f5fe"/>
    <path d="M10.9 22 H35.1 L33.4 41.6 Q33.1 43.2 31.4 43.2 H14.6 Q12.9 43.2 12.6 41.6Z" fill="#ffec8a"/>
    <path d="M10.9 22 H35.1 L34.8 25.2 Q23 27.6 11.2 25.2Z" fill="#fff6c2"/>
    <rect x="8.4" y="12.6" width="29.2" height="3" rx="1.5" fill="#a7d8f5"/>
    <circle cx="15.5" cy="38" r="1.7" fill="#fff"/><circle cx="29.5" cy="39.5" r="1.3" fill="#fff"/><circle cx="31" cy="30" r="1.5" fill="#fff"/><circle cx="14" cy="29" r="1.1" fill="#fff"/>
    <rect x="11" y="15.5" width="2.4" height="24" rx="1.2" fill="#fff" opacity=".7"/>
    <path d="M29.5 14 A9 9 0 0 1 45.5 14Z" fill="${C.rind}"/><path d="M32.3 13.6 A6 6 0 0 1 42.7 13.6Z" fill="${C.seg}"/>
    ${face(23, 32, 0.9)}</svg>`,
  settings: `<svg viewBox="0 0 48 48"><path d="${gear(24, 24, 21.5, 17.3, 8)}" fill="${C.rind}"/>
    <circle cx="24" cy="24" r="14.2" fill="${C.pulp}"/>${wedges(24, 24, 12.6, 8, Math.PI / 8)}<circle cx="24" cy="24" r="7.8" fill="${C.pulp}"/>
    <ellipse cx="15.5" cy="12.5" rx="4" ry="1.8" transform="rotate(-38 15.5 12.5)" fill="#fff" opacity=".6"/>
    ${face(24, 23.5, 0.78, 'wink')}</svg>`
};
module.exports = { LEMON_FLAT };
