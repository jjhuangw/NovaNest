// 每兩週的訓練報告：把訓練紀錄整理成數字，再以固定的規則判斷課表要保持還是調整。
// 只用紀錄與規則計算、不呼叫 AI，所以同樣的紀錄一定得到同樣的結論，之後補記或修改紀錄也會跟著更新。
import { estimateWorkoutCalories } from './calories'
import { computeCompletion, type LoggedDay } from './completion'
import { addDays, datesBetween, dayKeyOf, weekStart } from './dates'
import { normalizeExerciseName } from './exercise-catalog'
import { musclesOf } from './muscles'
import { MUSCLES, type Muscle, type TrainingPlan } from './plan'
import type { Questionnaire } from './questionnaire'

export type Experience = Questionnaire['experience']

export const REPORT_DAYS = 14
const WEEKS = REPORT_DAYS / 7

// —— 報告期間 ——

// 從第一筆紀錄後的第一個完整週（週一）開始，每 14 天一份；結束後的隔天就能看。
// 開始記錄的那一週通常不完整，不列入，每份報告才能公平比較。
export function reportPeriods(firstLogDate: string, today: string): { ready: { from: string; to: string }[]; nextReadyOn: string } {
  const monday = weekStart(firstLogDate)
  let from = monday === firstLogDate ? monday : addDays(monday, 7)
  const ready: { from: string; to: string }[] = []
  while (addDays(from, REPORT_DAYS) <= today) {
    ready.push({ from, to: addDays(from, REPORT_DAYS - 1) })
    from = addDays(from, REPORT_DAYS)
  }
  return { ready, nextReadyOn: addDays(from, REPORT_DAYS) }
}

// —— 每週組數的參考範圍 ——

// 主要肌群和教練排課的標準相同（trainer-prompt.ts「每週每個主要肌群的工作組數」）
const SET_RANGES: Record<Experience, [number, number]> = { beginner: [8, 12], intermediate: [10, 16], advanced: [12, 20] }
const MAJOR: readonly Muscle[] = ['chest', 'back', 'shoulders', 'quads', 'posterior']
// 小肌群在複合動作也會練到，下限減半；每週只練 1–2 天時以維持為主，下限打六折
const MINOR_FACTOR = 0.5
const FEW_DAYS_FACTOR = 0.6
// 差一點點不算過少或過多
const TOLERANCE = 0.1

export const isMajor = (m: Muscle) => MAJOR.includes(m)

export function setRange(muscle: Muscle, experience: Experience, strengthDays: number): [number, number] {
  const [min, max] = SET_RANGES[experience]
  return [Math.round(min * (isMajor(muscle) ? 1 : MINOR_FACTOR) * (strengthDays <= 2 ? FEW_DAYS_FACTOR : 1)), max]
}

// —— 統計 ——

export interface ReportSet {
  date: string
  exerciseIndex: number
  name: string
  weightKg: number | null
  reps: number
}

export interface PeriodStats {
  trainingDays: number
  trainedDays: number
  plannedSets: number
  completedSets: number
  rate: number | null
  volumeKg: number
  minutes: number
  kcal: number
  // 每週平均完成組數（加權）
  weeklySets: Record<Muscle, number>
}

export interface MuscleReport {
  muscle: Muscle
  // 每週平均；previous 沒有前一期時為 null
  completed: number
  planned: number
  previous: number | null
  range: [number, number]
  status: 'low' | 'ok' | 'high'
  // 偏少的原因：課表本來就少、課表夠但沒做完、課表完全沒安排（可能是避開傷病）
  cause: 'plan' | 'missed' | 'unplanned' | null
}

export interface LiftReport {
  name: string
  before: number
  after: number
  // 推估最大肌力的變化，0.05 = 進步 5%
  change: number
  trend: 'up' | 'flat' | 'down'
}

// keep：保持；adjust：建議調整課表；finish：先把課表做完；wait：剛換課表，先觀察；insufficient：紀錄太少
export type Verdict = 'keep' | 'adjust' | 'finish' | 'wait' | 'insufficient'
export type AdjustReason = 'fewerDays' | 'shorterSessions' | 'raiseVolume' | 'recover'

export interface TrainingReport {
  from: string
  to: string
  stats: PeriodStats
  previous: PeriodStats | null
  muscles: MuscleReport[]
  lifts: LiftReport[]
  verdict: Verdict
  reasons: AdjustReason[]
  // 建議的每週訓練天數（只有 fewerDays 才有）
  suggestedDays: number | null
}

export interface ReportInput {
  from: string
  // 某一天使用的課表（課表可能在期間內換過）
  planFor: (date: string) => TrainingPlan
  // 期末的課表從哪一天開始使用；一直都是範例課表時為 null
  planSince: string | null
  // 兩期（含前一期）的紀錄
  logs: Map<string, LoggedDay>
  sets: ReportSet[]
  hasPrevious: boolean
  experience: Experience
  weightKg: number | null
}

const zero = () => Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>
const addWeighted = (totals: Record<Muscle, number>, muscles: Partial<Record<Muscle, number>>, sets: number) => {
  for (const [m, w] of Object.entries(muscles) as [Muscle, number][]) totals[m] += sets * w
}

function periodStats(input: ReportInput, from: string): PeriodStats {
  const to = addDays(from, REPORT_DAYS - 1)
  const s: PeriodStats = { trainingDays: 0, trainedDays: 0, plannedSets: 0, completedSets: 0, rate: null, volumeKg: 0, minutes: 0, kcal: 0, weeklySets: zero() }
  for (const date of datesBetween(from, to)) {
    const plan = input.planFor(date)
    const day = computeCompletion(plan, { from: date, to: date }, date, date, input.logs)
    s.trainingDays += day.trainingDays
    s.trainedDays += day.trainedDays
    s.plannedSets += day.plannedSets
    s.completedSets += day.completedSets

    const sets = input.sets.filter((x) => x.date === date)
    if (sets.length === 0) continue
    const exercises = plan.days.find((d) => d.day === dayKeyOf(date))?.exercises ?? []
    for (const x of sets) {
      s.volumeKg += (x.weightKg ?? 0) * x.reps
      addWeighted(s.weeklySets, musclesOf(plan, exercises, x.name, x.exerciseIndex), 1 / WEEKS)
    }
    const estimate = estimateWorkoutCalories(
      sets.map((x) => ({ exerciseIndex: x.exerciseIndex, exerciseName: x.name, reps: x.reps })),
      exercises,
      input.weightKg ?? plan.currentWeightKg,
    )
    s.minutes += estimate?.minutes ?? 0
    s.kcal += estimate?.kcal ?? 0
  }
  s.rate = s.plannedSets > 0 ? s.completedSets / s.plannedSets : null
  s.volumeKg = Math.round(s.volumeKg)
  return s
}

// —— 動作的重量變化 ——

// Epley 公式在 1–12 下最準；次數很高時推估值偏高，所以超過 12 下以 12 計算（訓練趨勢頁也用這個）
export function estimate1RM(weightKg: number, reps: number) {
  if (reps <= 1) return weightKg
  return weightKg * (1 + Math.min(reps, 12) / 30)
}

// 兩期的最佳推估值差 3% 以內視為持平
const LIFT_CHANGE = 0.03
// 輔助器材的重量越輕代表越強，不能用重量比較
const ASSISTED = /輔助|assisted/i

function liftReports(sets: ReportSet[], from: string): LiftReport[] {
  const best = new Map<string, { name: string; before: number; after: number }>()
  for (const s of sets) {
    if (!s.weightKg || ASSISTED.test(s.name)) continue
    const key = normalizeExerciseName(s.name)
    const b = best.get(key) ?? { name: s.name, before: 0, after: 0 }
    const side = s.date < from ? 'before' : 'after'
    b[side] = Math.max(b[side], estimate1RM(s.weightKg, s.reps))
    best.set(key, b)
  }
  return [...best.values()]
    .filter((b) => b.before > 0 && b.after > 0)
    .map((b): LiftReport => {
      const change = b.after / b.before - 1
      return { ...b, change, trend: change >= LIFT_CHANGE ? 'up' : change <= -LIFT_CHANGE ? 'down' : 'flat' }
    })
    .sort((a, b) => b.change - a.change)
}

// —— 結論 ——

// 達成率低於七成時，看不出課表本身適不適合，先談完成度
const LOW_RATE = 0.7
const MIN_TRAINED_DAYS = 2
// 某個主要部位完成不到課表的一半
const SKIPPED = 0.5
// 期末的課表用不到一週時先觀察
const MIN_PLAN_DAYS = 7

export function buildReport(input: ReportInput): TrainingReport {
  const { from } = input
  const to = addDays(from, REPORT_DAYS - 1)
  const stats = periodStats(input, from)
  const previous = input.hasPrevious ? periodStats(input, addDays(from, -REPORT_DAYS)) : null

  const plan = input.planFor(to)
  const planned = zero()
  for (const d of plan.days) for (const e of d.exercises) addWeighted(planned, e.muscles, e.sets)
  const strengthDays = plan.days.filter((d) => d.exercises.some((e) => Object.keys(e.muscles).length > 0)).length

  const muscles = MUSCLES.map((muscle): MuscleReport => {
    const range = setRange(muscle, input.experience, strengthDays)
    const tooFew = (n: number) => n < range[0] * (1 - TOLERANCE)
    const completed = stats.weeklySets[muscle]
    const status = tooFew(completed) ? 'low' : completed > range[1] * (1 + TOLERANCE) ? 'high' : 'ok'
    const cause = status !== 'low' ? null : planned[muscle] === 0 ? 'unplanned' : tooFew(planned[muscle]) ? 'plan' : 'missed'
    return { muscle, completed, planned: planned[muscle], previous: previous?.weeklySets[muscle] ?? null, range, status, cause }
  })
  const lifts = previous ? liftReports(input.sets, from) : []

  const result = (verdict: Verdict, reasons: AdjustReason[] = [], suggestedDays: number | null = null): TrainingReport => ({
    from, to, stats, previous, muscles, lifts, verdict, reasons, suggestedDays,
  })

  if (stats.rate === null || stats.trainedDays < MIN_TRAINED_DAYS) return result('insufficient')
  if (input.planSince !== null && input.planSince > addDays(to, 1 - MIN_PLAN_DAYS)) return result('wait')

  if (stats.rate < LOW_RATE) {
    // 只有一期沒做完可能是剛好比較忙；連續兩期才建議把課表改得更容易完成
    const again = previous !== null && previous.trainedDays > 0 && previous.rate !== null && previous.rate < LOW_RATE
    if (!again) return result('finish')
    const perWeek = Math.max(2, Math.round(stats.trainedDays / WEEKS))
    const plannedPerWeek = Math.round(stats.trainingDays / WEEKS)
    return perWeek < plannedPerWeek ? result('adjust', ['fewerDays'], perWeek) : result('adjust', ['shorterSessions'])
  }

  const reasons: AdjustReason[] = []
  const down = lifts.filter((l) => l.trend === 'down').length
  // 有做滿課表、一半以上的動作卻退步：先安排恢復，不再加量
  const tired = down >= 2 && down >= lifts.length / 2
  if (tired) reasons.push('recover')
  else {
    const low = muscles.filter((m) => m.cause === 'plan')
    if (low.some((m) => isMajor(m.muscle)) || low.length >= 2) reasons.push('raiseVolume')
  }
  if (reasons.length > 0) return result('adjust', reasons)
  // 整體有達標，但某個主要部位幾乎沒做（例如每次都跳過腿部日）
  const skipped = muscles.some((m) => m.cause === 'missed' && isMajor(m.muscle) && m.completed < m.planned * SKIPPED)
  return result(skipped ? 'finish' : 'keep')
}
