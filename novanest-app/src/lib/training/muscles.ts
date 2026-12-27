import type { DayCompletion } from './completion'
import { musclesByName } from './exercise-muscles'
import { MUSCLES, type Muscle, type TrainingPlan } from './plan'

// good：跟上進度；warning：接近；critical：不足；upcoming：本週還沒排到
export type MuscleStatus = 'good' | 'warning' | 'critical' | 'upcoming'

export interface MuscleVolume {
  muscle: Muscle
  // 本週課表的總組數（加權）
  weekTarget: number
  // 到目前為止應完成的組數（只計算已開始追蹤且不在未來的訓練日）
  due: number
  completed: number
  // completed / weekTarget，0–1
  weekRate: number
  status: MuscleStatus
}

// 依日期統計各動作完成的組數。exerciseIndex 是當天課表上的第幾個動作，
// 當天換成其他動作時依替代動作的名稱判斷肌群；認不出來才用它找回原本動作的肌群
export type SetCounts = Map<string, { exerciseIndex: number; name: string; sets: number }[]>

export function computeMuscleVolume(plan: TrainingPlan, week: DayCompletion[], setCounts: SetCounts): MuscleVolume[] {
  const muscleWeights = new Map(plan.days.flatMap((d) => d.exercises.map((e) => [e.name, e.muscles] as const)))
  const totals = new Map(MUSCLES.map((m) => [m, { weekTarget: 0, due: 0, completed: 0 }]))

  for (const day of week) {
    const exercises = plan.days.find((d) => d.day === day.dayKey)?.exercises ?? []
    const isDue = day.rate !== null
    for (const e of exercises) {
      for (const [muscle, weight] of Object.entries(e.muscles) as [Muscle, number][]) {
        const t = totals.get(muscle)!
        t.weekTarget += e.sets * weight
        if (isDue) t.due += e.sets * weight
      }
    }
    for (const { exerciseIndex, name, sets } of setCounts.get(day.date) ?? []) {
      const muscles = muscleWeights.get(name) ?? musclesByName(name) ?? exercises[exerciseIndex]?.muscles ?? {}
      for (const [muscle, weight] of Object.entries(muscles) as [Muscle, number][]) {
        totals.get(muscle)!.completed += sets * weight
      }
    }
  }

  // 課表沒有安排、但換動作後練到的肌群：以完成的組數當作目標，累計才看得到
  for (const t of totals.values()) if (t.weekTarget === 0) t.weekTarget = t.due = t.completed

  return MUSCLES.filter((m) => totals.get(m)!.weekTarget > 0).map((muscle) => {
    const { weekTarget, due, completed } = totals.get(muscle)!
    const progress = due > 0 ? completed / due : null
    const status: MuscleStatus =
      progress === null ? 'upcoming' : progress >= 0.9 ? 'good' : progress >= 0.5 ? 'warning' : 'critical'
    return { muscle, weekTarget, due, completed, weekRate: Math.min(1, completed / weekTarget), status }
  })
}

export function formatSets(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}
