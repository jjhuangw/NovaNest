import type { Messages } from '@/lib/i18n/messages'
import { formatSets } from './muscles'
import type { TrainingReport } from './report'

// 「產生新的課表」預填的調整說明（400 字內，教練會依此調整）；報告不建議調整時為 null
export function reportPlanNote(report: TrainingReport, t: Messages): string | null {
  if (report.verdict !== 'adjust') return null
  const n = t.report.note
  const parts = report.reasons.map((r) => {
    if (r === 'fewerDays') return n.fewerDays(report.suggestedDays!)
    if (r === 'shorterSessions') return n.shorterSessions
    if (r === 'recover') return n.recover
    const low = report.muscles.filter((m) => m.cause === 'plan')
    return n.raiseVolume(low.map((m) => n.muscleTarget(t.muscles[m.muscle], formatSets(m.planned), m.range[0], m.range[1])).join(t.setup.listSeparator))
  })
  return parts.join(' ').slice(0, 400)
}
