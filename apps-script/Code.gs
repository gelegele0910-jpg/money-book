/**
 * 記帳本 — Google Apps Script 後端（試算表版）
 *
 * 記帳資料存在一個 Google 試算表裡：
 *  - 「資料」工作表：網站實際讀寫的資料（JSON，請不要手動修改）
 *  - 「明細」「月報」「帳戶」工作表：給人看的報表，每次存檔自動重算（手動修改會被覆蓋）
 *
 * 第一次使用：在 Apps Script 編輯器選 setup 執行，「執行記錄」會顯示
 *  1. 試算表網址
 *  2. 通行碼（貼到網頁「設定 → 雲端同步」）
 * 忘記通行碼或想換一組：執行 resetToken()，所有裝置都要重新輸入。
 *
 * 合併規則：帳戶、分類、每筆收支、預算都有自己的 id 與修改時間 u，
 * 兩台裝置同時記帳時逐筆比較，較新的那一筆留下（刪除也是一筆紀錄 del:1），
 * 所以不會因為另一台裝置存檔而把這台新增的紀錄蓋掉。
 */

var BOOK_TITLE = '記帳本－資料';
var DATA_SHEET = '資料';
var TX_SHEET = '明細';
var MONTH_SHEET = '月報';
var ACC_SHEET = '帳戶';
var CELL = 45000;              // 每格最多放的字數（Google 試算表單格上限 50,000）
var MAX_JSON = 5000000;        // 一次最多收 5MB，避免被灌爆

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('記帳本')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

/**
 * 給 GitHub Pages 版網頁呼叫的入口（網頁放在別的網址時，用 POST 呼叫這裡）
 * 部署時「誰可以存取」必須選「任何人」；資料由通行碼保護。
 */
var API_FNS = { ping: ping, getBook: getBook, saveBook: saveBook };

function doPost(e) {
  var out;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    // 只認 API_FNS 自己的屬性，避免 "constructor"、"toString" 等繼承來的名稱繞過白名單
    var fn = Object.prototype.hasOwnProperty.call(API_FNS, req.fn) ? API_FNS[req.fn] : null;
    if (!fn) throw new Error('unknown function: ' + req.fn);
    out = { ok: true, result: fn.apply(null, Array.isArray(req.args) ? req.args : []) };
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- 第一次設定（手動執行） ---------- */

/** 建立（或找到）試算表並產生通行碼。執行後在「執行記錄」看結果。 */
function setup() {
  var ss = book_();
  var props = PropertiesService.getScriptProperties();
  var t = props.getProperty('TOKEN');
  if (!t) { t = newToken_(); props.setProperty('TOKEN', t); }
  Logger.log('記帳資料試算表：' + ss.getUrl());
  Logger.log('通行碼（貼到網頁的「設定 → 雲端同步」）：' + t);
  return { url: ss.getUrl(), token: t };
}

/** 換一組新的通行碼（舊的立刻失效） */
function resetToken() {
  var t = newToken_();
  PropertiesService.getScriptProperties().setProperty('TOKEN', t);
  Logger.log('新的通行碼：' + t);
  return t;
}

function newToken_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 16);
}

function checkToken_(t) {
  var want = PropertiesService.getScriptProperties().getProperty('TOKEN');
  if (!want) throw new Error('後端還沒設定通行碼：請在 Apps Script 執行一次 setup()');
  if (String(t || '') !== want) throw new Error('通行碼錯誤');
}

/* ---------- 前端呼叫的函式（第一個參數都是通行碼） ---------- */

function ping(token) {
  checkToken_(token);
  return 'ok';
}

function getBook(token) {
  checkToken_(token);
  return readKey_('book') || '';
}

/** 把傳來的帳本和雲端的逐筆合併，存起來並回傳合併後的結果 */
function saveBook(token, json) {
  checkToken_(token);
  json = String(json || '');
  if (json.length > MAX_JSON) throw new Error('資料太大');
  var inc = JSON.parse(json || '{}');
  if (!inc || typeof inc !== 'object' || Array.isArray(inc)) throw new Error('資料格式不正確');
  return withLock_(function () {
    var cur = readKey_('book');
    var curB = {};
    try { curB = cur ? JSON.parse(cur) : {}; } catch (e) { curB = {}; }
    var merged = mergeBook(curB, inc);
    var out = JSON.stringify(merged);
    if (out !== cur) {
      writeKey_('book', out, '記帳本');
      refreshReports_(merged);
    }
    return out;
  });
}

/* ---------- 合併（和 index.html 的同名區塊必須一字不差，tests/merge-props.js 會檢查） ---------- */

/* MERGE-BEGIN */
var BOOK_KEYS = ['accounts', 'cats', 'tx', 'budgets', 'quick', 'rec'];

/** 要合併的清單：固定的幾種，加上任何一邊有的其他清單（以後前端新增清單，不用更新雲端程式也不會被丟掉） */
function bookKeys(a, b) {
  var ks = BOOK_KEYS.slice();
  [a, b].forEach(function (o) {
    Object.keys(o).forEach(function (k) {
      if (ks.indexOf(k) < 0 && ks.length < 30 && /^[a-z]{1,16}$/.test(k) && Array.isArray(o[k])) ks.push(k);
    });
  });
  return ks;
}

/** 逐筆合併兩本帳：同一個 id 留修改時間 u 較新的；結果與合併順序無關 */
function mergeBook(a, b) {
  a = a && typeof a === 'object' ? a : {};
  b = b && typeof b === 'object' ? b : {};
  var out = { v: 1 };
  bookKeys(a, b).sort().forEach(function (k) {
    var m = Object.create(null);
    var all = [].concat(Array.isArray(a[k]) ? a[k] : [], Array.isArray(b[k]) ? b[k] : []);
    all.forEach(function (r) {
      if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id) return;
      var o = m[r.id];
      if (!o || newerRec(r, o)) m[r.id] = r;
    });
    out[k] = Object.keys(m).sort().map(function (id) { return m[id]; });
  });
  return out;
}

/** r 是否比 o 新：先比 u，一樣時比內容字串，讓兩邊算出同一個答案 */
function newerRec(r, o) {
  var ru = Number(r.u) || 0, ou = Number(o.u) || 0;
  if (ru !== ou) return ru > ou;
  return JSON.stringify(r) > JSON.stringify(o);
}
/* MERGE-END */

/* ---------- 試算表 ---------- */

var _book = null;

function book_() {
  if (_book) return _book;
  var props = PropertiesService.getScriptProperties();
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  if (!ss) {
    var id = props.getProperty('SHEET_ID');
    if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(BOOK_TITLE);
    props.setProperty('SHEET_ID', ss.getId());
  }
  _book = ss;
  ensureSheets_(ss);
  return ss;
}

function ensureSheets_(ss) {
  var sh = ss.getSheetByName(DATA_SHEET);
  if (!sh) {
    var first = ss.getSheets()[0];
    // 新建立的試算表只有一張空白的「工作表1」，直接改名使用
    if (ss.getSheets().length === 1 && first.getLastRow() === 0) { sh = first; sh.setName(DATA_SHEET); }
    else sh = ss.insertSheet(DATA_SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['鍵值', '說明', '更新時間', '段數', '內容（網站自動讀寫，請勿修改）']])
      .setFontWeight('bold').setBackground('#dbeafe');
    sh.setFrozenRows(1);
  }
  [[ACC_SHEET, ACC_HEAD], [MONTH_SHEET, MONTH_HEAD], [TX_SHEET, TX_HEAD]].forEach(function (p) {
    if (!ss.getSheetByName(p[0])) {
      var s = ss.insertSheet(p[0], 0);
      s.getRange(1, 1, 1, p[1].length).setValues([p[1]]).setFontWeight('bold').setBackground('#fef3c7');
      s.setFrozenRows(1);
    }
  });
  return sh;
}

function dataSheet_() {
  return book_().getSheetByName(DATA_SHEET) || ensureSheets_(book_());
}

/** 找到某個鍵值所在的列（找不到回傳 0） */
function findRow_(sh, key) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var keys = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < keys.length; i++) if (String(keys[i][0]) === key) return i + 2;
  return 0;
}

function readKey_(key) {
  var sh = dataSheet_();
  var r = findRow_(sh, key);
  if (!r) return null;
  var n = Number(sh.getRange(r, 4).getValue() || 0);
  if (!n) return null;
  var vals = sh.getRange(r, 5, 1, n).getValues()[0];
  return vals.map(function (v) { return String(v); }).join('');
}

function writeKey_(key, str, note) {
  var sh = dataSheet_();
  str = String(str || '');
  var parts = [];
  for (var i = 0; i < str.length; i += CELL) parts.push(str.substring(i, i + CELL));
  if (!parts.length) parts.push('');
  var r = findRow_(sh, key);
  if (!r) { r = Math.max(sh.getLastRow(), 1) + 1; }
  var oldN = Number(sh.getRange(r, 4).getValue() || 0);
  var need = 4 + Math.max(parts.length, oldN);
  if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
  // 內容欄設成純文字，避免以 = 或 + 開頭的字被當成公式
  sh.getRange(r, 5, 1, parts.length).setNumberFormat('@').setValues([parts]);
  if (oldN > parts.length) sh.getRange(r, 5 + parts.length, 1, oldN - parts.length).clearContent();
  sh.getRange(r, 1, 1, 4).setValues([[key, note || '', new Date(), parts.length]]);
}

/* ---------- 給人看的報表 ---------- */

var TX_HEAD = ['日期', '類型', '帳戶', '轉入帳戶', '分類', '金額', '備註'];
var MONTH_HEAD = ['月份', '收入', '支出', '結餘', '筆數'];
var ACC_HEAD = ['帳戶', '種類', '期初餘額', '目前餘額'];
var KIND_ZH = { out: '支出', 'in': '收入', tr: '轉帳' };
var ACC_TYPE_ZH = { cash: '現金', bank: '銀行', card: '信用卡', ewallet: '電子支付', other: '其他' };

/** 文字開頭是 = + - @ 時加上 '，避免被試算表當成公式執行 */
function txt_(s) {
  s = String(s == null ? '' : s);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function num_(n) {
  n = Number(n);
  return isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/** 從合併後的帳本算出三張報表需要的列（純計算，方便測試） */
function reportRows_(b) {
  var live = function (k) { return (b[k] || []).filter(function (r) { return !r.del; }); };
  var accName = {}, catName = {};
  (b.accounts || []).forEach(function (a) { accName[a.id] = a.name || ''; });
  (b.cats || []).forEach(function (c) { catName[c.id] = c.name || ''; });
  var tx = live('tx').filter(function (t) { return /^\d{4}-\d{2}-\d{2}$/.test(String(t.d)) && num_(t.amt) > 0; });
  tx.sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : (Number(y.u) || 0) - (Number(x.u) || 0); });

  var txRows = tx.map(function (t) {
    return [t.d, KIND_ZH[t.kind] || '', txt_(accName[t.acc] || ''), txt_(t.kind === 'tr' ? (accName[t.to] || '') : ''),
            txt_(t.kind === 'tr' ? '' : (catName[t.cat] || '')), num_(t.amt), txt_(t.note || '')];
  });

  var months = {};
  tx.forEach(function (t) {
    var m = t.d.slice(0, 7);
    var o = months[m] || (months[m] = { i: 0, o: 0, n: 0 });
    o.n++;
    if (t.kind === 'in') o.i += num_(t.amt);
    else if (t.kind === 'out') o.o += num_(t.amt);
  });
  var monthRows = Object.keys(months).sort().reverse().map(function (m) {
    var o = months[m];
    return [m, num_(o.i), num_(o.o), num_(o.i - o.o), o.n];
  });

  var bal = {};
  live('accounts').forEach(function (a) { bal[a.id] = num_(a.init); });
  tx.forEach(function (t) {
    var v = num_(t.amt);
    if (t.kind === 'in' && t.acc in bal) bal[t.acc] += v;
    if ((t.kind === 'out' || t.kind === 'tr') && t.acc in bal) bal[t.acc] -= v;
    if (t.kind === 'tr' && t.to in bal) bal[t.to] += v;
  });
  var accRows = live('accounts').sort(function (x, y) { return (x.o || 0) - (y.o || 0); }).map(function (a) {
    return [txt_(a.name || ''), ACC_TYPE_ZH[a.type] || '其他', num_(a.init), num_(bal[a.id])];
  });
  return { tx: txRows, month: monthRows, acc: accRows };
}

function writeTable_(sh, head, rows) {
  var W = head.length;
  if (sh.getMaxColumns() < W) sh.insertColumnsAfter(sh.getMaxColumns(), W - sh.getMaxColumns());
  sh.getRange(1, 1, 1, W).setValues([head]).setFontWeight('bold').setBackground('#fef3c7');
  var old = sh.getLastRow();
  if (old > 1) sh.getRange(2, 1, old - 1, W).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, W).setValues(rows);
}

function refreshReports_(b) {
  try {
    var ss = book_();
    var rows = reportRows_(b);
    writeTable_(ss.getSheetByName(TX_SHEET), TX_HEAD, rows.tx);
    writeTable_(ss.getSheetByName(MONTH_SHEET), MONTH_HEAD, rows.month);
    writeTable_(ss.getSheetByName(ACC_SHEET), ACC_HEAD, rows.acc);
  } catch (e) { /* 報表失敗不影響存檔 */ }
}

/* ---------- 其他工具 ---------- */

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
