import 'server-only'
import { checkAiLimit, type LimitResult } from '@/lib/ai/limits'
import type { Session } from '@/lib/auth/session'
import { getLocale } from '@/lib/i18n/server'
import { getBodyData } from '@/lib/user/profile'
import { todayISO } from './dates'
import { getActivePlan } from './plan-store'
import { generateSportPlan, SPORT_PLAN_MODEL } from './sport-generate'
import { getSportPrograms, saveSportPlan } from './sport-program-store'
import type { ProgramSport } from './sport-programs'

export type SportGenerateOutcome =
  | { ok: true }
  // incomplete：還沒填這個專項的問卷；unavailable：資料表還不存在
  | { ok: false; reason: 'incomplete' | 'unavailable' | 'unconfigured' | 'failed' }
  | { ok: false; reason: 'limit'; limit: Extract<LimitResult, { ok: false }> }

// 依已存的專項問卷、最新的身體資料與目前的重量訓練課表產生專項課表，覆蓋原本的課表。
// note：重新產生時這次想調整的地方（有課表時會附上目前的課表，讓教練延續進度）
export async function generateAndSaveSportPlan(session: Session, sport: ProgramSport, note?: string | null): Promise<SportGenerateOutcome> {
  const userId = session.userId
  const [programs, body, locale, strength] = await Promise.all([getSportPrograms(userId), getBodyData(userId), getLocale(), getActivePlan(userId)])
  if (!programs.available) return { ok: false, reason: 'unavailable' }
  const program = programs.programs.get(sport)
  if (!program?.answers) return { ok: false, reason: 'incomplete' }

  const limit = await checkAiLimit(session, 'sport_plan')
  if (!limit.ok) return { ok: false, reason: 'limit', limit }

  const today = todayISO()
  const result = await generateSportPlan({
    userId,
    answers: program.answers,
    profile: {
      gender: body.gender,
      heightCm: body.heightCm,
      weightKg: body.weightKg,
      age: body.birthYear === null ? null : Number(today.slice(0, 4)) - body.birthYear,
    },
    // 範例課表不是學員真正的課表，不拿來排
    strength: strength.generated ? strength.plan : null,
    locale,
    today,
    revision: note !== undefined && program.plan ? { current: program.plan, note } : undefined,
  })
  if (!result.ok) return { ok: false, reason: result.reason }

  try {
    await saveSportPlan(userId, result.plan, locale, SPORT_PLAN_MODEL)
  } catch (e) {
    console.error('Saving sport plan failed', e)
    return { ok: false, reason: 'failed' }
  }
  return { ok: true }
}
