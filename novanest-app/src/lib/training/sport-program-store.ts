import 'server-only'
import { cache } from 'react'
import { and, between, desc, eq, gte, sql } from 'drizzle-orm'
import { db } from '@/lib/db/client'
import { sportLogs, sportPrograms } from '@/lib/db/schema'
import { isLocale, type Locale } from '@/lib/i18n/config'
import type { OtherProgram } from './generate'
import {
  isProgramSport,
  PROGRAM_SPORTS,
  sportAnswersSchema,
  sportPlanSchema,
  type ProgramSport,
  type SportAnswers,
  type SportPlan,
} from './sport-programs'

// 資料表還不存在（尚未執行 0010_sport_programs.sql）
function isMissingTable(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } }
  return (err.code ?? err.cause?.code) === '42P01'
}

export interface SportProgram {
  sport: ProgramSport
  // 格式不符（例如選項改版）時視為尚未填寫
  answers: SportAnswers | null
  plan: SportPlan | null
  planLocale: Locale | null
  planCreatedAt: Date | null
}

export interface SportProgramsResult {
  // false：資料表還不存在
  available: boolean
  programs: Map<ProgramSport, SportProgram>
}

// 使用者所有的專項課表（只列出填過問卷的運動）。同一個請求內重複呼叫只查一次資料庫
export const getSportPrograms = cache(async (userId: string): Promise<SportProgramsResult> => {
  let rows
  try {
    rows = await db.select().from(sportPrograms).where(eq(sportPrograms.userId, userId))
  } catch (e) {
    if (isMissingTable(e)) return { available: false, programs: new Map() }
    throw e
  }
  const programs = new Map<ProgramSport, SportProgram>()
  for (const row of rows) {
    if (!isProgramSport(row.sport)) continue
    const answers = sportAnswersSchema.safeParse(row.answers)
    const plan = row.plan === null ? null : sportPlanSchema.safeParse(row.plan)
    if (plan && !plan.success) console.error('Stored sport plan failed validation', row.sport)
    programs.set(row.sport, {
      sport: row.sport,
      answers: answers.success && answers.data.sport === row.sport ? answers.data : null,
      plan: plan?.success && plan.data.sport === row.sport ? plan.data : null,
      planLocale: row.locale && isLocale(row.locale) ? row.locale : null,
      planCreatedAt: row.planCreatedAt,
    })
  }
  return { available: true, programs }
})

// 依 PROGRAM_SPORTS 的順序列出有課表的專項
export function activeSportPlans(result: SportProgramsResult): { sport: ProgramSport; plan: SportPlan }[] {
  return PROGRAM_SPORTS.flatMap((sport) => {
    const plan = result.programs.get(sport)?.plan
    return plan ? [{ sport, plan }] : []
  })
}

// 專項課表每天的練習，給重量訓練教練與體態分析參考。冥想沒有體能負擔，不需要避開，所以不列入
export async function getOtherPrograms(userId: string): Promise<OtherProgram[]> {
  return activeSportPlans(await getSportPrograms(userId)).flatMap(({ sport, plan }) => {
    if (sport === 'meditation') return []
    const sessions = plan.days.flatMap((d) => d.sessions.map((s) => ({ day: d.day, name: s.name, hard: s.intensity === 'hard' || s.intensity === 'long' })))
    return [{ sport, sessions }]
  })
}

export async function saveSportAnswers(userId: string, answers: SportAnswers) {
  const now = new Date()
  await db
    .insert(sportPrograms)
    .values({ userId, sport: answers.sport, answers, answersUpdatedAt: now })
    .onConflictDoUpdate({ target: [sportPrograms.userId, sportPrograms.sport], set: { answers, answersUpdatedAt: now } })
}

export async function saveSportPlan(userId: string, plan: SportPlan, locale: Locale, model: string) {
  await db
    .update(sportPrograms)
    .set({ plan, locale, model, planCreatedAt: new Date() })
    .where(and(eq(sportPrograms.userId, userId), eq(sportPrograms.sport, plan.sport)))
}

// 停用專項課表：刪除問卷與課表，過去的練習紀錄保留
export async function deleteSportProgram(userId: string, sport: ProgramSport) {
  await db.delete(sportPrograms).where(and(eq(sportPrograms.userId, userId), eq(sportPrograms.sport, sport)))
}

export interface SportLog {
  id: string
  date: string
  sessionName: string | null
  minutes: number
  distanceKm: number | null
  effort: number | null
  notes: string | null
}

// 某個專項最近的紀錄（新到舊），用來顯示今天的紀錄與最近幾次的練習
export async function getSportLogs(userId: string, sport: ProgramSport, since: string): Promise<SportLog[]> {
  try {
    const rows = await db
      .select()
      .from(sportLogs)
      .where(and(eq(sportLogs.userId, userId), eq(sportLogs.sport, sport), gte(sportLogs.date, since)))
      .orderBy(desc(sportLogs.date))
      .limit(60)
    return rows.map((r) => ({
      id: r.id,
      date: r.date,
      sessionName: r.sessionName,
      minutes: r.minutes,
      distanceKm: r.distanceKm === null ? null : Number(r.distanceKm),
      effort: r.effort,
      notes: r.notes,
    }))
  } catch (e) {
    if (isMissingTable(e)) return []
    throw e
  }
}

// 一段期間內各專項的練習次數與總分鐘數
export async function getSportTotals(userId: string, from: string, to: string): Promise<{ sport: ProgramSport; sessions: number; minutes: number }[]> {
  try {
    const rows = await db
      .select({ sport: sportLogs.sport, sessions: sql<number>`count(*)::int`, minutes: sql<number>`sum(${sportLogs.minutes})::int` })
      .from(sportLogs)
      .where(and(eq(sportLogs.userId, userId), between(sportLogs.date, from, to)))
      .groupBy(sportLogs.sport)
    return rows.flatMap(({ sport, ...r }) => (isProgramSport(sport) ? [{ sport, ...r }] : []))
  } catch (e) {
    if (isMissingTable(e)) return []
    throw e
  }
}

// 某一天有記錄的專項（首頁顯示今天的專項是否完成）
export async function sportsLoggedOn(userId: string, date: string): Promise<Set<ProgramSport>> {
  try {
    const rows = await db
      .select({ sport: sportLogs.sport })
      .from(sportLogs)
      .where(and(eq(sportLogs.userId, userId), eq(sportLogs.date, date)))
    return new Set(rows.map((r) => r.sport).filter(isProgramSport))
  } catch (e) {
    if (isMissingTable(e)) return new Set()
    throw e
  }
}

export async function saveSportLog(
  userId: string,
  input: { sport: ProgramSport; date: string; sessionName: string | null; minutes: number; distanceKm: number | null; effort: number | null; notes: string | null },
) {
  const values = {
    sessionName: input.sessionName,
    minutes: input.minutes,
    distanceKm: input.distanceKm === null ? null : String(input.distanceKm),
    effort: input.effort,
    notes: input.notes,
  }
  await db
    .insert(sportLogs)
    .values({ userId, sport: input.sport, date: input.date, ...values })
    .onConflictDoUpdate({ target: [sportLogs.userId, sportLogs.sport, sportLogs.date], set: { ...values, updatedAt: new Date() } })
}

export async function deleteSportLog(userId: string, sport: ProgramSport, date: string) {
  await db.delete(sportLogs).where(and(eq(sportLogs.userId, userId), eq(sportLogs.sport, sport), eq(sportLogs.date, date)))
}
