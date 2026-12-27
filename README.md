# NovaNest

## 後台管理

管理員可從導覽列的「後台」進入 `/admin`，包含：

- **總覽**：使用者數、新註冊、近 7 天活躍、資料量、近 30 天 AI 用量
- **使用者**：搜尋與篩選、查看單一使用者，停用／重新啟用、設為或取消管理員、刪除帳號（含照片檔案）
  - 「最近上線」是最近一次登入或打開 App 的時間（每小時最多更新一次）；「最近紀錄」是最近一次新增訓練、飲食或照片的時間。`last_seen_at` 欄位由 `0006_last_seen.sql` 加入，**要在部署新版程式前執行**；之前沒有記錄，既有使用者要等下次上線才會有時間
- **AI 用量**：依功能、模型、使用者、日期統計每次 Anthropic API 呼叫的 token 與估算費用

非管理員造訪 `/admin` 會得到 404。AI 使用上限（每人每天各功能的次數、短時間上限、全站每天上限）可在後台「AI 用量」頁直接調整，存在 `app_settings` 資料表（`0004_app_settings.sql`）。部署新版本後先同步資料表，再指定管理員：

```bash
cd novanest-app
npm run db:push
npm run admin:set-role -- you@example.com admin   # 取消管理員：最後改成 user
```

資料表變更的 SQL 放在 `novanest-app/src/lib/db/manual/`，部署新版前請依序在 Supabase SQL Editor 執行尚未執行過的檔案（皆可重複執行）。

AI 費用依 `src/lib/ai/pricing.ts` 的價目表估算，換模型時記得更新；實際金額以 Anthropic Console 帳單為準。

## 更新 Anthropic API key（Sonnet）

App 的 AI 功能都用 Vercel 環境變數 `ANTHROPIC_API_KEY`，包括課表、飲食分析、翻譯、動作說明和替代動作建議。key 只存在 Vercel，不放在程式碼或 git 裡。

1. 建立新的 key：到 Anthropic Console（console.anthropic.com）→ **API Keys** → **Create Key**，然後複製 key。
2. 打開 Vercel 的 NovaNest 專案 → **Settings** → **Environment Variables**。
3. 在 `ANTHROPIC_API_KEY` 右邊點 **⋯** → **Edit**，貼上新的 key。確認有勾 **Production**（Preview 也要用的話一起勾），再按 **Save**。
4. **重新部署後新的 key 才會生效**：到 **Deployments**，在最新一筆點 **⋯** → **Redeploy**。
5. 部署完成後試一次 AI 功能，例如打開一個還沒有說明的動作，看「怎麼做・怎麼發力」能不能正常產生。如果畫面顯示「缺少 ANTHROPIC_API_KEY」，就是變數沒存到 Production，或還沒 Redeploy。
6. 確認可以用之後，回 Anthropic Console 刪掉舊的 key。如果是因為舊 key 外流才換，建好新的 key 就馬上刪。

本機開發時，把 key 寫在 `novanest-app/.env.local`（`ANTHROPIC_API_KEY=...`）。這個檔案不會進 git，請不要 commit，也不要貼到聊天或 issue 裡。

換的是 Sonnet 模型版本、不是 key 的話，改程式裡的模型常數：`PLAN_MODEL`（`src/lib/training/generate.ts`）、`GUIDE_MODEL`（`exercise-guide.ts`）、`TRANSLATE_MODEL`（`plan-translation.ts`）、`SWAP_MODEL`（`exercise-swap.ts`）、`SPORT_PLAN_MODEL`（`sport-generate.ts`），以及飲食分析的 `MODEL`（`src/lib/nutrition/analyze.ts`）。改完再到 `src/lib/ai/pricing.ts` 加上新模型的價格，後台的費用估算才會正確。

其他 key 一樣在 Vercel 的 **Environment Variables** 修改，改完都要 Redeploy：

- `SUPABASE_URL`、`SUPABASE_SERVICE_ROLE_KEY`：體態照片的儲存空間用，兩個都要設定。值在 Supabase → **Project Settings** → **API**（Project URL 與 service_role key）
  - Supabase → **Storage** 還要有名為 `body-photos` 的**私有** bucket
  - 缺少設定、key 不正確或沒有 bucket 時，上傳會顯示「照片儲存空間尚未設定完成」；管理員帳號會另外看到是哪一項有問題
- `DATABASE_URL`：資料庫連線字串。在 Supabase → **Project Settings** → **Database** 重設密碼後，要一起更新
- `JWT_SECRET`：登入用的密鑰。換掉後所有使用者都會被登出

## 打卡分享（IG 限時動態、Threads）

訓練紀錄頁儲存當天紀錄後，會出現「打卡分享」按鈕，開啟打卡圖編輯器（1080×1920）：

- 修改標題、選擇要顯示的項目（完成率、組數與訓練量、動作清單、使用者名稱）
- 背景：深色、淺色、品牌紅，或用自己的照片（只在裝置上合成，不會上傳）
- 加上文字與 emoji，可拖曳、調整大小與顏色（手機上可兩指縮放）

發佈方式：

- 手機（iOS Safari、Android Chrome）：點「分享到 Instagram 限時動態」，在分享選單選 Instagram → 限時動態
- 電腦：Instagram 只能從手機 App 發佈限時動態，所以電腦版只提供下載，並顯示 QR code；用手機掃描會直接在手機上開啟同一張打卡圖的編輯器
- 在 LINE、IG 等 App 的內建瀏覽器中可能無法分享檔案，請改用 Safari 或 Chrome 開啟

Threads：

- 手機「分享圖片到 Threads」：系統分享選單附上圖片與貼文文字，文字同時複製到剪貼簿（部分 App 收到圖片時會忽略文字）
- 「用文字＋連結發到 Threads」：開啟 Threads 的發文畫面（`threads.com/intent/post`），帶入今天的成果與產品介紹頁 `/about` 的連結，電腦也能用，但不含圖片
- 連結帶有 `utm_source=threads`，可在流量分析中區分從 Threads 來的訪客

## 產品介紹頁

未登入的訪客開啟首頁 `/` 會看到產品介紹（已登入者直接進入主頁）；`/about` 不論是否登入都顯示介紹頁，適合拿來分享。

`/story` 是品牌故事頁（名稱由來、理念、聯絡信箱 `contact@novanestfit.com`），不需登入；文案依 `docs/brand.md`。產品介紹頁與品牌故事頁共用 `src/app/(marketing)/site-chrome.tsx` 的頁首與頁尾。

## 外觀

沒有選過主題的使用者一律為淺色；在「設定 → 外觀」選「跟隨系統」時才依裝置的深色模式切換。選擇存在 `theme` cookie，`html[data-theme]` 為 `light`／`dark`／`system`。

## 版本與新功能通知

- 版本紀錄在 `novanest-app/src/lib/changelog.ts`，第一筆就是目前版本；設定頁「關於」會顯示版本（部署在 Vercel 時另外顯示 commit），`/changelog` 列出所有版本
- 只有重要的新功能或修正才需要記錄：在 `changelog.ts` 最前面新增一筆（版本、日期、`announce: true`、中英文項目），並把 `package.json` 的 `version` 改成相同版本；小調整、後台或內部的修改不必每次部署都記錄
- `announce: true` 的版本，使用者更新後第一次進入 App 會在導覽列下方看到新功能通知，按「知道了」後該裝置不再顯示；`announce: false` 只列在更新紀錄頁

## 間歇計時

- 課表上寫了快慢秒數的項目（例如「30 秒快、60 秒慢 × 8」），在訓練紀錄頁與專項課表頁會出現「計時」按鈕；以分鐘記錄的有氧與高強度跑步沒寫秒數時，也可以自己設定
- 秒數由 `src/lib/training/interval.ts` 從課表文字讀出，已經產生的課表不用重新產生。以距離進行的間歇（例如 400 m × 6）無法自動帶入
- 計時畫面在 `src/app/(app)/training/interval-timer.tsx`：開始前 5 秒準備、換段與最後 3 秒有提示音、支援時保持螢幕開啟；以開始時間計算，切換 App 回來仍然準確（但背景中不一定有聲音）

## 訓練後伸展

- 每個訓練日最後有一項 10 分鐘的伸展，依當天練到的肌群列出動作；和其他項目一樣記錄分鐘數，計入達成率、訓練時間與熱量（MET 2.3），不計入肌群訓練量
- 課表頁列出每個伸展動作的示範圖與「怎麼伸展」說明（準備姿勢、步驟、哪裡會有感覺、常見錯誤）。14 個動作的中英文內容寫在 `src/lib/training/stretch-catalog.ts`，不呼叫 AI、不計次數；動作名稱也列在教練的 prompt 裡，改名稱時要一起改
- 新的 AI 課表由教練排入；之前產生的課表由 `src/lib/training/stretching.ts` 在讀取時補上。休息日、只有瑜珈或皮拉提斯的日子不加

## 訓練趨勢

- `/training/trends`（訓練紀錄頁有連結）：近 4／12／26 週的每週總訓練量、每週達成率，以及單一動作的最佳一組重量與推估 1RM（Epley 公式）；圖表為手寫 SVG，系列色 `--chart-1`／`--chart-2` 定義在 `globals.css`

## 兩週訓練報告

- `/training/report`（訓練紀錄頁與趨勢頁有連結）：從第一筆紀錄後的第一個完整週開始，每 14 天一份，結束後隔天可看；新報告出來時首頁會通知，打開後不再顯示（記在瀏覽器）。沒有寄信或推播
- 內容：訓練天數、達成率、訓練量、時間與熱量（和前兩週比較）、各肌群每週平均組數與參考範圍、各動作推估 1RM 的變化、從開始記錄以來的累積
- 結論（保持、調整、先做完、先觀察、紀錄太少）由 `src/lib/training/report.ts` 的固定規則計算，不呼叫 AI、不計次數；規則列在頁面最下方。參考範圍和教練 prompt「每週每個主要肌群的工作組數」相同，修改時兩邊一起改
- 不另外存檔：每次打開都依紀錄與當時使用的課表版本計算，補記後會更新，不需要執行 SQL
- 每份報告都有調整課表的按鈕，連到「產生新的課表」：最新一期建議調整時會帶入建議（`/training?from=report#new-plan`，產生前可以修改），其他情況由使用者自己填寫

## Free／Pro 方案

- 使用者有 `plan`（`free`／`pro`）與 `pro_until`（Pro 到期日，空白表示不到期），見 `src/lib/user/plan.ts`；`0005_user_plans.sql` 會把加入方案前已註冊的帳號設為 Pro，之後新註冊的人預設 Free。**要在部署新版程式前執行**
- 管理員在後台「使用者」→ 使用者頁面的「方案」開通 Pro，可設到期日（到期後自動變回 Free）；使用者列表可以篩選 Pro
- 各方案的 AI 次數（每天或每 30 天）與體態照片上限在後台「AI 用量」調整；預設 Free：照片／標示分析每天 3 次、名稱估算每天 10 次、課表每 30 天 1 次、照片 12 張；Pro：照片／標示分析每 30 天 300 次、課表每 30 天 10 次、照片 500 張
- 打卡圖用自己的照片當背景是 Pro 功能；Free 使用者碰到上限時會看到「Pro 方案有更多次數，請聯絡 NovaNest 開通」
- 使用者在「設定 → 方案」可以看到目前方案與剩餘次數
- 名稱估算的結果存在 `food_estimates` 資料表讓所有人共用（以正規化後的名稱、份量與語言為鍵）：之前估算過的食物直接使用，不呼叫 AI 也不計入次數；同名稱但份量不同時，能從重量／容量（g、ml）或相同的數量單位（個、碗、杯……）換算就照比例縮放（`portionFactor`，`src/lib/nutrition/portion.ts`），換算不了才呼叫 AI。輸入名稱時會列出名稱包含輸入文字的紀錄供選擇；動作說明同樣先查 `exercise_guides`。需要執行 `0008_food_estimates.sql`（部署前後皆可；沒有資料表時每次都由 AI 估算）

## 當天換動作

- 訓練紀錄頁每個動作都有「換動作」：器材被占用或做不了時，輸入當天實際做的動作，這個動作的各組就記在替代動作的名稱下（`set_logs.exercise_name`）；課表本身不變，下次還是原本的動作。肌群統計改算替代動作的肌群（`src/lib/training/exercise-muscles.ts` 依動作名稱判斷，中英文皆可），認不出來時才依同一個位置（`exercise_index`）沿用原本動作的肌群
- 也可以輸入手邊的器材，請 AI 建議 2–3 個替代動作（中英文一起），結果存在 `exercise_swaps` 資料表讓所有人共用：器材會正規化並排序（「啞鈴、彈力帶」＝「彈力帶 啞鈴」），同一個動作與器材直接使用；器材比之前查過的多時，之前的建議也直接使用（子集合比對），都沒有才呼叫 AI。上次輸入的器材記在瀏覽器（`localStorage`）。程式在 `src/lib/training/exercise-swap.ts`
- 替代動作有示範圖時一併顯示：AI 建議時從圖解目錄挑一個 `catalogId`（存在 `exercise_swaps.options`；加入這個欄位前的紀錄改用名稱比對），建議清單附起始／結束縮圖，選好或自己輸入的動作在輸入框下方預覽（名稱以 `matchCatalog` 比對），課表上的「替代：○○」也附縮圖
- 課表頁每個動作也有「換動作」，但是永久替換：以修改後的課表存成新版本（`saveEditedPlan`，`src/lib/training/plan-store.ts`），組數、次數、休息時間與肌群沿用原本的設定，原本的動作變成 `substitute`，感受提示（`cue`）移除；已有的翻譯一起複製到新版本。只有 AI 課表可以替換（範例課表會提示先建立課表），同一天不能有重複的動作。器材建議與紀錄頁共用
- 需要執行 `0009_exercise_swaps.sql`（部署前後皆可；沒有資料表時每次都由 AI 建議）。AI 次數在後台「AI 用量」的「替代動作建議」調整，預設 Free 每天 5 次、Pro 每 30 天 300 次

## 動作圖解與說明

- 課表上每個動作都有示範圖（起始／結束，人與器材），以及「怎麼做・怎麼發力」說明：器材設定、動作步驟、發力與感受、常見錯誤
- 圖片取自 [free-exercise-db](https://github.com/yuhonas/free-exercise-db)（Unlicense），挑選 172 個常見動作轉成 WebP 放在 `public/exercises/`；目錄與中英文名稱、別名在 `src/lib/training/exercise-catalog.ts`，課表上的動作名稱以正規化後的名稱或別名對應
- 說明由 AI 在第一次有人打開該動作時產生（中英文一起），存在 `exercise_guides` 資料表讓所有人共用；對不到圖片的動作由 AI 從目錄挑選。需要執行 `0007_exercise_guides.sql`（部署前後皆可；沒有資料表時仍會顯示圖片，只是說明不會保存）
- 產生說明計入 AI 次數「動作說明」（預設 Free 每天 20 次、Pro 每 30 天 1000 次），已經有人產生過的動作不會再計次

## 訓練消耗熱量估算

- `src/lib/training/calories.ts`：沒有記錄實際訓練時間，所以用記錄的組數與次數（每下約 4 秒）加上課表的組間休息推估時間，再以 MET × 體重 × 時間計算（重量訓練 MET 3.5；以分鐘記錄的項目，記錄的次數視為分鐘：其他運動依種類，見 `src/lib/training/sports.ts`，其他有氧 MET 7）。體重取最新的身體數據或體態照片，沒有時用課表上的體重
- 顯示在訓練紀錄頁（儲存後才有，附算法說明）、打卡圖，以及訓練趨勢的每週圖表（過去的紀錄也以目前的體重與課表估算）
- 數值包含這段時間的基礎代謝，飲食目標的活動係數已經算進訓練日的活動量，所以不會加到每日熱量目標上

## 產生新的課表

- 課表頁最下方的「產生新的課表」（頁首也有連結），有 AI 課表也存過問卷時才顯示：不用重填問卷，沿用已存的答案與最新的身體資料（體重取最新的身體數據或體態照片），可以寫下「這次想調整的地方」（選填，400 字內）。產生前會再確認一次
- 使用者訊息後面會附上目前的課表（包含在課表頁換過的動作）與想調整的地方，教練依 system prompt 的「九、換一份新的課表」排下一個訓練週期：保留主要複合動作、換掉部分輔助動作（新手只換少數幾個）。prompt 見 `docs/prompts/personal-trainer.md`
- 和問卷頁共用產生流程（`src/lib/training/plan-generation.ts`），計入 AI 次數「產生課表」。面板顯示還能產生幾次，用完時顯示何時可以再產生（`allowanceStatus`，`src/lib/ai/limits.ts`）；失敗時目前的課表不變，輸入的文字保留
- 訓練紀錄頁先以動作名稱對應已記錄的各組，名稱對不到才看位置（`src/lib/training/exercise-match.ts`），所以課表調整順序或重新產生後，過去的紀錄不會對到錯的動作；熱量估算也一樣

## 其他運動（瑜珈、滑板…）

- 問卷第 9 步「還想做哪些運動？」：16 種運動可複選，另有補充說明（例如固定哪天、做多久、是否另外算時間）。選項與熱量用的 MET（Compendium of Physical Activities 2011）在 `src/lib/training/sports.ts`
- 教練依 system prompt 的「四、其他運動」把選的運動排成課表上的項目：`sets` 1、`reps` 寫時間（例如「45 分鐘」）、`sport` 為運動代號、`muscles` 留空（不計入肌群訓練量），並安排恢復（例如滑板、跑步不排在腿部大重量的前一天）與支援這些運動的重量訓練重點
- 以時間記錄的項目（有 `sport`，或次數寫成「分鐘」的有氧）在訓練紀錄只填分鐘數、不填重量；其他運動沒有「換動作」與動作說明。只有瑜珈或皮拉提斯（MET 比重量訓練低）的日子，飲食目標以休息日的活動係數計算
- 舊的問卷答案沒有這一題時視為沒有選；不需要資料庫變更

## 體態照片的教練分析

- 入口：「體態」頁的「教練分析」。要先有體態照片、問卷與 AI 課表；每次都要勾選同意，照片才會傳給 Anthropic。只提供給年滿 18 歲的使用者
- 分析會參考：前後照片、訓練目標、目前的課表、近 4 週達成率與動作重量、拍照時記錄的體重、近 14 天飲食。結果有進展判斷、照片觀察、課表調整建議與其他建議
- 「用這些建議調整課表」會把建議帶到課表頁的「產生新的課表」，確認或修改後才會產生（使用一次產生課表的次數）
- 每位使用者只保留最新一份文字結果；system prompt 見 `docs/prompts/body-analysis.md`
- 次數在後台「AI 用量」的「體態分析」調整，預設 Free 每 30 天 2 次（照片無法分析時也會計次，因為已經呼叫 AI）、Pro 每 30 天 10 次
- **需要執行 `0011_body_analyses.sql`**，部署前後皆可：還沒執行時會顯示「教練分析尚未啟用」，其他功能照常運作

## 運動頁與專項課表（跑步、滑板、瑜珈）

- 運動頁 `/training/sports`：從課表頁上方的「重訓｜運動」切換進入（`training/training-tabs.tsx`）
  - 我的運動：重量訓練、有專項課表的運動（今天練什麼）、已選進每週課表的運動（標示是否已排進目前的課表）
  - 專屬教練：還沒有專項課表的跑步、滑板、瑜珈
  - 加進每週課表：其他運動依 `SPORT_CATEGORIES`（`src/lib/training/sports.ts`）分類。儲存時只更新問卷的 `sports`，不會自動產生課表；使用者產生新課表後才生效（使用一次產生次數）。沒填過問卷時連到 `/training/setup`
- 每種有專屬教練的運動各有自己的頁面 `/training/sports/{running,skateboarding,yoga}`，和重量訓練課表分開存放、分開記錄
- 每種運動有自己的問卷：
  - 跑步：目標選比賽（5K、10K、半馬、全馬，可填比賽日期與目標成績）或基礎體能／減脂；另外填程度、最近每週跑量
  - 滑板：目標選學招式（可填想學的招式）或通勤／休閒；另外填程度、場地、護具
  - 瑜珈：目標選柔軟度、力量與平衡、放鬆減壓或運動後恢復；另外填程度、想加強的部位、想學的體位法、輔具，以及需要避開某些姿勢的狀況（懷孕、高血壓、青光眼、骨質疏鬆）
  - 三種都要填每週次數、每次時間、可以練的日子、傷病與補充說明
  - 選項與驗證格式在 `src/lib/training/sport-programs.ts`
- 教練：跑步教練、滑板教練、瑜珈教練的 system prompt 在 `src/lib/training/sport-coach-prompts.ts`，內容與 `docs/prompts/sport-coaches.md` 一致，修改時兩邊一起更新
  - 產生課表時會附上使用者目前的重量訓練課表（範例課表不算），教練會避開腿部大重量訓練的當天與隔天
  - 重新產生重量訓練課表時，訓練教練也會收到專項課表每天的練習，不會把有專項課表的運動重複排進重量訓練課表
- 課表內容：整份的週數、各階段（第幾週、重點、每週怎麼調整），以及第一個階段的一週課表。每天最多 2 項練習，每項有強度、時間、距離（只有跑步）與步驟
  - 每項練習附「動作要點」（`keyPoints`，2–4 項，例如跑姿、落地、ollie 的腳位與拍板時機）與「常見錯誤」（`mistakes`，1–3 項，「錯誤 → 修正」），寫法見 prompt 的「三、動作要點」。1.11.0 產生的課表沒有，頁面會提示重新產生
  - 重新產生時，教練會延續目前的課表，並參考「這次想調整的地方」；新課表會覆蓋舊的
  - 次數和重量訓練課表共用「產生課表」的額度。AI 用量記為 `sport_plan`，後台會分開統計
- 紀錄：每種運動每天一筆，記時間、距離（跑步）、自覺強度 1–5 與備註。頁面目前只能記錄今天，伺服器端接受最近 14 天的日期
  - 熱量以 MET × 體重 × 時間估算：跑步有距離時依配速（Compendium 2011，6.4–16.1 km/h），沒有距離時用 8.3；滑板用 5.0，強度 4–5 時用 6.0；瑜珈用 2.5，強度 4–5 時用 4.0
  - 專項練習的熱量目前不會加到飲食目標
- 首頁封面下方會列出今天的專項練習，並顯示是否已記錄
- 「停用這個專項」會刪除問卷與課表，練習紀錄會保留
- **需要執行 `0010_sport_programs.sql`**，會建立 `sport_programs` 與 `sport_logs` 兩張表（1.16.0 新增瑜珈不需要再執行 SQL）。部署前後執行都可以：還沒執行時，專項課表頁會顯示尚未啟用，其他功能照常運作

## 首頁與版面

- 首頁以「今天」為主：封面依星期輪換（`public/images/covers/`，來源見 `public/images/CREDITS.md`），顯示今天的課表與開始記錄的按鈕，下面是本週訓練、今天飲食與體態紀錄的摘要
- 各頁標題區共用 `src/components/page-header.tsx`。手機上的訓練紀錄與飲食紀錄，當天的表單排在最前面，月曆、肌群訓練量與營養目標放在後面（桌機仍左右並排）；手機只固定主選單分頁列
