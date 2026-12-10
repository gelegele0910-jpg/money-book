// 合併規則的屬性測試：前後端同一段程式、交換律、結合律、冪等、留最新、怪資料不當機
// 用法：node tests/merge-props.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, seeded } = require('./server');
const block = f => { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'); const m = s.match(/\/\* MERGE-BEGIN \*\/([\s\S]*?)\/\* MERGE-END \*\//); return m && m[1]; };
const front = block('index.html'), back = block('apps-script/Code.gs');
let fail = 0;
function result(name, bad) { if (bad.length) fail++; console.log((bad.length ? 'FAIL ' : 'PASS ') + name + (bad.length ? '\n   ' + bad.slice(0, 6).join('\n   ') : '')); }

result('M1 index.html 與 Code.gs 的合併程式一字不差', !front || !back ? ['找不到 MERGE-BEGIN/END'] : front === back ? [] : ['兩邊不一樣，請把一邊複製到另一邊']);

const ctx = { JSON, Object, Array, Number, String }; vm.createContext(ctx); vm.runInContext(back || '', ctx);
const merge = (a, b) => JSON.parse(JSON.stringify(ctx.mergeBook(a, b)));
const S = x => JSON.stringify(x);

const rnd = seeded(2026), ri = n => Math.floor(rnd() * n);
const IDS = ['a', 'b', 'c', 'd', 'e', '__proto__', 'constructor', '中文', '=1+1', '😀'];
function rrec() {
  const r = { id: IDS[ri(IDS.length)], u: ri(6), amt: ri(1000) };
  if (ri(4) === 0) r.del = 1;
  if (ri(3) === 0) r.note = ['', '=SUM(A1)', '<b>', '"q"', '中'][ri(5)];
  return r;
}
function rbook() {
  const b = {};
  for (const k of ['accounts', 'cats', 'tx', 'budgets']) if (ri(5)) b[k] = Array.from({ length: ri(6) }, rrec);
  return b;
}
{
  const bad = [];
  for (let i = 0; i < 1000; i++) {
    const a = rbook(), b = rbook(), c = rbook();
    if (S(merge(a, b)) !== S(merge(b, a))) bad.push('交換律不成立 #' + i);
    if (S(merge(merge(a, b), c)) !== S(merge(a, merge(b, c)))) bad.push('結合律不成立 #' + i);
    const ab = merge(a, b);
    if (S(merge(ab, ab)) !== S(ab) || S(merge(ab, a)) !== S(ab)) bad.push('冪等不成立 #' + i);
    // 每個 id 留下的一定是 u 最大的
    for (const k of ['tx']) {
      const all = [...(a[k] || []), ...(b[k] || [])];
      for (const r of ab[k]) { const mx = Math.max(...all.filter(x => x.id === r.id).map(x => x.u)); if (r.u !== mx) bad.push(`${r.id} 沒留最新 #${i}`); }
      const ids = new Set(all.map(x => x.id));
      if (ab[k].length !== ids.size) bad.push(`筆數不對 #${i}`);
    }
  }
  result('M2 交換律、結合律、冪等、每筆留最新（1000 組隨機）', bad);
}
{
  const bad = [];
  const junk = [null, undefined, 1, 'x', [], { tx: 'no' }, { tx: [null, 1, 'x', {}, { id: 3 }, { id: '' }, { id: 'ok', u: 'abc' }] }];
  for (const a of junk) for (const b of junk) {
    try { const m = merge(a, b); if (!Array.isArray(m.tx) || m.tx.some(r => typeof r.id !== 'string' || !r.id)) bad.push('留下壞資料'); }
    catch (e) { bad.push('當機：' + e.message); }
  }
  const p = merge({ tx: [{ id: '__proto__', u: 1, amt: 5 }] }, {});
  if (p.tx.length !== 1 || p.tx[0].amt !== 5) bad.push('__proto__ 當 id 時遺失');
  result('M3 怪資料（null、字串、沒有 id、__proto__）不當機也不留下', bad);
}
{
  // 刪除也是一筆紀錄：較新的刪除會蓋掉較舊的修改；較新的修改會救回較舊的刪除
  const bad = [];
  const m1 = merge({ tx: [{ id: 'x', u: 5, amt: 9 }] }, { tx: [{ id: 'x', u: 6, del: 1 }] });
  if (!m1.tx[0].del) bad.push('新的刪除沒生效');
  const m2 = merge({ tx: [{ id: 'x', u: 7, amt: 9 }] }, { tx: [{ id: 'x', u: 6, del: 1 }] });
  if (m2.tx[0].del) bad.push('較舊的刪除蓋掉了新的修改');
  result('M4 刪除與修改依時間決定', bad);
}
process.exit(fail ? 1 : 0);
