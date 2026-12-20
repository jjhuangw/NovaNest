'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { getI18n } from '@/lib/i18n/server'
import { addDays, isISODate, todayISO } from '@/lib/training/dates'
import { generateAndSaveSportPlan, type SportGenerateOutcome } from '@/lib/training/sport-plan-generation'
import { SPORT_REVISION_NOTE_MAX } from '@/lib/training/sport-generate'
import { deleteSportLog, deleteSportProgram, getSportPrograms, saveSportAnswers, saveSportLog } from '@/lib/training/sport-program-store'
import { isProgramSport, SPORT_LOG_LIMITS, sportAnswersSchema, type ProgramSport } from '@/lib/training/sport-programs'

async function requireSession() {
  const session = await getSession()
  if (!session) redirect('/login')
  return session
}

function errorKey(result: Exclude<SportGenerateOutcome, { ok: true }>): string {
  return result.reason === 'limit' ? `limit_${result.limit.reason}` : result.reason
}

async function errorMessage(result: Exclude<SportGenerateOutcome, { ok: true }>): Promise<string> {
  const { t } = await getI18n()
  const key = errorKey(result)
  const personal = result.reason === 'limit' && (result.limit.reason === 'daily' || result.limit.reason === 'monthly')
  const upgrade = personal && result.reason === 'limit' && result.limit.plan === 'free' ? t.aiLimit.upgrade : ''
  return `${t.sportPlans.errors[key] ?? t.sportPlans.errors.failed}${upgrade}`
}

function done(sport: ProgramSport): never {
  revalidatePath('/', 'layout')
  redirect(`/training/sports/${sport}?generated=${Date.now()}`)
}

export type SportFormState = { error: string } | null

// 儲存專項問卷並產生課表。產生失敗時答案仍會保留，可在課表頁重試
export async function saveSportAnswersAction(answers: unknown): Promise<SportFormState> {
  const session = await requireSession()
  const { t } = await getI18n()
  const parsed = sportAnswersSchema.safeParse(answers)
  if (!parsed.success) return { error: t.sportPlans.errors.invalid }
  const a = parsed.data
  // 比賽距離、日期與目標成績只在目標是比賽時有意義；招式只在目標是學招式時有意義
  if (a.sport === 'running' && a.goal !== 'race') Object.assign(a, { raceDistance: null, raceDate: null, targetTime: null })
  if (a.sport === 'running' && a.goal === 'race' && a.raceDistance === null) return { error: t.sportPlans.errors.invalid }
  if (a.sport === 'running' && a.raceDate !== null && a.raceDate < todayISO()) a.raceDate = null
  if (a.sport === 'skateboarding' && a.goal !== 'tricks') a.targetTricks = null

  try {
    await saveSportAnswers(session.userId, a)
  } catch (e) {
    console.error('Saving sport answers failed', e)
    const err = e as { code?: string; cause?: { code?: string } }
    return { error: (err.code ?? err.cause?.code) === '42P01' ? t.sportPlans.errors.unavailable : t.sportPlans.errors.failed }
  }
  const result = await generateAndSaveSportPlan(session, a.sport)
  if (result.ok) done(a.sport)
  revalidatePath(`/training/sports/${a.sport}`)
  return { error: await errorMessage(result) }
}

// 填過問卷、還沒有課表（或上次產生失敗）時的「產生課表」
export async function generateSportPlanAction(_prev: SportFormState, formData: FormData): Promise<SportFormState> {
  const session = await requireSession()
  const sport = formData.get('sport')
  if (!isProgramSport(sport)) return null
  const result = await generateAndSaveSportPlan(session, sport)
  if (result.ok) done(sport)
  return { error: await errorMessage(result) }
}

// 課表頁的「產生新的課表」：沿用問卷，附上目前的課表與這次想調整的地方
export async function regenerateSportPlanAction(_prev: SportFormState, formData: FormData): Promise<SportFormState> {
  const session = await requireSession()
  const sport = formData.get('sport')
  if (!isProgramSport(sport)) return null
  const raw = formData.get('note')
  const note = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, SPORT_REVISION_NOTE_MAX) || null : null
  const result = await generateAndSaveSportPlan(session, sport, note)
  if (result.ok) done(sport)
  return { error: await errorMessage(result) }
}

export async function removeSportProgramAction(formData: FormData) {
  const session = await requireSession()
  const sport = formData.get('sport')
  if (!isProgramSport(sport)) return
  await deleteSportProgram(session.userId, sport)
  revalidatePath('/', 'layout')
  redirect('/training/sports')
}

export type SportLogState = { ok: true; savedAt: string } | { ok: false; error: string } | null

function numberField(formData: FormData, name: string): number | null | undefined {
  const raw = formData.get(name)
  if (typeof raw !== 'string' || raw.trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : undefined
}

// 記錄一次專項練習（每種運動每天一筆，再次儲存時覆蓋）。可以補記最近 14 天
export async function saveSportLogAction(_prev: SportLogState, formData: FormData): Promise<SportLogState> {
  const session = await requireSession()
  const { t } = await getI18n()
  const sport = formData.get('sport')
  const date = formData.get('date')
  const today = todayISO()
  if (!isProgramSport(sport) || !isISODate(date) || date > today || date < addDays(today, -14)) return { ok: false, error: t.sportPlans.logFailed }

  const minutes = numberField(formData, 'minutes')
  const distance = sport === 'running' ? numberField(formData, 'distanceKm') : null
  const effort = numberField(formData, 'effort')
  const { minutes: mm, distanceKm: dk, noteMax } = SPORT_LOG_LIMITS
  if (
    minutes == null ||
    minutes < mm.min ||
    minutes > mm.max ||
    distance === undefined ||
    (distance !== null && (distance < dk.min || distance > dk.max)) ||
    effort === undefined ||
    (effort !== null && (effort < 1 || effort > 5))
  ) {
    return { ok: false, error: t.sportPlans.logInvalid }
  }
  const rawNote = formData.get('notes')
  const notes = typeof rawNote === 'string' ? rawNote.trim().slice(0, noteMax) || null : null
  const rawSession = formData.get('sessionName')
  const sessionName = typeof rawSession === 'string' ? rawSession.trim().slice(0, 60) || null : null

  try {
    // 只有填過這個專項的人才能記錄
    const programs = await getSportPrograms(session.userId)
    if (!programs.programs.has(sport)) return { ok: false, error: t.sportPlans.logFailed }
    await saveSportLog(session.userId, {
      sport,
      date,
      sessionName,
      minutes: Math.round(minutes),
      distanceKm: distance === null ? null : Math.round(distance * 100) / 100,
      effort: effort === null ? null : Math.round(effort),
      notes,
    })
  } catch (e) {
    console.error('Saving sport log failed', e)
    return { ok: false, error: t.sportPlans.logFailed }
  }
  revalidatePath(`/training/sports/${sport}`)
  revalidatePath('/dashboard')
  return { ok: true, savedAt: String(Date.now()) }
}

export async function deleteSportLogAction(formData: FormData) {
  const session = await requireSession()
  const sport = formData.get('sport')
  const date = formData.get('date')
  if (!isProgramSport(sport) || !isISODate(date)) return
  await deleteSportLog(session.userId, sport, date)
  revalidatePath(`/training/sports/${sport}`)
  revalidatePath('/dashboard')
}
