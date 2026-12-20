import 'server-only'
import { checkAiLimit, type LimitResult } from '@/lib/ai/limits'
import type { Session } from '@/lib/auth/session'
import { getLocale } from '@/lib/i18n/server'
import { getBodyData } from '@/lib/user/profile'
import { todayISO } from './dates'
import { generatePlan, PLAN_MODEL, type PlanRevision } from './generate'
import { savePlan } from './plan-store'
import { getQuestionnaire } from './questionnaire-store'
import { activeSportPlans, getSportPrograms } from './sport-program-store'

export type GenerateOutcome =
  | { ok: true }
  // incomplete：還沒存問卷，或缺少性別、身高、體重
  | { ok: false; reason: 'incomplete' | 'unconfigured' | 'failed' }
  | { ok: false; reason: 'limit'; limit: Extract<LimitResult, { ok: false }> }

// 依已存的問卷與最新的身體資料產生課表，存成目前的課表。問卷頁與課表頁共用，各自決定之後要去哪裡。
// revision：在課表頁換一份新的課表時，附上目前的課表與學員這次想調整的地方
export async function generateAndSavePlan(session: Session, revision?: PlanRevision): Promise<GenerateOutcome> {
  const userId = session.userId
  const [saved, body, locale, programs] = await Promise.all([getQuestionnaire(userId), getBodyData(userId), getLocale(), getSportPrograms(userId)])
  if (!saved || !body.gender || body.heightCm === null || body.weightKg === null) return { ok: false, reason: 'incomplete' }

  const limit = await checkAiLimit(session, 'plan')
  if (!limit.ok) return { ok: false, reason: 'limit', limit }

  const thisYear = Number(todayISO().slice(0, 4))
  const result = await generatePlan(
    userId,
    saved.answers,
    {
      gender: body.gender,
      heightCm: body.heightCm,
      weightKg: body.weightKg,
      age: body.birthYear === null ? null : thisYear - body.birthYear,
    },
    locale,
    revision,
    activeSportPlans(programs).map(({ sport, plan }) => ({
      sport,
      sessions: plan.days.flatMap((d) => d.sessions.map((s) => ({ day: d.day, name: s.name, hard: s.intensity === 'hard' || s.intensity === 'long' }))),
    })),
  )
  if (!result.ok) return { ok: false, reason: result.reason }

  try {
    await savePlan(userId, result.plan, locale, PLAN_MODEL)
  } catch (e) {
    console.error('Saving generated plan failed', e)
    return { ok: false, reason: 'failed' }
  }
  return { ok: true }
}
