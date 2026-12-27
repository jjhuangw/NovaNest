// 訓練後的伸展：排在每個訓練日的最後，和其他項目一樣記錄時間、計入達成率、訓練時間與熱量。
// 新的 AI 課表由教練排入；之前產生的課表（與範例課表）沒有伸展時，讀取時依當天練到的肌群補上，不用重新產生。
import type { Locale } from '@/lib/i18n/config'
import type { Exercise, Muscle, TrainingDay, TrainingPlan } from './plan'
import { isLightSport, isTimed } from './sports'
import { STRETCHES, type Stretch } from './stretch-catalog'

const NAME: Record<Locale, string> = { 'zh-TW': '訓練後伸展', en: 'Post-workout stretching' }
const REPS: Record<Locale, string> = { 'zh-TW': '10 分鐘', en: '10 min' }
const HOLD: Record<Locale, string> = { 'zh-TW': '每個停留 30 秒、各 2 次：', en: 'Hold each for 30 s, twice: ' }
const JOIN: Record<Locale, string> = { 'zh-TW': '、', en: ', ' }

const MAX_MOVES = 4
// 沒有肌群資料的日子（例如只有跑步）用下肢伸展
const DEFAULT_MUSCLES: Muscle[] = ['quads', 'posterior', 'calves']

const isStretching = (e: Exercise) => e.sport === 'stretching' || (isTimed(e) && /伸展|stretch/i.test(e.name))

// 依當天練到的肌群（練得多的在前）挑伸展動作：先每個肌群一個，還有空位再加第二個
function movesForDay(day: TrainingDay): Stretch[] {
  const totals = new Map<Muscle, number>()
  for (const e of day.exercises) {
    for (const [m, w] of Object.entries(e.muscles) as [Muscle, number][]) totals.set(m, (totals.get(m) ?? 0) + e.sets * w)
  }
  const trained = [...totals].sort((a, b) => b[1] - a[1]).map(([m]) => m)
  const options = (trained.length > 0 ? trained : DEFAULT_MUSCLES).map((m) => STRETCHES.filter((s) => s.muscles.includes(m)))
  return [0, 1].flatMap((n) => options.flatMap((o) => o[n] ?? [])).slice(0, MAX_MOVES)
}

function stretchFor(day: TrainingDay, locale: Locale): Exercise {
  return {
    name: NAME[locale],
    sets: 1,
    reps: REPS[locale],
    restSeconds: 15,
    muscles: {},
    sport: 'stretching',
    cue: HOLD[locale] + movesForDay(day).map((s) => s.name[locale]).join(JOIN[locale]),
  }
}

// 這個伸展項目包含哪些動作，用來顯示示範圖與說明：依提示裡寫的動作比對，都對不到時依當天練到的肌群。
// 不是伸展時回傳空陣列。
export function stretchesOf(exercise: Exercise, day: TrainingDay): Stretch[] {
  if (!isStretching(exercise)) return []
  const found: Stretch[] = []
  for (const part of `${exercise.name}、${exercise.cue ?? ''}`.split(/[、，,；;。：:＋+／/\n]|\band\b|\.\s/)) {
    const text = part.replaceAll("'", '’').toLowerCase()
    const match =
      STRETCHES.find((s) => text.includes(s.name['zh-TW']) || text.includes(s.name.en.toLowerCase())) ?? STRETCHES.find((s) => s.pattern.test(text))
    if (match && !found.includes(match)) found.push(match)
  }
  return found.length > 0 ? found : movesForDay(day)
}

// 自動補上的伸展可能隨著課表一起存檔（永久換動作時），動作更新後重新挑一次
const isAutoAdded = (e: Exercise) => e.sport === 'stretching' && Object.values(HOLD).some((h) => e.cue?.startsWith(h))

// 休息日、只有瑜珈或皮拉提斯的日子，以及已經有伸展的日子不加
export function withStretching(plan: TrainingPlan, locale: Locale): TrainingPlan {
  return {
    ...plan,
    days: plan.days.map((day) => {
      if (day.exercises.some(isAutoAdded)) {
        return { ...day, exercises: day.exercises.map((e) => (isAutoAdded(e) ? stretchFor(day, locale) : e)) }
      }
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
  return (
    HOLD[locale] +
    text
      .slice(HOLD[other].length)
      .split(JOIN[other])
      .map((n) => STRETCHES.find((x) => x.name[other] === n)?.name[locale] ?? n)
      .join(JOIN[locale])
  )
}
