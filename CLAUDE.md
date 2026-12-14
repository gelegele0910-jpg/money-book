# CLAUDE.md

## 專案概述

「記帳本」：個人記帳網頁 App（繁體中文介面），手機為主。純 HTML + CSS + 原生 JavaScript，沒有建置流程、沒有套件。

- `index.html`：全部的樣式與程式（GitHub Pages 版；也可原樣貼成 Apps Script 的 `Index.html`）。
- `config.js`：`window.MB_API`（Apps Script `/exec` 網址，可空白讓使用者在設定頁貼）。
- `apps-script/Code.gs`：後端，資料存在 Google 試算表。
- `tests/`：獨立 Node 腳本（只需要 Playwright），`node tests/run-all.js` 全部執行。

## 安裝成 App（PWA）

- `manifest.webmanifest`（`display: standalone`）、圖示 `icon-192.png`、`icon-512.png`、`icon-maskable-512.png`、`apple-touch-icon.png`、`favicon-32.png`，都由 `node tools/make-icons.js` 產生，改圖示請改程式重新產生。
- `sw.js`：同網站的 GET 先網路、失敗才用快取（所以改版馬上生效、沒網路也打得開）；雲端同步是別的網站，不經過它。新增網頁要用到的檔案時加進 `SHELL`。只在 https／localhost 且不是 Apps Script 版時註冊。
- `tests/pwa.js` 的安裝檢查要用完整版 chromium（`channel: 'chromium'`）＋一般使用者資料夾：無頭模式與無痕視窗永遠回傳「沒錯誤」，所以測試裡有少了 manifest 的對照組。

## 資料格式（`B`，localStorage `mb-book`）

```
{ v:1, accounts:[{id,name,type,init,o,u,del?}], cats:[{id,kind:'out'|'in',ic,name,o,u,del?}],
  tx:[{id,kind:'out'|'in'|'tr',d:'YYYY-MM-DD',amt,acc,cat?(收支),to?(轉帳),note,u,del?}],
  budgets:[{id:'total'|'c:<分類id>',amt,u}],
  quick:[{id,name,kind:'out'|'in',amt,acc,cat,o,u,del?}],          // 快速記帳按鈕
  rec:[{id,name,kind,amt,acc,cat,day:1-31,from:'YYYY-MM',n?,paid?,o,u,del?}] } // 每月固定收支；n>0 是分期（總共 n 期，開始記之前已繳 paid 期）
```

- 每筆都有 `id` 與修改時間 `u`（`nowU()`，一定遞增）。**修改一律經過 `put(k, rec)`**（蓋 `u`、存本機、排隊同步）。
- 刪除是留下 `del:1` 的紀錄（交易只留 `{id,del,u}`；帳戶、分類保留整筆，舊交易才查得到名字）。不可直接從陣列移除，否則同步會被別台裝置加回來。
- 預設帳戶與分類 `u:1`，任何修改都比它新；新裝置不會蓋掉別台改過的名字。
- 金額存數字（四捨五入到小數 2 位，`r2()`），輸入可寫算式（`calcAmt()`，自己寫的解析器，不可用 `eval`）。
- 其他設定在 `mb-cfg`（`api`、`token`、`theme`、`lastAcc`、`guided`＝本本的引導做過或跳過），只存在本機；`mb-dirty`＝有修改還沒同步成功。

## 同步

- `mergeBook(a,b)`：逐筆比 `u`，一樣時比 JSON 字串；交換律、結合律、冪等。合併 `BOOK_KEYS` 加上任何一邊有的其他小寫英文名清單（`bookKeys()`），所以前端以後新增清單，雲端不用更新也不會丟掉。**`index.html` 與 `Code.gs` 的 `/* MERGE-BEGIN */…/* MERGE-END */` 必須一字不差**（`merge-props.js` M1 檢查），改一邊就複製到另一邊。
- 前端只呼叫 `saveBook(token, 整本JSON)`：後端合併、存檔、回傳合併結果，前端再跟這段時間本機的修改合併。防抖 1.5 秒、同時只送一個、失敗依 `SYNC_RETRY` 重試；通行碼錯不重試。
- `keepalive` 只在頁面隱藏時用，且小於 60KB。
- 後端：`API_FNS` 白名單（`hasOwnProperty`），所有對外函式第一個參數是通行碼（`checkToken_`，指令碼屬性 `TOKEN`，`setup()` 產生）。寫入包在 `withLock_()`；內容沒變不重寫。報表三張表由 `reportRows_()` 算（純函式，方便測），文字開頭 `= + - @` 加 `'`。
- 修改 `Code.gs` 後提醒使用者在 Apps Script 部署「新版本」。

## 介面

- `render()` 依 `U.view` 呼叫 `VIEWS` 裡的 `vXxx()`，回傳 HTML 字串塞進 `#main`；彈出視窗 `U.sheet` → `SHEETS`，表單狀態在 `U.f`。
- 事件委派：`data-act` → `ACT`；表單欄位 `data-f`（寫進 `U.f`）、`data-in`（搜尋、預算）、`data-cfg`（設定）。
- 輸出 HTML 一律用 `h()` 跳脫。搜尋框在輸入法選字中（`isComposing`）不重畫。
- 顏色只用 CSS 變數（`--ink`、`--card`、`--accent`、`--in`、`--out`、`--s1`/`--s2` 圖表系列、`--good`/`--warn`/`--crit` 預算狀態），淺色與深色（`html[data-theme]`）與 6 款可愛風都要檢查（`tests/mobile.js` 全部都跑）。預算狀態一定搭配圖示與文字，不只靠顏色。
- 字級寫成 `calc(Npx*var(--fz))`。最小支援 320 寬；新畫面加進 `tests/mobile.js` 的 `SCENES`。

## 小幫手本本（index.html「小幫手本本」區段）

- 角色是帳本精靈「本本」，四種表情 `BUDDY.smile／joy／think／alert`，原稿 `tools/skins/buddy.js`，由 `make-skins.js` 產生（同樣的畫風與手繪筆觸）。畫面上用 `buddy(表情)`，會替 id 加序號避免重複。
- 明細頁最上面 `helperHtml()`：第一次用（`isFresh()`：沒做過引導、也沒有紀錄）打招呼並邀請設定；剛按快速按鈕顯示「記好了」＋〔復原〕（`U.hbJust`）；剛自動記了固定收支（`U.recNew`）；今天還沒自己記帳就提醒（打開 App 才提醒，不發通知）；記過就顯示今天幾筆與連續天數（`streak()`，自動記的不算）。換頁會清掉 `hbJust`／`recNew`。
- 引導 `U.sheet='guide'`（`guideForm()`）：勾選錢包 → 輸入每個錢包現在的錢（信用卡填卡費，存成負數）→ 完成。已有的帳戶只改期初餘額、沒勾的不動。關掉視窗也算做過（`cfg.guided`）；設定頁可以再叫出來。
- 快速按鈕：點一下用今天的日期記一筆（備註＝按鈕名稱）；長按 500ms 或右鍵改開「記一筆」帶入內容（`qkLong`，長按後的 click 不再記）。
- 固定收支 `runRecurring()`：在開始、同步回來、回到 App、存固定收支時執行；從 `from` 月份到這個月、日子到了的都補記（最多 120 個月），日子大於當月天數記在最後一天。**自動記的紀錄 id 固定為 `r-<固定收支id>-<YYYY-MM>`、`u:1`**：多台裝置各自記也只有一筆，使用者改過或刪掉（u 較大）一定贏，不會復活。新增時從下一個還沒過的日子開始（`recFrom()`）。分期：第 m 個月是第 `recIdx()` 期，最後一期在 `recEnd()` 月，之後不再記；自動記的紀錄多 `pi`／`pn`（第幾期／總期數），備註加「（第 i/n 期）」，記到最後一期時本本恭喜一次。分期改回一直記時 `from` 重設，不補記分期結束後的月份。
- 「這個月還可以花」`safeSpend()`／`spendCard()`（明細與預算頁，只在看這個月時出現）：收入（已入帳＋這個月還沒記的固定收入）－固定支出（已記的 `t.rec`＋還沒記的）－轉去投資（`invFlow()`：轉進 `type:'invest'` 帳戶為正、轉出為負，已轉＋還沒轉的固定轉帳）－其他已花；其他轉帳（領現金、繳卡費）不算；被刪掉的那個月、分期結束後不算；投資損益（`t.adj === 'inv'`）不算；平均每天＝剩下的 ÷ 這個月還有幾天（含今天，無條件捨去）。
- 預留（「預留」區段，`B.resv = [{id, name, amt, cat, m:'YYYY-MM', o}]`）：還沒花的預留從那個月的 `safeSpend()` 扣掉（`resv`／`resvList`）；按「花掉了」開記一筆並帶 `resv`，存檔後 `tx.resv` 指回預留，預留就不再扣、改算實際花費（`resvTx()`，刪掉那筆花費預留會回來）。`resvBox(m)` 在還可以花卡片裡：看的月份＋還沒花的（以前的、以後的）＋這個月才花掉的。刪除預留只拿掉花費的連結。`tests/helper.js` H16。
- 動用存款：轉帳可以勾 `tx.draw=1`（`drawField()`），`safeBase()` 把它加進還可以花（`draw`／`drawList`），卡片顯示提醒；從投資帳戶轉出本來就由 `invFlow()` 加回，所以不顯示這個選項、也不重複算。`tests/helper.js` H17。
- 年度費用（「年度費用」區段，`B.annual = [{id, name, amt, mon, acc, cat, from, first}]`）：每一期從上一期繳費月的下個月（最早 `from`）存到繳費月，每月 `round(amt ÷ 月數)`，最後一個月補零頭（`annCycle`／`annSave`）；`first` 是第一個要存的繳費月（今年已繳就是明年）。繳費紀錄 `tx.ann`＋`tx.cy`（那一期的繳費月）不算進其他已花，只算「實際繳的－已經存的」（`annMonth().adj`）；提早繳之後的月份不再存。`annDue()` 繳費月份提醒。`tests/helper.js` H18。
- 提前存入（`B.annx = [{id, ann, cy, m, amt}]`）：`annSched(a, 那一期)` 算每個月的 `reg`（月平均）與 `ex`（提前存入）；存入的那個月照常存，剩下的再平均分給之後的月份，存滿就不再存。存入金額會從那個月的還可以花扣掉，上限是那一期還差的錢。編輯年度費用的視窗裡新增／刪除（`annx-new`、`annx-del`）。`tests/helper.js` H19。
- 固定轉帳「跟著年度費用」（`rec.follow=1`，只有轉帳）：`runRecurring()` 每個月用 `annFollow(轉入帳戶, 月份)`（從那個帳戶繳的年度費用照月平均要存的合計，不含提前存入）當金額；算出來是 0 就放一筆刪除紀錄、不記也不補記。這筆轉帳不影響還可以花（年度費用已經扣過）。`tests/helper.js` H20。
- 月初結算（「月初結算」區段）：新的月份，`settleDue()` 用 `safeSpend(上個月).left` 算上個月餘款（上個月沒有收入就不問）；本本問要不要存起來（`settle-save` 開好轉帳：從生活帳戶到 `cfg.settleTo`／補錢來源，`tx.settle`＝上個月），超支就提醒（`settle-skip` 在 `B.settle` 記一筆 id＝上個月）。有 `tx.settle` 的轉帳或 skip 紀錄就不再問；`tx.settle` 的轉帳不算動用存款、也不算轉去投資（`invFlow`），不影響這個月可以花。`helper.js` H21 檢查。
- 卡片收折：`render()` 之後 `makeFoldable()` 把每張有 `<h2>` 的卡片標題包成按鈕（`data-act="fold"`），收起來的記在 `cfg.fold[頁籤:標題去掉數字]`（每台裝置各自，預設全部展開）；設定頁上方有「全部收起／全部展開」（`fold-all`）。要跳到某張卡片前先 `setFold(card, false)`（例：點同步狀態會打開雲端同步）。`tests/e2e.js` E13。
- 固定收支可以是轉帳（`kind:'tr'`＋`to`，沒有分類；只有轉去投資帳戶的會從還可以花扣掉）；`vary:1`＝金額會變動：自動記的那筆帶 `vary:1`，本本在明細頁問「金額對嗎？」（`varyTx()`，舊的先問），按「對，沒錯」（`vary-ok`）或改金額存檔後移除。改自動記的紀錄時 `tx-save` 保留 `rec`／`pi`／`pn`／`adj`。
- 每月先存起來 `goals`（`{id, name, amt 每月, target 目標（可省略＝一直存）, from 開始月份, cheered}`，新的 book key，舊資料靠 `newBook()` 補）：`safeSpend()` = `safeBase()`（原本的算法）－這個月要存的。`goalPlan()` 從最早的 `from` 一個月一個月算：過完的月份，月底 `safeBase(m).left` 沒超支的部分才算存到（先存的先分，最後一個月只存到剛好），存到目標記 `done` 就不再扣；本本恭喜到使用者按「太好了」（`cheered:1`）。
- 卡費提醒：信用卡帳戶可選 `due`（繳款日）、`cut`（結帳日）、`pay`（從哪個帳戶繳；改成別的種類時拿掉）。`cardBill(a)`：有結帳日＝結帳日當天欠的（`balAt()`）－之後轉進這張卡的；沒有＝現在欠的，繳款日前 20 天內有繳過就算繳了；過了繳款日 7 天以上換下一期。本本在繳款日前 5 天提醒（`card-pay` 開好繳費轉帳），帳戶頁 `cardPrepCard()` 算繳完銀行還剩多少。
- 本本幫我分預算 `planBudget()`／`sPlan()`（預算頁看這個月時的按鈕）：可以分配＝收入－固定支出－轉去投資－先存起來，留 1 成備用，依過去 3 個月自己記的花費（`flexSpend()`：不含 `t.rec`、投資損益）比例分，不夠 1000 改用這個月、再不夠用 `PLAN_DEFAULT`；取到百位，有固定支出的分類加上固定支出。套用只改分類預算，空白＝清掉。
- 手動記的紀錄可以連結到每月固定收支（記一筆視窗的「這筆是每月固定收支嗎？」`recLinkField()`，只列同種類）：存 `t.rec`，並在那個月的自動記位置 `r-<recId>-<月>` 放刪除標記，本本就不會再記一筆；那個位置已經有自動記的紀錄時提醒重複。
- 生活帳戶補錢提醒：非信用卡、非投資帳戶可選 `fillDay`（每月幾號提醒）、`fillFrom`（從哪個帳戶轉過來）、`fillSkip`（按「這個月不用」的月份）。`fillNeed(a)`＝還可以花（不小於 0）＋這個月還沒記的、從這個帳戶扣的固定支出與轉出＋`pay` 是這個帳戶的信用卡現在欠的－這個帳戶的餘額，取到百位進位；`fillDue()` 到了日子、這個月還沒有 `fillFrom`→這個帳戶的轉帳、而且不夠時，本本提醒（`fill-tr` 開好轉帳）。帳戶頁 `fillCard()` 列出算法。
- 聲音（「聲音」區段）：效果音與背景音樂都用 Web Audio 即時合成，沒有音檔。設定在 `cfg`（每台裝置各自：`sfx`、`bgm`、`tune`、`sfxVol`、`bgmVol`），預設效果音開、背景音樂關。`sfx(名稱)`（tap、save、coin、del、warn、oops、yay）；`toast()` 依訊息開頭自動配聲音，點擊有 `data-act` 的按鈕沒有別的聲音時響 tap（`SND.tick` 防止重複）。背景音樂是水晶音樂風格：`song()` 把每段的和弦（`ch`）與主旋律（`m`）編成多聲部（`mel` 主旋律、`harm` 調內三度和聲、`comp` 依模式的伴奏／低音、`drum` 打擊），音色在 `tone()`（`crystal`／`crystalS` 水晶、`glass` 玻璃鋪底等），聲部加 `echo:1` 會送到回音 `echoOf()`。`TUNES` 每首各聲部總拍數要一樣、至少 3 聲部、一輪 40 秒以上（`sound.js` S1 檢查），`SKIN_TUNE` 是外觀配曲。第一次點擊才建立 AudioContext；頁面隱藏時 `suspend()`、不排音。
- 對帳 `reconPlan(帳戶id, 實際金額)`／`sRecon()`（帳戶視窗的「⚖️ 對帳」）：差額＝實際－`balances()`，記成今天的一筆，`adj:'fix'`（補記花費或多出來的錢）或 `adj:'inv'`（投資帳戶 `type:'invest'` 的損益）；信用卡輸入的是還沒繳的卡費（存成負數）；剛好時不記。
- `tests/helper.js` 用假時鐘（localStorage `test-now`）測換日與補記。

## 外觀（可愛風 6 款）

- `cfg.theme` 是 `auto`／`light`／`dark` 或可愛風代號（`SKINS`：strawberry 草莓牛奶、mint 薄荷蘇打、pudding 奶茶布丁、lavender 薰衣草、lemon 檸檬汽水、starry 星星夜，星星夜是深色）。`applyTheme()` 設 `html[data-theme]`、`html[data-skin]` 與 `html.cute`，並更新 `theme-color`。判斷代號一律用 `skinOf()`（`hasOwnProperty`，`constructor` 之類的舊值不會被當成外觀）。
- 可愛風：每款的 CSS 變數在 `html[data-skin=…]`；強調色寫在文字上用 `--acc-t`（檸檬的 `--accent` 是淺黃，不能當字色）。粉圓體 Huninn 只有選到可愛風才從 Google Fonts 下載（`#font-huninn`）。
- 頁籤圖示（`SKIN_TABS`、設定頁的 `SKIN_PICK`）與各款的背景、卡片邊框、頂端與頁籤裝飾（`tools/skins/deco.js` 的 CSS）由 `node tools/make-skins.js` 產生，寫在 index.html 的 `SKIN-ART-*`／`SKIN-PAT-*` 標記之間，**不要手改**。背景一律畫在 `html` 上（畫在 `body` 上時內容不到一頁會只剩底色）；裝飾用 `::before`／`::after`，不可擋到點擊（`pointer-events:none`）。原稿在 `tools/skins/`：平面可愛風（沒有外框、粉彩色塊、黑眼睛白反光、粉紅腮紅），臉包在 `<g class="fc">`；`hand.js` 的手繪筆觸（強度 `HAND = 3.4`）只套在輪廓，臉不抖。圖示裡的 id 會自動加前綴避免重複。
- `tests/skins.js` 檢查：產生的圖案和原稿一致、每款背景與卡片樣式都不同、手機上背景鋪滿整個畫面、6 款文字與按鈕對比 ≥ 4.5、逐一套用與保留、id 不重複。新增外觀要加 `SKINS`、CSS 變數、`tools/skins/` 的 5 個圖示與背景，再重新產生。

## 驗證

改完一律 `node tests/run-all.js` 全部通過，並針對改到的功能用 Playwright 實際操作（一定要 `blockExternal(page)`，同步測試走 `sync.js` 的本機模擬後端）。等待用條件，不用固定延遲。做不到的（真的 Apps Script 部署）回報時寫「未驗證」。
