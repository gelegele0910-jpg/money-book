// 各主題的背景圖樣（SVG 磁磚，做成 CSS 的 data URI）
// 背景圖樣（淡淡的，不影響閱讀）
const svgUrl = s => `url("data:image/svg+xml,${encodeURIComponent(s.replace(/\s+/g, ' '))}")`;
const PATTERNS = {
  strawberry: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
    <g transform="translate(22 24) rotate(-12)"><path d="M0 -6 C7 -6 9 0 7 6 C5 11 2 13 0 14 C-2 13 -5 11 -7 6 C-9 0 -7 -6 0 -6Z" fill="#ffc9d6"/>
    <path d="M-5 -6 L0 -10 L5 -6 L0 -4Z" fill="#c6eabd"/><g fill="#fff3f6"><circle cx="-3" cy="0" r=".9"/><circle cx="3" cy="1" r=".9"/><circle cx="0" cy="5" r=".9"/><circle cx="-3" cy="8" r=".9"/><circle cx="3" cy="8" r=".9"/></g></g>
    <path transform="translate(72 70) scale(.9)" d="M0 4 C-6 -2 -10 -6 -6 -10 C-3 -12 0 -9 0 -7 C0 -9 3 -12 6 -10 C10 -6 6 -2 0 4Z" fill="#ffd6e0"/>
    <circle cx="70" cy="22" r="2" fill="#ffd6e0"/><circle cx="24" cy="74" r="2" fill="#ffd6e0"/></svg>`),
  mint: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" viewBox="0 0 110 110"><g fill="none" stroke="#b9e8d8" stroke-width="2">
    <circle cx="24" cy="28" r="11"/><circle cx="80" cy="74" r="15"/><circle cx="78" cy="22" r="5"/><circle cx="30" cy="82" r="7"/><circle cx="54" cy="52" r="3"/></g>
    <g fill="#d5f4ea"><circle cx="20" cy="23" r="3"/><circle cx="74" cy="67" r="4"/></g></svg>`),
  pudding: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
    <rect width="48" height="24" fill="#f4e4cb" opacity=".55"/><rect width="24" height="48" fill="#f4e4cb" opacity=".55"/>
    <g transform="translate(36 36)"><path d="M-5 -3 h10 l2 7 h-14z" fill="#f1d39c"/><path d="M-5 -3 h10 c0 -3 -10 -3 -10 0z" fill="#c9915c"/></g></svg>`),
  lavender: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
    <path transform="translate(22 22)" d="M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9Z" fill="#e2d8ff"/>
    <path transform="translate(76 60) scale(.6)" d="M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9Z" fill="#e2d8ff"/>
    <path transform="translate(30 76)" d="M-12 4 a6 6 0 0 1 4 -9 a8 8 0 0 1 15 1 a6 6 0 0 1 5 8z" fill="#ece6ff"/>
    <circle cx="80" cy="20" r="2" fill="#e2d8ff"/></svg>`),
  lemon: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <g transform="translate(28 30)"><circle r="12" fill="#fbe8a0"/><circle r="9.5" fill="#fff6c9"/>
    ${[0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3; return `<line x1="0" y1="0" x2="${(9 * Math.cos(a)).toFixed(1)}" y2="${(9 * Math.sin(a)).toFixed(1)}" stroke="#fbe8a0" stroke-width="1.6"/>`; }).join('')}</g>
    <g transform="translate(88 84) rotate(-25)"><path d="M-14 0 C-11 -8 -5 -9 0 -9 S11 -8 14 0 C11 8 5 9 0 9 S-11 8 -14 0Z" fill="#fbe8a0"/><path d="M4 -9 c2 -5 7 -6 10 -4 c-2 4 -6 5 -10 4z" fill="#d8efc4"/></g>
    <circle cx="86" cy="28" r="2.5" fill="#f8eca8"/><circle cx="30" cy="92" r="3" fill="#f8eca8"/><circle cx="60" cy="58" r="1.8" fill="#f8eca8"/></svg>`),
  starry: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <path transform="translate(26 28)" d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 7 L0 4 L-4.5 7 L-3 1.5 L-7 -2 L-2 -2Z" fill="#fff3a6" opacity=".8"/>
    <path transform="translate(86 80)" d="M4 -8 A9 9 0 1 0 4 8 A7 7 0 1 1 4 -8Z" fill="#ffe9a6" opacity=".55"/>
    <circle cx="90" cy="22" r="1.6" fill="#fff" opacity=".8"/><circle cx="30" cy="90" r="1.3" fill="#fff" opacity=".7"/><circle cx="60" cy="56" r="1" fill="#fff" opacity=".7"/>
    <circle cx="104" cy="50" r="1.1" fill="#fff" opacity=".6"/></svg>`)
};
module.exports = { PATTERNS };
