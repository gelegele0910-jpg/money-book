// 雲端同步：兩台裝置（兩個瀏覽器）連到本機模擬的 Apps Script（真的 Code.gs + 模擬試算表）
// 用法：node tests/sync.js
const { chromium } = require('playwright');
const { start, blockExternal } = require('./server');
const { gasEnv } = require('./backend-props');
const API = 'https://script.google.com/macros/s/TEST/exec';

let fail = 0;
function result(name, bad) { if (bad.length) fail++; console.log((bad.length ? 'FAIL ' : 'PASS ') + name + (bad.length ? '\n   ' + bad.slice(0, 8).join('\n   ') : '')); }

(async () => {
  const srv = await start();
  const browser = await chromium.launch();
  const g = gasEnv(), { token } = g.setup();
  const net = { mode: 'ok', calls: 0, failNext: 0 };   // ok | down
  const errors = [];

  async function device(tok = token) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 740 } });
    await ctx.addInitScript(([api, t]) => {
      if (!localStorage.getItem('mb-cfg')) localStorage.setItem('mb-cfg', JSON.stringify({ api, token: t, theme: 'auto' }));
      // 記錄 fetch 有沒有用 keepalive
      const f = window.fetch; window.__ka = [];
      window.fetch = (u, o) => { window.__ka.push(!!(o && o.keepalive)); return f(u, o); };
    }, [API, tok]);
    const page = await ctx.newPage();
    await blockExternal(page);
    await page.route(API, async route => {
      net.calls++;
      if (net.mode === 'down' || net.failNext > 0) { if (net.failNext > 0) net.failNext--; return route.abort(); }
      const req = JSON.parse(route.request().postData());
      const out = g.post(req.fn, ...req.args);
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
    });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to fetch/.test(m.text())) errors.push('console: ' + m.text()); });
    await page.goto(srv.url);
    return page;
  }
  const syncState = (p, st) => p.waitForFunction(st => SY.st === st && !SY.busy && (st !== 'ok' || localStorage.getItem('mb-dirty') !== '1'), st, { timeout: 15000 });
  const add = (p, amt, note) => p.evaluate(([amt, note]) => { put('tx', { id: uid(), kind: 'out', d: dstr(), amt, acc: 'a-cash', cat: 'c-food', note }); render(); }, [amt, note]);
  const notes = p => p.evaluate(() => allTx().map(t => t.note).sort().join(','));
  const cloudNotes = () => JSON.parse(g.post('getBook', token).result || '{"tx":[]}').tx.filter(t => !t.del).map(t => t.note).sort().join(',');

  const A = await device(), Bp = await device();
  await syncState(A, 'ok'); await syncState(Bp, 'ok');

  // S1 兩台裝置各自記帳（其中一台離線時記的），連上後兩邊都有全部的紀錄
  {
    const bad = [];
    net.mode = 'down';
    await add(A, 100, 'A離線1'); await add(A, 50, 'A離線2');
    await syncState(A, 'err');
    if (!(await A.textContent('#sync')).includes('同步失敗')) bad.push('離線時沒顯示同步失敗');
    if ((await notes(A)) !== 'A離線1,A離線2') bad.push('離線時本機沒有保留');
    net.mode = 'ok';
    await add(Bp, 70, 'B記的'); await syncState(Bp, 'ok');
    await A.click('#sync'); await syncState(A, 'ok');
    await Bp.click('#sync'); await syncState(Bp, 'ok');
    const want = 'A離線1,A離線2,B記的';
    if ((await notes(A)) !== want) bad.push('A：' + await notes(A));
    if ((await notes(Bp)) !== want) bad.push('B：' + await notes(Bp));
    if (cloudNotes() !== want) bad.push('雲端：' + cloudNotes());
    if (!(await Bp.textContent('#main')).includes('A離線1')) bad.push('B 的畫面沒更新');
    result('S1 離線記帳、兩台裝置合併，誰的都不遺失', bad);
  }
  // S2 刪除與修改也會同步；同一筆兩邊都改，較晚改的勝出
  {
    const bad = [];
    const id = await A.evaluate(() => allTx().find(t => t.note === 'B記的').id);
    await A.evaluate(id => { put('tx', { id, del: 1 }); }, id); await syncState(A, 'ok');
    const id2 = await A.evaluate(() => allTx().find(t => t.note === 'A離線1').id);
    await Bp.evaluate(id => { put('tx', Object.assign({}, findRec('tx', id), { amt: 111 })); }, id2);
    await A.waitForTimeout(5);
    await A.evaluate(id => { put('tx', Object.assign({}, findRec('tx', id), { amt: 222 })); }, id2);
    await syncState(Bp, 'ok'); await syncState(A, 'ok');
    await Bp.click('#sync'); await syncState(Bp, 'ok');
    if ((await notes(Bp)) !== 'A離線1,A離線2') bad.push('B 沒收到刪除：' + await notes(Bp));
    const amtB = await Bp.evaluate(id => findRec('tx', id).amt, id2);
    if (amtB !== 222) bad.push('較晚的修改應勝出，B 看到 ' + amtB);
    result('S2 刪除、修改同步，較晚的修改勝出', bad);
  }
  // S3 網路閃一下：自動重試，送出的是最新資料
  {
    const bad = [];
    net.failNext = 1; const c0 = net.calls;
    await add(A, 9, '重試前');
    await A.waitForFunction(n => window.__ka.length > n, await A.evaluate(() => window.__ka.length));
    await add(A, 8, '重試中加的');
    await syncState(A, 'ok');
    if (net.calls - c0 < 2) bad.push('沒有重試');
    if (!cloudNotes().includes('重試中加的')) bad.push('重試沒有帶上最新資料：' + cloudNotes());
    result('S3 失敗自動重試且送最新資料', bad);
  }
  // S4 通行碼錯：顯示需要通行碼、不重試；改對後就能同步
  {
    const bad = [];
    const C = await device('wrong');
    await syncState(C, 'auth');
    if (!(await C.textContent('#sync')).includes('需要通行碼')) bad.push('沒提示通行碼');
    const c0 = net.calls; await C.click('#sync'); await syncState(C, 'auth');
    if (net.calls - c0 !== 1) bad.push('通行碼錯還重試了 ' + (net.calls - c0) + ' 次');
    await C.click('[data-act="go"][data-v="settings"]');
    await C.fill('#s-token', token); await C.press('#s-token', 'Tab');
    await C.click('.btn[data-act="sync-now"]'); await syncState(C, 'ok');
    if ((await notes(C)) !== 'A離線1,A離線2,重試中加的,重試前') bad.push('新裝置沒拿到雲端資料：' + await notes(C));
    // 新裝置的預設分類（u:1）不會把別台改過的名字蓋回去
    await A.evaluate(() => put('cats', Object.assign({}, findRec('cats', 'c-food'), { name: '吃飯' }))); await syncState(A, 'ok');
    const D = await device(); await syncState(D, 'ok');
    if ((await D.evaluate(() => findRec('cats', 'c-food').name)) !== '吃飯') bad.push('新裝置把分類名稱蓋回預設');
    result('S4 通行碼錯不重試、改對後同步、新裝置不蓋掉改過的分類', bad);
  }
  // S5 keepalive 只在離開頁面時用；沒送出的修改，下次打開會補送
  {
    const bad = [];
    await add(A, 1, '平常存'); await syncState(A, 'ok');
    if ((await A.evaluate(() => window.__ka)).some(x => x)) bad.push('平常存檔用了 keepalive');
    net.mode = 'down';
    await A.evaluate(() => { put('tx', { id: uid(), kind: 'out', d: dstr(), amt: 3, acc: 'a-cash', cat: 'c-food', note: '離開前' }); });
    await A.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await A.waitForFunction(() => window.__ka.includes(true));
    await syncState(A, 'err');
    if (await A.evaluate(() => localStorage.getItem('mb-dirty')) !== '1') bad.push('沒送成功卻清掉了待同步標記');
    net.mode = 'ok';
    await A.reload(); await syncState(A, 'ok');
    if (!cloudNotes().includes('離開前')) bad.push('重新打開沒有補送');
    if (await A.evaluate(() => localStorage.getItem('mb-dirty')) !== '0') bad.push('補送後待同步標記沒清掉');
    result('S5 keepalive 只在離開時用、沒送出的下次補送', bad);
  }
  result('S6 沒有頁面錯誤', errors);
  await browser.close(); srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
