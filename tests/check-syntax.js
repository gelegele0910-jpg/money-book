// 語法檢查：index.html 的每個 <script>、Code.gs、config.js
// 用法：node tests/check-syntax.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT } = require('./server');
let fail = 0;
function check(name, code) {
  try { new vm.Script(code, { filename: name }); console.log('PASS ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '：' + e.message); }
}
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) { fail++; console.log('FAIL index.html 找不到 <script>'); }
scripts.forEach((s, i) => check(`index.html <script> #${i + 1}`, s));
check('apps-script/Code.gs', fs.readFileSync(path.join(ROOT, 'apps-script/Code.gs'), 'utf8'));
check('config.js', fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8'));
check('sw.js', fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'));
// 字級要跟著 --fz 放大：CSS 裡的 font-size 不可寫死成 px（SVG 圖表文字除外）
const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
const bad = css.split('\n').filter(l => /font-size:\s*\d+px/.test(l) && !/\.chart text/.test(l));
if (bad.length) { fail++; console.log('FAIL font-size 寫死成 px：\n   ' + bad.join('\n   ')); } else console.log('PASS font-size 都跟著 --fz');
process.exit(fail ? 1 : 0);
