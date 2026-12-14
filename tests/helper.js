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

  // H7 分期付款：已經繳了幾期、一期一期記、繳完最後一期就停、本本恭喜、設定頁顯示進度
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 10));
    await page.click('[data-act="guide-skip"]');
    await page.click('[data-act="go"][data-v="settings"]'); await page.click('[data-act="rec-new"]');
    await page.fill('#i-name', '手機'); await page.fill('#i-amt', '1500'); await page.selectOption('#i-day', '15');
    await page.click('[data-act="i-mode"][data-k="inst"]');
    const sum = () => page.textContent('#i-sum');
    if (!/填好總共幾期/.test(await sum())) bad.push('還沒填期數的說明：' + await sum());
    await page.fill('#i-n', '12'); await page.fill('#i-paid', '3');
    if (!/從 1\/15 開始記第 4 期，2027\/9\/15 繳完第 12 期就停（每期 \$1,500，總共 \$18,000）/.test(await sum())) bad.push('說明：' + await sum());
    for (const [n, p, msg] of [['', '0', '總共幾期'], ['12.5', '0', '總共幾期'], ['12', '-1', '0 或正整數'], ['12', '12', '已經全部繳完']]) {
      await page.fill('#i-n', n); await page.fill('#i-paid', p); await page.click('[data-act="rec-save"]'); await toastHas(page, msg);
    }
    await page.fill('#i-n', '12'); await page.fill('#i-paid', '3');
    await page.click('[data-act="rec-save"]'); await sheetOff(page);
    let row = await page.textContent('[data-act="rec-edit"]');
    if (!/分期 3\/12 期 · 還剩 9 期/.test(row) || !/下次 1\/15/.test(row)) bad.push('設定頁：' + row);
    // 3/20 打開：記了第 4、5、6 期
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 3, 20)); await page.reload(); await page.waitForSelector('.hb');
    let b = await book(page), ph = b.tx.filter(t => t.rec && !t.del).sort((x, y) => x.d < y.d ? -1 : 1);
    if (ph.map(t => t.d + ' ' + t.note).join() !== ['2027-01-15 手機（第 4/12 期）', '2027-02-15 手機（第 5/12 期）', '2027-03-15 手機（第 6/12 期）'].join()) bad.push('3/20：' + ph.map(t => t.note));
    await page.click('[data-act="go"][data-v="settings"]'); row = await page.textContent('[data-act="rec-edit"]');
    if (!/分期 6\/12 期 · 還剩 6 期/.test(row) || !/下次 4\/15/.test(row)) bad.push('3/20 設定頁：' + row);
    await page.click('[data-act="rec-edit"]');
    if (await page.inputValue('#i-n') !== '12' || await page.inputValue('#i-paid') !== '3') bad.push('修改時帶出的期數不對');
    if (!/下一期是第 7 期，2027\/9\/15 繳完第 12 期就停/.test(await sum())) bad.push('修改時的說明：' + await sum());
    await page.keyboard.press('Escape'); await sheetOff(page);
    // 9/15 當天打開：第 12 期記好，本本恭喜
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 9, 15)); await page.reload(); await page.waitForSelector('.hb');
    if (!/繳完最後一期了/.test(await bub(page))) bad.push('最後一期沒有恭喜：' + await bub(page));
    // 一年後：不再記
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2028, 9, 1)); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page); ph = b.tx.filter(t => t.rec && !t.del);
    if (ph.length !== 9 || ph.some(t => t.pi > 12) || Math.max(...ph.map(t => t.pi)) !== 12) bad.push('繳完後還在記：' + ph.length + ' 筆');
    if (/繳完最後一期/.test(await bub(page))) bad.push('之後每次打開都恭喜');
    await page.click('[data-act="go"][data-v="settings"]'); row = await page.textContent('[data-act="rec-edit"]');
    if (!/已繳完 12 期/.test(row) || /下次/.test(row)) bad.push('繳完後設定頁：' + row);
    // 繳完的排在後面；一般的固定支出照常
    await page.evaluate(() => { put('rec', { id: 'zz', name: '房租', kind: 'out', amt: 1, acc: 'a-cash', cat: 'c-home', day: 1, from: '2028-10', o: 9 }); render(); });
    const names = await page.$$eval('[data-act="rec-edit"] .mid > div:first-child', a => a.map(x => x.textContent));
    if (names.join() !== '房租,手機') bad.push('排序：' + names);
    // 分期改回每個月一直記（9/1 改）：不補記分期結束後那一年，從 9/15 開始照常記、沒有期數
    await page.click('[data-act="rec-edit"]:has-text("手機")'); await page.click('[data-act="i-mode"][data-k="always"]');
    await page.click('[data-act="rec-save"]'); await sheetOff(page);
    b = await book(page);
    const r = b.rec.find(x => x.name === '手機');
    if (r.n !== 0) bad.push('改回一直記：' + JSON.stringify(r));
    if (b.tx.filter(t => t.rec === r.id && !t.del).length !== 9) bad.push('改回一直記時補記了分期結束後的月份');
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2028, 10, 20)); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page);
    const after = b.tx.filter(t => t.rec === r.id && !t.del && t.d > '2027-09-15').map(t => t.d + ' ' + t.note);
    if (after.join() !== '2028-09-15 手機,2028-10-15 手機') bad.push('改回一直記之後：' + after);
    await ctx.close();
    result('H7 分期付款：已繳幾期、一期一期記、繳完就停並恭喜一次、進度與排序、檢查輸入', bad);
  }

  // H8 這個月還可以花：收入（含還沒入帳的固定收入）－固定支出（已扣＋還沒扣）－其他已花；轉帳不算；刪掉的那個月不算；分期結束不算
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 8));
    await page.click('[data-act="guide-skip"]');
    if (await page.$('.spend')) bad.push('什麼都沒有時也出現');
    await page.evaluate(() => {
      const R = (id, name, kind, amt, day, extra) => put('rec', Object.assign({ id, name, kind, amt, acc: 'a-bank', cat: kind === 'in' ? 'c-salary' : 'c-home', day, from: '2026-12', o: 1 }, extra || {}));
      R('rent', '房租', 'out', 12000, 5); R('sal', '薪水', 'in', 38000, 10); R('ph', '手機費', 'out', 499, 20);
      R('old', '舊分期', 'out', 1000, 25, { n: 2, paid: 0 });     // 12 月、1 月兩期 → 1 月還沒扣
      R('done', '已結束分期', 'out', 777, 25, { n: 1, paid: 0 }); // 只有 12 月一期 → 1 月不算
      R('gym', '健身房', 'out', 900, 3);                          // 1/3 已經記了但被刪掉 → 這個月不算
      runRecurring();
      put('tx', { id: 'r-gym-2027-01', del: 1 });
      put('tx', { id: 'f1', kind: 'out', d: '2027-01-07', amt: 300, acc: 'a-cash', cat: 'c-food' });
      put('tx', { id: 'b1', kind: 'in', d: '2027-01-02', amt: 500, acc: 'a-cash', cat: 'c-bonus' });
      put('tx', { id: 't1', kind: 'tr', d: '2027-01-06', amt: 1000, acc: 'a-bank', to: 'a-cash' });
      put('tx', { id: 'dec', kind: 'out', d: '2026-12-30', amt: 5000, acc: 'a-cash', cat: 'c-food' });
      render();
    });
    const s = await page.evaluate(() => safeSpend());
    const want = { inGot: 500, inSoon: 38000, fixGot: 12000, fixSoon: 1499, other: 300, left: 24701, days: 24, perDay: 1029 };
    for (const k in want) if (s[k] !== want[k]) bad.push(`${k}=${s[k]}（應為 ${want[k]}）`);
    if (s.soon.map(x => x.name).join() !== '薪水,手機費,舊分期') bad.push('還沒到的：' + s.soon.map(x => x.name));
    const card = await page.textContent('.spend');
    if (!/\$24,701/.test(card) || !/平均每天可以花 \$1,029（這個月還有 24 天）/.test(card)) bad.push('明細的卡片：' + card.slice(0, 80));
    await page.click('.spend summary');
    if (!/已入帳 \$500＋還沒入帳的固定收入 \$38,000/.test(card) || !/手機費1\/20/.test(card.replace(/\s/g, ''))) bad.push('怎麼算的：' + card);
    await page.click('[data-act="go"][data-v="budget"]');
    if (!(await page.$('.spend'))) bad.push('預算頁沒有');
    await page.click('[data-act="mon"][data-d="-1"]');
    if (await page.$('.spend')) bad.push('看上個月還出現');
    // 超支
    await page.evaluate(() => { put('tx', { id: 'big', kind: 'out', d: '2027-01-08', amt: 30000, acc: 'a-cash', cat: 'c-shop' }); U.month = mOf(dstr()); render(); });
    if (!/已經超出 \$5,299/.test(await page.textContent('.spend'))) bad.push('超支：' + await page.textContent('.spend'));
    // 沒有收入：提示怎麼設定
    await page.evaluate(() => { for (const id of ['b1']) put('tx', { id, del: 1 }); put('rec', Object.assign({}, findRec('rec', 'sal'), { del: 1 })); render(); });
    if (!/還不知道/.test(await page.textContent('.spend'))) bad.push('沒有收入：' + await page.textContent('.spend'));
    await ctx.close();
    result('H8 這個月還可以花：收入扣掉固定支出與已花、每天平均、還沒到的固定收支、超支與沒有收入', bad);
  }

  // H9 對帳：輸入實際剩多少，補記差額（銀行少了→支出、多了→收入、信用卡填卡費、投資記損益且不算進還可以花、剛好、看不懂）
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 12));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => {
      put('accounts', { id: 'a-bank', name: '銀行', type: 'bank', init: 5000, o: 2 });
      put('accounts', { id: 'a-card', name: '信用卡', type: 'card', init: -1000, o: 3 });
      put('accounts', { id: 'a-inv', name: '永豐 ETF', type: 'invest', init: 0, o: 4 });
      put('tx', { id: 's1', kind: 'in', d: '2027-01-01', amt: 40000, acc: 'a-bank', cat: 'c-salary' });
      put('tx', { id: 'i1', kind: 'tr', d: '2027-01-06', amt: 5000, acc: 'a-bank', to: 'a-inv' });
      render();
    });
    const recon = async (name, val) => {
      await page.click('[data-act="go"][data-v="accounts"]');
      await page.click(`[data-act="acc-edit"]:has-text("${name}")`);
      await page.click('#sheet [data-act="acc-recon"]');
      await page.waitForSelector('#r-act');
      await page.fill('#r-act', val);
      return page.textContent('#r-prev');
    };
    const bal = () => page.evaluate(() => balances());
    const before = await page.evaluate(() => safeSpend().left);
    // 銀行：記帳本算 40000，實際 38500 → 沒記到的花費 1500
    let pv = await recon('銀行', '40000-1500');
    if (!/少了 \$1,500/.test(pv)) bad.push('銀行預覽：' + pv);
    await page.click('[data-act="recon-save"]'); await toastHas(page, '已補記 $1,500');
    let b = await book(page), t = b.tx.find(x => x.adj === 'fix' && x.acc === 'a-bank');
    if (!t || t.kind !== 'out' || t.amt !== 1500 || t.cat !== 'c-other' || t.d !== '2027-01-12' || !/沒記到的花費/.test(t.note)) bad.push('銀行補記：' + JSON.stringify(t));
    if ((await bal())['a-bank'] !== 38500) bad.push('銀行餘額 ' + (await bal())['a-bank']);
    await page.click('[data-act="go"][data-v="list"]');
    if (!/⚖️ 銀行/.test(await page.textContent('.list'))) bad.push('明細沒有 ⚖️');
    if (await page.evaluate(() => safeSpend().left) !== before - 1500) bad.push('沒記到的花費要算進還可以花');
    // 現金：多出來 200 → 收入
    pv = await recon('現金', '200');
    if (!/多了 \$200/.test(pv)) bad.push('現金預覽：' + pv);
    await page.click('[data-act="recon-save"]'); await toastHas(page, '已補記 $200');
    b = await book(page); t = b.tx.find(x => x.adj === 'fix' && x.acc === 'a-cash');
    if (!t || t.kind !== 'in' || t.cat !== 'c-otherin') bad.push('現金補記：' + JSON.stringify(t));
    // 信用卡：填正的卡費 3000（記帳本算 1000）→ 沒記到的花費 2000，餘額 -3000
    pv = await recon('信用卡', '3000');
    if (!/少了 \$2,000/.test(pv)) bad.push('信用卡預覽：' + pv);
    await page.click('[data-act="recon-save"]'); await toastHas(page, '已補記 $2,000');
    if ((await bal())['a-card'] !== -3000) bad.push('信用卡餘額 ' + (await bal())['a-card']);
    // 投資：投了 5000，市值 5230 → 投資損益收入 230，不算進還可以花
    const left = await page.evaluate(() => safeSpend().left);
    pv = await recon('永豐 ETF', '5230');
    if (!/賺了 \$230/.test(pv) || !/投資損益/.test(pv)) bad.push('投資預覽：' + pv);
    if (!/不會算進「這個月還可以花」/.test(await page.textContent('#sheet'))) bad.push('投資說明沒出現');
    await page.click('[data-act="recon-save"]'); await toastHas(page, '已補記 $230');
    b = await book(page); t = b.tx.find(x => x.adj === 'inv');
    if (!t || t.kind !== 'in' || t.cat !== 'c-invest' || !/投資損益/.test(t.note)) bad.push('投資補記：' + JSON.stringify(t));
    if (await page.evaluate(() => safeSpend().left) !== left) bad.push('投資損益不該算進還可以花');
    pv = await recon('永豐 ETF', '5000');
    if (!/賠了 \$230/.test(pv)) bad.push('投資賠了：' + pv);
    await page.click('#sheet .pn [data-act="close"]'); await sheetOff(page);
    // 剛好對得起來：不補記
    const n = (await book(page)).tx.length;
    pv = await recon('銀行', '38,500');
    if (!/剛好對得起來/.test(pv)) bad.push('剛好：' + pv);
    await page.click('[data-act="recon-save"]'); await toastHas(page, '剛好對得起來');
    if ((await book(page)).tx.length !== n) bad.push('剛好時不該補記');
    // 看不懂、空白：不關視窗、不補記
    await recon('銀行', 'abc');
    if (!/看不懂/.test(await page.textContent('#r-prev'))) bad.push('看不懂沒提示');
    await page.click('[data-act="recon-save"]'); await toastHas(page, '金額看不懂');
    await page.fill('#r-act', ''); await page.click('[data-act="recon-save"]'); await toastHas(page, '請輸入實際的金額');
    if (!(await page.$('#r-act'))) bad.push('看不懂時視窗被關掉');
    if ((await book(page)).tx.length !== n) bad.push('看不懂時不該補記');
    // 名字跳脫
    await page.click('#sheet .pn [data-act="close"]'); await sheetOff(page);
    await page.evaluate(() => { put('accounts', { id: 'a-h', name: '<img src=x onerror=alert(1)>', type: 'bank', init: 0, o: 9 }); openSheet('recon', { id: 'a-h', actual: '' }); });
    if (await page.$('#sheet img')) bad.push('帳戶名字沒有跳脫');
    // 投資帳戶種類可以選
    await page.click('#sheet .pn [data-act="close"]'); await sheetOff(page);
    await page.click('[data-act="acc-new"]');
    if (!/📈 投資/.test(await page.textContent('#sheet'))) bad.push('新增帳戶沒有投資種類');
    await ctx.close();
    result('H9 對帳：補記差額（銀行、現金、信用卡、投資損益不算進還可以花）、剛好、看不懂、跳脫', bad);
  }

  // H10 固定轉帳＋金額會變動：每月自動轉到投資帳戶、本本問金額對不對（改金額／對，沒錯）、轉帳不算進還可以花、改自動紀錄保留 🔁
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 3));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => { put('accounts', { id: 'a-inv', name: '永豐定期定額', type: 'invest', init: 0, o: 3 }); render(); });
    await page.click('[data-act="go"][data-v="settings"]');
    await page.click('[data-act="rec-new"]');
    await page.click('[data-act="i-kind"][data-k="tr"]');
    if (await page.$('#sheet [data-act="f-cat"]')) bad.push('轉帳不該有分類');
    await page.fill('#i-name', '定期定額');
    await page.fill('#i-amt', '5000');
    await page.selectOption('#i-acc', 'a-bank');
    await page.selectOption('#i-to', 'a-bank');   // 選成一樣 → 自動換掉另一邊
    if (await page.$eval('#i-acc', e => e.value) === await page.$eval('#i-to', e => e.value)) bad.push('從和到可以一樣');
    await page.selectOption('#i-to', 'a-inv');
    await page.selectOption('#i-acc', 'a-bank');
    if (await page.$eval('#i-to', e => e.value) !== 'a-inv') bad.push('到 被改掉了');
    if (await page.$eval('#i-acc', e => e.value) !== 'a-bank') bad.push('從 不是銀行：' + await page.$eval('#i-acc', e => e.value));
    await page.selectOption('#i-day', '6');
    await page.click('[data-act="i-vary"][data-k="1"]');
    if (!/本本會問你實際金額/.test(await page.textContent('#i-sum'))) bad.push('說明沒寫會問金額');
    await page.click('[data-act="rec-save"]'); await sheetOff(page);
    let b = await book(page), r = b.rec.find(x => x.name === '定期定額');
    if (!r || r.kind !== 'tr' || r.to !== 'a-inv' || r.acc !== 'a-bank' || r.vary !== 1 || r.cat) bad.push('存的固定轉帳：' + JSON.stringify(r));
    if (!/永豐定期定額/.test(await page.textContent('.card:has([data-act="rec-new"])'))) bad.push('設定頁沒寫轉到哪');
    // 轉去投資的錢先扣掉（還沒轉也算），不算成固定支出
    await page.evaluate(() => put('tx', { id: 'sal', kind: 'in', d: '2027-01-01', amt: 40000, acc: 'a-bank', cat: 'c-salary' }));
    let ss = await page.evaluate(() => safeSpend());
    if (ss.invSoon !== 5000 || ss.invGot || ss.fixSoon || ss.left !== 35000) bad.push('還沒轉的投資：' + JSON.stringify(ss));
    if (ss.soon.length !== 1 || !ss.soon[0].inv) bad.push('還沒到的清單：' + JSON.stringify(ss.soon));
    // 1/6：自動記好，本本問金額
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 1, 6)); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page); let t = b.tx.find(x => x.rec === r.id);
    if (!t || t.kind !== 'tr' || t.to !== 'a-inv' || t.amt !== 5000 || t.vary !== 1 || t.cat) bad.push('自動記的轉帳：' + JSON.stringify(t));
    let bb = await bub(page);
    if (!/定期定額 \$5,000（1\/6）的金額對嗎/.test(bb)) bad.push('本本沒問金額：' + bb);
    if (!/❓待確認/.test(await page.textContent('.list'))) bad.push('明細沒有待確認');
    ss = await page.evaluate(() => safeSpend());
    if (ss.fixGot || ss.other) bad.push('轉帳被算成花費');
    if (ss.invGot !== 5000 || ss.invSoon || ss.left !== 35000) bad.push('轉了之後只扣一次：' + JSON.stringify(ss));
    await page.click('.spend summary');
    if (!/轉去投資已轉\$5,000＋還沒轉\$0/.test((await page.textContent('.spend')).replace(/\s/g, ''))) bad.push('怎麼算的沒有投資：' + await page.textContent('.spend'));
    // 改金額：實際扣 5003
    await page.click('.hb [data-act="tx-edit"]');
    await page.fill('#f-amt', '5003'); await page.click('[data-act="tx-save"]'); await sheetOff(page);
    b = await book(page); t = b.tx.find(x => x.id === t.id);
    if (t.vary || t.rec !== r.id || t.amt !== 5003) bad.push('改金額後：' + JSON.stringify(t));
    if ((await page.evaluate(() => safeSpend().left)) !== 34997) bad.push('改金額後還可以花不對');
    // 從投資拿回來＝可以花；繳卡費、領現金不影響
    const left0 = await page.evaluate(() => safeSpend().left);
    await page.evaluate(() => {
      put('accounts', { id: 'a-card', name: '信用卡', type: 'card', init: 0, o: 4 });
      put('tx', { id: 'sell', kind: 'tr', d: '2027-01-06', amt: 1000, acc: 'a-inv', to: 'a-bank' });
      put('tx', { id: 'pay', kind: 'tr', d: '2027-01-06', amt: 800, acc: 'a-bank', to: 'a-card' });
      put('tx', { id: 'atm', kind: 'tr', d: '2027-01-06', amt: 600, acc: 'a-bank', to: 'a-cash' });
    });
    if ((await page.evaluate(() => safeSpend().left)) !== left0 + 1000) bad.push('從投資拿回來或其他轉帳算錯');
    await page.evaluate(() => { for (const id of ['sell', 'pay', 'atm']) put('tx', { id, del: 1 }); });
    const bal = await page.evaluate(() => balances());
    if (bal['a-inv'] !== 5003 || bal['a-bank'] !== 40000 - 5003) bad.push('餘額：' + JSON.stringify(bal));
    if (/金額對嗎/.test(await bub(page))) bad.push('改完還在問');
    // 2/6：再問一次，按「對，沒錯」
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 2, 6)); await page.reload(); await page.waitForSelector('.hb');
    if (!/\$5,000（2\/6）的金額對嗎/.test(await bub(page))) bad.push('2 月沒問：' + await bub(page));
    await page.click('[data-act="vary-ok"]'); await toastHas(page, '確認了');
    b = await book(page); t = b.tx.find(x => x.id === `r-${r.id}-2027-02`);
    if (!t || t.vary || t.amt !== 5000 || t.rec !== r.id) bad.push('確認後：' + JSON.stringify(t));
    if (/金額對嗎/.test(await bub(page))) bad.push('確認完還在問');
    // 幾個月沒打開：一次補記，一筆一筆問（舊的先問）
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 4, 7)); await page.reload(); await page.waitForSelector('.hb');
    bb = await bub(page);
    if (!/\$5,000（3\/6）的金額對嗎/.test(bb) || !/還有 1 筆要確認/.test(bb)) bad.push('多筆待確認：' + bb);
    // 改成每個月一樣：之後不再問
    await page.click('[data-act="go"][data-v="settings"]');
    await page.click(`[data-act="rec-edit"][data-id="${r.id}"]`);
    if (!(await page.$('[data-act="i-kind"][data-k="tr"].on'))) bad.push('修改時沒有選轉帳');
    await page.click('[data-act="i-vary"][data-k=""]'); await page.click('[data-act="rec-save"]'); await sheetOff(page);
    b = await book(page);
    if (b.rec.find(x => x.id === r.id).vary) bad.push('改成每月一樣後還有 vary');
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 5, 6)); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page); t = b.tx.find(x => x.id === `r-${r.id}-2027-05`);
    if (!t || t.vary) bad.push('5 月不該再問：' + JSON.stringify(t));
    // 一般固定支出：改金額後保留 🔁（之前改了會變成一般紀錄）
    await page.evaluate(() => { put('rec', { id: 'rent', name: '房租', kind: 'out', amt: 100, acc: 'a-cash', cat: 'c-home', day: 1, from: '2027-05', o: 2 }); runRecurring(); render(); });
    await page.evaluate(() => openSheet('tx', txForm(findRec('tx', 'r-rent-2027-05'))));
    await page.fill('#f-amt', '120'); await page.click('[data-act="tx-save"]'); await sheetOff(page);
    t = (await book(page)).tx.find(x => x.id === 'r-rent-2027-05');
    if (t.rec !== 'rent' || t.amt !== 120 || t.vary) bad.push('改房租後：' + JSON.stringify(t));
    await ctx.close();
    result('H10 固定轉帳與金額會變動：自動轉到投資帳戶並先從還可以花扣掉（只扣一次）、本本問金額（改金額／對，沒錯）、改自動紀錄保留 🔁', bad);
  }

  // H11 每月先存起來：先從還可以花扣掉、月底沒超支才算存到（超支只算存到一部分）、存到目標就停並恭喜一次、沒有目標一直存
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 10));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => { put('tx', { id: 's1', kind: 'in', d: '2027-01-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }); render(); });
    await page.click('[data-act="go"][data-v="settings"]');
    await page.click('[data-act="goal-new"]');
    await page.click('[data-act="goal-save"]'); await toastHas(page, '請輸入名稱');
    await page.fill('#g-name', '卡費緩衝');
    await page.click('[data-act="goal-save"]'); await toastHas(page, '請輸入每個月想先存多少');
    await page.fill('#g-amt', '2000'); await page.fill('#g-tg', '5000');
    if (!/大約 3 個月後（2027\/03）存到 \$5,000/.test(await page.textContent('#g-sum'))) bad.push('摘要：' + await page.textContent('#g-sum'));
    await page.click('[data-act="goal-save"]'); await toastHas(page, '這個月起先存 $2,000'); await sheetOff(page);
    let ss = await page.evaluate(() => safeSpend());
    if (ss.save !== 2000 || ss.left !== 28000) bad.push('1 月：' + JSON.stringify({ save: ss.save, left: ss.left }));
    if (!/已存 \$0 \/ \$5,000 · 大約再 3 個月/.test(await page.textContent('#main'))) bad.push('設定頁進度（1 月）');
    await page.click('[data-act="go"][data-v="list"]');
    let card = await page.textContent('.spend');
    if (!/\$28,000/.test(card) || !/已經先扣掉要存的 \$2,000/.test(card)) bad.push('卡片：' + card.slice(0, 120));
    await page.click('.spend summary');
    if (!/先存起來卡費緩衝－\$2,000/.test((await page.textContent('.spend')).replace(/\s/g, ''))) bad.push('怎麼算的沒有先存起來');
    // 2 月：1 月沒超支 → 存到 2000；2 月薪水 30000、花 29000 → 只剩 1000 → 超支
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 2, 10)); await page.reload(); await page.waitForSelector('.hb');
    await page.evaluate(() => { put('tx', { id: 's2', kind: 'in', d: '2027-02-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }); put('tx', { id: 'o2', kind: 'out', d: '2027-02-05', amt: 29000, acc: 'a-bank', cat: 'c-shop' }); });
    ss = await page.evaluate(() => safeSpend());
    if (ss.save !== 2000 || ss.left !== -1000) bad.push('2 月：' + JSON.stringify({ save: ss.save, left: ss.left }));
    let st = await page.evaluate(() => goalPlan().st);
    if (Object.values(st)[0].saved !== 2000) bad.push('1 月存到：' + JSON.stringify(st));
    // 3 月：2 月只存到 1000 → 共 3000；3 月只要再存 2000
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 3, 5)); await page.reload(); await page.waitForSelector('.hb');
    st = await page.evaluate(() => goalPlan().st);
    if (Object.values(st)[0].saved !== 3000) bad.push('2 月超支只算存到 1000：' + JSON.stringify(st));
    await page.evaluate(() => put('tx', { id: 's3', kind: 'in', d: '2027-03-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }));
    if ((await page.evaluate(() => safeSpend().save)) !== 2000) bad.push('3 月要存 2000');
    // 4 月：存到 5000 → 不再扣，本本恭喜一次
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 4, 2)); await page.reload(); await page.waitForSelector('.hb');
    st = await page.evaluate(() => goalPlan().st);
    const g = Object.values(st)[0];
    if (g.saved !== 5000 || g.done !== '2027-03') bad.push('存到目標：' + JSON.stringify(g));
    if ((await page.evaluate(() => safeSpend().save)) !== 0) bad.push('存到後還在扣');
    if (!/「卡費緩衝」存到 \$5,000 了/.test(await bub(page))) bad.push('沒恭喜：' + await bub(page));
    await page.click('[data-act="goal-ok"]');
    if (/存到 \$5,000 了/.test(await bub(page))) bad.push('按了太好了還在');
    await page.reload(); await page.waitForSelector('.hb');
    if (/存到 \$5,000 了/.test(await bub(page))) bad.push('重新整理後又恭喜一次');
    await page.click('[data-act="go"][data-v="settings"]');
    if (!/已經存到 \$5,000 🎉（2027\/03）/.test(await page.textContent('#main'))) bad.push('設定頁沒寫存到了');
    // 沒有目標：一直存
    await page.click('[data-act="goal-new"]');
    await page.fill('#g-name', '<b>旅行</b>'); await page.fill('#g-amt', '500');
    if (!/一直存下去/.test(await page.textContent('#g-sum'))) bad.push('沒有目標的摘要');
    await page.click('[data-act="goal-save"]'); await sheetOff(page);
    if (await page.$('#main .row b')) bad.push('名字沒有跳脫');
    if ((await page.evaluate(() => safeSpend().save)) !== 500) bad.push('沒有目標的每月 500');
    // 刪除
    await page.click('[data-act="goal-edit"]:has-text("旅行")');
    await page.click('[data-act="goal-del"]'); await page.click('[data-act="goal-del"]'); await sheetOff(page);
    if ((await page.evaluate(() => safeSpend().save)) !== 0) bad.push('刪掉後還在扣');
    await ctx.close();
    result('H11 每月先存起來：先扣掉、月底沒超支才算存到、存到目標就停並恭喜一次、沒有目標一直存、刪除', bad);
  }

  // H12 卡費提醒：結帳日算出這一期帳單、繳款日前 5 天提醒、點一下記繳費轉帳、繳了就不提醒、過了還沒繳會問、帳戶頁算銀行夠不夠
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 14));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => { put('accounts', { id: 'a-bank', name: '銀行', type: 'bank', init: 10000, o: 2 }); render(); });
    await page.click('[data-act="go"][data-v="accounts"]');
    await page.click('[data-act="acc-new"]');
    await page.fill('#a-name', '玉山卡');
    if (await page.$('#a-due')) bad.push('不是信用卡也出現繳款日');
    await page.click('[data-act="f-type"][data-k="card"]');
    await page.selectOption('#a-due', '20'); await page.selectOption('#a-cut', '5'); await page.selectOption('#a-pay', 'a-bank');
    await page.click('[data-act="acc-save"]'); await sheetOff(page);
    const card = (await book(page)).accounts.find(a => a.name === '玉山卡');
    if (!card || card.due !== 20 || card.cut !== 5 || card.pay !== 'a-bank') bad.push('存的設定：' + JSON.stringify(card));
    await page.evaluate(id => {
      put('tx', { id: 'c1', kind: 'out', d: '2027-01-03', amt: 3000, acc: id, cat: 'c-shop' });   // 結帳日前 → 這一期
      put('tx', { id: 'c2', kind: 'out', d: '2027-01-08', amt: 500, acc: id, cat: 'c-food' });    // 結帳日後 → 下一期
      render();
    }, card.id);
    let b = await page.evaluate(id => cardBill(findRec('accounts', id)), card.id);
    if (!b || b.due !== '2027-01-20' || b.amt !== 3000 || b.days !== 6) bad.push('這一期：' + JSON.stringify(b));
    let main = await page.textContent('#main');
    if (!/1\/20 要繳 · 還有 6 天/.test(main) || !/銀行 現在 \$10,000，繳完還剩 \$7,000/.test(main)) bad.push('帳戶頁：' + main.slice(0, 200));
    if (!/每月 20 號繳/.test(main)) bad.push('帳戶列沒寫繳款日');
    await page.click('[data-act="go"][data-v="list"]');
    if (/卡費/.test(await bub(page))) bad.push('還有 6 天就提醒了');
    // 1/16：還有 4 天 → 提醒，點一下記繳費
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 1, 16)); await page.reload(); await page.waitForSelector('.hb');
    if (!/玉山卡 卡費 \$3,000　1\/20 要繳（還有 4 天）/.test(await bub(page))) bad.push('沒提醒：' + await bub(page));
    await page.click('.hb [data-act="card-pay"]');
    const f = await page.evaluate(() => U.f);
    if (f.kind !== 'tr' || f.acc !== 'a-bank' || f.to !== card.id || f.amt !== '3000' || f.note !== '繳卡費') bad.push('繳費表單：' + JSON.stringify(f));
    await page.click('[data-act="tx-save"]'); await sheetOff(page);
    if (/卡費/.test(await bub(page))) bad.push('繳了還在提醒');
    await page.click('[data-act="go"][data-v="accounts"]');
    if (/卡費準備好了嗎/.test(await page.textContent('#main'))) bad.push('繳了帳戶頁還在');
    // 1/25：下一期 2/20 要繳 500（結帳日 2/5 前刷的）
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 1, 25)); await page.reload(); await page.waitForSelector('.hb');
    b = await page.evaluate(id => cardBill(findRec('accounts', id)), card.id);
    if (!b || b.due !== '2027-02-20' || b.amt !== 500) bad.push('下一期：' + JSON.stringify(b));
    // 2/22：過了還沒繳 → 問繳了嗎；錢不夠 → 帳戶頁提醒差多少
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 2, 22)); await page.reload(); await page.waitForSelector('.hb');
    if (!/\$500　2\/20 要繳（已經過了 2 天，繳了嗎？）/.test(await bub(page))) bad.push('過了沒問：' + await bub(page));
    await page.evaluate(() => { put('tx', { id: 'big', kind: 'out', d: '2027-02-21', amt: 6800, acc: 'a-bank', cat: 'c-shop' }); });
    await page.click('[data-act="go"][data-v="accounts"]');
    if (!/不夠繳，還差 \$300/.test(await page.textContent('#main'))) bad.push('不夠繳：' + await page.textContent('#main'));
    // 3/1：過了一週以上就不再提（換下一期）
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 3, 1)); await page.reload(); await page.waitForSelector('.hb');
    b = await page.evaluate(id => cardBill(findRec('accounts', id)), card.id);
    if (!b || b.due !== '2027-03-20') bad.push('過了一週：' + JSON.stringify(b));
    // 沒有結帳日：用現在欠的；繳款日前 20 天內繳過就不提醒
    const nc = await page.evaluate(() => {
      put('accounts', { id: 'a-nc', name: '<i>沒結帳日</i>', type: 'card', init: -1200, o: 9, due: 3, pay: 'a-bank' });
      const before = cardBill(findRec('accounts', 'a-nc'));
      put('tx', { id: 'p-nc', kind: 'tr', d: '2027-03-01', amt: 1200, acc: 'a-bank', to: 'a-nc' });
      const after = cardBill(findRec('accounts', 'a-nc'));
      render(); return { before, after };
    });
    if (nc.before.amt !== 1200 || nc.before.days !== 2 || nc.after.amt !== 0) bad.push('沒有結帳日：' + JSON.stringify(nc));
    await page.evaluate(() => put('tx', { id: 'p-nc', del: 1 }));
    await page.click('[data-act="go"][data-v="list"]');
    if (await page.$('.hb i')) bad.push('帳戶名字沒有跳脫');
    // 改成不是信用卡：設定拿掉
    await page.evaluate(() => openSheet('acc', { id: 'a-nc', name: 'x', type: 'bank', init: '0', due: '3', cut: '', pay: 'a-bank' }));
    await page.click('[data-act="acc-save"]'); await sheetOff(page);
    const x = (await book(page)).accounts.find(a => a.id === 'a-nc');
    if (x.due || x.pay) bad.push('改成銀行還留著繳款日：' + JSON.stringify(x));
    await ctx.close();
    result('H12 卡費提醒：結帳日算帳單、前 5 天提醒、點一下記繳費、繳了不提醒、過了會問、銀行夠不夠、沒有結帳日', bad);
  }

  // H13 本本幫我分預算：可以分配＝收入－固定－投資－先存，留 1 成備用，照過去花費比例分（不含固定支出），套用、清掉、看不懂、沒有可分的
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 3, 10));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => {
      put('accounts', { id: 'a-inv', name: '投資', type: 'invest', init: 0, o: 3 });
      put('rec', { id: 'rent', name: '房租', kind: 'out', amt: 10000, acc: 'a-bank', cat: 'c-home', day: 5, from: '2027-01', o: 1 });
      put('rec', { id: 'etf', name: '定期定額', kind: 'tr', amt: 5000, acc: 'a-bank', to: 'a-inv', day: 6, from: '2027-01', o: 2 });
      put('goals', { id: 'g1', name: '存錢', amt: 2000, from: '2027-03', o: 1 });
      for (const m of ['01', '02']) {
        put('tx', { id: 'f' + m, kind: 'out', d: `2027-${m}-10`, amt: 6000, acc: 'a-cash', cat: 'c-food' });
        put('tx', { id: 's' + m, kind: 'out', d: `2027-${m}-11`, amt: 2000, acc: 'a-cash', cat: 'c-shop' });
      }
      put('tx', { id: 'inc', kind: 'in', d: '2027-03-01', amt: 40000, acc: 'a-bank', cat: 'c-salary' });
      put('tx', { id: 'm1', kind: 'out', d: '2027-03-02', amt: 9999, acc: 'a-cash', cat: 'c-other' });  // 這個月的不影響比例（有過去的資料）
      put('budgets', { id: 'c:c-fun', amt: 999 });
      runRecurring(); render();
    });
    await page.click('[data-act="go"][data-v="budget"]');
    await page.click('[data-act="plan"]');
    const f = await page.evaluate(() => ({ pool: U.f.pool, reserve: U.f.reserve, src: U.f.src, rows: Object.fromEntries(U.f.rows.map(r => [r.id, r.v])) }));
    if (f.pool !== 23000 || f.reserve !== 2300) bad.push('可以分配：' + JSON.stringify(f));
    if (f.rows['c-food'] !== '15500' || f.rows['c-shop'] !== '5100' || f.rows['c-home'] !== '' || f.rows['c-fun'] !== '') bad.push('建議：' + JSON.stringify(f.rows));
    if (!/過去 2 個月的花費比例/.test(f.src)) bad.push('來源：' + f.src);
    let sh = await page.textContent('#sheet');
    if (!/每個月可以分配 \$23,000/.test(sh) || !/現在 \$999/.test(sh)) bad.push('視窗：' + sh.slice(0, 160));
    if (!/分給各分類 \$20,600，備用 \$2,400/.test(await page.textContent('#pl-foot'))) bad.push('合計：' + await page.textContent('#pl-foot'));
    const idx = await page.evaluate(() => U.f.rows.findIndex(r => r.id === 'c-food'));
    await page.fill(`[data-pl="${idx}"]`, '30000');
    if (!/分配的比可以花的多了 \$12,100/.test(await page.textContent('#pl-foot'))) bad.push('超過：' + await page.textContent('#pl-foot'));
    await page.fill(`[data-pl="${idx}"]`, 'abc');
    await page.click('[data-act="plan-apply"]'); await toastHas(page, '餐飲的金額看不懂');
    await page.fill(`[data-pl="${idx}"]`, '15000');
    await page.click('[data-act="plan-apply"]'); await toastHas(page, '改了 3 個分類'); await sheetOff(page);
    const bud = await page.evaluate(() => ({ food: budgetOf('c:c-food'), shop: budgetOf('c:c-shop'), fun: budgetOf('c:c-fun'), home: budgetOf('c:c-home') }));
    if (bud.food !== 15000 || bud.shop !== 5100 || bud.fun !== 0 || bud.home !== 0) bad.push('套用後：' + JSON.stringify(bud));
    // 有固定支出的分類：預算加上固定支出
    await page.evaluate(() => { put('tx', { id: 'h1', kind: 'out', d: '2027-02-12', amt: 1000, acc: 'a-cash', cat: 'c-home' }); });
    let home = await page.evaluate(() => planBudget().rows.find(r => r.id === 'c-home'));
    if (!(home.flex > 0) || home.amt !== home.flex + 10000) bad.push('居家含固定支出：' + JSON.stringify(home));
    // 看上個月沒有按鈕
    await page.click('[data-act="mon"][data-d="-1"]');
    if (await page.$('[data-act="plan"]')) bad.push('上個月也有按鈕');
    await ctx.close();
    // 沒有過去資料：用常見比例；沒有可以分的：提示
    const p2 = await fresh(at(2027, 3, 10));
    await p2.page.click('[data-act="guide-skip"]');
    await p2.page.evaluate(() => { put('tx', { id: 'inc', kind: 'in', d: '2027-03-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }); render(); });
    let q = await p2.page.evaluate(() => planBudget());
    if (!/常見的花費比例/.test(q.src) || !(q.rows.find(r => r.id === 'c-food').amt > 0)) bad.push('常見比例：' + JSON.stringify(q.src));
    await p2.page.evaluate(() => { put('goals', { id: 'g', name: '<b>x</b>', amt: 40000, from: '2027-03', o: 1 }); });
    await p2.page.click('[data-act="go"][data-v="budget"]');
    await p2.page.click('[data-act="plan"]');
    if (!/已經沒有可以分的了/.test(await p2.page.textContent('#sheet'))) bad.push('沒有可以分的沒提示');
    if (await p2.page.evaluate(() => U.f.rows.some(r => r.v))) bad.push('沒有可以分的還建議金額');
    await p2.ctx.close();
    result('H13 本本幫我分預算：扣掉固定、投資、先存後留 1 成備用、照過去比例分、含固定支出、套用與清掉、看不懂、沒有可分的', bad);
  }

  // H14 手動記的房貸連結到每月固定收支：算進固定支出、餘額不變、這個月不會再自動記、取消連結、重複時提醒
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 3, 20));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => {
      put('accounts', { id: 'a-bank', name: '銀行', type: 'bank', init: 100000, o: 2 });
      put('tx', { id: 'inc', kind: 'in', d: '2027-03-01', amt: 60000, acc: 'a-bank', cat: 'c-salary' });
      put('rec', { id: 'mort', name: '房貸', kind: 'out', amt: 20000, acc: 'a-bank', cat: 'c-home', day: 25, from: '2027-03', o: 1 });   // 這個月 25 號還沒到
      put('rec', { id: 'car', name: '車貸', kind: 'out', amt: 8000, acc: 'a-bank', cat: 'c-traffic', day: 15, from: '2027-04', o: 2 }); // 下個月才開始
      put('tx', { id: 'm1', kind: 'out', d: '2027-03-10', amt: 20000, acc: 'a-bank', cat: 'c-home', note: '房貸' });
      put('tx', { id: 'c1', kind: 'out', d: '2027-03-15', amt: 8000, acc: 'a-bank', cat: 'c-traffic', note: '車貸' });
      runRecurring(); render();
    });
    let ss = await page.evaluate(() => safeSpend());
    if (ss.other !== 28000 || ss.fixSoon !== 20000 || ss.left !== 12000) bad.push('連結前（房貸算了兩次）：' + JSON.stringify({ other: ss.other, fixSoon: ss.fixSoon, left: ss.left }));
    const bal0 = await page.evaluate(() => balances()['a-bank']);
    const link = async (id, rec) => {
      await page.click(`[data-act="tx-edit"][data-id="${id}"]`);
      await page.waitForSelector('#f-rec');
      await page.selectOption('#f-rec', rec);
      await page.click('[data-act="tx-save"]'); await sheetOff(page);
    };
    // 選項只列同種類的固定收支
    await page.click('[data-act="tx-edit"][data-id="m1"]');
    const opts = await page.$$eval('#f-rec option', o => o.map(x => x.textContent));
    if (opts.length !== 3 || !/不是/.test(opts[0]) || !/房貸（每月 \$20,000）/.test(opts.join())) bad.push('選項：' + opts);
    await page.click('#sheet .pn [data-act="close"]'); await sheetOff(page);
    await link('m1', 'mort'); await link('c1', 'car');
    ss = await page.evaluate(() => safeSpend());
    if (ss.other !== 0 || ss.fixGot !== 28000 || ss.fixSoon !== 0 || ss.left !== 32000) bad.push('連結後：' + JSON.stringify({ other: ss.other, fixGot: ss.fixGot, fixSoon: ss.fixSoon, left: ss.left }));
    if (await page.evaluate(() => balances()['a-bank']) !== bal0) bad.push('餘額變了');
    let b = await book(page), t = b.tx.find(x => x.id === 'm1');
    if (t.rec !== 'mort' || t.amt !== 20000 || t.note !== '房貸') bad.push('連結的紀錄：' + JSON.stringify(t));
    if (!/🔁/.test(await page.textContent(`[data-id="m1"]`))) bad.push('明細沒有 🔁');
    if (JSON.stringify(await page.evaluate(() => flexSpend('2027-03'))) !== '{}') bad.push('分預算還把房貸當日常花費：' + JSON.stringify(await page.evaluate(() => flexSpend('2027-03'))));
    // 25 號：這個月不會再自動記房貸；下個月照常
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 3, 26)); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page);
    if (b.tx.filter(x => x.rec === 'mort' && !x.del).length !== 1) bad.push('3 月房貸記了兩次');
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 4, 26)); await page.reload(); await page.waitForSelector('.hb');
    b = await book(page);
    if (!b.tx.find(x => x.id === 'r-mort-2027-04' && !x.del) || !b.tx.find(x => x.id === 'r-car-2027-04' && !x.del)) bad.push('4 月沒有照常自動記');
    // 已經自動記了又手動連結 → 提醒重複
    await page.evaluate(() => { put('tx', { id: 'm2', kind: 'out', d: '2027-04-20', amt: 20000, acc: 'a-bank', cat: 'c-home', note: '房貸' }); U.month = '2027-04'; render(); });
    await page.click('[data-act="tx-edit"][data-id="m2"]'); await page.selectOption('#f-rec', 'mort');
    await page.click('[data-act="tx-save"]'); await toastHas(page, '兩筆重複了');
    // 取消連結：回到一般支出
    await page.evaluate(() => { U.month = '2027-03'; render(); });
    await link('m1', '');
    t = (await book(page)).tx.find(x => x.id === 'm1');
    if (t.rec) bad.push('取消連結後還有 rec');
    // 轉帳只列轉帳的固定收支；沒有同種類時不顯示
    await page.evaluate(() => openSheet('tx', Object.assign(txForm(), { kind: 'tr' })));
    if (await page.$('#f-rec')) bad.push('沒有固定轉帳也顯示');
    await page.click('#sheet .pn [data-act="close"]'); await sheetOff(page);
    await ctx.close();
    result('H14 手動記的房貸連結到固定收支：算進固定支出、餘額不變、這個月不再自動記、下個月照常、重複提醒、取消連結', bad);
  }

  // H15 生活帳戶補錢提醒：算出郵局要放多少（還可以花＋從郵局扣的固定支出＋從郵局繳的卡費－現在有的）、到日子才提醒、轉了就不提醒、這個月不用、下個月再提醒
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 3, 1));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => {
      put('accounts', { id: 'a-bank', name: '永豐', type: 'bank', init: 50000, o: 2 });
      put('accounts', { id: 'a-post', name: '郵局', type: 'bank', init: 1500, o: 3 });
      put('accounts', { id: 'a-card', name: '聯邦卡', type: 'card', init: 0, o: 4, due: 2, pay: 'a-post' });
      put('accounts', { id: 'a-inv', name: '0050', type: 'invest', init: 0, o: 5 });
      put('tx', { id: 'inc', kind: 'in', d: '2027-03-01', amt: 40000, acc: 'a-bank', cat: 'c-salary' });
      put('tx', { id: 'sw', kind: 'out', d: '2027-03-01', amt: 3000, acc: 'a-card', cat: 'c-shop' });
      put('rec', { id: 'ph', name: '手機費', kind: 'out', amt: 1000, acc: 'a-post', cat: 'c-daily', day: 20, from: '2027-03', o: 1 });
      put('rec', { id: 'etf', name: '0050', kind: 'tr', amt: 5000, acc: 'a-bank', to: 'a-inv', day: 16, from: '2027-03', o: 2 });
      render();
    });
    await page.click('[data-act="go"][data-v="accounts"]');
    await page.click('[data-act="acc-edit"]:has-text("郵局")');
    await page.selectOption('#a-fd', '2'); await page.selectOption('#a-ff', 'a-bank');
    await page.click('[data-act="acc-save"]'); await sheetOff(page);
    const post = (await book(page)).accounts.find(a => a.id === 'a-post');
    if (post.fillDay !== 2 || post.fillFrom !== 'a-bank') bad.push('存的設定：' + JSON.stringify(post));
    const n = await page.evaluate(() => fillNeed(findRec('accounts', 'a-post')));
    if (n.left !== 31000 || n.fixed !== 1000 || n.card !== 3000 || n.need !== 35000 || n.have !== 1500 || n.add !== 33500) bad.push('要放多少：' + JSON.stringify(n));
    let main = await page.textContent('#main');
    if (!/郵局 要放多少錢/.test(main) || !/還要從永豐轉 \$33,500 過來/.test(main) || !/聯邦卡 \$3,000/.test(main)) bad.push('帳戶頁：' + main.slice(0, 300));
    await page.click('[data-act="go"][data-v="list"]');
    if (/要補/.test(await bub(page))) bad.push('還沒到日子就提醒');
    // 3/2：提醒，點一下記轉帳
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 3, 2)); await page.reload(); await page.waitForSelector('.hb');
    if (!/郵局 要補 \$33,500（從永豐轉過來）/.test(await bub(page))) bad.push('沒提醒：' + await bub(page));
    await page.click('.hb [data-act="fill-tr"]');
    const f = await page.evaluate(() => U.f);
    if (f.kind !== 'tr' || f.acc !== 'a-bank' || f.to !== 'a-post' || f.amt !== '33500') bad.push('轉帳表單：' + JSON.stringify(f));
    await page.click('[data-act="tx-save"]'); await sheetOff(page);
    if (/要補/.test(await bub(page))) bad.push('轉了還在提醒');
    if ((await page.evaluate(() => safeSpend().left)) !== 31000) bad.push('自己帳戶之間轉帳影響了還可以花');
    await page.click('[data-act="go"][data-v="accounts"]');
    if (!/夠了 👍/.test(await page.textContent('#main'))) bad.push('轉了帳戶頁沒寫夠了');
    // 4/2：下個月再提醒；按「這個月不用」
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 4, 2)); await page.reload(); await page.waitForSelector('.hb');
    await page.evaluate(() => put('tx', { id: 'inc4', kind: 'in', d: '2027-04-01', amt: 40000, acc: 'a-bank', cat: 'c-salary' }));
    await page.reload(); await page.waitForSelector('.hb');
    if (!/郵局 要補/.test(await bub(page))) bad.push('4 月沒提醒：' + await bub(page));
    await page.click('[data-act="fill-skip"]'); await toastHas(page, '這個月不提醒了');
    if (/要補/.test(await bub(page))) bad.push('按了這個月不用還在');
    // 改成投資帳戶：設定拿掉
    await page.evaluate(() => openSheet('acc', { id: 'a-post', name: '郵局', type: 'invest', init: '1500', due: '', cut: '', pay: '', fillDay: '2', fillFrom: 'a-bank' }));
    await page.click('[data-act="acc-save"]'); await sheetOff(page);
    const p2 = (await book(page)).accounts.find(a => a.id === 'a-post');
    if (p2.fillDay || p2.fillFrom) bad.push('改成投資還留著：' + JSON.stringify(p2));
    await ctx.close();
    result('H15 生活帳戶補錢提醒：算出要補多少、到日子才提醒、點一下記轉帳、轉了就停、不影響還可以花、這個月不用、下個月再提醒', bad);
  }

  // H16 預留：先從還可以花扣掉、花掉了改算實際金額（少花／多花）、刪掉花費會回到預留、下個月的到時候才扣、上個月沒花的還看得到、不用了、刪除預留保留花費
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 10));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => { put('tx', { id: 's1', kind: 'in', d: '2027-01-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }); render(); });
    const left = () => page.evaluate(() => safeSpend().left);
    if (await left() !== 30000) bad.push('一開始：' + await left());
    await page.click('[data-act="resv-new"]');
    await page.click('[data-act="resv-save"]'); await toastHas(page, '請輸入要做什麼');
    await page.fill('#v-name', '生日餐');
    await page.click('[data-act="resv-save"]'); await toastHas(page, '請輸入大概要花多少');
    await page.fill('#v-amt', '2000'); await page.click('[data-act="v-cat"][data-id="c-food"]');
    await page.click('[data-act="resv-save"]'); await toastHas(page, '先幫你預留 $2,000 給「生日餐」'); await sheetOff(page);
    if (await left() !== 28000) bad.push('預留後：' + await left());
    let card = (await page.textContent('.spend')).replace(/\s/g, '');
    if (!card.includes('已經先扣掉預留的$2,000') || !card.includes('生日餐－$2,000')) bad.push('卡片：' + card.slice(0, 200));
    await page.click('.spend summary');
    if (!(await page.textContent('.spend')).replace(/\s/g, '').includes('預留生日餐－$2,000')) bad.push('怎麼算的沒有預留');
    // 花掉了：帶好金額、分類、備註，改成實際 1850
    await page.click('.resv [data-act="resv-spend"]');
    if (await page.inputValue('#f-amt') !== '2000' || await page.inputValue('#f-note') !== '生日餐') bad.push('記一筆沒帶好');
    if (!(await page.textContent('#sheet')).includes('這筆是預留的「生日餐」')) bad.push('沒有預留提示');
    if (!(await page.getAttribute('[data-act="f-cat"][data-id="c-food"]', 'class')).includes('on')) bad.push('分類沒帶好');
    await page.fill('#f-amt', '1850'); await page.click('[data-act="tx-save"]');
    await toastHas(page, '比預留少花 $150'); await sheetOff(page);
    let ss = await page.evaluate(() => safeSpend());
    if (ss.left !== 28150 || ss.resv !== 0 || ss.other !== 1850) bad.push('花掉後：' + JSON.stringify({ left: ss.left, resv: ss.resv, other: ss.other }));
    if (!(await page.textContent('.resv')).replace(/\s/g, '').includes('預留$2,000，實際花$1,850，省下$150')) bad.push('已花掉顯示：' + await page.textContent('.resv'));
    // 改那筆花費成 2300：多花，不會又跳預留提示
    const tid = await page.evaluate(() => allTx().find(t => t.resv).id);
    await page.click(`[data-act="tx-edit"][data-id="${tid}"]`); await page.fill('#f-amt', '2300'); await page.click('[data-act="tx-save"]');
    await toastHas(page, '已修改'); await sheetOff(page);
    if (await left() !== 27700) bad.push('多花後：' + await left());
    // 刪掉那筆花費 → 預留回來
    await page.click(`[data-act="tx-edit"][data-id="${tid}"]`); await page.click('[data-act="tx-del"]'); await page.click('[data-act="tx-del"]'); await sheetOff(page);
    if (await left() !== 28000) bad.push('刪掉花費後預留應該回來：' + await left());
    // 下個月的預留：這個月不扣，2 月才扣；1 月沒花的生日餐 2 月還看得到
    await page.click('[data-act="resv-new"]'); await page.fill('#v-name', '送禮'); await page.fill('#v-amt', '1000');
    await page.click('[data-act="v-month"][data-k="2027-02"]'); await page.click('[data-act="resv-save"]'); await sheetOff(page);
    if (await left() !== 28000) bad.push('下個月的預留不該扣這個月：' + await left());
    if (!(await page.textContent('.resv')).includes('2 月要用')) bad.push('下個月的預留沒顯示');
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 2, 3)); await page.reload(); await page.waitForSelector('.hb');
    await page.evaluate(() => { put('tx', { id: 's2', kind: 'in', d: '2027-02-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }); render(); });
    if (await left() !== 29000) bad.push('2 月扣送禮：' + await left());
    if (!(await page.textContent('.resv')).includes('1 月預留的，還沒花')) bad.push('上個月沒花的沒顯示');
    // 送禮不用了
    const gid = await page.evaluate(() => resvs().find(v => v.name === '送禮').id);
    await page.click(`[data-act="resv-edit"][data-id="${gid}"]`); await page.click('[data-act="resv-del"]'); await page.click('[data-act="resv-del"]');
    await toastHas(page, '預留的錢放回'); await sheetOff(page);
    if (await left() !== 30000) bad.push('不用了：' + await left());
    // 生日餐 2 月才花掉：花費留著，刪除預留只拿掉連結
    const bid = await page.evaluate(() => resvs().find(v => v.name === '生日餐').id);
    await page.click(`.resv [data-act="resv-spend"][data-id="${bid}"]`); await page.click('[data-act="tx-save"]'); await sheetOff(page);
    if (await left() !== 28000) bad.push('2 月花掉生日餐：' + await left());
    await page.click(`[data-act="resv-edit"][data-id="${bid}"]`);
    if (await page.$('#sheet [data-act="resv-spend"]')) bad.push('已花掉不該再有花掉了按鈕');
    await page.click('[data-act="resv-del"]'); await page.click('[data-act="resv-del"]'); await toastHas(page, '花費紀錄還在'); await sheetOff(page);
    const b = await book(page), t2 = b.tx.find(t => t.note === '生日餐' && !t.del && t.d.startsWith('2027-02'));
    if (!t2 || t2.resv) bad.push('刪除預留後花費應該保留、連結拿掉：' + JSON.stringify(t2));
    if (await left() !== 28000) bad.push('刪除預留不影響花費：' + await left());
    await ctx.close();
    result('H16 預留：先扣、花掉了改算實際（少花／多花）、刪花費回到預留、下個月到時候才扣、上個月沒花的看得到、不用了、刪預留保留花費', bad);
  }

  // H17 動用存款：勾了才加進還可以花、一般轉帳不算、從投資轉出不用勾也不重複、取消勾選、明細顯示、提醒
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 10));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => {
      put('accounts', { id: 'a-save', name: '永豐', type: 'bank', init: 100000, o: 3 });
      put('accounts', { id: 'a-inv', name: '定期定額', type: 'invest', init: 50000, o: 4 });
      put('tx', { id: 's1', kind: 'in', d: '2027-01-01', amt: 20000, acc: 'a-bank', cat: 'c-salary' });
      put('tx', { id: 'o1', kind: 'out', d: '2027-01-05', amt: 21000, acc: 'a-bank', cat: 'c-shop' }); render();
    });
    const left = () => page.evaluate(() => safeSpend().left);
    if (await left() !== -1000) bad.push('一開始：' + await left());
    // 一般轉帳（領現金）：不算
    await page.click('#fab'); await page.click('[data-act="f-kind"][data-k="tr"]');
    await page.selectOption('#f-acc', 'a-bank'); await page.selectOption('#f-to', 'a-cash'); await page.fill('#f-amt', '3000');
    if (!(await page.$('[data-act="f-draw"]'))) bad.push('轉帳沒有動用存款選項');
    await page.click('[data-act="tx-save"]'); await sheetOff(page);
    if (await left() !== -1000) bad.push('領現金不該算：' + await left());
    // 動用存款：永豐 → 銀行 5000，勾選
    await page.click('#fab'); await page.click('[data-act="f-kind"][data-k="tr"]');
    await page.selectOption('#f-acc', 'a-save'); await page.selectOption('#f-to', 'a-bank'); await page.fill('#f-amt', '5000');
    await page.click('[data-act="f-draw"]');
    if (await page.getAttribute('[data-act="f-draw"]', 'aria-pressed') !== 'true') bad.push('勾選沒反應');
    await page.click('[data-act="tx-save"]'); await sheetOff(page);
    let ss = await page.evaluate(() => safeSpend());
    if (ss.left !== 4000 || ss.draw !== 5000) bad.push('動用存款後：' + JSON.stringify({ left: ss.left, draw: ss.draw }));
    const card = (await page.textContent('.spend')).replace(/\s/g, '');
    if (!card.includes('這個月動用了存款$5,000')) bad.push('沒有提醒：' + card.slice(0, 160));
    await page.click('.spend summary');
    if (!(await page.textContent('.spend')).replace(/\s/g, '').includes('從存款拿出來')) bad.push('怎麼算的沒有從存款拿出來');
    if (!(await page.textContent('#main')).includes('動用存款')) bad.push('明細沒標動用存款');
    const id = await page.evaluate(() => allTx().find(t => t.draw).id);
    // 從投資轉出：沒有選項、加回一次
    await page.click('#fab'); await page.click('[data-act="f-kind"][data-k="tr"]');
    await page.selectOption('#f-acc', 'a-inv');
    if (await page.$('[data-act="f-draw"]')) bad.push('從投資轉出不該有選項');
    await page.selectOption('#f-to', 'a-bank'); await page.fill('#f-amt', '2000'); await page.click('[data-act="tx-save"]'); await sheetOff(page);
    if (await left() !== 6000) bad.push('投資轉出加回一次：' + await left());
    // 取消勾選
    await page.click(`[data-act="tx-edit"][data-id="${id}"]`);
    if (await page.getAttribute('[data-act="f-draw"]', 'aria-pressed') !== 'true') bad.push('修改時沒保留勾選');
    await page.click('[data-act="f-draw"]'); await page.click('[data-act="tx-save"]'); await sheetOff(page);
    if (await left() !== 1000) bad.push('取消勾選後：' + await left());
    const b = await book(page);
    if (b.tx.find(t => t.id === id).draw) bad.push('取消後還有 draw');
    // 下個月不受影響
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 2, 3)); await page.reload(); await page.waitForSelector('.hb');
    if ((await page.evaluate(() => safeSpend().draw)) !== 0) bad.push('2 月不該有動用存款');
    await ctx.close();
    result('H17 動用存款：勾了才加進還可以花、領現金不算、投資轉出不重複、修改保留與取消、明細標示、提醒', bad);
  }

  // H18 年度費用：每月平均先存、繳費月份提醒、用存好的錢付（只算差額）、提早繳之後不再存、今年已繳從下個月存、下一年重新存、刪除
  {
    const bad = [], { ctx, page } = await fresh(at(2026, 12, 14));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => { put('tx', { id: 's0', kind: 'in', d: '2026-12-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }); render(); });
    const left = () => page.evaluate(() => safeSpend().left);
    await page.click('[data-act="go"][data-v="settings"]');
    await page.click('[data-act="ann-new"]');
    await page.click('[data-act="ann-save"]'); await toastHas(page, '請輸入名稱');
    await page.fill('#y-name', '年度保費'); await page.fill('#y-amt', '7040');
    if (await page.inputValue('#y-mon') !== '12') bad.push('預設月份應該是這個月');
    if (!/全部從這個月的還可以花先扣掉/.test(await page.textContent('#y-sum'))) bad.push('沒勾已繳的摘要：' + await page.textContent('#y-sum'));
    await page.click('[data-act="y-paid"]');
    if (!/從 1 月開始，每個月先存 \$587，存 12 個月，2027 年 12 月剛好有 \$7,040/.test(await page.textContent('#y-sum'))) bad.push('摘要：' + await page.textContent('#y-sum'));
    await page.click('[data-act="ann-save"]'); await toastHas(page, '每個月先存 $587'); await sheetOff(page);
    if (await left() !== 30000) bad.push('12 月已繳不該扣：' + await left());
    if (await page.evaluate(() => annDue().length)) bad.push('今年已繳不該提醒');
    // 2027 年 1～11 月每月 587，12 月 583
    const each = await page.evaluate(() => { const out = []; for (let k = 1; k <= 12; k++) out.push(annMonth('2027-' + String(k).padStart(2, '0')).save); return out; });
    if (each.slice(0, 11).some(x => x !== 587) || each[11] !== 583 || each.reduce((a, b) => a + b, 0) !== 7040) bad.push('每月存：' + each);
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 3, 5)); await page.reload(); await page.waitForSelector('.hb');
    await page.evaluate(() => { put('tx', { id: 's3', kind: 'in', d: '2027-03-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }); render(); });
    if (await left() !== 29413) bad.push('3 月：' + await left());
    let card = (await page.textContent('.spend')).replace(/\s/g, '');
    if (!card.includes('已經先存年度費用$587')) bad.push('卡片：' + card.slice(0, 160));
    await page.click('[data-act="go"][data-v="settings"]');
    if (!/已存 \$1,761 \/ \$7,040/.test(await page.textContent('#main'))) bad.push('設定頁已存（1～3 月）');
    // 12 月：提醒、記一筆繳費（實際 7100，多付 60）
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 12, 3)); await page.reload(); await page.waitForSelector('.hb');
    await page.evaluate(() => { put('tx', { id: 's12', kind: 'in', d: '2027-12-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }); render(); });
    if (!/年度保費 \$7,040/.test(await bub(page))) bad.push('沒提醒：' + await bub(page));
    if (await left() !== 30000 - 583) bad.push('12 月繳費前：' + await left());
    await page.click('.hb [data-act="ann-pay"]');
    if (await page.inputValue('#f-amt') !== '7040' || !(await page.textContent('#sheet')).includes('2027 年 12 月的繳費')) bad.push('繳費表單沒帶好');
    await page.fill('#f-amt', '7100'); await page.click('[data-act="tx-save"]'); await sheetOff(page);
    let ss = await page.evaluate(() => safeSpend());
    if (ss.left !== 30000 - 583 - 60 || ss.other !== 0) bad.push('繳費後只扣多付的 60：' + JSON.stringify({ left: ss.left, other: ss.other, adj: ss.annAdj }));
    if (/年度保費/.test(await bub(page))) bad.push('繳了還在提醒');
    // 2028 年 1 月：重新存下一年
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2028, 1, 5)); await page.reload(); await page.waitForSelector('.hb');
    if ((await page.evaluate(() => annMonth('2028-01').save)) !== 587) bad.push('下一年沒重新存');
    // 提早繳：2028 年 3 月就繳了 → 4 月起不再存，3 月只算差額
    const id = await page.evaluate(() => annuals()[0].id);
    await page.evaluate(id => put('tx', { id: 'early', kind: 'out', d: '2028-03-10', amt: 7040, acc: 'a-bank', cat: 'c-other', ann: id, cy: '2028-12' }), id);
    const e = await page.evaluate(() => [annMonth('2028-03').save, annMonth('2028-03').adj, annMonth('2028-04').save, annMonth('2028-12').save]);
    if (e[0] !== 587 || e[1] !== 7040 - 587 * 3 || e[2] !== 0 || e[3] !== 0) bad.push('提早繳：' + e);
    // 年中才設定：6 月設、12 月繳 → 存 7 個月剛好 7040；這個月就要繳且還沒繳 → 全部這個月扣
    const mid = await page.evaluate(() => { const a = { amt: 7040, mon: 12, from: '2028-06', first: '2028-12' }, c = annCycle(a, '2028-12'); let x = 0; for (let k = c.S; k <= c.D; k = addMonth(k, 1)) x += annSave(a, c, k); return [c.n, x]; });
    if (mid[0] !== 7 || mid[1] !== 7040) bad.push('年中設定：' + mid);
    const now = await page.evaluate(() => { const a = { amt: 3000, mon: 1, from: '2028-01', first: '2028-01' }; return annSave(a, annCycle(a, '2028-01'), '2028-01'); });
    if (now !== 3000) bad.push('這個月就要繳：' + now);
    // 刪除：繳費紀錄照一般花費算
    await page.click('[data-act="go"][data-v="settings"]');
    await page.click(`[data-act="ann-edit"][data-id="${id}"]`); await page.click('[data-act="ann-del"]'); await page.click('[data-act="ann-del"]'); await sheetOff(page);
    if ((await page.evaluate(() => safeSpend('2028-03').other)) !== 7040) bad.push('刪除後繳費照一般花費算');
    await ctx.close();
    result('H18 年度費用：每月平均先存、今年已繳從下個月存、繳費月提醒、用存好的錢付只算差額、下一年重新存、提早繳不再存、刪除', bad);
  }

  // H19 提前存入年度費用：存一部分之後每月少存、全部存滿之後不用再存、從還可以花扣掉、繳費只算差額、刪除提前存入、預覽與上限
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 10));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => {
      put('tx', { id: 's1', kind: 'in', d: '2027-01-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' });
      put('tx', { id: 'b1', kind: 'in', d: '2027-01-08', amt: 20000, acc: 'a-bank', cat: 'c-salary', note: '獎金' });
      put('annual', { id: 'y-car', name: '車險', amt: 16018, mon: 5, acc: 'a-bank', cat: 'c-other', from: '2027-01', first: '2027-05', o: 1 }); render();
    });
    const sched = () => page.evaluate(() => { const a = findRec('annual', 'y-car'); return [1, 2, 3, 4, 5].map(k => annSave(a, annCycle(a, '2027-05'), '2027-0' + k)); });
    let sc = await sched();
    if (sc.join() !== '3204,3204,3204,3204,3202') bad.push('原本每月：' + sc);
    if ((await page.evaluate(() => safeSpend().left)) !== 50000 - 3204) bad.push('1 月還可以花：' + await page.evaluate(() => safeSpend().left));
    await page.click('[data-act="go"][data-v="settings"]');
    await page.click('[data-act="ann-edit"][data-id="y-car"]');
    if (!/已存 \$3,204 \/ \$16,018，還差 \$12,814/.test(await page.textContent('#sheet'))) bad.push('編輯視窗進度：' + (await page.textContent('#sheet')).slice(0, 200));
    await page.click('[data-act="annx-new"]');
    await page.fill('#x-amt', '20000');
    if (!/最多只要再存 \$12,814/.test(await page.textContent('#x-prev'))) bad.push('上限預覽');
    await page.click('[data-act="annx-save"]'); await toastHas(page, '最多只要再存 $12,814');
    await page.fill('#x-amt', '10000');
    if (!/存入後還差 \$2,814，之後每月大約只要存 \$704/.test(await page.textContent('#x-prev'))) bad.push('預覽：' + await page.textContent('#x-prev'));
    await page.click('[data-act="annx-save"]'); await toastHas(page, '已存入 $10,000，之後每月只要存 $704');
    if (!(await page.textContent('#sheet')).includes('1 月提前存入')) bad.push('回到編輯視窗沒看到提前存入');
    sc = await sched();
    if (sc[0] !== 13204 || sc.slice(1).reduce((a, b) => a + b, 0) !== 2814 || sc[1] !== 704) bad.push('存一部分後：' + sc);
    if ((await page.evaluate(() => safeSpend().left)) !== 50000 - 13204) bad.push('1 月還可以花扣掉提前存入：' + await page.evaluate(() => safeSpend().left));
    // 全部存滿
    await page.click('[data-act="annx-new"]'); await page.click('[data-act="annx-fill"]');
    if (await page.inputValue('#x-amt') !== '2814') bad.push('全部存滿金額：' + await page.inputValue('#x-amt'));
    await page.click('[data-act="annx-save"]'); await toastHas(page, '存滿了');
    sc = await sched();
    if (sc.join() !== '16018,0,0,0,0') bad.push('存滿後：' + sc);
    if ((await page.$('#sheet [data-act="annx-new"]'))) bad.push('存滿了不該再有提前存入');
    await page.keyboard.press('Escape'); await sheetOff(page);
    if (!/已經存滿了/.test(await page.textContent('#main'))) bad.push('設定頁沒顯示存滿');
    // 5 月繳費 16018：只算差額 0
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 5, 3)); await page.reload(); await page.waitForSelector('.hb');
    await page.evaluate(() => { put('tx', { id: 's5', kind: 'in', d: '2027-05-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' }); put('tx', { id: 'pay', kind: 'out', d: '2027-05-03', amt: 16018, acc: 'a-bank', cat: 'c-other', ann: 'y-car', cy: '2027-05' }); });
    if ((await page.evaluate(() => safeSpend().left)) !== 30000) bad.push('5 月繳費後：' + await page.evaluate(() => safeSpend().left));
    // 刪除提前存入（回到 1 月看）：恢復每月平均
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 1, 20)); await page.reload(); await page.waitForSelector('.hb');
    await page.evaluate(() => put('tx', { id: 'pay', del: 1 }));
    await page.click('[data-act="go"][data-v="settings"]'); await page.click('[data-act="ann-edit"][data-id="y-car"]');
    for (let i = 0; i < 2; i++) { const d = await page.$('#sheet [data-act="annx-del"]'); await d.click(); await page.click('#sheet [data-act="annx-del"]'); await toastHas(page, '已刪除提前存入'); }
    sc = await sched();
    if (sc.join() !== '3204,3204,3204,3204,3202') bad.push('刪除後：' + sc);
    await ctx.close();
    result('H19 提前存入年度費用：存一部分後每月少存、全部存滿不用再存、從還可以花扣掉、繳費只算差額、上限與預覽、刪除', bad);
  }

  // H20 固定轉帳跟著年度費用：金額每月自動算（只算從轉入帳戶繳的）、提前存入後變少、存滿那個月不記、不影響還可以花、換回每個月一樣
  {
    const bad = [], { ctx, page } = await fresh(at(2027, 1, 3));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => {
      put('accounts', { id: 'a-yd', name: '元大', type: 'bank', init: 0, o: 3 });
      put('tx', { id: 's1', kind: 'in', d: '2027-01-01', amt: 30000, acc: 'a-bank', cat: 'c-salary' });
      put('annual', { id: 'y-ins', name: '保險', amt: 7040, mon: 12, acc: 'a-yd', cat: 'c-other', from: '2027-01', first: '2027-12', o: 1 });
      put('annual', { id: 'y-car', name: '車險', amt: 16018, mon: 5, acc: 'a-yd', cat: 'c-other', from: '2027-01', first: '2027-05', o: 2 });
      put('annual', { id: 'y-tax', name: '牌照稅', amt: 1200, mon: 4, acc: 'a-bank', cat: 'c-other', from: '2027-01', first: '2027-04', o: 3 }); render();
    });
    await page.click('[data-act="go"][data-v="settings"]'); await page.click('[data-act="rec-new"]');
    await page.click('[data-act="i-kind"][data-k="tr"]');
    await page.fill('#i-name', '年度費用存到元大');
    await page.selectOption('#i-acc', 'a-bank'); await page.selectOption('#i-to', 'a-yd');
    await page.click('[data-act="i-vary"][data-k="ann"]');
    if (await page.$('#i-amt')) bad.push('跟著年度費用不該能填金額');
    const sum = await page.textContent('#i-sum');
    if (!/這個月：\$3,791（保險 \$587、車險 \$3,204）/.test(sum)) bad.push('摘要：' + sum);
    await page.selectOption('#i-day', '5'); await page.click('[data-act="rec-save"]'); await sheetOff(page);
    if (!/跟著年度費用/.test(await page.textContent('#main'))) bad.push('設定頁沒標示');
    // 1 月 5 號：自動記 3791，不影響還可以花（年度費用已經扣過）
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 1, 6)); await page.reload(); await page.waitForSelector('.hb');
    let tx = await page.evaluate(() => allTx().filter(t => t.rec && t.kind === 'tr').map(t => [t.d, t.amt]));
    if (JSON.stringify(tx) !== '[["2027-01-05",3791]]') bad.push('1 月：' + JSON.stringify(tx));
    if ((await page.evaluate(() => safeSpend().left)) !== 30000 - 587 - 3204 - 300) bad.push('還可以花（轉帳不再扣，年度費用照常扣）：' + await page.evaluate(() => safeSpend().left));
    // 1 月提前存滿車險 → 2 月只轉保險 587
    await page.evaluate(() => put('annx', { id: 'x1', ann: 'y-car', cy: '2027-05', m: '2027-01', amt: 12814 }));
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 2, 6)); await page.reload(); await page.waitForSelector('.hb');
    tx = await page.evaluate(() => allTx().filter(t => t.rec && t.kind === 'tr').map(t => [t.d, t.amt]));
    if (JSON.stringify(tx[1]) !== '["2027-02-05",587]') bad.push('2 月：' + JSON.stringify(tx));
    // 算出來是 0 的月份不記：把保險也存滿 → 3 月沒有轉帳，之後也不會補
    await page.evaluate(() => put('annx', { id: 'x2', ann: 'y-ins', cy: '2027-12', m: '2027-02', amt: 7040 - 1174 }));
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 3, 6)); await page.reload(); await page.waitForSelector('.hb');
    tx = await page.evaluate(() => allTx().filter(t => t.rec && t.kind === 'tr').map(t => [t.d, t.amt]));
    if (tx.length !== 2) bad.push('存滿那個月不該記：' + JSON.stringify(tx));
    if (!(await page.evaluate(() => { const r = recs()[0]; return !!findRec('tx', `r-${r.id}-2027-03`); }))) bad.push('0 的月份要留刪除紀錄');
    // 換回每個月一樣
    const rid = await page.evaluate(() => recs()[0].id);
    await page.click('[data-act="go"][data-v="settings"]'); await page.click(`[data-act="rec-edit"][data-id="${rid}"]`);
    await page.click('[data-act="i-vary"][data-k=""]'); await page.fill('#i-amt', '1000'); await page.click('[data-act="rec-save"]'); await sheetOff(page);
    const r = await page.evaluate(() => recs()[0]);
    if (r.follow || r.amt !== 1000) bad.push('換回每個月一樣：' + JSON.stringify(r));
    await ctx.close();
    result('H20 固定轉帳跟著年度費用：每月自動算、只算轉入帳戶繳的、提前存入後變少、0 的月份不記、不影響還可以花、換回固定金額', bad);
  }

  // H21 月初結算：上個月剩的錢問要不要存起來（點一下開好轉帳）、存了或這次不用就不再問、刪掉轉帳會再問、超支提醒、不影響這個月可以花
  {
    const bad = [], { ctx, page } = await fresh(at(2026, 12, 3));
    await page.click('[data-act="guide-skip"]');
    await page.evaluate(() => {
      put('accounts', { id: 'a-post', name: '郵局', type: 'bank', init: 0, o: 3, fillDay: 2, fillFrom: 'a-yf' });
      put('accounts', { id: 'a-yf', name: '永豐', type: 'bank', init: 0, o: 4 });
      put('accounts', { id: 'a-inv', name: '定期定額', type: 'invest', init: 0, o: 5 });
      put('tx', { id: 's1', kind: 'in', d: '2026-12-01', amt: 30000, acc: 'a-post', cat: 'c-salary' });
      put('tx', { id: 'e1', kind: 'out', d: '2026-12-10', amt: 25000, acc: 'a-post', cat: 'c-food' }); render();
    });
    if (/上個月/.test(await page.textContent('.hb'))) bad.push('12 月不該結算（11 月沒有收入）');
    // 1 月：上個月還剩 5000
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 1, 2)); await page.reload(); await page.waitForSelector('.hb');
    let hb = await page.textContent('.hb');
    if (!/上個月（12 月）還剩 \$5,000/.test(hb)) bad.push('1 月沒提醒餘款：' + hb);
    const before = await page.evaluate(() => safeSpend().left);
    await page.click('[data-act="settle-save"]');
    const f = await page.evaluate(() => U.f);
    if (f.kind !== 'tr' || f.acc !== 'a-post' || f.to !== 'a-yf' || f.amt !== '5000' || f.settle !== '2026-12') bad.push('轉帳沒填好：' + JSON.stringify(f));
    if (await page.$('[data-act="f-draw"]')) bad.push('結算轉帳不該出現動用存款');
    if (!/12 月的餘款/.test(await page.textContent('#sheet'))) bad.push('轉帳視窗沒標示餘款');
    await page.click('[data-act="tx-save"]'); await sheetOff(page);
    hb = await page.textContent('.hb');
    if (/上個月/.test(hb)) bad.push('存了還在提醒');
    if ((await page.evaluate(() => safeSpend().left)) !== before) bad.push('存起來不該影響這個月可以花');
    if ((await page.evaluate(() => safeSpend('2026-12').left)) !== 5000) bad.push('上個月的可以花不該變');
    if ((await page.evaluate(() => cfg.settleTo)) !== 'a-yf') bad.push('沒記住存到哪裡');
    // 刪掉那筆轉帳 → 又會問
    await page.evaluate(() => { const t = allTx().find(x => x.settle); put('tx', { id: t.id, del: 1 }); render(); });
    if (!/還剩 \$5,000/.test(await page.textContent('.hb'))) bad.push('刪掉轉帳後要再問');
    // 這次不用 → 不再問（重新整理也一樣）
    await page.click('[data-act="settle-skip"]');
    await page.reload(); await page.waitForSelector('.hb');
    if (/上個月/.test(await page.textContent('.hb'))) bad.push('這次不用之後還在問');
    // 存到投資帳戶也不從這個月扣
    await page.evaluate(() => { put('tx', { id: 'st2', kind: 'tr', d: '2027-01-02', amt: 1000, acc: 'a-post', to: 'a-inv', settle: '2026-12' }); });
    if ((await page.evaluate(() => safeSpend().left)) !== before) bad.push('存到投資帳戶不該從這個月扣');
    // 2 月：1 月超支 → 提醒，知道了就不再出現
    await page.evaluate(() => {
      put('tx', { id: 's2', kind: 'in', d: '2027-01-05', amt: 1000, acc: 'a-post', cat: 'c-salary' });
      put('tx', { id: 'e2', kind: 'out', d: '2027-01-06', amt: 3000, acc: 'a-post', cat: 'c-food' });
    });
    await page.evaluate(t => localStorage.setItem('test-now', t), at(2027, 2, 1)); await page.reload(); await page.waitForSelector('.hb');
    hb = await page.textContent('.hb');
    if (!/上個月（1 月）超支了 \$2,000/.test(hb)) bad.push('超支沒提醒：' + hb);
    if (await page.$('[data-act="settle-save"]')) bad.push('超支不該有存起來');
    await page.click('[data-act="settle-skip"]');
    if (/上個月/.test(await page.textContent('.hb'))) bad.push('知道了之後還在');
    await ctx.close();
    result('H21 月初結算：上個月餘款點一下開好轉帳、存了或這次不用就不再問、刪掉轉帳會再問、超支提醒、不影響這個月可以花', bad);
  }

  result('H6 沒有錯誤訊息', errors);
  await browser.close(); srv.close();
  process.exit(fail ? 1 : 0);
})();
