// 版面：每個畫面 × 多種螢幕寬度 × 深淺色與可愛風，不能超出螢幕、文字不能被擠出來、不能被底部頁籤蓋住
// 用法：node tests/mobile.js [--shots]（--shots 另存 320 寬截圖到 tests/output/）
const { chromium } = require('playwright');
const path = require('path');
const { start, blockExternal } = require('./server');
const SHOTS = process.argv.includes('--shots');
const SIZES = [[320, 568], [360, 740], [375, 667], [414, 896], [820, 1180], [1024, 768], [1440, 900]];
const SCENES = [
  ['明細', p => p.click('[data-act="go"][data-v="list"]')],
  ['報表', p => p.click('[data-act="go"][data-v="report"]')],
  ['預算', p => p.click('[data-act="go"][data-v="budget"]')],
  ['帳戶', p => p.click('[data-act="go"][data-v="accounts"]')],
  ['設定', p => p.click('[data-act="go"][data-v="settings"]')],
  ['記一筆', async p => { await p.click('[data-act="go"][data-v="list"]'); await p.click('#fab'); }],
  ['轉帳', async p => { await p.click('[data-act="go"][data-v="list"]'); await p.click('#fab'); await p.click('[data-act="f-kind"][data-k="tr"]'); }],
  ['修改紀錄', async p => { await p.click('[data-act="go"][data-v="list"]'); await p.click('.row'); await p.click('[data-act="tx-del"]'); }],
  ['帳戶視窗', async p => { await p.click('[data-act="go"][data-v="accounts"]'); await p.click('.row'); }],
  ['分類視窗', async p => { await p.click('[data-act="go"][data-v="settings"]'); await p.click('[data-act="cat-edit"]'); }],
  ['本本引導', async p => { await p.click('[data-act="go"][data-v="settings"]'); await p.click('.card [data-act="guide"]'); }],
  ['引導金額', async p => { await p.click('[data-act="go"][data-v="settings"]'); await p.click('.card [data-act="guide"]'); await p.click('.accq button:not(.on)'); await p.click('[data-act="g-next"]'); }],
  ['快速按鈕視窗', async p => { await p.click('[data-act="go"][data-v="settings"]'); await p.click('[data-act="qk-edit"]'); }],
  ['固定收支視窗', async p => { await p.click('[data-act="go"][data-v="settings"]'); await p.click('[data-act="rec-edit"]'); }],
  ['對帳視窗', async p => { await p.click('[data-act="go"][data-v="accounts"]'); await p.click('.row'); await p.click('#sheet [data-act="acc-recon"]'); await p.fill('#r-act', '12345678'); }],
  ['固定轉帳視窗', async p => { await p.click('[data-act="go"][data-v="settings"]'); await p.click('[data-act="rec-new"]'); await p.click('[data-act="i-kind"][data-k="tr"]'); await p.click('[data-act="i-vary"][data-k="1"]'); }],
  ['本本問金額', async p => { await p.evaluate(() => { put('tx', { id: 'vary-x', kind: 'tr', d: dstr(), amt: 5000, acc: 'a-bank', to: 'a-cash', note: '永豐銀行定期定額投資扣款', rec: 'x', vary: 1 }); render(); }); await p.click('[data-act="go"][data-v="list"]'); }],
  ['存錢目標視窗', async p => { await p.click('[data-act="go"][data-v="settings"]'); await p.click('[data-act="goal-new"]'); await p.fill('#g-name', '卡費緩衝'); await p.fill('#g-amt', '2000'); await p.fill('#g-tg', '8000'); }],
  ['信用卡視窗', async p => { await p.click('[data-act="go"][data-v="accounts"]'); await p.click('[data-act="acc-new"]'); await p.click('[data-act="f-type"][data-k="card"]'); }],
  ['卡費提醒', async p => { await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 2); put('accounts', { id: 'a-cc', name: '玉山信用卡', type: 'card', init: -12345, o: 9, due: d.getDate(), pay: 'a-bank' }); put('goals', { id: 'g-x', name: '卡費緩衝', amt: 2000, target: 8000, from: mOf(dstr()), o: 1 }); render(); }); await p.click('[data-act="go"][data-v="accounts"]'); }],
  ['預留視窗', async p => { await p.evaluate(() => { put('tx', { id: 'inc-rv', kind: 'in', d: dstr(), amt: 30000, acc: 'a-bank', cat: 'c-salary' }); render(); }); await p.click('[data-act="go"][data-v="list"]'); await p.click('.resv [data-act="resv-new"]'); await p.fill('#v-name', '媽媽的生日餐（餐廳訂位）'); await p.fill('#v-amt', '2000'); }],
  ['預留清單', async p => { await p.evaluate(() => { const m = mOf(dstr()); put('tx', { id: 'inc-rv2', kind: 'in', d: dstr(), amt: 30000, acc: 'a-bank', cat: 'c-salary' }); put('resv', { id: 'v-a', name: '媽媽的生日餐（餐廳訂位）', amt: 2000, cat: 'c-food', m }); put('resv', { id: 'v-b', name: '朋友結婚禮金', amt: 3600, cat: 'c-other', m: addMonth(m, 1) }); put('resv', { id: 'v-c', name: '送禮', amt: 800, cat: 'c-shop', m }); put('tx', { id: 'rv-t', kind: 'out', d: dstr(), amt: 750, acc: 'a-cash', cat: 'c-shop', note: '送禮', resv: 'v-c' }); render(); }); await p.click('[data-act="go"][data-v="budget"]'); }],
  ['動用存款', async p => { await p.evaluate(() => { put('accounts', { id: 'a-sv', name: '永豐銀行（存款）', type: 'bank', init: 50000, o: 9 }); put('tx', { id: 'inc-dw', kind: 'in', d: dstr(), amt: 30000, acc: 'a-bank', cat: 'c-salary' }); put('tx', { id: 'dw', kind: 'tr', d: dstr(), amt: 5000, acc: 'a-sv', to: 'a-cash', draw: 1 }); render(); }); await p.click('[data-act="go"][data-v="list"]'); await p.click('#fab'); await p.click('[data-act="f-kind"][data-k="tr"]'); await p.click('[data-act="f-draw"]'); }],
  ['年度費用視窗', async p => { await p.click('[data-act="go"][data-v="settings"]'); await p.click('[data-act="ann-new"]'); await p.fill('#y-name', '汽車保險與牌照稅（全年）'); await p.fill('#y-amt', '7040'); }],
  ['年度費用提醒', async p => { await p.evaluate(() => { const m = mOf(dstr()); put('tx', { id: 'inc-an', kind: 'in', d: dstr(), amt: 30000, acc: 'a-bank', cat: 'c-salary' }); put('annual', { id: 'y-a', name: '年度保費（國泰人壽）', amt: 7040, mon: +m.slice(5), acc: 'a-bank', cat: 'c-other', from: addMonth(m, -11), first: m, o: 1 }); render(); }); await p.click('[data-act="go"][data-v="list"]'); }],
  ['提前存入', async p => { await p.evaluate(() => { const m = mOf(dstr()); put('annual', { id: 'y-x', name: '汽車保險（富邦產險全險）', amt: 16018, mon: +addMonth(m, 4).slice(5), acc: 'a-bank', cat: 'c-other', from: m, first: addMonth(m, 4), o: 1 }); put('annx', { id: 'x-1', ann: 'y-x', cy: addMonth(m, 4), m, amt: 5000 }); render(); }); await p.click('[data-act="go"][data-v="settings"]'); await p.click('[data-act="ann-edit"][data-id="y-x"]'); await p.click('[data-act="annx-new"]'); await p.fill('#x-amt', '3000'); }],
  ['跟著年度費用', async p => { await p.evaluate(() => { const m = mOf(dstr()); put('accounts', { id: 'a-yd', name: '元大銀行（年度費用專戶）', type: 'bank', init: 0, o: 9 }); put('annual', { id: 'y-f1', name: '汽車保險（富邦產險全險）', amt: 16018, mon: +addMonth(m, 4).slice(5), acc: 'a-yd', cat: 'c-other', from: m, first: addMonth(m, 4), o: 1 }); put('annual', { id: 'y-f2', name: '年度保費', amt: 7040, mon: +addMonth(m, 11).slice(5), acc: 'a-yd', cat: 'c-other', from: m, first: addMonth(m, 11), o: 2 }); render(); }); await p.click('[data-act="go"][data-v="settings"]'); await p.click('[data-act="rec-new"]'); await p.click('[data-act="i-kind"][data-k="tr"]'); await p.selectOption('#i-to', 'a-yd'); await p.click('[data-act="i-vary"][data-k="ann"]'); }],
  ['月初結算', async p => { await p.evaluate(() => { const pm = addMonth(mOf(dstr()), -1); put('accounts', { id: 'a-po', name: '中華郵政（生活帳戶）', type: 'bank', init: 0, o: 9, fillDay: 31, fillFrom: 'a-bank' }); put('tx', { id: 'inc-st', kind: 'in', d: pm + '-01', amt: 64133, acc: 'a-po', cat: 'c-salary' }); render(); }); await p.click('[data-act="go"][data-v="list"]'); await p.click('[data-act="settle-save"]'); }],
  ['本本分預算', async p => { await p.evaluate(() => { put('tx', { id: 'inc-pl', kind: 'in', d: dstr(), amt: 64133, acc: 'a-bank', cat: 'c-salary' }); render(); }); await p.click('[data-act="go"][data-v="budget"]'); await p.click('[data-act="plan"]'); }],
  ['連結固定收支', async p => { await p.evaluate(() => { put('rec', { id: 'mort-m', name: '房貸（很長的名字測試換行）', kind: 'out', amt: 23456, acc: 'a-bank', cat: 'c-home', day: 25, from: mOf(dstr()), o: 9 }); render(); }); await p.click('[data-act="go"][data-v="list"]'); await p.click('#fab'); }],
  ['生活帳戶', async p => { await p.evaluate(() => { put('accounts', { id: 'a-post', name: '中華郵政生活費帳戶', type: 'bank', init: 1552, o: 8, fillDay: 1, fillFrom: 'a-bank' }); render(); }); await p.click('[data-act="go"][data-v="accounts"]'); }],
  ['生活帳戶視窗', async p => { await p.click('[data-act="go"][data-v="accounts"]'); await p.click('[data-act="acc-edit"]'); }],
  ['記好了', async p => { await p.click('[data-act="go"][data-v="list"]'); await p.click('.hb [data-act="qk"]'); }],
  // 會把設定頁的卡片全部收起來（記在 cfg），放最後才不會影響別的畫面
  ['設定全部收起', async p => { await p.click('[data-act="go"][data-v="settings"]'); await p.click('[data-act="fold-all"][data-k="1"]'); }]
];

let fail = 0;
(async () => {
  const srv = await start();
  const browser = await chromium.launch();
  const bad = [];
  for (const theme of ['light', 'dark', 'strawberry', 'mint', 'pudding', 'lavender', 'lemon', 'starry']) for (const [w, hgt] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, reducedMotion: 'reduce' });
    await ctx.addInitScript(theme => localStorage.setItem('mb-cfg', JSON.stringify({ theme })), theme);
    const page = await ctx.newPage(); const cute = !['light', 'dark'].includes(theme); await blockExternal(page, cute);
    await page.goto(srv.url);
    if (cute && !(await page.waitForFunction(() => document.fonts.check('16px Huninn', '記帳'), null, { timeout: 15000 }).catch(() => null))) console.log(`  注意：${theme} ${w} 寬沒有載入粉圓體，用系統字型檢查`);
    // 壓力資料：很長的名字與備註、很大的金額、很多分類
    await page.evaluate(() => {
      const d = dstr();
      put('accounts', { id: 'a-long', name: '我的超級長名字的郵局儲蓄帳戶一號', type: 'bank', init: 987654321, o: 3 });
      for (let i = 0; i < 6; i++) put('cats', { id: 'c-x' + i, kind: 'out', ic: '🧸', name: '很長的分類名稱十二字' + i, o: 20 + i });
      put('tx', { id: 't1', kind: 'out', d, amt: 9876543.21, acc: 'a-long', cat: 'c-x0', note: '這是一段非常非常長的備註，用來測試會不會把版面撐破 abcdefghijklmnopqrstuvwxyz' });
      put('tx', { id: 't2', kind: 'in', d, amt: 123456789, acc: 'a-cash', cat: 'c-salary' });
      put('tx', { id: 't3', kind: 'tr', d, amt: 5000, acc: 'a-long', to: 'a-cash' });
      put('budgets', { id: 'total', amt: 1000 }); put('budgets', { id: 'c:c-x0', amt: 500 });
      put('quick', { id: 'q1', name: '超級長的快速記帳按鈕名稱二十字', kind: 'out', amt: 9876543.21, acc: 'a-long', cat: 'c-x0', o: 1 });
      for (let i = 0; i < 5; i++) put('quick', { id: 'q' + (i + 2), name: '早餐' + i, kind: 'out', amt: 75, acc: 'a-cash', cat: 'c-food', o: i + 2 });
      put('rec', { id: 'r1', name: '超級長的每月固定支出名稱二十字', kind: 'out', amt: 9876543.21, acc: 'a-long', cat: 'c-x0', day: 31, from: '2099-01', n: 24, paid: 3, o: 1 });
      render();
    });
    for (const [name, go] of SCENES) {
      await go(page);
      await page.waitForFunction(() => document.querySelector('#main').children.length);
      const tag = `${name} ${w}×${hgt} ${theme}`;
      const issues = await page.evaluate(() => {
        const out = [], W = innerWidth;
        if (document.documentElement.scrollWidth > W) out.push('水平捲動 ' + (document.documentElement.scrollWidth - W) + 'px');
        const sheet = document.querySelector('#sheet.on .pn');
        const root = sheet || document.querySelector('#main');
        // 看得到的範圍：被 overflow 不是 visible 的祖先裁掉的部分不算（例如「…」省略的文字、可以左右捲的表格）
        const shown = el => {
          const r = el.getBoundingClientRect(); let L = r.left, R = r.right;
          for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
            if (getComputedStyle(a).overflowX !== 'visible') { const q = a.getBoundingClientRect(); L = Math.max(L, q.left); R = Math.min(R, q.right); }
          }
          return { left: L, right: R };
        };
        for (const el of root.querySelectorAll('*')) {
          if (!el.getBoundingClientRect().width || !el.checkVisibility({ visibilityProperty: true })) continue;
          const r = shown(el);
          if (r.right > W + 0.5 || r.left < -0.5) { out.push(`超出螢幕：${el.tagName}.${el.className} ${Math.round(r.left)}~${Math.round(r.right)}`); break; }
        }
        for (const el of root.querySelectorAll('.tile .v, .row .amt, .btn, .chip, .seg button, .cbar .v, h2, .mon b')) {
          if (el.scrollWidth > el.clientWidth + 1) out.push(`文字被擠出：${el.className || el.tagName}「${el.textContent.slice(0, 15)}」`);
          const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
          if ((el.matches('.btn, .chip, .row .amt, .seg button')) && el.getBoundingClientRect().height > lh * 2.6 + 24) out.push(`被擠成很多行：${el.textContent.slice(0, 15)}`);
        }
        if (sheet) {
          const r = sheet.getBoundingClientRect();
          if (r.top < 0 || r.bottom > innerHeight + 0.5) out.push('彈出視窗跑出螢幕');
        } else {
          // 捲到底，最後的內容不能被底部頁籤或「記一筆」按鈕蓋住
          scrollTo(0, document.documentElement.scrollHeight);
          const last = [...document.querySelector('#main').querySelectorAll('*')].filter(e => e.getBoundingClientRect().height && e.checkVisibility()).pop();
          const tabs = document.querySelector('#tabs').getBoundingClientRect().top;
          if (last && last.getBoundingClientRect().bottom > tabs + 0.5) out.push('最後的內容被底部頁籤蓋住');
          scrollTo(0, 0);
        }
        return out;
      });
      issues.forEach(i => bad.push(`${tag}：${i}`));
      if (SHOTS && w === 320) await page.screenshot({ path: path.join(__dirname, 'output', `m320-${theme}-${name}.png`) });
      if (await page.$('#sheet.on')) { await page.keyboard.press('Escape'); await page.waitForSelector('#sheet.on', { state: 'detached' }); }
    }
    await ctx.close();
  }
  if (bad.length) fail++;
  console.log((bad.length ? 'FAIL ' : 'PASS ') + `L1 ${SCENES.length} 個畫面 × ${SIZES.length} 種尺寸 × 深淺色與可愛風` + (bad.length ? '\n   ' + bad.slice(0, 20).join('\n   ') : ''));
  await browser.close(); srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
