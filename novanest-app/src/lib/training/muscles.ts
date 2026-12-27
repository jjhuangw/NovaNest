import type { DayCompletion } from './completion'
import { musclesByName } from './exercise-muscles'
import { MUSCLES, type Exercise, type Muscle, type TrainingPlan } from './plan'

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

// 紀錄裡某個動作練到的肌群：先看課表，再依動作名稱判斷（替代動作），最後看當天課表同一個位置的動作
export function musclesOf(plan: TrainingPlan, dayExercises: Exercise[], name: string, exerciseIndex: number): Exercise['muscles'] {
  // 同名動作取最後一個
  const planned = plan.days.flatMap((d) => d.exercises).findLast((e) => e.name === name)
  return planned?.muscles ?? musclesByName(name) ?? dayExercises[exerciseIndex]?.muscles ?? {}
}

export function computeMuscleVolume(plan: TrainingPlan, week: DayCompletion[], setCounts: SetCounts): MuscleVolume[] {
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
      const muscles = musclesOf(plan, exercises, name, exerciseIndex)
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
