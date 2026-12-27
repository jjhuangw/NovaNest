// 訓練後的伸展：排在每個訓練日的最後，和其他項目一樣記錄時間、計入達成率、訓練時間與熱量。
// 新的 AI 課表由教練排入；之前產生的課表（與範例課表）沒有伸展時，讀取時依當天練到的肌群補上，不用重新產生。
import type { Locale } from '@/lib/i18n/config'
import type { Exercise, Muscle, TrainingDay, TrainingPlan } from './plan'
import { isLightSport, isTimed } from './sports'

const NAME: Record<Locale, string> = { 'zh-TW': '訓練後伸展', en: 'Post-workout stretching' }
const REPS: Record<Locale, string> = { 'zh-TW': '10 分鐘', en: '10 min' }
const HOLD: Record<Locale, string> = { 'zh-TW': '每個停留 30 秒、各 2 次：', en: 'Hold each for 30 s, twice: ' }
const JOIN: Record<Locale, string> = { 'zh-TW': '、', en: ', ' }

const MOVES: Record<Muscle, Record<Locale, string>> = {
  chest: { 'zh-TW': '門框胸部伸展', en: 'doorway chest' },
  back: { 'zh-TW': '嬰兒式背部伸展', en: "child's pose" },
  shoulders: { 'zh-TW': '手臂橫過胸前的肩部伸展', en: 'cross-body shoulder' },
  triceps: { 'zh-TW': '過頭三頭伸展', en: 'overhead triceps' },
  biceps: { 'zh-TW': '扶牆二頭伸展', en: 'wall biceps' },
  quads: { 'zh-TW': '站姿大腿前側伸展', en: 'standing quad' },
  posterior: { 'zh-TW': '坐姿腿後側伸展', en: 'seated hamstring' },
  calves: { 'zh-TW': '推牆小腿伸展', en: 'wall calf' },
  core: { 'zh-TW': '俯臥腹部伸展', en: 'cobra' },
}
const MAX_MOVES = 4
// 沒有肌群資料的日子（例如只有跑步）用下肢伸展
const DEFAULT_MUSCLES: Muscle[] = ['quads', 'posterior', 'calves']

const isStretching = (e: Exercise) => e.sport === 'stretching' || (isTimed(e) && /伸展|stretch/i.test(e.name))

function stretchFor(day: TrainingDay, locale: Locale): Exercise {
  const totals = new Map<Muscle, number>()
  for (const e of day.exercises) {
    for (const [m, w] of Object.entries(e.muscles) as [Muscle, number][]) totals.set(m, (totals.get(m) ?? 0) + e.sets * w)
  }
  const trained = [...totals].sort((a, b) => b[1] - a[1]).map(([m]) => m)
  const muscles = (trained.length > 0 ? trained : DEFAULT_MUSCLES).slice(0, MAX_MOVES)
  return {
    name: NAME[locale],
    sets: 1,
    reps: REPS[locale],
    restSeconds: 15,
    muscles: {},
    sport: 'stretching',
    cue: HOLD[locale] + muscles.map((m) => MOVES[m][locale]).join(JOIN[locale]),
  }
}

// 休息日、只有瑜珈或皮拉提斯的日子，以及已經有伸展的日子不加
export function withStretching(plan: TrainingPlan, locale: Locale): TrainingPlan {
  return {
    ...plan,
    days: plan.days.map((day) => {
      const needs = day.exercises.length > 0 && day.exercises.length < 12 && !day.exercises.some(isStretching) && day.exercises.some((e) => !isLightSport(e.sport))
      return needs ? { ...day, exercises: [...day.exercises, stretchFor(day, locale)] } : day
    }),
  }
}

// 自動補上的伸展不在課表的翻譯裡，課表語言和畫面語言不同時在這裡轉換；不是自動補上的文字回傳 null
export function translateStretch(text: string, locale: Locale): string | null {
  const other: Locale = locale === 'en' ? 'zh-TW' : 'en'
  if (text === NAME[other]) return NAME[locale]
  if (text === REPS[other]) return REPS[locale]
  if (!text.startsWith(HOLD[other])) return null
  const names = Object.values(MOVES)
  return HOLD[locale] + text.slice(HOLD[other].length).split(JOIN[other]).map((n) => names.find((m) => m[other] === n)?.[locale] ?? n).join(JOIN[locale])
}
