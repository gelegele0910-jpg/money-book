// 可愛風外觀：6 款顏色夠清楚、選了會套用並保留、頁籤換成主題圖示、id 不重複、粉圓體只在可愛風下載、產生的圖案和原稿一致
// 用法：node tests/skins.js
const { chromium } = require('playwright');
const path = require('path');
const { start, blockExternal } = require('./server');
const { build, ORDER, TABS } = require('../tools/make-skins');

let fail = 0;
function result(name, bad) { if (bad.length) fail++; console.log((bad.length ? 'FAIL ' : 'PASS ') + name + (bad.length ? '\n   ' + bad.slice(0, 10).join('\n   ') : '')); }

(async () => {
  const srv = await start();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 740 } });
  const page = await ctx.newPage();
  await blockExternal(page);
  const fontReq = [];
  page.on('request', r => { if (/fonts\.googleapis\.com/.test(r.url())) fontReq.push(r.url()); });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(srv.url);
  await page.waitForSelector('#tabs button');

  // K1 產生的圖示與背景和 tools/skins 原稿一致（改了原稿忘了重新產生會失敗）
  {
    const bad = [], want = build();
    const got = await page.evaluate(() => ({ tabs: SKIN_TABS, pick: SKIN_PICK }));
    if (JSON.stringify(got.tabs) !== JSON.stringify(want.tabs)) bad.push('SKIN_TABS 和原稿不同：請執行 node tools/make-skins.js');
    if (JSON.stringify(got.pick) !== JSON.stringify(want.pick)) bad.push('SKIN_PICK 和原稿不同');
    const html = require('fs').readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const blk = html.slice(html.indexOf('/* SKIN-PAT-BEGIN */') + 20, html.indexOf('/* SKIN-PAT-END */')).trim();
    if (blk !== want.deco) bad.push('背景與邊框裝飾和 tools/skins/deco.js 不同：請執行 node tools/make-skins.js');
    // 每款都有自己的背景與卡片樣式（不是全部一樣）
    const look = await page.evaluate(() => Object.keys(SKINS).map(k => {
      const r = document.documentElement; r.dataset.skin = k; r.classList.add('cute');
      const c = document.createElement('div'); c.className = 'card'; document.querySelector('#main').appendChild(c);
      const cs = getComputedStyle(c), o = { k, bg: getComputedStyle(r).backgroundImage, card: [cs.borderStyle, cs.outlineStyle, cs.boxShadow, cs.borderTopColor].join('|') };
      c.remove(); return o;
    }));
    await page.evaluate(() => { delete document.documentElement.dataset.skin; document.documentElement.classList.remove('cute'); });
    for (const o of look) if (!/^url\(/.test(o.bg)) bad.push(o.k + ' 沒有背景圖樣');
    if (new Set(look.map(o => o.bg)).size !== ORDER.length) bad.push('有兩款背景一樣');
    if (new Set(look.map(o => o.card)).size !== ORDER.length) bad.push('有兩款卡片樣式一樣');
    const keys = await page.evaluate(() => Object.keys(SKINS));
    if (keys.join() !== ORDER.join()) bad.push('SKINS 順序：' + keys);
    result('K1 圖案和原稿一致（6 款 × 5 頁籤＋背景與邊框），每款背景與卡片都不同', bad);
  }

  // K2 每款文字顏色夠清楚（WCAG 4.5:1）
  {
    const bad = await page.evaluate(() => {
      const L = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
      const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
      const out = [], root = document.documentElement;
      for (const k of Object.keys(SKINS)) {
        root.dataset.skin = k; const cs = getComputedStyle(root), v = n => cs.getPropertyValue('--' + n).trim().toLowerCase();
        for (const fg of ['ink', 'ink2', 'in', 'out', 'acc-t']) for (const bg of ['card', 'bg', 'soft']) {
          const r = cr(v(fg), v(bg)); if (!(r >= 4.5)) out.push(`${k} ${fg}/${bg} = ${r.toFixed(2)}`);
        }
        const r = cr(v('accent-ink'), v('accent')); if (!(r >= 4.5)) out.push(`${k} 按鈕字 = ${r.toFixed(2)}`);
        if (SKINS[k].bg !== v('bg')) out.push(`${k} SKINS.bg ${SKINS[k].bg} ≠ CSS ${v('bg')}`);
        if (SKINS[k].ink !== v('ink')) out.push(`${k} SKINS.ink 和 CSS 不同`);
      }
      delete root.dataset.skin; return out;
    });
    result('K2 6 款文字與按鈕對比 ≥ 4.5', bad);
  }

  // K3 還沒選可愛風：不下載粉圓體、頁籤是原本的圖示
  {
    const bad = [];
    if (fontReq.length) bad.push('簡單外觀也下載了字型');
    if (await page.$('#font-huninn')) bad.push('有字型 link');
    if (await page.$$eval('#tabs svg', a => a.length)) bad.push('頁籤不該有主題圖示');
    result('K3 簡單外觀不下載字型、頁籤不變', bad);
  }

  // K4 在設定頁逐一選 6 款
  {
    const bad = [];
    await page.click('[data-act="go"][data-v="settings"]');
    for (const k of ORDER) {
      await page.click(`.skin[data-k="${k}"]`);
      await page.waitForFunction(k => document.documentElement.dataset.skin === k, k);
      const st = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map(e => e.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
        const svgs = [...document.querySelectorAll('#tabs button b svg')];
        return {
          cute: document.documentElement.classList.contains('cute'), theme: document.documentElement.dataset.theme,
          cfg: JSON.parse(localStorage.getItem('mb-cfg')).theme, n: svgs.length,
          small: svgs.filter(s => { const r = s.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).length,
          empty: svgs.filter(s => { const b = s.getBBox(); return b.width < 20 || b.height < 20; }).length,
          faceIn: svgs.filter(s => s.querySelector('g[filter] .fc')).length,
          dup, on: document.querySelector('.skin.on')?.dataset.k, pressed: document.querySelector('.skin[aria-pressed="true"]')?.dataset.k,
          meta: document.querySelector('meta[name="theme-color"]').content,
          pat: getComputedStyle(document.documentElement).backgroundImage,
          bodyBg: getComputedStyle(document.body).backgroundColor, short: document.body.getBoundingClientRect().height, font: getComputedStyle(document.body).fontFamily,
          link: !!document.querySelector('#font-huninn'),
        };
      });
      const want = await page.evaluate(k => SKINS[k], k);
      if (!st.cute) bad.push(k + ' 沒有 cute');
      if (st.theme !== (want.dark ? 'dark' : 'light')) bad.push(k + ' data-theme=' + st.theme);
      if (st.cfg !== k) bad.push(k + ' 沒存進 mb-cfg');
      if (st.n !== 5) bad.push(k + ' 頁籤圖示數 ' + st.n);
      if (st.small) bad.push(k + ' 頁籤圖示太小');
      if (st.empty) bad.push(k + ' 有空白圖示');
      if (st.faceIn) bad.push(k + ' 臉被手繪濾鏡扭曲');
      if (st.dup.length) bad.push(k + ' 重複的 id：' + [...new Set(st.dup)].join(','));
      if (st.on !== k || st.pressed !== k) bad.push(k + ' 選擇框沒標示');
      if (st.meta !== want.bg) bad.push(k + ' theme-color ' + st.meta);
      if (!/^url\(/.test(st.pat)) bad.push(k + ' 沒有背景圖樣');
      if (st.bodyBg !== 'rgba(0, 0, 0, 0)') bad.push(k + ' body 有底色，會蓋住背景圖樣：' + st.bodyBg);
      if (!/Huninn/.test(st.font)) bad.push(k + ' 字型 ' + st.font);
      if (!st.link) bad.push(k + ' 沒有載入粉圓體');
    }
    if (fontReq.length !== 1) bad.push('粉圓體下載次數 ' + fontReq.length + '（應只下載一次）');
    result('K4 6 款逐一套用：顏色、背景、粉圓體、主題頁籤、id 不重複', bad);
  }

  // K5 重新整理保留，各頁都畫得出來
  {
    const bad = [];
    await page.click('.skin[data-k="lemon"]');
    await page.reload(); await page.waitForSelector('#tabs button');
    if (await page.evaluate(() => document.documentElement.dataset.skin) !== 'lemon') bad.push('重新整理後不是檸檬');
    for (const v of ['list', 'report', 'budget', 'accounts', 'settings']) {
      await page.click(`[data-act="go"][data-v="${v}"]`);
      await page.waitForFunction(v => document.querySelector(`#tabs button.on[data-v="${v}"] svg`), v);
      const c = await page.evaluate(() => getComputedStyle(document.querySelector('#tabs button.on')).color);
      if (c === 'rgb(255, 201, 60)') bad.push(v + ' 選到的頁籤字是淺黃（看不清楚）');
    }
    result('K5 重新整理保留外觀、5 個頁面都正常', bad);
  }

  // K6 換回簡單外觀：拿掉可愛風
  {
    const bad = [];
    await page.click('[data-act="go"][data-v="settings"]');
    for (const [k, th] of [['light', 'light'], ['dark', 'dark']]) {
      await page.click(`.seg [data-act="theme"][data-k="${k}"]`);
      const st = await page.evaluate(() => ({ skin: document.documentElement.dataset.skin, cute: document.documentElement.classList.contains('cute'),
        theme: document.documentElement.dataset.theme, svg: document.querySelectorAll('#tabs svg').length, pat: getComputedStyle(document.documentElement).backgroundImage }));
      if (st.skin || st.cute) bad.push(k + ' 還留著可愛風');
      if (st.theme !== th) bad.push(k + ' data-theme=' + st.theme);
      if (st.svg) bad.push(k + ' 頁籤還是主題圖示');
      if (st.pat !== 'none') bad.push(k + ' 還有背景圖樣');
    }
    // 舊設定或亂掉的值：當成跟著系統
    await page.evaluate(() => { localStorage.setItem('mb-cfg', JSON.stringify({ theme: 'constructor' })); });
    await page.reload(); await page.waitForSelector('#tabs button');
    if (await page.evaluate(() => document.documentElement.classList.contains('cute') || document.querySelectorAll('#tabs svg').length)) bad.push('亂掉的 theme 變成可愛風');
    result('K6 換回淺色／深色、亂掉的設定值不會壞', bad);
  }

  // K8 Android 手機、內容不到一頁：畫面下半部也要有背景圖樣（之前只畫到內容結束的地方）
  {
    const bad = [];
    const { devices } = require('playwright');
    for (const k of ORDER) {
      // Android 手機模擬，畫面加高一點：明細頁上面有本本，內容下面才留得出空白可以量
      const c2 = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 412, height: 1100 } });
      await c2.addInitScript(k => localStorage.setItem('mb-cfg', JSON.stringify({ theme: k, guided: 1 })), k);
      const p2 = await c2.newPage(); await blockExternal(p2); await p2.goto(srv.url); await p2.waitForSelector('.empty');
      const vh = await p2.evaluate(() => innerHeight), tabTop = await p2.evaluate(() => document.querySelector('#tabs').getBoundingClientRect().top);
      const bodyH = await p2.evaluate(() => document.body.getBoundingClientRect().bottom);
      if (bodyH > tabTop - 160) { bad.push(k + ' 測試資料不夠短，量不到'); await c2.close(); continue; }
      // 內容下面、頁籤上面的空白區：有圖樣就不會整片同一色
      const img = await p2.screenshot({ clip: { x: 0, y: Math.round(bodyH + 10), width: 400, height: Math.round(Math.min(140, tabTop - bodyH - 20)) } });
      const colors = await p2.evaluate(async b64 => {
        const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
        const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d'); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, im.width, im.height).data, set = new Set();
        for (let i = 0; i < d.length; i += 4) set.add(d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3);
        return set.size;
      }, img.toString('base64'));
      if (colors < 3) bad.push(`${k} 內容下面的空白沒有背景圖樣（${colors} 種顏色）`);
      await c2.close();
    }
    result('K8 手機上內容不到一頁時，背景圖樣也鋪滿整個畫面', bad);
  }

  result('K7 沒有錯誤訊息', errors);
  await browser.close(); srv.close();
  process.exit(fail ? 1 : 0);
})();
