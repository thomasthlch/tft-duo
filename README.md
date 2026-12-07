# 雙人戰棋幫手

TFT Double Up（雙人戰棋）用嘅手機／第二螢幕網頁。你同隊友各自撳低想對方幫手嘅卡，同埋手上有咩棋，唔使喺遊戲入面來回問。

呢個係網頁，唔係遊戲覆蓋層。佢唔會讀取正在行緊嘅 TFT 客戶端、遊戲記憶體，或者本機 Live Client Data API。

靈感來自 @1v1eow 公開講過嘅細工具：想打好雙人戰棋，可以撳低想幫手嘅卡次序畀隊友睇，自己單排都可以用。

## v1 有咩

- **我**同**隊友**兩塊棋盤。撳英雄庫圖示加棋，撳棋盤上嘅棋移除。同一隻可以重複。冇星級，棋上亦冇裝備。
- **幫忙順序**：呢度係「我想對方幫手嘅卡」，唔係「我場上已經有嘅棋」。就算棋盤冇呢隻，都可以由英雄庫直接加。每人一條有編號嘅次序，撳走移除，拖 `⋮⋮` 改次序。你會同時見到自己條，同隊友想你幫手嗰條。
- **拖放**：英雄庫可以拖去棋盤或者幫忙順序。棋盤上嘅棋拖去另一邊（要有權改，隊友邊要開「代隊友改」）就搬過去，拖出棋盤就移除。撳一下仍然可以加同刪。拖去未開放嘅一邊會提示，唔會改到。手機撳住一陣先拖，避免同捲頁打架。
- **房間唔使登入**。輸入同一個 6 位數字密碼就入同一間房；可以隨機產生密碼。連結格式係 `/r/123456`。密碼仍然用緊就加入，唔會再開第二間。6 小時冇活動就當新局，減少撞密碼。
- 預設只可以改自己嘅棋盤同幫忙順序。**代隊友改** 畀一個人同時改兩邊（得一部電話開住頁面嗰陣）。兩邊座位要撳 **我係呢邊** 先算坐低。
- **單人模式**唔使房。棋盤同幫忙順序留喺呢部機，重新整理都仲在。入房之後先將呢份狀態同步上雲端。
- **熱門陣容**頁。名稱、英雄圖示，同埋榜單等級（S/A/B/C/D）。資料係 repo 入面嘅靜態 JSON，來源註明 [DataTFT 陣容榜](https://www.datatft.com/comp/rank?season=19)。呢次係一次性快照，程式唔會再去抓 DataTFT 或者其他網站。
- 每頁都見到 Riot Games 免責聲明。圖示只用 Data Dragon 官方靜態圖，唔用 Riot 標誌做呢個網頁嘅品牌。
- **版面**可以揀。頂部「版面」有 **分頁** 同 **一頁睇哂**。
  - **分頁**：棋盤、英雄、陣容分開，底欄切換。手機窄畫面未揀過就用呢個，同而家手機一樣。
  - **一頁睇哂**：英雄庫、**我**同**隊友**兩塊棋盤、幫忙順序同一頁，撳圖示加棋或者改幫忙順序都唔使走去第二頁。未開「代隊友改」都可以睇隊友嗰邊，但要改先開。開房、密碼、我係呢邊都喺呢一頁。視窗寬度 1100px 或以上，兩塊棋盤、英雄庫、**建議陣容**並排，建議陣容用 repo 入面嗰份靜態快照，可以邊睇建議邊睇自己擁咗咩，程式唔會再去抓 DataTFT，亦唔會自動更新。再窄就棋盤同英雄庫上下排，建議陣容仍然去底欄「陣容」。分頁模式嘅陣容頁維持原樣，手機分頁仍然得「我」一塊，除非開咗「代隊友改」。
  - 未撳過版面掣：寬度 1100px 或以上預設一頁睇哂，窄過就預設分頁。拉闊或縮細會跟住改。撳過之後記住喺呢部機（`localStorage` 鍵 `tft-duo:layout-mode`），重新整理同之後改視窗大小都維持你揀嘅，直到你再撳另一個。

## v1 故意冇做

遊戲覆蓋層、讀取客戶端、登入、星級、棋子裝備、道具／牌庫／增幅裝置／轉陣、花名、聲效、自動抓 meta。

## 點樣喺本地行

需要 Node.js 20 或以上。

```bash
npm install
npm run dev
```

瀏覽器打開終端機顯示嘅本地網址。未填 Firebase 都可以用單人模式、英雄庫同陣容頁。

```bash
npm test
npm run build
```

## 測試計劃

`npm test` 覆蓋房間邏輯，唔使連 Firebase：

- 6 位數字密碼，包括網址 `/r/001234` 同 `?room=`
- 密碼用緊就加入；超過 6 小時冇活動就開新局，唔好留低舊資料
- 隨機密碼盡量避開仍然活躍嘅號碼
- **我係呢邊** 先至可以改自己；有人嘅位唔可以搶；**代隊友改** 先至可以改另一邊
- 棋盤可以重複同一隻英雄；幫忙順序可以加未上棋盤嘅卡；拖曳改次序
- 兩個客戶端共用同一份房間狀態時，幫手次序同棋盤會一齊更新
- 入座時先帶入自己嘅本機草稿；另一邊已經有棋就唔覆蓋

手動再睇一次：單人重新整理、兩個瀏覽器用同一組密碼、連結直接入房、坐位、代隊友改、由英雄庫加去幫忙順序。闊畫面未揀過要見到英雄庫、棋盤同建議陣容同一頁；窄畫面未揀過仍然係底欄分頁，陣容頁同以前一樣；撳過版面之後重新整理要維持。畫面例子喺 `docs/screenshots/`（`desktop-one-page.png`、`desktop-one-page-picked.png`、`phone-tabs.png`）。

## Firebase（未部署）

預計之後用 Firebase 專案 `mrli-thlch`，Hosting 同埋 GitHub `thomasthlch/tft-duo`。**而家未部署。** 唔好行 `firebase deploy`，包括 Hosting 同 Firestore rules。

房間即時同步用 Firebase JS SDK，文件全部放喺獨立路徑，避免撞到同一個專案入面其他應用：

```text
tft_duo/state/rooms/{6位數字密碼}
```

每間房有兩邊座位 `A`／`B`、棋盤、幫忙順序，同埋 `updatedAt`。客戶端每次改動都會更新時間；超過 6 小時先至當呢組密碼可以重新開局。

設定：

```bash
cp .env.example .env.local
```

填入 `mrli-thlch` 網頁應用嘅 Firebase config。`.env.example` 冇真正鎖匙，`.env.local` 亦唔好交入 git。

本地可以行 Firestore 模擬器，呢個動作唔會部署去雲端：

```bash
npx --yes firebase-tools@14 emulators:start --only firestore --project mrli-thlch
```

另一個終端機：

```bash
VITE_FIREBASE_USE_EMULATOR=true npm run dev
```

`firebase.json` 有 Hosting 設定（`dist`，所有路徑返 `index.html`），等之後要上 Hosting 先用。而家唔好部署。

## Firestore 規則點樣合併

`firestore.rules` **唔係** `mrli-thlch` 成個專案嘅規則檔。Firestore 一旦部署規則，就係成個資料庫換上一份新檔。如果直接部署呢個 repo 嘅檔案，handbook、任務清單、dashboard 等現有規則會被清走。

請用下面步驟，唔好覆蓋：

1. 打開 Firebase Console 入面 `mrli-thlch` **而家線上**嗰份 Firestore rules，複製出嚟做備份。
2. 唔好用呢個 repo 嘅 `firestore.rules` 取代嗰份檔案，亦唔好行 `firebase deploy --only firestore:rules`。
3. 將本檔入面 `tftDuoIsCode` 等 function，同埋 `match /tft_duo/state/rooms/{code}` 嗰段，貼入現有規則嘅 `match /databases/{database}/documents { ... }` 裡面。
4. 如果線上規則已經有同名 function，改一個 `tftDuo` 前綴再引用，唔好改動其他應用嘅 function。
5. 發布前用規則模擬器確認：用 6 位密碼 `get` 呢條路徑得；`list` 成個 `rooms` 唔得；其他 collection 仍然跟返舊規則。
6. 規則只開放呢條隔離路徑。知道密碼嘅人可以讀寫該房（因為 v1 冇登入）；唔可以列出其他房，亦唔可以刪除文件。

今場合作會喺房間文件加多一個欄位 `collabId`。合併時，`tftDuoIsRoom` 嘅 `keys().hasOnly` 要包括 `'collabId'`，並且加：

```
function tftDuoIsCollab(id) {
  return id == null || (id is string && id.matches('^([1-9]|[1-3][0-9]|40)$'));
}
```

`tftDuoIsRoom` 入面要有 `tftDuoIsCollab(data.collabId)`。`null` 代表未揀；`"1"` 至 `"40"` 係靜態合作組號。未把呢段併入線上規則之前，唔好部署呢個 Hosting build，否則每次寫房都會被舊規則拒絕（舊規則唔容許多出 `collabId`）。唔好因此部署成份 `firestore.rules`。

## 資料

- 英雄：Data Dragon `16.23.1` 嘅 `tft-champion.json`，94 隻 Set 19 單位，ID 好似 `DA_19_Ahri`，圖示係單張 PNG 而唔係舊 spritesheet。名稱用 `zh_TW`（Data Dragon 冇 `zh_HK`，請求會 403），英文名做後備。兩隻阿卡莉會標明 K/DA 同真實傷害。
- 陣容：2026-12-06 由 DataTFT 陣容榜（版本 19.1b）撮低嘅靜態名單，只保留名稱、等級同單位。冇裝備、增幅或者轉陣。

本產品並未獲 Riot Games 認可。Teamfight Tactics 同相關商標屬 Riot Games, Inc. 所有。
