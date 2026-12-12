// 小幫手「本本」（帳本精靈）：四種表情 smile 平常、joy 開心、think 想一想、alert 提醒
// 平面可愛風：沒有外框、粉彩色塊、黑眼睛白反光、粉紅腮紅；臉包在 <g class="fc">，手繪筆觸不會扭曲臉
const P = n => +(+n).toFixed(2);
const EYE = '#4a3728', BLUSH = '#ffb3c1';
// 表情：smile 平常、joy 開心、think 想一想、alert 提醒
function face(x, y, s, mood) {
  const dx = 4.6 * s;
  const dot = k => `<ellipse cx="${P(x + k * dx)}" cy="${P(y)}" rx="${P(1.55 * s)}" ry="${P(1.9 * s)}" fill="${EYE}"/><circle cx="${P(x + k * dx + 0.55 * s)}" cy="${P(y - 0.7 * s)}" r="${P(0.62 * s)}" fill="#fff"/>`;
  const up = k => `<ellipse cx="${P(x + k * dx + 0.3 * s)}" cy="${P(y - 0.5 * s)}" rx="${P(1.45 * s)}" ry="${P(1.8 * s)}" fill="${EYE}"/><circle cx="${P(x + k * dx + 0.8 * s)}" cy="${P(y - 1.3 * s)}" r="${P(0.6 * s)}" fill="#fff"/>`;
  const arc = k => `<path d="M${P(x + k * dx - 1.9 * s)} ${P(y + 0.6 * s)} q${P(1.9 * s)} ${P(-2.6 * s)} ${P(3.8 * s)} 0" fill="none" stroke="${EYE}" stroke-width="${P(1.5 * s)}" stroke-linecap="round"/>`;
  const big = k => `<ellipse cx="${P(x + k * dx)}" cy="${P(y)}" rx="${P(1.8 * s)}" ry="${P(2.2 * s)}" fill="${EYE}"/><circle cx="${P(x + k * dx + 0.6 * s)}" cy="${P(y - 0.8 * s)}" r="${P(0.75 * s)}" fill="#fff"/>`;
  const eyes = [-1, 1].map(mood === 'joy' ? arc : mood === 'think' ? up : mood === 'alert' ? big : dot).join('');
  const mouth = mood === 'joy' ? `<path d="M${P(x - 2.2 * s)} ${P(y + 2.4 * s)} h${P(4.4 * s)} q0 ${P(3 * s)} ${P(-2.2 * s)} ${P(3 * s)} q${P(-2.2 * s)} 0 ${P(-2.2 * s)} ${P(-3 * s)}Z" fill="${EYE}"/><ellipse cx="${P(x)}" cy="${P(y + 4.4 * s)}" rx="${P(1.2 * s)}" ry="${P(0.7 * s)}" fill="#ff8fa3"/>`
    : mood === 'think' ? `<path d="M${P(x - 1.6 * s)} ${P(y + 3.3 * s)} q${P(1 * s)} ${P(-0.9 * s)} ${P(1.8 * s)} 0 t${P(1.8 * s)} 0" fill="none" stroke="${EYE}" stroke-width="${P(1.2 * s)}" stroke-linecap="round"/>`
    : mood === 'alert' ? `<ellipse cx="${P(x)}" cy="${P(y + 3.2 * s)}" rx="${P(1.3 * s)}" ry="${P(1.5 * s)}" fill="${EYE}"/>`
    : `<path d="M${P(x - 1.7 * s)} ${P(y + 2.6 * s)} q${P(1.7 * s)} ${P(1.8 * s)} ${P(3.4 * s)} 0" fill="none" stroke="${EYE}" stroke-width="${P(1.3 * s)}" stroke-linecap="round"/>`;
  return '<g class="fc">' + eyes + mouth + [-1, 1].map(k => `<ellipse cx="${P(x + k * (dx + 3.2 * s))}" cy="${P(y + 2.6 * s)}" rx="${P(2.3 * s)}" ry="${P(1.35 * s)}" fill="${BLUSH}" opacity=".9"/>`).join('') + '</g>';
}
const shine = (cx, cy, rx, ry, rot = -30, op = 0.6) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity="${op}"/>`;
const spark = (x, y, s, f) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -5 Q.8 -.8 5 0 Q.8 .8 0 5 Q-.8 .8 -5 0 Q-.8 -.8 0 -5Z" fill="${f}"/>`;
// 每種表情的手勢與小道具（左右手位置、頭上的符號）
const extra = {
  smile: { arms: [[9, 31], [39, 31]], over: '' },
  joy: { arms: [[7, 19], [41, 19]], over: spark(5, 9, .9, '#ffd76b') + spark(43, 7, .7, '#ffb3d9') + spark(40, 41, .55, '#a8dcff') },
  think: { arms: [[10, 32], [33, 36]], over: `<path d="M38 4.5 c0 -3 6 -3 6 .3 c0 2.2 -3 2.4 -3 4.6" fill="none" stroke="#a98bf0" stroke-width="2.2" stroke-linecap="round"/><circle cx="41" cy="13" r="1.4" fill="#a98bf0"/>` },
  alert: { arms: [[9, 31], [38, 23]], over: `<g transform="translate(40 15) rotate(18) scale(.9)"><path d="M-5 3 C-5 -4 -3 -6 0 -6 C3 -6 5 -4 5 3 L6.5 5 H-6.5Z" fill="#ffd76b"/><circle cy="6.5" r="1.8" fill="#f5b93b"/><circle cy="-7" r="1.2" fill="#f5b93b"/></g>
    <path d="M33 6 l-2.5 -2.5 M35.5 3.5 l-.5 -3.5" stroke="#f5b93b" stroke-width="1.5" stroke-linecap="round"/>` },
};
const svg = s => `<svg viewBox="0 0 48 48">${s}</svg>`;

// C 帳本精靈「本本」
const NB = { cover: '#9fd0ff', deep: '#7cbaf0', page: '#ffffff', ribbon: '#ff9fb5', arm: '#7cbaf0', pen: '#ffd76b' };
const book = m => { const e = extra[m]; return svg(`
  <path d="M27 38 L27 46 L30 43.5 L33 46 L33 38Z" fill="${NB.ribbon}"/>
  ${e.arms.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${NB.arm}"/>`).join('')}
  <rect x="11" y="8" width="28" height="33" rx="6" fill="${NB.page}"/><path d="M36 12 V37" stroke="#e3eef8" stroke-width="1.4"/>
  <rect x="9" y="7" width="26" height="34" rx="6" fill="${NB.cover}"/><path d="M9 33 C9 38 12 41 15 41 H29 C32 41 35 38 35 33 C32 36.5 27 37.5 22 37.5 C16 37.5 12 36 9 33Z" fill="${NB.deep}" opacity=".55"/>
  <rect x="12.5" y="7" width="3" height="34" fill="${NB.deep}" opacity=".5"/>
  <rect x="17" y="11" width="13" height="4" rx="2" fill="#fff" opacity=".85"/>
  ${shine(20, 18.5, 4, 1.8, -30, .55)}
  ${face(23.5, 25.5, 0.95, m)}${e.over}`); };

const MOODS = ['smile', 'joy', 'think', 'alert'];
module.exports = { book, MOODS };
