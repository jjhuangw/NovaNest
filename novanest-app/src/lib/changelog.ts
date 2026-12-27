import type { Locale } from './i18n/config'

// 版本紀錄：第一筆就是目前的版本。只有重要的新功能或修正才需要新增一筆（並更新 package.json 的 version），
// 小調整不必每次部署都記錄。announce 為 true 的版本，使用者更新後第一次進入 App 會看到「新功能」通知。
export interface Release {
  version: string
  date: string
  // 是否在 App 內通知使用者
  announce: boolean
  items: Record<Locale, string[]>
}

export const CHANGELOG: Release[] = [
  {
    version: '1.16.0',
    date: '2026-12-27',
    announce: true,
    items: {
      'zh-TW': [
        '新增瑜珈教練：依柔軟度、力量、放鬆或運動恢復的目標排出幾週的課表，寫清楚每個姿勢的停留時間、對位要點與常見錯誤',
        '新增冥想教練：每天 5 分鐘就能開始，依減壓、睡眠、專注或訓練狀態安排練習，附逐步引導與冥想計時',
        '「專項課表」改為「運動」頁，課表頁上方可以在重訓與運動之間切換。你的運動、專屬教練，以及可以加進每週課表的運動都在同一頁',
        '想在每週課表加入或移除運動，直接在運動頁選擇就可以，不用重填問卷；產生新課表後生效',
      ],
      en: [
        'New yoga coach: a multi-week plan for flexibility, strength, relaxation or recovery, with hold times, alignment points and common mistakes',
        'New meditation coach: start with 5 minutes a day, with practices for stress, sleep, focus or training, step-by-step guidance and a timer',
        'Sport plans is now the Sports page. Switch between Strength and Sports at the top of your plan to see your sports, dedicated coaches and sports you can add to your week',
        'Add or remove sports in your weekly plan right from the Sports page, without redoing the questionnaire. Changes take effect when you create a new plan',
      ],
    },
  },
  {
    version: '1.15.0',
    date: '2026-12-27',
    announce: true,
    items: {
      'zh-TW': [
        '新增兩週訓練報告：每兩週整理你的訓練天數、達成率、各部位每週組數與動作進步，並依固定規則建議課表要保持或調整。新報告出來時會在首頁通知，也可以從訓練紀錄頁查看',
        '報告建議調整時，可以把建議直接帶進「產生新的課表」',
      ],
      en: [
        'New two-week training report: training days, completion, weekly sets for each muscle group and strength changes, with a rule-based recommendation to keep or adjust your plan. You’ll see a notice on the home page when a new one is ready, and you can open it from the training log',
        'When the report suggests a change, you can carry it straight into “Create a new plan”',
      ],
    },
  },
  {
    version: '1.14.0',
    date: '2026-12-27',
    announce: true,
    items: {
      'zh-TW': ['課表上的「訓練後伸展」現在會列出每個伸展動作的示範圖與說明：準備姿勢、動作步驟、哪裡會有感覺，以及常見錯誤'],
      en: ['Post-workout stretching in your plan now shows demo photos and a guide for each stretch: starting position, steps, where to feel it and common mistakes'],
    },
  },
  {
    version: '1.13.0',
    date: '2026-12-27',
    announce: true,
    items: {
      'zh-TW': [
        '新增間歇計時：課表寫了快慢時間（例如 30 秒快、60 秒慢）時，在訓練紀錄或專項課表按「計時」就會帶入，換段有提示音與倒數；時間與組數可以調整',
        '每個訓練日最後加入 10 分鐘伸展，依當天練到的肌群安排，並計入達成率、訓練時間與消耗熱量。目前的課表會自動加上，不用重新產生',
        '選擇替代動作後，肌群圖與本週肌群累計會改算替代動作練到的肌群',
      ],
      en: [
        'New interval timer: when your plan has fast and slow times (such as 30 s fast, 60 s easy), tap Timer in your training log or sport plan to start with them filled in. You’ll hear a sound at each change, and you can adjust the times and rounds',
        'Every training day now ends with 10 minutes of stretching for the muscles you worked. It counts toward completion, time and calories, and is added to your current plan automatically',
        'When you swap an exercise, the muscle diagram and weekly muscle volume now count the muscles the substitute works',
      ],
    },
  },
  {
    version: '1.12.0',
    date: '2026-12-25',
    announce: true,
    items: {
      'zh-TW': [
        '新增教練分析（體態頁）：AI 教練對照你的訓練目標看前後照片，再參考最近的訓練、體重與飲食紀錄，告訴你目前的進展',
        '分析會附上課表調整建議，可以一鍵帶到課表頁，確認或修改後再產生新的課表',
        '照片只有在你勾選同意後才會傳給 AI 服務分析；分析結果可以隨時刪除',
      ],
      en: [
        'New coach analysis on the Body progress page: your AI coach compares your photos with your training goal, along with recent workouts, weight and food logs, and tells you how you’re progressing',
        'Each analysis can suggest plan changes. Take them to your plan in one tap, then review or edit them before generating a new plan',
        'Photos are sent to an AI service only after you agree, and you can delete the analysis at any time',
      ],
    },
  },
  {
    version: '1.11.0',
    date: '2026-12-20',
    announce: true,
    items: {
      'zh-TW': [
        '新增專項課表：跑步與滑板各有自己的教練（課表頁 →「專項課表」）。填寫專項問卷（目標、程度、每週次數與時間），教練就會排出專屬的週期課表',
        '跑步：可選比賽（5K、10K、半馬、全馬，依比賽日期倒推週期）或基礎體能／減脂，每次練習附配速與距離；滑板：可選學招式或通勤／休閒滑行，招式拆成分解步驟',
        '專項教練會參考你的重量訓練課表，避開腿部重訓的當天與隔天；重新產生重量訓練課表時，也不會再把跑步或滑板重複排進去',
        '在專項課表頁記錄每次練習的時間、距離與感覺多累，自動估算配速與消耗熱量；首頁會顯示今天的專項練習',
      ],
      en: [
        'New sport plans: running and skateboarding each have their own coach (Plan → Sport plans). Answer a short questionnaire about your goal, level and time, and your coach builds a plan with phases',
        'Running: train for a race (5K to marathon, planned back from race day) or for fitness and fat loss, with pace and distance for every session. Skateboarding: learn tricks or ride for commuting and fun, with each trick broken into steps',
        'Sport coaches work around your training plan and avoid hard sessions on and after leg days. When your training plan is rebuilt, running and skateboarding are no longer added to it twice',
        'Log time, distance and effort for each session to see your pace and calories burned. Today’s sport session now appears on the home screen',
      ],
    },
  },
  {
    version: '1.10.0',
    date: '2026-12-13',
    announce: true,
    items: {
      'zh-TW': [
        '可以把其他運動排進課表：問卷新增「還想做哪些運動？」，可選瑜珈、滑板、跑步、游泳、攀岩、球類等 16 種，AI 教練會把它們排進每週課表，並依運動安排恢復與輔助的重量訓練',
        '瑜珈、滑板這類運動以分鐘記錄，消耗熱量依運動種類估算；只有瑜珈或皮拉提斯的日子，飲食目標以休息日計算',
        '首頁改成「今天」：封面每天換一種運動，直接顯示今天要練什麼、一鍵開始記錄，下面是本週訓練、今天飲食與體態紀錄的摘要',
        '版面更清爽：各頁標題區變小；手機上的訓練紀錄與飲食紀錄，當天的表單移到最上面；今天還沒記錄時不再標成「未訓練」',
      ],
      en: [
        'Add other sports to your plan: a new question asks which sports you do, with 16 options including yoga, skateboarding, running, swimming, climbing and ball games. Your AI trainer schedules them into your week and arranges recovery and supporting strength work around them',
        'Log sports like yoga and skateboarding in minutes, with calories estimated for each sport. Days with only yoga or Pilates use rest-day food targets',
        'A new Today home screen: the cover photo changes every day, shows what to train today with a one-tap start, and sums up your week, today’s food and progress photos',
        'Cleaner layout: smaller page headers, and on phones the day’s form now comes first in your training and food logs. Today is no longer marked as missed before you log it',
      ],
    },
  },
  {
    version: '1.9.0',
    date: '2026-12-13',
    announce: true,
    items: {
      'zh-TW': [
        '新增訓練消耗熱量估算：儲存訓練紀錄後會顯示這次訓練大約消耗多少大卡，也會出現在打卡圖與「訓練趨勢」的每週圖表',
        '課表頁新增「產生新的課表」：不用重填問卷，AI 教練沿用你的答案與最新的體重排出下一個訓練週期；可以寫下這次想調整的地方（例如多練臀腿、縮短時間），也會顯示還能產生幾次',
        'AI 課表更專業：每天從最重的大肌群複合動作開始，接著其他複合動作、孤立動作，核心放最後；並依年齡與體脂調整強度與有氧方式，加入每週訓練頻率、推拉平衡與漸進加重的原則',
      ],
      en: [
        'Estimated calories burned: after saving a workout you’ll see roughly how many kcal it burned, also shown on your share card and as a weekly chart in Training trends',
        'Get a new plan from your plan page without redoing the questionnaire: your AI trainer reuses your answers and latest weight to build your next training block. Add what you’d like to change (e.g. more legs, shorter sessions) and see how many generations you have left',
        'Smarter AI plans: each day starts with the heaviest compound lift, then other compounds and isolation work, with core last. Plans also adjust for age and body fat, train each muscle twice a week, balance pushing and pulling, and spell out how to add weight',
      ],
    },
  },
  {
    version: '1.8.0',
    date: '2026-11-22',
    announce: false,
    items: {
      'zh-TW': ['課表頁也可以「換動作」：把動作永久換成其他動作（可以輸入手邊的器材請 AI 建議），組數、次數與休息時間沿用原本的設定，過去的紀錄不會改變'],
      en: ['Swap exercises on your plan page too: replace an exercise from now on (enter your equipment for suggestions). Sets, reps and rest stay the same, and past logs don’t change'],
    },
  },
  {
    version: '1.7.0',
    date: '2026-11-22',
    announce: false,
    items: {
      'zh-TW': ['訓練紀錄可以「換動作」：器材被占用或做不了時，輸入今天實際做的動作；也可以輸入手邊有的器材，請 AI 建議替代動作。只影響當天的紀錄，課表不會改變'],
      en: ['Swap an exercise in your training log: if the equipment is taken, log what you did instead, or enter the equipment you have and get substitute suggestions. Only that day’s log changes, not your plan'],
    },
  },
  {
    version: '1.6.1',
    date: '2026-11-21',
    announce: false,
    items: {
      'zh-TW': ['修正：帶入營養素後再修改份量（例如改成 2 個、300 g），營養素沒有跟著換算、存成一份的問題；新增與編輯飲食紀錄都已修正'],
      en: ['Fixed: changing the portion after nutrients were filled in (e.g. to 2 pieces or 300 g) now rescales the nutrients instead of saving one serving, both when adding and editing food entries'],
    },
  },
  {
    version: '1.6.0',
    date: '2026-11-21',
    announce: false,
    items: {
      'zh-TW': [
        '輸入食物名稱自動帶入營養素時，之前查過的食物會直接帶入，速度更快，也不會用掉 AI 估算的次數；份量不同（例如 2 個、300 g）時會自動換算',
        '輸入食物名稱時會列出之前查過的食物，點一下就能帶入',
      ],
      en: [
        'Foods that have been looked up before now fill in their nutrients instantly when you type the name, without using up your AI estimates, and are scaled when you enter a different portion (e.g. 2 pieces, 300 g)',
        'While typing a food name, pick from foods looked up before to fill it in',
      ],
    },
  },
  {
    version: '1.5.0',
    date: '2026-11-13',
    announce: true,
    items: {
      'zh-TW': ['課表上的動作附上示範圖（人與器材的起始、結束姿勢），點「怎麼做・怎麼發力」可以看器材設定、動作步驟、發力與感受，以及常見錯誤'],
      en: ['Exercises in your plan now show demo photos of the start and finish with the equipment. Tap “How to do it” for setup, steps, where to feel it, and common mistakes'],
    },
  },
  {
    version: '1.4.0',
    date: '2026-11-10',
    announce: true,
    items: {
      'zh-TW': ['預設改為淺色模式；想用深色或跟隨裝置設定，可以在「設定 → 外觀」切換', '新增品牌故事頁，介紹 NovaNest 名字的由來，並提供聯絡信箱 contact@novanestfit.com'],
      en: ['Light mode is now the default; switch to dark or follow your device under Settings → Appearance', 'New Our story page about where the NovaNest name comes from, with our contact email contact@novanestfit.com'],
    },
  },
  {
    version: '1.3.0',
    date: '2026-11-09',
    announce: true,
    items: {
      'zh-TW': ['新增 Free 與 Pro 方案：在「設定 → 方案」可以看到目前的方案，以及 AI 分析、課表等功能這段期間的剩餘次數'],
      en: ['Free and Pro plans: see your plan and how many AI analyses and plan generations you have left under Settings → Plan'],
    },
  },
  {
    version: '1.2.0',
    date: '2026-11-09',
    announce: true,
    items: {
      'zh-TW': ['新增「訓練趨勢」：每週總訓練量、每週達成率，以及每個動作的最佳一組與推估最大肌力（1RM）'],
      en: ['New Training trends: weekly volume, weekly completion, and best set and estimated max (1RM) for each exercise'],
    },
  },
  {
    version: '1.1.2',
    date: '2026-11-08',
    announce: true,
    items: {
      'zh-TW': ['已記錄的飲食可以編輯：修改餐別、名稱、份量與營養素，調整份量會自動重新計算', '點頁面最下方的版本號就能查看更新紀錄'],
      en: ['Edit logged food: change the meal, name, portion and nutrients, and portion changes recalculate automatically', 'Tap the version number at the bottom of any page to see what’s new'],
    },
  },
  {
    version: '1.1.1',
    date: '2026-11-08',
    announce: false,
    items: {
      'zh-TW': ['深色模式下，訓練紀錄頁的肌肉圖線條與輪廓更清楚', '每一頁最下方都可以點「更新紀錄」查看各版本的新功能'],
      en: ['Clearer muscle outlines on the training log’s muscle map in dark mode', 'A “What’s new” link at the bottom of every page shows each version’s changes'],
    },
  },
  {
    version: '1.1.0',
    date: '2026-11-08',
    announce: true,
    items: {
      'zh-TW': [
        '課表會依你的訓練經驗安排，新手以容易感受肌肉的器材為主，每個動作都附上「感受提示」',
        '飲食紀錄可以調整份量或重量，營養素與熱量來源比例會立即重新計算',
        '打卡圖可以分享到 Threads，附上 NovaNest 的介紹連結',
        '切換語言時，AI 課表也能翻譯成另一種語言',
        '換頁速度更快，點擊後畫面上方會顯示進度條',
        '新增版本資訊與新功能通知',
      ],
      en: [
        'Plans now match your training experience: beginners get exercises that are easier to feel, and every exercise has a “feel it” cue',
        'Adjust food portions or weight, and nutrients and calorie split update instantly',
        'Share your workout card to Threads with a link to NovaNest',
        'AI plans can be translated when you switch languages',
        'Faster page switching, with a progress bar at the top after each tap',
        'Version info and what’s-new notifications',
      ],
    },
  },
  {
    version: '1.0.0',
    date: '2026-11-08',
    announce: true,
    items: {
      'zh-TW': [
        'IG 限時動態打卡圖：可改標題、換背景、放上自己的照片、加文字和 emoji',
        '使用者名稱可以在設定中修改，也能使用中文',
        '品牌標語「練出新的自己」',
        'AI 分析加上每日使用上限',
        '管理員後台：使用者管理與 AI 用量統計',
      ],
      en: [
        'Instagram story cards: edit the title, change the background, use your own photo, add text and emoji',
        'Change your username in Settings, in any language',
        'New slogan: “Train into a new you”',
        'Daily limits for AI analysis',
        'Admin console with user management and AI usage stats',
      ],
    },
  },
]

export const APP_VERSION = CHANGELOG[0].version

// 最近一個需要通知使用者的版本
export const LATEST_ANNOUNCEMENT = CHANGELOG.find((r) => r.announce) ?? null

// 部署到 Vercel 時的 commit，方便回報問題時對照
export function buildId(): string | null {
  return process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null
}
