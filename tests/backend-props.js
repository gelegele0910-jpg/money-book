// 後端測試：用模擬的 Google 試算表執行 apps-script/Code.gs
// 用法：node tests/backend-props.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, seeded } = require('./server');
const CODE = fs.readFileSync(path.join(ROOT, 'apps-script/Code.gs'), 'utf8');

/* ---------- 模擬 SpreadsheetApp ---------- */
class Sheet {
  constructor(name) { this.name = name; this.cells = new Map(); this.maxCols = 26; this.writes = 0; }
  _k(r, c) { return r + ',' + c; }
  getName() { return this.name; } setName(n) { this.name = n; } setFrozenRows() {} setColumnWidth() {}
  getLastRow() { let m = 0; for (const [k, v] of this.cells) { const r = +k.split(',')[0]; if (v !== '' && r > m) m = r; } return m; }
  getMaxColumns() { return this.maxCols; } insertColumnsAfter(a, n) { this.maxCols += n; }
  getRange(r, c, nr = 1, nc = 1) {
    const sh = this;
    if (c + nc - 1 > sh.maxCols) throw new Error(`範圍超出欄數 ${c + nc - 1} > ${sh.maxCols}`);
    const R = {
      getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = sh.cells.get(sh._k(r + i, c + j)); row.push(v === undefined ? '' : v); } o.push(row); } return o; },
      getValue() { return R.getValues()[0][0]; },
      setValues(v) {
        if (v.length !== nr || v[0].length !== nc) throw new Error('setValues 尺寸不符');
        sh.writes++;
        for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) {
          const x = v[i][j];
          if (typeof x === 'string' && x.length > 50000) throw new Error('單格超過 50000 字');
          sh.cells.set(sh._k(r + i, c + j), x);
        }
        return R;
      },
      clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) sh.cells.delete(sh._k(r + i, c + j)); return R; },
      setNumberFormat() { return R; }, setFontWeight() { return R; }, setBackground() { return R; }
    };
    return R;
  }
  rows() { const out = []; for (let r = 2; r <= this.getLastRow(); r++) out.push(this.getRange(r, 1, 1, 8).getValues()[0].filter((x, i, a) => i < a.length)); return out; }
}
class Book {
  constructor() { this.sheets = [new Sheet('工作表1')]; }
  getSheets() { return this.sheets; }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n, i) { const s = new Sheet(n); if (i === 0) this.sheets.unshift(s); else this.sheets.push(s); return s; }
  getUrl() { return 'mock://book'; } getId() { return 'mock-id'; }
}
function gasEnv(props = new Map()) {
  const book = new Book();
  const ctx = {
    console, Date, JSON, Math, String, Number, Object, Array, isFinite,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, String(v)) }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => book, openById: () => book, create: () => book },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { getUuid: () => require('crypto').randomUUID() },
    Logger: { log() {} }, HtmlService: {},
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } }
  };
  vm.createContext(ctx); vm.runInContext(CODE, ctx);
  ctx.book = book; ctx.props = props;
  ctx.post = (fn, ...args) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ fn, args }) } }).s);
  return ctx;
}
module.exports = { gasEnv };
if (require.main !== module) return;

let fail = 0;
function result(name, bad) { if (bad.length) fail++; console.log((bad.length ? 'FAIL ' : 'PASS ') + name + (bad.length ? '\n   ' + bad.slice(0, 8).join('\n   ') : '')); }

// B1 通行碼：沒執行 setup 前一律拒絕；錯的拒絕；對的才能讀寫；resetToken 讓舊的失效
{
  const g = gasEnv(), bad = [];
  let r = g.post('getBook', 'x');
  if (r.ok || !/setup/.test(r.error)) bad.push('沒設通行碼時沒有擋：' + JSON.stringify(r));
  const { token } = g.setup();
  if (!/^[0-9a-f]{16}$/.test(token)) bad.push('通行碼格式怪：' + token);
  if (g.setup().token !== token) bad.push('再執行一次 setup 換掉了通行碼');
  for (const t of ['', 'wrong', null, token + ' ', token.toUpperCase()]) { r = g.post('saveBook', t, '{}'); if (r.ok) bad.push('錯的通行碼被接受：' + t); }
  r = g.post('ping', token); if (!r.ok) bad.push('對的通行碼被拒絕');
  const t2 = g.resetToken();
  if (g.post('ping', token).ok) bad.push('resetToken 後舊通行碼還能用');
  if (!g.post('ping', t2).ok) bad.push('新通行碼不能用');
  result('B1 通行碼保護', bad);
}
// B2 白名單：繼承來的名稱、內部函式都叫不到
{
  const g = gasEnv(), bad = [];
  for (const fn of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'setup', 'resetToken', 'writeKey_', 'readKey_', 'checkToken_', undefined]) {
    const r = g.post(fn); if (r.ok) bad.push('叫得到 ' + fn);
  }
  const bad2 = g.doPost({ postData: { contents: 'not json' } }); if (JSON.parse(bad2.s).ok) bad.push('壞掉的 JSON 被接受');
  result('B2 doPost 白名單', bad);
}
// B3 兩台裝置交錯存檔：雲端逐筆合併，誰的新增都不會被蓋掉；存讀往返一致；大資料分段存
{
  const g = gasEnv(), { token } = g.setup(), bad = [];
  const rnd = seeded(7), ri = n => Math.floor(rnd() * n);
  const dev = [{ tx: [] }, { tx: [] }]; let u = 1; const truth = new Map();
  for (let i = 0; i < 300; i++) {
    const d = dev[ri(2)];
    const op = ri(10);
    if (op < 6 || !d.tx.length) {
      const long = ri(30) === 0 ? 'x'.repeat(20000 + ri(60000)) : '';
      const r = { id: 't' + i, kind: 'out', d: '2026-12-0' + (1 + ri(9)), amt: 1 + ri(999), acc: 'a-cash', cat: 'c-food', note: ['', '=HYPERLINK("x")', '+1', '中文', '😀', long][ri(6)], u: u++ };
      d.tx.push(r); truth.set(r.id, r);
    } else if (op < 8) { const r = d.tx[ri(d.tx.length)]; const n = Object.assign({}, r, { amt: 1 + ri(999), u: u++ }); d.tx = d.tx.map(x => x.id === r.id ? n : x); truth.set(n.id, n); }
    else { const r = d.tx[ri(d.tx.length)]; const n = { id: r.id, del: 1, u: u++ }; d.tx = d.tx.map(x => x.id === r.id ? n : x); truth.set(n.id, n); }
    if (ri(3) === 0) {
      const res = g.post('saveBook', token, JSON.stringify(d));
      if (!res.ok) { bad.push('存檔失敗：' + res.error); break; }
      Object.assign(d, JSON.parse(res.result));
    }
  }
  for (const d of [...dev, dev[0]]) { const res = g.post('saveBook', token, JSON.stringify(d)); Object.assign(d, JSON.parse(res.result)); }
  const cloud = JSON.parse(g.post('getBook', token).result);
  const want = [...truth.values()].sort((a, b) => a.id < b.id ? -1 : 1);
  if (JSON.stringify(cloud.tx) !== JSON.stringify(want)) bad.push(`雲端 ${cloud.tx.length} 筆和預期 ${want.length} 筆不同`);
  if (JSON.stringify(dev[0].tx) !== JSON.stringify(dev[1].tx)) bad.push('兩台裝置最後不一致');
  let maxLen = 0; for (const v of g.book.getSheetByName('資料').cells.values()) if (typeof v === 'string') maxLen = Math.max(maxLen, v.length);
  if (maxLen > 45000) bad.push('有一格超過 45000 字');
  result('B3 兩台裝置交錯存檔 300 步：不遺失、最後一致、分段存', bad);
}
// B4 冪等：同一份資料再存一次不會重寫試算表；回傳內容相同
{
  const g = gasEnv(), { token } = g.setup(), bad = [];
  const b = { tx: [{ id: 'x', kind: 'out', d: '2026-12-01', amt: 5, acc: 'a', cat: 'c', u: 3 }] };
  const r1 = g.post('saveBook', token, JSON.stringify(b)).result;
  const w = g.book.getSheetByName('資料').writes;
  const r2 = g.post('saveBook', token, r1).result;
  if (r1 !== r2) bad.push('第二次回傳不同');
  if (g.book.getSheetByName('資料').writes !== w) bad.push('沒變還是重寫了');
  for (const j of ['[]', '"x"', '1', 'x'.repeat(10)]) if (g.post('saveBook', token, j).ok) bad.push('接受了不是帳本的資料：' + j.slice(0, 10));
  if (g.post('saveBook', token, '{"a":"' + 'x'.repeat(5000001) + '"}').ok) bad.push('超過 5MB 還收');
  result('B4 冪等與資料檢查', bad);
}
// B5 報表：明細、月報、帳戶餘額算對；公式字元被跳脫
{
  const g = gasEnv(), { token } = g.setup(), bad = [];
  const b = {
    accounts: [{ id: 'a1', name: '現金', type: 'cash', init: 1000, o: 1, u: 1 }, { id: 'a2', name: '=銀行', type: 'bank', init: 0, o: 2, u: 1 }, { id: 'a3', name: '舊卡', type: 'card', init: 0, del: 1, u: 2 }],
    cats: [{ id: 'c1', kind: 'out', name: '餐飲', u: 1 }, { id: 'c2', kind: 'in', name: '薪水', u: 1 }],
    tx: [
      { id: 't1', kind: 'out', d: '2026-11-30', amt: 100.5, acc: 'a1', cat: 'c1', note: '=1+1', u: 1 },
      { id: 't2', kind: 'in', d: '2026-12-05', amt: 30000, acc: 'a2', cat: 'c2', u: 2 },
      { id: 't3', kind: 'tr', d: '2026-12-06', amt: 500, acc: 'a2', to: 'a1', u: 3 },
      { id: 't4', kind: 'out', d: '2026-12-07', amt: 80, acc: 'a1', cat: 'c1', u: 4, del: 1 },
      { id: 't5', kind: 'out', d: 'bad', amt: 80, acc: 'a1', cat: 'c1', u: 5 }
    ]
  };
  g.post('saveBook', token, JSON.stringify(b));
  const tx = g.book.getSheetByName('明細'), mo = g.book.getSheetByName('月報'), ac = g.book.getSheetByName('帳戶');
  const row = (sh, r, n) => sh.getRange(r, 1, 1, n).getValues()[0];
  const J = JSON.stringify;
  if (tx.getLastRow() !== 4) bad.push('明細應有 3 筆（不含刪除與壞日期），實際 ' + (tx.getLastRow() - 1));
  if (J(row(tx, 2, 7)) !== J(['2026-12-06', '轉帳', "'=銀行", '現金', '', 500, ''])) bad.push('明細第一列：' + J(row(tx, 2, 7)));
  if (J(row(tx, 4, 7)) !== J(['2026-11-30', '支出', '現金', '', '餐飲', 100.5, "'=1+1"])) bad.push('公式沒跳脫：' + J(row(tx, 4, 7)));
  if (J(row(mo, 2, 5)) !== J(['2026-12', 30000, 0, 30000, 2])) bad.push('12 月月報：' + J(row(mo, 2, 5)));
  if (J(row(mo, 3, 5)) !== J(['2026-11', 0, 100.5, -100.5, 1])) bad.push('11 月月報：' + J(row(mo, 3, 5)));
  if (J(row(ac, 2, 4)) !== J(['現金', '現金', 1000, 1399.5])) bad.push('現金餘額：' + J(row(ac, 2, 4)));
  if (J(row(ac, 3, 4)) !== J(["'=銀行", '銀行', 0, 29500])) bad.push('銀行餘額：' + J(row(ac, 3, 4)));
  if (ac.getLastRow() !== 3) bad.push('刪除的帳戶還在報表');
  // 刪掉後報表跟著變短，舊的列要清掉
  b.tx = b.tx.map(t => ({ id: t.id, del: 1, u: 10 }));
  g.post('saveBook', token, JSON.stringify(b));
  if (tx.getLastRow() !== 1) bad.push('全部刪除後明細還有 ' + (tx.getLastRow() - 1) + ' 列');
  result('B5 明細、月報、帳戶報表', bad);
}
// B6 快速按鈕與固定收支（以及以後新增的清單）存上去讀回來都還在；兩台裝置各自存也會合併
{
  const g = gasEnv(), { token } = g.setup(), bad = [];
  const a = { v: 1, quick: [{ id: 'q1', name: '早餐', amt: 75, u: 5 }], rec: [{ id: 'r1', name: '房租', day: 5, u: 5 }], future: [{ id: 'f1', u: 2 }] };
  g.saveBook(token, JSON.stringify(a));
  const b = JSON.parse(g.saveBook(token, JSON.stringify({ v: 1, quick: [{ id: 'q2', name: '飲料', amt: 55, u: 6 }] })));
  const got = JSON.parse(g.getBook(token));
  for (const r of [b, got]) {
    if ((r.quick || []).map(x => x.id).sort().join() !== 'q1,q2') bad.push('quick：' + JSON.stringify(r.quick));
    if ((r.rec || []).length !== 1) bad.push('rec 不見了');
    if ((r.future || []).length !== 1) bad.push('以後新增的清單不見了');
  }
  result('B6 快速按鈕、固定收支與以後的新清單會存在雲端並合併', bad);
}
process.exit(fail ? 1 : 0);
