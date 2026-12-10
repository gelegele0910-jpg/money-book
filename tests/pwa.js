// 安裝成 App：Chrome 判斷可以安裝（不是只能建立捷徑）、沒網路時打得開、更新後拿到新版
// 用法：node tests/pwa.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { start, blockExternal, ROOT } = require('./server');

let fail = 0;
function result(name, bad) { if (bad.length) fail++; console.log((bad.length ? 'FAIL ' : 'PASS ') + name + (bad.length ? '\n   ' + bad.slice(0, 8).join('\n   ') : '')); }

// P1 檔案：manifest 欄位、圖示存在且尺寸正確
{
  const bad = [];
  const pngSize = f => { const b = fs.readFileSync(path.join(ROOT, f)); return b.toString('ascii', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };
  let m = {};
  try { m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8')); } catch (e) { bad.push('manifest 不是合法 JSON'); }
  if (m.display !== 'standalone') bad.push('display 應為 standalone，才會像 App 一樣全螢幕');
  for (const k of ['name', 'short_name', 'start_url', 'theme_color', 'background_color']) if (!m[k]) bad.push('manifest 缺 ' + k);
  const need = { '192x192:any': 0, '512x512:any': 0, '512x512:maskable': 0 };
  for (const ic of m.icons || []) {
    const sz = fs.existsSync(path.join(ROOT, ic.src)) && pngSize(ic.src);
    if (!sz) { bad.push('圖示不存在：' + ic.src); continue; }
    if (sz.join('x') !== ic.sizes) bad.push(`${ic.src} 實際 ${sz.join('x')}，寫的是 ${ic.sizes}`);
    need[ic.sizes + ':' + (ic.purpose || 'any')] = 1;
  }
  for (const k in need) if (!need[k]) bad.push('缺少圖示 ' + k);
  for (const [f, s] of [['apple-touch-icon.png', 180], ['favicon-32.png', 32]]) { const sz = fs.existsSync(path.join(ROOT, f)) && pngSize(f); if (!sz || sz[0] !== s) bad.push(`${f} 應為 ${s}px`); }
  result('P1 manifest 與圖示', bad);
}

(async () => {
  const srv = await start();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 740 } });
  const page = await ctx.newPage();
  await blockExternal(page);
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto(srv.url);
  await page.evaluate(() => navigator.serviceWorker.ready);

  // P2 Chrome 自己的安裝條件檢查：沒有任何錯誤＝會出現「安裝應用程式」
  //    無頭模式與無痕視窗都不會真的檢查（永遠回傳沒錯誤），所以用完整版 chromium ＋ 一般的使用者資料夾，
  //    並且同時檢查「少了 manifest 一定要報錯」，確定這個檢查真的有在判斷。
  {
    const bad = [];
    const os = require('os'), http = require('http');
    async function installErrors(drop) {
      const site = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-site-')), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-prof-'));
      for (const f of fs.readdirSync(ROOT)) if (fs.statSync(path.join(ROOT, f)).isFile() && f !== drop) fs.copyFileSync(path.join(ROOT, f), path.join(site, f));
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
      const s = await new Promise(r => { const sv = http.createServer((q, res) => { const f = path.join(site, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'); fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); }); }); sv.listen(0, '127.0.0.1', () => r(sv)); });
      const c = await chromium.launchPersistentContext(prof, { channel: 'chromium' });
      try {
        const p = c.pages()[0] || await c.newPage();
        await blockExternal(p);
        await p.goto(`http://127.0.0.1:${s.address().port}/index.html`);
        if (drop !== 'manifest.webmanifest') await p.evaluate(() => navigator.serviceWorker.ready);
        await p.waitForFunction(() => document.querySelector('#tabs button'));
        const cdp = await c.newCDPSession(p);
        return (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId);
      } finally { await c.close(); s.close(); fs.rmSync(site, { recursive: true, force: true }); fs.rmSync(prof, { recursive: true, force: true }); }
    }
    const ok = await installErrors(null);
    if (ok.length) bad.push('無法安裝：' + ok.join(', '));
    const neg = await installErrors('manifest.webmanifest');
    if (!neg.length) bad.push('對照組（少了 manifest）沒有報錯，這個檢查沒在判斷');
    result('P2 Chrome 判斷可以安裝成應用程式（含對照組）', bad);
  }
  // P3 沒網路：重新打開還是記帳本，記的帳存在本機、等有網路再同步
  {
    const bad = [];
    await page.reload(); await page.waitForFunction(() => navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await page.reload();
    try { await page.waitForSelector('#tabs button', { timeout: 5000 }); } catch (e) { bad.push('沒網路時打不開'); }
    if (!bad.length) {
      await page.click('#fab'); await page.fill('#f-amt', '50'); await page.click('[data-act="tx-save"]');
      await page.waitForFunction(() => allTx().length === 1);
      if (!(await page.textContent('#main')).includes('-$50')) bad.push('沒網路時記帳失敗');
      if (!(await page.$('img[src="favicon-32.png"]')) && !(await page.evaluate(() => !!document.querySelector('link[rel=icon]')))) bad.push('少了分頁圖示');
    }
    await ctx.setOffline(false);
    result('P3 沒有網路也打得開、可以記帳', bad);
  }
  // P4 有網路時一定拿最新版（先網路、後快取），改版不會卡在舊的
  {
    const bad = [];
    const file = path.join(ROOT, 'config.js'), orig = fs.readFileSync(file, 'utf8');
    try {
      fs.writeFileSync(file, orig + '\nwindow.__ver = "new";\n');
      await page.reload(); await page.waitForSelector('#tabs button');
      if ((await page.evaluate(() => window.__ver)) !== 'new') bad.push('重新整理後還是舊版');
    } finally { fs.writeFileSync(file, orig); }
    result('P4 有網路時拿到最新版', bad);
  }
  result('P5 沒有頁面錯誤', errors);
  await browser.close(); srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
