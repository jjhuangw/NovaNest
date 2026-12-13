// 訓練消耗熱量的估算（只是參考值）。
// 沒有記錄實際訓練時間，所以用記錄的組數與次數、課表的組間休息推估時間，再以代謝當量（MET）計算：
//   熱量（kcal）= MET × 體重（kg）× 時間（小時）
// MET 取自 Compendium of Physical Activities：重量訓練（多個動作、8–15 下、不同重量）3.5；
// 以時間記錄的項目（記錄的次數視為分鐘數）：問卷選的其他運動依種類（見 sports.ts），
// 其他以分鐘計的有氧（例如「20 分鐘」）以中等強度有氧 7.0 計算。
// 包含這段時間的基礎代謝，所以不要再加到飲食目標上（飲食目標的活動係數已經算進訓練日的活動量）。
import { normalizeExerciseName } from './exercise-catalog'
import type { Exercise } from './plan'
import { isTimed, SPORT_MET } from './sports'

export const STRENGTH_MET = 3.5
export const CARDIO_MET = 7
// 每下約 4 秒（下放 2–3 秒、推起 1 秒）；每組最少 15 秒、最多 2 分鐘
const SECONDS_PER_REP = 4
const MIN_SET_SECONDS = 15
const MAX_SET_SECONDS = 120
// 課表上找不到這個動作時的組間休息
const DEFAULT_REST_SECONDS = 90

export interface CalorieSet {
  exerciseIndex: number
  // 記錄時的動作名稱，用來對應課表上的動作（課表調整順序或重新產生後位置可能不同）
  exerciseName?: string
  reps: number
}

export interface CalorieEstimate {
  kcal: number
  minutes: number
}

// exercises：課表上那天的動作（先以名稱對應，對不到時以位置對應）；weightKg：使用者的體重
export function estimateWorkoutCalories(sets: CalorieSet[], exercises: Exercise[], weightKg: number): CalorieEstimate | null {
  if (sets.length === 0 || !(weightKg > 0)) return null
  let seconds = 0
  let metSeconds = 0
  const byName = new Map(exercises.map((e) => [normalizeExerciseName(e.name), e]))
  sets.forEach((s, i) => {
    const exercise = (s.exerciseName && byName.get(normalizeExerciseName(s.exerciseName))) || exercises[s.exerciseIndex]
    if (isTimed(exercise)) {
      // 一次最多算 6 小時，避免多打一個 0 時估出不合理的熱量
      const sec = Math.min(s.reps, 360) * 60
      seconds += sec
      metSeconds += (exercise?.sport ? SPORT_MET[exercise.sport] : CARDIO_MET) * sec
      return
    }
    const work = Math.min(MAX_SET_SECONDS, Math.max(MIN_SET_SECONDS, s.reps * SECONDS_PER_REP))
    // 最後一組之後不再休息
    const rest = i === sets.length - 1 ? 0 : (exercise?.restSeconds ?? DEFAULT_REST_SECONDS)
    seconds += work + rest
    metSeconds += STRENGTH_MET * (work + rest)
  })
  const kcal = (metSeconds * weightKg) / 3600
  // 估算值不必精確到個位數：熱量取到 5 kcal、時間取到分鐘
  return { kcal: Math.max(5, Math.round(kcal / 5) * 5), minutes: Math.max(1, Math.round(seconds / 60)) }
}
