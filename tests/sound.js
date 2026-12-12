// 聲音：效果音在對的時候響（記好了、收入、刪除、預算提醒、慶祝、一般點擊）、關掉就不響、背景音樂開關與換曲、切到背景會停、設定保留、曲子各聲部拍數一樣
// 用法：node tests/sound.js
// 注意：無頭瀏覽器沒有喇叭，這裡只驗證「有沒有排出聲音」與流程，聽起來好不好要在手機上聽。
const { chromium } = require('playwright');
const { start, blockExternal } = require('./server');

let fail = 0;
function result(name, bad) { if (bad.length) fail++; console.log((bad.length ? 'FAIL ' : 'PASS ') + name + (bad.length ? '\n   ' + bad.slice(0, 10).join('\n   ') : '')); }

(async () => {
  const srv = await start();
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage(); await blockExternal(page);
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(srv.url);
  await page.evaluate(() => localStorage.setItem('mb-cfg', JSON.stringify({ guided: 1 })));
  await page.reload(); await page.waitForSelector('#tabs button');
  const log = () => page.evaluate(() => SND.log.slice());
  const clear = () => page.evaluate(() => { SND.log.length = 0; });
  const sheetOff = () => page.waitForFunction(() => !document.querySelector('#sheet').classList.contains('on'));

  // S1 曲子：每首各聲部總拍數一樣（才會對齊循環）、音名都看得懂
  {
    const bad = await page.evaluate(() => {
      const out = [];
      for (const [k, t] of Object.entries(TUNES)) {
        const lens = t.voices.map(v => v.notes.reduce((a, n) => a + n[1], 0));
        if (new Set(lens).size !== 1) out.push(`${k} 拍數不一樣：${lens}`);
        if (t.voices.length < 3) out.push(`${k} 只有 ${t.voices.length} 個聲部`);
        for (const v of t.voices) for (const [n] of v.notes) if (n) for (const x of n) {
          if (v.inst === 'drum') { if (!'KSCR'.includes(x)) out.push(`${k} 鼓 ${x}`); }
          else if (!(m2f(x) > 30 && m2f(x) < 5000)) out.push(`${k} 音高 ${x}`);
        }
        const sec = lens[0] * 60 / t.bpm; if (sec < 40) out.push(`${k} 一輪只有 ${sec.toFixed(0)} 秒`);
      }
      if (Math.abs(n2f('A4') - 440) > .01 || Math.abs(n2f('C5') - 523.25) > .01 || Math.abs(n2f('Bb5') - 932.33) > .01) out.push('音高算錯');
      for (const s of ['strawberry', 'mint', 'pudding', 'lavender', 'lemon', 'starry']) if (!TUNES[SKIN_TUNE[s]]) out.push('外觀沒有配曲：' + s);
      return out;
    });
    result('S1 曲子至少 3 個聲部且拍數一樣、一輪 40 秒以上、音高與鼓聲正確、每款外觀都有配曲', bad);
  }

  // S2 效果音：預設開；記支出、記收入、刪除、點一般按鈕、看不懂的金額
  {
    const bad = [];
    if (!(await page.evaluate(() => cfg.sfx === 1 && cfg.bgm === 0))) bad.push('預設應該效果音開、背景音樂關');
    await clear(); await page.click('#fab');
    if ((await log()).join() !== 'tap') bad.push('打開記一筆：' + await log());
    await page.fill('#f-amt', '120'); await clear();
    await page.click('[data-act="tx-save"]'); await sheetOff();
    if ((await log()).join() !== 'save') bad.push('記支出：' + await log());
    await page.click('#fab'); await page.click('[data-act="f-kind"][data-k="in"]'); await page.fill('#f-amt', '30000'); await clear();
    await page.click('[data-act="tx-save"]'); await sheetOff();
    if ((await log()).join() !== 'coin') bad.push('記收入：' + await log());
    await page.click('#fab'); await page.fill('#f-amt', 'abc'); await clear();
    await page.click('[data-act="tx-save"]');
    if ((await log()).join() !== 'oops') bad.push('看不懂的金額：' + await log());
    await page.keyboard.press('Escape'); await sheetOff();
    const id = await page.evaluate(() => allTx().find(t => t.kind === 'out').id);
    await page.click(`[data-act="tx-edit"][data-id="${id}"]`); await page.click('[data-act="tx-del"]'); await clear();
    await page.click('[data-act="tx-del"]'); await sheetOff();
    if ((await log()).join() !== 'del') bad.push('刪除：' + await log());
    // 超過預算：提醒聲
    await page.evaluate(() => put('budgets', { id: 'c:c-food', amt: 100 }));
    await page.click('#fab'); await page.fill('#f-amt', '500'); await clear();
    await page.click('[data-act="tx-save"]'); await sheetOff();
    if ((await log()).join() !== 'warn') bad.push('超支：' + await log());
    await clear(); await page.click('[data-act="go"][data-v="report"]');
    if ((await log()).join() !== 'tap') bad.push('換頁：' + await log());
    const n = await page.evaluate(() => SND.notes);
    if (!(n > 0)) bad.push('沒有排出任何音');
    result('S2 效果音：開記一筆、記支出、記收入、看不懂、刪除、超支提醒、換頁各一個聲音', bad);
  }

  // S3 設定頁：關掉效果音就不響；試聽照樣響；音量保留
  {
    const bad = [];
    await page.click('[data-act="go"][data-v="settings"]');
    if (!(await page.$('[data-act="snd-sfx"]'))) bad.push('設定頁沒有聲音');
    await page.click('[data-act="snd-sfx"][data-k="0"]');
    await clear(); await page.click('[data-act="go"][data-v="list"]'); await page.click('[data-act="go"][data-v="settings"]');
    if ((await log()).length) bad.push('關掉了還響：' + await log());
    await page.click('[data-act="snd-try"][data-k="yay"]');
    if ((await log()).join() !== 'yay') bad.push('試聽：' + await log());
    await page.$eval('#s-sv', e => { e.value = '20'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.click('[data-act="snd-sfx"][data-k="1"]');
    await page.reload(); await page.waitForSelector('#tabs button');
    const c = await page.evaluate(() => ({ sfx: cfg.sfx, v: cfg.sfxVol }));
    if (c.sfx !== 1 || c.v !== 20) bad.push('重新整理後：' + JSON.stringify(c));
    result('S3 效果音開關、試聽、音量，重新整理保留', bad);
  }

  // S4 背景音樂：打開就播、跟著外觀換曲、選曲、切到背景停、回來繼續、關掉停
  {
    const bad = [];
    await page.click('[data-act="go"][data-v="settings"]');
    await page.click('[data-act="snd-bgm"][data-k="1"]');
    await page.waitForFunction(() => SND.play && SND.notes > 0);
    if (await page.evaluate(() => SND.play.k) !== 'box') bad.push('預設外觀配曲：' + await page.evaluate(() => SND.play.k));
    const n0 = await page.evaluate(() => SND.notes);
    await page.waitForFunction(n => SND.notes > n + 3, n0);
    await page.click('[data-act="theme"][data-k="starry"]');
    if (await page.evaluate(() => SND.play && SND.play.k) !== 'night') bad.push('換成星星夜沒換曲');
    await page.click('[data-act="snd-tune"][data-k="cafe"]');
    if (await page.evaluate(() => SND.play && SND.play.k) !== 'cafe') bad.push('選下午茶沒換');
    await page.click('[data-act="theme"][data-k="lemon"]');
    if (await page.evaluate(() => SND.play.k) !== 'cafe') bad.push('選了曲子後換外觀不該換曲');
    // 切到背景
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => SND.ctx.state === 'suspended');
    const n1 = await page.evaluate(() => SND.notes);
    await page.waitForFunction(() => new Promise(r => setTimeout(() => r(true), 400)));
    if (await page.evaluate(() => SND.notes) !== n1) bad.push('背景時還在排音');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(n => SND.notes > n, n1);
    // 重新整理：設定保留，點一下才開始
    await page.reload(); await page.waitForSelector('#tabs button');
    if (await page.evaluate(() => !!SND.play)) bad.push('沒點擊就開始播');
    await page.click('[data-act="go"][data-v="settings"]');
    await page.waitForFunction(() => SND.play && SND.play.k === 'cafe');
    await page.click('[data-act="snd-bgm"][data-k="0"]');
    if (await page.evaluate(() => !!SND.play || !!SND.timer)) bad.push('關掉還在播');
    result('S4 背景音樂：打開就播、跟著外觀、選曲、切到背景停、回來繼續、重新整理後點一下才播、關掉', bad);
  }

  result('S5 沒有錯誤訊息', errors);
  await browser.close(); srv.close();
  process.exit(fail ? 1 : 0);
})();
