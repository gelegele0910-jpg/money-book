// 小幫手本本：第一次打開的引導、快速記帳按鈕（點一下、長按、復原）、打開 App 的提醒與連續天數、每月固定收支自動記（換日、刪除不復活、多台裝置不重複）
// 用法：node tests/helper.js
const { chromium } = require('playwright');
const { start, blockExternal } = require('./server');

let fail = 0;
function result(name, bad) { if (bad.length) fail++; console.log((bad.length ? 'FAIL ' : 'PASS ') + name + (bad.length ? '\n   ' + bad.slice(0, 10).join('\n   ') : '')); }

// 假時鐘：localStorage 的 test-now（毫秒）存在時，Date.now() 與 new Date() 都從那個時間開始走
const FAKE = () => {
  const t = +localStorage.getItem('test-now'); if (!t) return;
  const R = Date, off = t - R.now();
  class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } }
  window.Date = D;
};
const at = (y, m, d, hh = 12) => new Date(y, m - 1, d, hh).getTime();

(async () => {
  const srv = await start();
  const browser = await chromium.launch();
  const errors = [];
  async function fresh(now) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
    await ctx.addInitScript(FAKE);
    const page = await ctx.newPage(); await blockExternal(page);
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
    await page.goto(srv.url);
    if (now) { await page.evaluate(t => localStorage.setItem('test-now', t), now); await page.reload(); }
    await page.waitForSelector('#tabs button');
    return { ctx, page };
  }
  const toastHas = (page, s) => page.waitForFunction(s => { const t = document.querySelector('#toast'); return t.classList.contains('on') && t.textContent.includes(s); }, s);
  const sheetOff = page => page.waitForFunction(() => !document.querySelector('#sheet').classList.contains('on'));
  const book = page => page.evaluate(() => JSON.parse(localStorage.getItem('mb-book')));
  const bub = page => page.textContent('.hb .bub');

  // H1 第一次打開：本本打招呼 → 勾選錢包 → 輸入金額 → 帳戶設好
  {
    const bad = [], { ctx, page } = await fresh();
    if (!/我是本本/.test(await bub(page))) bad.push('第一次打開沒有打招呼');
    await page.click('[data-act="guide"]');
    const names = await page.$$eval('.accq button', a => a.map(b => [b.textContent.trim(), b.classList.contains('on')]));
    if (!names.some(([t, on]) => /現金/.test(t) && on) || !names.some(([t, on]) => /信用卡/.test(t) && !on)) bad.push('錢包預設勾選不對：' + JSON.stringify(names));
    await page.click('.accq button:has-text("銀行")');      // 不勾銀行
    await page.click('.accq button:has-text("信用卡")');
    await page.click('.accq button:has-text("悠遊卡")');
    await page.click('[data-act="g-next"]');
    const labels = await page.$$eval('.balq label', a => a.map(x => x.textContent));
    if (labels.length !== 3 || labels.some(t => /銀行/.test(t))) bad.push('第二步的錢包：' + labels);
    if (!labels.some(t => /信用卡.*還沒繳的卡費/.test(t))) bad.push('信用卡沒有說明要填卡費');
    await page.fill('[data-g="a-cash"]', '1,500');
    await page.fill('[data-g="n-card"]', 'abc'); await page.click('[data-act="g-save"]'); await toastHas(page, '信用卡');
    await page.fill('[data-g="n-card"]', '3000');
    await page.fill('[data-g="n-easy"]', '150+50');
    await page.click('[data-act="g-save"]');
    await page.waitForSelector('#sheet h2:has-text("設定好了")');
    const b = await book(page), acc = n => b.accounts.find(a => a.name === n && !a.del);
    if (!acc('現金') || acc('現金').init !== 1500) bad.push('現金期初：' + JSON.stringify(acc('現金')));
    if (!acc('銀行') || acc('銀行').init !== 0) bad.push('沒勾的銀行被改了');
    if (!acc('信用卡') || acc('信用卡').init !== -3000 || acc('信用卡').type !== 'card') bad.push('信用卡：' + JSON.stringify(acc('信用卡')));
    if (!acc('悠遊卡') || acc('悠遊卡').init !== 200) bad.push('悠遊卡：' + JSON.stringify(acc('悠遊卡')));
    await page.click('#sheet .pn [data-act="close"]'); await sheetOff(page);
    if (/我是本本/.test(await bub(page))) bad.push('設定完還在打招呼');
    await page.reload(); await page.waitForSelector('.hb');
    if (/我是本本/.test(await bub(page))) bad.push('重新整理又出現打招呼');
    // 再叫一次：已有的帳戶都勾好、金額帶出來（信用卡顯示成正的卡費）
    await page.click('[data-act="go"][data-v="settings"]'); await page.click('.card [data-act="guide"]'); await page.click('[data-act="g-next"]');
    const vals = await page.$$eval('.balq input', a => a.map(i => i.value));
    if (vals.join() !== '1500,,3000,200') bad.push('再設定一次帶出的金額：' + vals);
    await page.click('[data-act="g-back"]'); await page.click('#sheet .pn [data-act="close"]'); await sheetOff(page);
    await ctx.close();
    // 不用了 → 不再出現；按旁邊關掉也一樣
    for (const how of ['skip', 'overlay']) {
      const { ctx, page } = await fresh();
      if (how === 'skip') { await page.click('[data-act="guide-skip"]'); await toastHas(page, '小幫手本本'); }
      else { await page.click('[data-act="guide"]'); await page.mouse.click(195, 30); await sheetOff(page); }
      await page.reload(); await page.waitForSelector('.hb');
      if (/我是本本/.test(await bub(page))) bad.push(how + ' 之後又出現打招呼');
      await ctx.close();
    }
    result('H1 第一次打開：本本引導設定錢包（勾選、金額算式、信用卡變負數、跳過）', bad);
  }

  // H2 已經在記帳的人不會跳出引導；打開 App 的提醒與連續天數
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 20, 21));
    await page.evaluate(() => { put('tx', { id: 'old', kind: 'out', d: '2027-01-17', amt: 10, acc: 'a-cash', cat: 'c-food' }); render(); });
    let t = await bub(page);
    if (/我是本本/.test(t)) bad.push('有紀錄的人還跳出引導');
    if (!/晚安！今天還沒記帳喔/.test(t)) bad.push('沒記帳的提醒：' + t);
    if (!(await page.$('.hb svg'))) bad.push('沒有本本');
    await page.evaluate(() => {
      for (const d of ['2027-01-18', '2027-01-19']) put('tx', { id: 'k' + d, kind: 'out', d, amt: 10, acc: 'a-cash', cat: 'c-food' });
      put('tx', { id: 'r-x-2027-01', kind: 'out', d: '2027-01-20', amt: 99, acc: 'a-cash', cat: 'c-food', rec: 'x' }); render();
    });
    t = await bub(page);
    if (!/今天還沒記帳/.test(t)) bad.push('自動記的固定收支不能算今天記過：' + t);
    await page.evaluate(() => { put('tx', { id: 'today', kind: 'out', d: '2027-01-20', amt: 10, acc: 'a-cash', cat: 'c-food' }); render(); });
    t = await bub(page);
    if (!/今天記了 1 筆/.test(t) || !/連續記帳 4 天/.test(t)) bad.push('記過之後：' + t);
    const ids = await page.$$eval('[id]', a => a.map(e => e.id)), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    if (dup.length) bad.push('重複 id：' + dup);
    await ctx.close();
    result('H2 打開 App 提醒今天還沒記帳、記了之後顯示連續天數（固定收支不算）', bad);
  }

  // H3 快速記帳按鈕：新增、點一下記好、復原、長按先改金額、修改與刪除
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 2, 3, 8));
    await page.click('[data-act="guide-skip"]');
    await page.click('.hb [data-act="qk-new"]');
    await page.fill('#i-name', '早餐'); await page.fill('#i-amt', '');
    await page.click('[data-act="qk-save"]'); await toastHas(page, '請輸入金額');
    await page.fill('#i-amt', '45+30');
    await page.click('[data-act="qk-save"]'); await sheetOff(page);
    const qb = '.hb [data-act="qk"]';
    if (!/早餐 75/.test(await page.textContent(qb))) bad.push('按鈕文字：' + await page.textContent(qb));
    await page.click(qb);
    let b = await book(page), tx = b.tx.filter(t => !t.del);
    if (tx.length !== 1 || tx[0].amt !== 75 || tx[0].note !== '早餐' || tx[0].d !== '2027-02-03' || tx[0].cat !== 'c-food') bad.push('點一下記的：' + JSON.stringify(tx));
    if (!/記好了！早餐 \$75/.test(await bub(page))) bad.push('記好之後：' + await bub(page));
    await page.click('[data-act="hb-undo"]'); await toastHas(page, '已復原');
    b = await book(page);
    if (b.tx.some(t => !t.del)) bad.push('復原沒有刪掉');
    // 長按：打開記一筆，金額可以改
    const box = await page.locator(qb).boundingBox();
    await page.mouse.move(box.x + 10, box.y + 10); await page.mouse.down();
    await page.waitForSelector('#f-amt'); await page.mouse.up();
    if (await page.inputValue('#f-amt') !== '75' || await page.inputValue('#f-note') !== '早餐') bad.push('長按帶入的內容不對');
    await page.fill('#f-amt', '80'); await page.click('[data-act="tx-save"]'); await sheetOff(page);
    b = await book(page); tx = b.tx.filter(t => !t.del);
    if (tx.length !== 1 || tx[0].amt !== 80) bad.push('長按後存的：' + JSON.stringify(tx));
    // 右鍵（電腦）也一樣，而且不會同時記一筆
    await page.click(qb, { button: 'right' }); await page.waitForSelector('#f-amt');
    await page.click('#sheet .pn [data-act="close"]'); await sheetOff(page);
    if ((await book(page)).tx.filter(t => !t.del).length !== 1) bad.push('右鍵多記了一筆');
    // 修改、刪除
    await page.click('[data-act="go"][data-v="settings"]'); await page.click('[data-act="qk-edit"]');
    await page.click('[data-act="i-kind"][data-k="in"]'); await page.fill('#i-name', '零用錢'); await page.fill('#i-amt', '100');
    await page.click('[data-act="qk-save"]'); await sheetOff(page);
    b = await book(page);
    const q = b.quick.find(x => !x.del);
    if (!q || q.kind !== 'in' || q.name !== '零用錢' || !/^c-/.test(q.cat) || !b.cats.find(c => c.id === q.cat && c.kind === 'in')) bad.push('修改後：' + JSON.stringify(q));
    await page.click('[data-act="qk-edit"]'); await page.click('[data-act="qk-del"]'); await page.click('[data-act="qk-del"]'); await sheetOff(page);
    if ((await book(page)).quick.some(x => !x.del)) bad.push('沒刪掉');
    // 按鈕的帳戶被刪掉：提示，不記
    await page.evaluate(() => { put('accounts', { id: 'a-x', name: 'X', type: 'bank', init: 0, o: 9 }); put('quick', { id: 'q-x', name: '測試', kind: 'out', amt: 5, acc: 'a-x', cat: 'c-food', o: 1 }); put('accounts', { id: 'a-x', name: 'X', type: 'bank', init: 0, o: 9, del: 1 }); });
    await page.click('[data-act="go"][data-v="list"]'); await page.click(qb); await toastHas(page, '帳戶已經刪掉');
    // 名字有 HTML 也安全
    await page.evaluate(() => { put('quick', { id: 'q-h', name: '<img src=x onerror=alert(1)>', kind: 'out', amt: 1, acc: 'a-cash', cat: 'c-food', o: 2 }); render(); });
    if (await page.$('.hb img')) bad.push('按鈕名字沒有跳脫');
    await ctx.close();
    result('H3 快速記帳按鈕：點一下記好、復原、長按與右鍵先改金額、修改刪除、帳戶刪掉、跳脫', bad);
  }

  // H4 每月固定收支：日子到了自動記、補記漏掉的月份、小月、刪掉不復活、修改只影響之後
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 10));
    await page.click('[data-act="guide-skip"]');
    const addRec = async (name, amt, day, kind = 'out') => {
      await page.click('[data-act="go"][data-v="settings"]'); await page.click('[data-act="rec-new"]');
      if (kind === 'in') await page.click('[data-act="i-kind"][data-k="in"]');
      await page.fill('#i-name', name); await page.fill('#i-amt', String(amt)); await page.selectOption('#i-day', String(day));
      await page.click('[data-act="rec-save"]'); await sheetOff(page);
    };
    await addRec('房租', 12000, 5);              // 1/5 已經過了 → 從 2/5 開始
    await addRec('薪水', 38000, 10, 'in');        // 今天 → 馬上記
    await toastHas(page, '已經自動記好了');
    await addRec('訂閱', 149, 31);                // 1/31
    let b = await book(page), gen = b.tx.filter(t => t.rec && !t.del).map(t => t.d + ' ' + t.note).sort();
    if (gen.join() !== '2027-01-10 薪水') bad.push('1/10 自動記的：' + gen);
    const sal = b.tx.find(t => t.note === '薪水');
    if (sal.kind !== 'in' || sal.u !== 1 || !/^r-.+-2027-01$/.test(sal.id)) bad.push('自動記的紀錄格式：' + JSON.stringify(sal));
    const next = await page.$$eval('[data-act="rec-edit"] .muted', a => a.map(x => x.textContent));
    if (!next.some(t => /每月 5 號.*下次 2\/5/.test(t)) || !next.some(t => /月底.*下次 1\/31/.test(t))) bad.push('下次日期：' + next);
    // 跳到 3/1 才打開：補記 1/31、2/5、2/10、2/28，3/5 還沒到
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 3, 1)); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page); gen = b.tx.filter(t => t.rec && !t.del).map(t => t.d + ' ' + t.note).sort();
    if (gen.join() !== ['2027-01-10 薪水', '2027-01-31 訂閱', '2027-02-05 房租', '2027-02-10 薪水', '2027-02-28 訂閱'].join()) bad.push('3/1 補記：' + gen);
    if (!/固定收支我幫你記好了/.test(await bub(page))) bad.push('沒告訴我記了固定收支：' + await bub(page));
    const ids = b.tx.map(t => t.id); if (new Set(ids).size !== ids.length) bad.push('id 重複');
    // 刪掉 2/5 房租，重新整理不會再記
    const rent = b.tx.find(t => t.note === '房租');
    await page.evaluate(id => put('tx', { id, del: 1 }), rent.id); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page);
    if (b.tx.some(t => t.id === rent.id && !t.del)) bad.push('刪掉的自動紀錄又出現');
    // 修改房租金額：之後的月份用新金額，已經記的不變
    await page.click('[data-act="go"][data-v="settings"]'); await page.click('[data-act="rec-edit"]:has-text("房租")');
    await page.fill('#i-amt', '13000'); await page.click('[data-act="rec-save"]'); await sheetOff(page);
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 3, 6)); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page);
    const mar = b.tx.find(t => t.note === '房租' && t.d === '2027-03-05');
    if (!mar || mar.amt !== 13000) bad.push('3/5 房租：' + JSON.stringify(mar));
    // 刪掉固定收支：之後不再記，已經記的還在
    await page.click('[data-act="go"][data-v="settings"]'); await page.click('[data-act="rec-edit"]:has-text("訂閱")');
    await page.click('[data-act="rec-del"]'); await page.click('[data-act="rec-del"]'); await sheetOff(page);
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 4, 30)); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page);
    const sub = b.tx.filter(t => t.note === '訂閱' && !t.del).map(t => t.d);
    if (sub.join() !== '2027-01-31,2027-02-28') bad.push('刪掉後的訂閱：' + sub);
    // 明細上看得到 🔁
    await page.click('[data-act="go"][data-v="list"]');
    if (!(await page.textContent('#main')).includes('🔁')) bad.push('明細沒有 🔁');
    await ctx.close();
    result('H4 固定收支：從下次開始、補記漏掉的月份、月底遇小月、刪掉不復活、改金額只影響之後', bad);
  }

  // H5 多台裝置：同一個月各自自動記也只有一筆；別台刪掉的同步回來不復活；舊版雲端沒有新清單也不會弄丟
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 5, 20));
    const r = await page.evaluate(() => {
      const rec = { id: 'rr', name: '房租', kind: 'out', amt: 100, acc: 'a-cash', cat: 'c-home', day: 1, from: '2027-05', o: 1, u: 5 };
      const mk = () => mergeBook(newBook(), { rec: [rec] });
      B = mk(); runRecurring(); const devA = JSON.parse(JSON.stringify(B));
      B = mk(); runRecurring(); const devB = JSON.parse(JSON.stringify(B));
      const both = mergeBook(devA, devB), n = both.tx.filter(t => t.rec === 'rr').length;
      const tomb = mergeBook(devA, { tx: [{ id: 'r-rr-2027-05', del: 1, u: 9 }] });
      B = tomb; runRecurring(); const back = mergeBook(B, devB).tx.find(t => t.id === 'r-rr-2027-05');
      const oldCloud = mergeBook(devA, { v: 1, accounts: devA.accounts, cats: devA.cats, tx: devA.tx, budgets: [] });
      const extra = mergeBook({ future: [{ id: 'f1', u: 1 }] }, { __proto__x: [1], Bad: [{ id: 'x' }] });
      return { n, del: back && back.del, quick: oldCloud.rec.length, extra: Object.keys(extra) };
    });
    if (r.n !== 1) bad.push('兩台都記，合併後有 ' + r.n + ' 筆');
    if (r.del !== 1) bad.push('別台刪掉的同步回來復活了');
    if (r.quick !== 1) bad.push('雲端沒有新清單時本機的固定收支不見了');
    if (!r.extra.includes('future') || r.extra.includes('Bad')) bad.push('以後新增的清單：' + r.extra);
    await ctx.close();
    result('H5 多台裝置：自動記不重複、刪掉不復活、舊雲端不弄丟新清單、以後的新清單也會保留', bad);
  }

  result('H6 沒有錯誤訊息', errors);
  await browser.close(); srv.close();
  process.exit(fail ? 1 : 0);
})();
