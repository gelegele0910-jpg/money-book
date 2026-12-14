// 端到端：用手機尺寸實際操作記帳流程
// 用法：node tests/e2e.js [--clicks=N] [--seed=N]
const { chromium } = require('playwright');
const { start, blockExternal, seeded } = require('./server');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? +a.split('=')[1] : d; };

let fail = 0;
function result(name, bad) { if (bad.length) fail++; console.log((bad.length ? 'FAIL ' : 'PASS ') + name + (bad.length ? '\n   ' + bad.slice(0, 8).join('\n   ') : '')); }

(async () => {
  const srv = await start();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 740 }, hasTouch: false, acceptDownloads: true });
  const page = await ctx.newPage();
  await blockExternal(page);
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(srv.url);
  const book = () => page.evaluate(() => JSON.parse(localStorage.getItem('mb-book') || 'null'));
  const liveTx = async () => ((await book()) || { tx: [] }).tx.filter(t => !t.del);
  const toastHas = async s => { await page.waitForFunction(s => { const t = document.querySelector('#toast'); return t.classList.contains('on') && t.textContent.includes(s); }, s); };
  const act = (a, extra = '') => page.click(`[data-act="${a}"]${extra}`);
  async function addTx({ kind = 'out', amt, cat, acc, to, d, note }) {
    await act('tx-new');
    await page.waitForSelector('#f-amt');
    if (kind !== 'out') await act('f-kind', `[data-k="${kind}"]`);
    await page.fill('#f-amt', amt);
    if (cat) await page.click(`[data-act="f-cat"]:has-text("${cat}")`);
    if (acc) await page.selectOption('#f-acc', { label: acc });
    if (to) await page.selectOption('#f-to', { label: to });
    if (d) await page.fill('#f-d', d);
    if (note != null) await page.fill('#f-note', note);
    await act('tx-save');
    await page.waitForFunction(() => !document.querySelector('#sheet').classList.contains('on'));
  }
  const today = await page.evaluate(() => dstr());
  const month = today.slice(0, 7);

  // E1 第一次打開
  {
    const bad = [];
    await page.waitForSelector('.empty');
    const b = await page.evaluate(() => ({ acc: accs().map(a => a.name), out: cats('out').length, inc: cats('in').length }));
    if (b.acc.join() !== '現金,銀行') bad.push('預設帳戶：' + b.acc);
    if (b.out < 5 || b.inc < 2) bad.push('預設分類太少');
    if ((await page.textContent('#sync')).trim() !== '只存在這台') bad.push('同步狀態：' + await page.textContent('#sync'));
    result('E1 第一次打開：預設帳戶、分類、空白提示', bad);
  }
  // E2 金額算式
  {
    const bad = [];
    const cases = [['120+35', 155], ['３×４５', 135], ['(100-20)/2', 40], ['1,200', 1200], ['12.345', 12.35], ['.5', 0.5], ['5.', 5], ['-3+10', 7],
      ['', NaN], ['abc', NaN], ['1+', NaN], ['()', NaN], ['1/0', NaN], ['2**3', NaN], ['((((((((((((((((((((((1))))))))))))))))))))))', NaN], ['1e5', NaN], ['alert(1)', NaN]];
    const got = await page.evaluate(c => c.map(([s]) => calcAmt(s)), cases);
    cases.forEach(([s, w], i) => { if (!(Object.is(got[i], w) || (Number.isNaN(w) && Number.isNaN(got[i])))) bad.push(`${s} → ${got[i]}（應為 ${w}）`); });
    await act('tx-new'); await page.fill('#f-amt', '120+35');
    if ((await page.textContent('#f-prev')).trim() !== '= $155') bad.push('算式預覽：' + await page.textContent('#f-prev'));
    await page.fill('#f-amt', '1+'); await act('tx-save'); await toastHas('金額看不懂');
    await page.fill('#f-amt', ''); await act('tx-save'); await toastHas('請輸入金額');
    if ((await liveTx()).length) bad.push('金額不對還是存了');
    await act('close', '.btn');
    result('E2 金額可以寫算式、全形，錯的不能存', bad);
  }
  // E3 記支出、修改、刪除
  {
    const bad = [];
    await addTx({ amt: '120+35', cat: '餐飲', note: '午餐便當' });
    await toastHas('記好了');
    let tx = await liveTx();
    if (tx.length !== 1 || tx[0].amt !== 155 || tx[0].cat !== 'c-food' || tx[0].acc !== 'a-cash' || tx[0].d !== today) bad.push('存的資料：' + JSON.stringify(tx));
    const row = await page.textContent('.row');
    if (!row.includes('餐飲') || !row.includes('午餐便當') || !row.includes('-$155')) bad.push('列表顯示：' + row);
    if (!(await page.textContent('.tiles')).includes('$155')) bad.push('本月支出沒算');
    // 修改
    await page.click('.row'); await page.waitForSelector('#f-amt');
    if ((await page.inputValue('#f-amt')) !== '155') bad.push('修改時金額沒帶入');
    await page.fill('#f-amt', '160'); await page.click('[data-act="f-cat"]:has-text("交通")');
    await act('tx-save'); await toastHas('已修改');
    tx = await liveTx();
    if (tx.length !== 1 || tx[0].amt !== 160 || tx[0].cat !== 'c-traffic') bad.push('修改後：' + JSON.stringify(tx));
    // 刪除要按兩次
    await page.click('.row'); await act('tx-del');
    if ((await liveTx()).length !== 1) bad.push('按一次就刪掉了');
    if (!(await page.textContent('[data-act="tx-del"]')).includes('再按一次')) bad.push('沒有確認提示');
    await act('tx-del'); await toastHas('已刪除');
    if ((await liveTx()).length !== 0) bad.push('刪除沒生效');
    const raw = (await book()).tx;
    if (raw.length !== 1 || !raw[0].del) bad.push('刪除應留下 del 紀錄給同步用：' + JSON.stringify(raw));
    result('E3 記一筆、修改、刪除（兩次確認）', bad);
  }
  // E4 收入、轉帳、帳戶餘額、只看某帳戶
  {
    const bad = [];
    await addTx({ kind: 'in', amt: '30000', cat: '薪水', acc: '銀行' });
    await addTx({ kind: 'tr', amt: '2000', acc: '銀行', to: '現金' });
    await addTx({ amt: '85', cat: '餐飲', acc: '現金' });
    const bal = await page.evaluate(() => balances());
    if (bal['a-bank'] !== 28000 || bal['a-cash'] !== 1915) bad.push('餘額：' + JSON.stringify(bal));
    const s = await page.evaluate(m => sums(monthTx(m)), month);
    if (s.in !== 30000 || s.out !== 85) bad.push('轉帳不應算進收支：' + JSON.stringify(s));
    // 轉帳時轉出轉入不能一樣
    await act('tx-new'); await act('f-kind', '[data-k="tr"]'); await page.fill('#f-amt', '5');
    await page.selectOption('#f-acc', { label: '現金' });
    if ((await page.inputValue('#f-to')) === (await page.inputValue('#f-acc'))) bad.push('轉出轉入自動選成同一個');
    await act('close', '.btn');
    await act('go', '[data-v="accounts"]');
    const txt = await page.textContent('#main');
    if (!txt.includes('$29,915') || !txt.includes('$28,000') || !txt.includes('$1,915')) bad.push('帳戶畫面：' + txt.slice(0, 200));
    // 新增信用卡（期初負數）
    await act('acc-new'); await page.fill('#a-name', '信用卡A'); await page.click('[data-act="f-type"][data-k="card"]'); await page.fill('#a-init', '-1500');
    await act('acc-save'); await toastHas('已儲存');
    if (!(await page.textContent('#main')).includes('-$1,500')) bad.push('信用卡負數餘額沒顯示');
    // 用到的帳戶不能刪
    await page.click('[data-act="acc-edit"]:has-text("現金")'); await act('acc-del'); await toastHas('不能刪除');
    // 看明細
    await act('acc-filter', '[data-id="a-cash"]');
    await page.waitForSelector('.filter');
    const rows = await page.$$eval('.row', r => r.map(x => x.textContent));
    if (rows.length !== 2 || !rows.some(r => r.includes('+$2,000'))) bad.push('只看現金：' + rows);
    await act('acc-filter', '[data-id=""]');
    if ((await page.$$('.row')).length !== 3) bad.push('取消篩選後應有 3 筆');
    // 沒用到的帳戶可以刪
    await act('go', '[data-v="accounts"]'); await page.click('[data-act="acc-edit"]:has-text("信用卡A")');
    await act('acc-del'); await act('acc-del'); await toastHas('已刪除');
    if ((await page.textContent('#main')).includes('信用卡A')) bad.push('刪除的帳戶還在');
    result('E4 收入、轉帳、餘額、信用卡、篩選帳戶', bad);
  }
  // E5 預算提醒
  {
    const bad = [];
    await act('go', '[data-v="budget"]');
    await page.fill('[data-in="bud"][data-id="total"]', '1000'); await page.press('[data-in="bud"][data-id="total"]', 'Tab');
    await page.fill('[data-in="bud"][data-id="c:c-food"]', '200'); await page.press('[data-in="bud"][data-id="c:c-food"]', 'Tab');
    const b = (await book()).budgets;
    if (b.length !== 2) bad.push('預算紀錄：' + JSON.stringify(b));
    await act('go', '[data-v="list"]');
    await addTx({ amt: '80', cat: '餐飲' });        // 餐飲 165 / 200 → 8 成以上
    await toastHas('餐飲已用 83%');
    await addTx({ amt: '50', cat: '餐飲' });        // 215 → 超支
    await toastHas('餐飲超支 $15');
    await addTx({ amt: '10', cat: '購物' });        // 沒有跨過門檻 → 普通提示
    await toastHas('記好了');
    const banner = await page.textContent('#main');
    if (!banner.includes('超支') || !banner.includes('餐飲')) bad.push('明細上方沒有超支提醒');
    await act('go', '[data-v="budget"]');
    const st = await page.textContent('.bud:has([data-id="c:c-food"]) .st');
    if (!st.includes('✕ 超支 $15')) bad.push('預算畫面：' + st);
    if (!(await page.$('.prog.l2'))) bad.push('超支進度條沒變色');
    await page.fill('[data-in="bud"][data-id="total"]', '-5'); await page.press('[data-in="bud"][data-id="total"]', 'Tab'); await toastHas('預算請填正數');
    await page.fill('[data-in="bud"][data-id="c:c-food"]', ''); await page.press('[data-in="bud"][data-id="c:c-food"]', 'Tab');
    if (await page.evaluate(() => budgetOf('c:c-food')) !== 0) bad.push('清空後預算應取消');
    result('E5 預算：8 成提醒、超支警告、取消預算', bad);
  }
  // E6 報表
  {
    const bad = [];
    await act('go', '[data-v="report"]');
    await page.waitForSelector('.chart svg');
    if ((await page.$$('.chart svg')).length !== 2) bad.push('應有 2 張圖');
    const cb = await page.$$eval('.cbar .nm', x => x.map(n => n.textContent.trim()));
    if (!cb[0].includes('餐飲') || !cb.some(x => x.includes('購物'))) bad.push('支出分類排序：' + cb);
    const tips = await page.$$eval('[data-tip]', x => x.map(n => n.dataset.tip));
    const d = +today.slice(8);
    if (!tips.some(t => t === `${+month.slice(5)}/${d} 支出 $225`)) bad.push('每日提示：' + tips.filter(t => t.includes('$2')).join('|'));
    if (!tips.some(t => t.includes('收入 $30,000'))) bad.push('6 個月提示沒有收入');
    await page.click('[data-tip*="收入 $30,000"]', { force: true });
    if (!(await page.isVisible('#tip'))) bad.push('點柱子沒有提示');
    // 6 個月收支在頁面底部，往上捲回頂端（要真的有移動才算數）
    if ((await page.evaluate(() => scrollY)) < 50) bad.push('前提不成立：頁面沒有往下捲');
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#tip')).display === 'none', null, { timeout: 3000 }).catch(() => bad.push('捲動後提示沒有收起來'));
    await page.click('details.tbl summary');
    if (!(await page.textContent('table')).includes('30,000')) bad.push('表格沒有數字');
    await act('mon', '[data-d="-1"]');
    if (!(await page.textContent('#main')).includes('這個月還沒有支出')) bad.push('上個月應該沒有支出');
    await act('mon', '[data-d="1"]');
    result('E6 報表：分類長條、每日與 6 個月柱狀圖、提示、表格、換月', bad);
  }
  // E7 分類管理
  {
    const bad = [];
    await act('go', '[data-v="settings"]');
    await act('cat-new', '[data-k="out"]'); await page.fill('#c-ic', '🐶'); await page.fill('#c-name', '寵物'); await act('cat-save');
    await act('go', '[data-v="list"]');
    await addTx({ amt: '300', cat: '寵物' });
    await act('go', '[data-v="settings"]');
    await page.click('.setrow:has-text("寵物") [data-act="cat-edit"]'); await page.fill('#c-name', '毛小孩'); await act('cat-save');
    await page.click('.setrow:has-text("毛小孩") [data-act="cat-edit"]'); await act('cat-del'); await act('cat-del');
    await act('go', '[data-v="list"]');
    if (!(await page.textContent('#main')).includes('毛小孩')) bad.push('刪除分類後舊紀錄應照舊顯示名字');
    await act('tx-new');
    if ((await page.textContent('.chips')).includes('毛小孩')) bad.push('刪除的分類還能選');
    await act('close', '.btn');
    result('E7 新增、改名、刪除分類', bad);
  }
  // E8 搜尋、跳脫、重新整理保留
  {
    const bad = [];
    await addTx({ amt: '1', cat: '其他', note: '<img src=x onerror="window.__x=1">"\'&' });
    await page.waitForTimeout(0);
    if (await page.evaluate(() => window.__x)) bad.push('備註裡的 HTML 被執行了');
    if (!(await page.textContent('#main')).includes('<img src=x')) bad.push('備註沒有原樣顯示');
    await page.fill('[data-in="q"]', '便當');
    // 「午餐便當」那筆在 E3 已刪除，所以沒有結果
    await page.waitForSelector('.empty');
    await page.fill('[data-in="q"]', '30000');
    await page.waitForFunction(() => document.querySelectorAll('.row').length === 1);
    if ((await page.evaluate(() => document.activeElement.dataset.in)) !== 'q') bad.push('搜尋框打字時失去焦點');
    await page.fill('[data-in="q"]', '');
    const before = await page.textContent('#main');
    await page.reload(); await page.waitForSelector('.row');
    if ((await page.textContent('#main')) !== before) bad.push('重新整理後畫面不同');
    result('E8 搜尋、HTML 跳脫、重新整理保留', bad);
  }
  // E9 備份、匯入、CSV、深色
  {
    const bad = [];
    await act('go', '[data-v="settings"]');
    const [dl] = await Promise.all([page.waitForEvent('download'), act('export-json')]);
    const backup = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    // 順序不影響資料（本機在下次修改前不會重新排序），依 id 排好再比
    const norm = b => JSON.stringify(Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Array.isArray(v) ? [...v].sort((x, y) => x.id < y.id ? -1 : 1) : v])));
    if (norm(backup) !== norm(await book())) bad.push('備份內容和本機不同');
    const [dc] = await Promise.all([page.waitForEvent('download'), act('export-csv')]);
    const csv = require('fs').readFileSync(await dc.path(), 'utf8');
    if (!csv.startsWith('﻿日期,類型,帳戶,轉入帳戶,分類,金額,備註')) bad.push('CSV 標題：' + csv.slice(0, 40));
    if (!csv.includes(`${today},轉帳,銀行,現金,,2000,`)) bad.push('CSV 沒有轉帳列');
    if (!csv.includes('"<img src=x onerror=""window.__x=1"">""\'&"')) bad.push('CSV 引號跳脫錯誤');
    const inj = await page.evaluate(() => [csvCell('=1+1'), csvCell('-5'), csvCell('@x'), csvCell('a,b')]);
    if (inj.join('|') !== "'=1+1|-5|'@x|\"a,b\"") bad.push('CSV 公式跳脫：' + inj.join('|'));
    // 匯入：另一台裝置的備份合併進來
    const other = { tx: [{ id: 'imp1', kind: 'out', d: today, amt: 42, acc: 'a-cash', cat: 'c-food', u: 5 }] };
    await page.setInputFiles('#importFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(other)) });
    await toastHas('多了 1 筆');
    await page.setInputFiles('#importFile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
    await toastHas('不是記帳本的備份檔');
    // 深色
    await act('theme', '[data-k="dark"]');
    if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== 'dark') bad.push('深色沒套用');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    if (bg !== 'rgb(15, 15, 16)') bad.push('深色背景：' + bg);
    await page.reload(); await page.waitForSelector('#main');
    if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== 'dark') bad.push('重新整理後深色不見');
    await act('go', '[data-v="report"]'); await page.waitForSelector('.chart svg');
    await page.screenshot({ path: require('path').join(__dirname, 'output', 'report-dark.png') }).catch(() => {});
    await act('go', '[data-v="settings"]'); await act('theme', '[data-k="auto"]');
    result('E9 備份、匯入合併、CSV、深色', bad);
  }
  // E12 設定頁：雲端同步在最下面；點右上角的同步狀態（還沒設定）會捲到那裡並把游標放進要填的欄位
  {
    const bad = [];
    await act('go', '[data-v="list"]');
    await page.evaluate(() => window.scrollTo(0, 0));
    const last = await page.evaluate(() => { U.view = 'settings'; render(); const c = [...document.querySelectorAll('#main .card')]; return c[c.length - 1].id; });
    if (last !== 'syncCard') bad.push('最後一張卡片是 ' + last);
    await act('go', '[data-v="list"]');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('#sync');
    await page.waitForFunction(() => U.view === 'settings');
    const r = await page.evaluate(() => ({ top: document.querySelector('#syncCard').getBoundingClientRect().top, h: innerHeight, f: document.activeElement && document.activeElement.id }));
    if (!(r.top >= 0 && r.top < r.h / 2)) bad.push('沒有捲到雲端同步：top=' + r.top);
    if (!/^s-(api|token)$/.test(r.f || '')) bad.push('游標不在要填的欄位：' + r.f);
    result('E12 雲端同步放在設定頁最下面，點同步狀態會捲過去', bad);
  }

  // E13 卡片收折：點標題收起／展開、重新整理保留、各頁籤都能收、全部收起／展開、點同步狀態會打開雲端同步
  {
    const bad = [];
    await act('go', '[data-v="settings"]');
    const folded = () => page.$$eval('#main .card.folded', a => a.map(c => c.dataset.fold));
    const card = () => page.locator('#main .card', { has: page.locator('h2', { hasText: '每月固定收支' }) });
    await card().locator('.fh').click();
    if (!(await card().locator('[data-act="rec-new"]').isHidden())) bad.push('收起後按鈕還看得到');
    if (await card().locator('.fh').getAttribute('aria-expanded') !== 'false') bad.push('aria-expanded 沒變');
    await page.reload(); await page.waitForSelector('#tabs button'); await act('go', '[data-v="settings"]');
    if (!(await folded()).some(k => k.includes('每月固定收支'))) bad.push('重新整理後沒保留：' + await folded());
    await card().locator('.fh').click();
    if (!(await card().locator('[data-act="rec-new"]').isVisible())) bad.push('展開後按鈕看不到');
    await page.click('[data-act="fold-all"][data-k="1"]');
    const n = await page.$$eval('#main .card[data-fold]', a => a.length);
    if ((await folded()).length !== n) bad.push(`全部收起：${(await folded()).length}/${n}`);
    // 收起來時點同步狀態，雲端同步會自己打開
    await act('go', '[data-v="list"]'); await page.click('#sync'); await page.waitForFunction(() => U.view === 'settings');
    if (await page.$eval('#syncCard', c => c.classList.contains('folded'))) bad.push('點同步狀態沒有打開雲端同步');
    await page.click('[data-act="fold-all"][data-k="0"]');
    if ((await folded()).length) bad.push('全部展開後還有收起來的');
    // 別的頁籤
    for (const v of ['list', 'report', 'budget', 'accounts']) {
      await act('go', `[data-v="${v}"]`);
      const c = await page.$('#main .card[data-fold]');
      if (!c) { if (v !== 'list') bad.push(v + ' 沒有可以收折的卡片'); continue; }
      await page.click('#main .card[data-fold] > h2 .fh');
      if (!(await page.$eval('#main .card[data-fold]', c => c.classList.contains('folded')))) bad.push(v + ' 收不起來');
      await page.click('#main .card[data-fold] > h2 .fh');
    }
    result('E13 卡片收折：收起展開、重新整理保留、全部收起展開、各頁籤、同步狀態會打開雲端同步', bad);
  }

  // E10 隨機點擊不當機
  {
    const bad = [];
    const rnd = seeded(arg('seed', 42)), N = arg('clicks', 300);
    for (let i = 0; i < N; i++) {
      const els = await page.$$('[data-act]:visible');
      if (!els.length) break;
      const el = els[Math.floor(rnd() * els.length)];
      const a = await el.getAttribute('data-act');
      if (a === 'export-json' || a === 'export-csv' || a === 'import-json') continue;
      await el.click({ timeout: 2000, force: true }).catch(() => {});
      if (rnd() < 0.1) { const inp = await page.$('#f-amt'); if (inp) await inp.fill(String(Math.floor(rnd() * 500))).catch(() => {}); }
    }
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (sw > 0) bad.push('出現水平捲動 ' + sw + 'px');
    const b = await book();
    if (b.tx.some(t => !t.del && !(t.amt > 0))) bad.push('存進了不合法的金額');
    result(`E10 隨機點擊 ${N} 次`, bad);
  }
  result('E11 沒有頁面錯誤', errors);
  await browser.close(); srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
