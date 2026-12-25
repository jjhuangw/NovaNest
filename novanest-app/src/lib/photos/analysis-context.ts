import 'server-only'
import { getMessages } from '@/lib/i18n/messages'
import { dailyTotals } from '@/lib/nutrition/entries'
import { bodyProfileFrom, dayTargets } from '@/lib/nutrition/targets'
import { addDays, dayKeyOf } from '@/lib/training/dates'
import type { TrainingPlan } from '@/lib/training/plan'
import { getTrainingTrends } from '@/lib/training/trends'
import type { BodyData } from '@/lib/user/profile'

const WEEKS = 4
const NUTRITION_DAYS = 14

// 最近的體重、訓練與飲食紀錄，整理成給教練看的文字（固定用中文標籤）
export async function describeRecentProgress(
  userId: string,
  plan: TrainingPlan,
  body: BodyData,
  weights: { date: string; kg: number }[],
  today: string,
): Promise<string> {
  // 今天可能還沒吃完，飲食只看到昨天
  const [trends, totals] = await Promise.all([
    getTrainingTrends(userId, WEEKS, today),
    dailyTotals(userId, addDays(today, -NUTRITION_DAYS), addDays(today, -1)),
  ])
  const days = getMessages('zh-TW').days
  const lines = [`最近的紀錄（今天是 ${today} ${days[dayKeyOf(today)]}，本週還沒結束）`]

  lines.push(`- 體重（拍照時記錄）：${weights.length ? weights.map((w) => `${w.date} ${w.kg} kg`).join('、') : '沒有紀錄'}`)

  const tracked = trends.weeks.filter((w) => w.rate !== null)
  lines.push(
    `- 每週訓練達成率：${
      tracked.length ? tracked.map((w) => `${w.week} 起 ${Math.round(w.rate! * 100)}%（${w.completedSets}/${w.plannedSets} 組）`).join('、') : '沒有紀錄'
    }`,
  )
  const lifts = trends.exercises.filter((e) => e.sessions.length >= 2).slice(0, 8)
  lines.push(
    `- 近 ${WEEKS} 週的動作重量（推估 1RM）：${
      lifts.length
        ? lifts.map((e) => `${e.name} ${e.sessions[0].estimated1RM} → ${e.sessions[e.sessions.length - 1].estimated1RM} kg（練了 ${e.sessions.length} 次）`).join('、')
        : '紀錄不足'
    }`,
  )

  const logged = [...totals.entries()]
  if (logged.length === 0) {
    lines.push(`- 近 ${NUTRITION_DAYS} 天飲食：沒有紀錄`)
  } else {
    const profile = bodyProfileFrom(body, plan, today)
    const targets = logged.map(([date]) => dayTargets(plan, dayKeyOf(date), profile))
    const avg = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) / values.length)
    lines.push(
      `- 近 ${NUTRITION_DAYS} 天有記錄飲食的 ${logged.length} 天平均：熱量 ${avg(logged.map(([, n]) => n.kcal))} kcal（目標 ${avg(targets.map((d) => d.kcal))}）、蛋白質 ${avg(
        logged.map(([, n]) => n.proteinG),
      )} g（目標 ${avg(targets.map((d) => d.proteinG))}）；可能有漏記`,
    )
  }
  return lines.join('\n')
}
