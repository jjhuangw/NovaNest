import 'server-only'
import { and, asc, between, count, countDistinct, desc, eq, lt, lte, sql } from 'drizzle-orm'
import { db } from '@/lib/db/client'
import { setLogs, trainingPlans, workoutLogs } from '@/lib/db/schema'
import { getLocale } from '@/lib/i18n/server'
import { getBodyData } from '@/lib/user/profile'
import { addDays, isoDateOf } from './dates'
import { getFirstLogDate, getLoggedDays } from './logs'
import { mockPlan, type TrainingPlan } from './plan'
import { trainingPlanSchema } from './plan-schema'
import { getActivePlan } from './plan-store'
import { getQuestionnaire } from './questionnaire-store'
import { buildReport, REPORT_DAYS, reportPeriods, type Experience, type TrainingReport } from './report'
import type { ProgramSport } from './sport-programs'
import { getSportTotals } from './sport-program-store'
import { withStretching } from './stretching'

const MAX_PLAN_VERSIONS = 40

// 期間結束前的各版本課表（舊到新），以及每個版本從哪一天開始使用
async function planHistory(userId: string, to: string) {
  const [locale, rows] = await Promise.all([
    getLocale(),
    db
      .select({ plan: trainingPlans.plan, createdAt: trainingPlans.createdAt })
      .from(trainingPlans)
      .where(and(eq(trainingPlans.userId, userId), lt(trainingPlans.createdAt, new Date(`${addDays(to, 1)}T00:00:00+08:00`))))
      .orderBy(desc(trainingPlans.createdAt))
      .limit(MAX_PLAN_VERSIONS),
  ])
  const versions = rows.flatMap(({ plan, createdAt }) => {
    const parsed = trainingPlanSchema.safeParse(plan)
    return parsed.success ? [{ plan: withStretching(parsed.data, locale), since: isoDateOf(createdAt) }] : []
  })
  return versions.reverse()
}

export interface ReportPage {
  report: TrainingReport
  isLatest: boolean
  // 期末使用的課表是不是 AI 課表、是不是在這份報告之後又換過課表
  generated: boolean
  planChangedOn: string | null
  experience: Experience
  experienceKnown: boolean
  sports: { sport: ProgramSport; sessions: number; minutes: number }[]
  total: { since: string; days: number; sets: number; volumeKg: number }
}

export interface ReportOverview {
  // 新到舊
  periods: { from: string; to: string }[]
  // 還沒有任何紀錄時為 null
  nextReadyOn: string | null
  page: ReportPage | null
}

// from：要看哪一期；沒有指定或不存在時取最新一期
export async function getTrainingReport(userId: string, today: string, from?: string): Promise<ReportOverview> {
  const first = await getFirstLogDate(userId)
  if (!first) return { periods: [], nextReadyOn: null, page: null }
  const { ready, nextReadyOn } = reportPeriods(first, today)
  const periods = [...ready].reverse()
  const period = periods.find((p) => p.from === from) ?? periods[0]
  if (!period) return { periods, nextReadyOn, page: null }

  const previousFrom = addDays(period.from, -REPORT_DAYS)
  const [history, active, logs, rows, questionnaire, body, sports, [total]] = await Promise.all([
    planHistory(userId, period.to),
    getActivePlan(userId),
    getLoggedDays(userId, previousFrom, period.to),
    db
      .select({ date: workoutLogs.date, exerciseIndex: setLogs.exerciseIndex, name: setLogs.exerciseName, weightKg: setLogs.weightKg, reps: setLogs.reps })
      .from(setLogs)
      .innerJoin(workoutLogs, eq(setLogs.workoutLogId, workoutLogs.id))
      .where(and(eq(workoutLogs.userId, userId), between(workoutLogs.date, previousFrom, period.to)))
      .orderBy(asc(workoutLogs.date), asc(setLogs.exerciseIndex), asc(setLogs.setNumber)),
    getQuestionnaire(userId),
    getBodyData(userId),
    getSportTotals(userId, period.from, period.to),
    db
      .select({ days: countDistinct(workoutLogs.date), sets: count(setLogs.id), volumeKg: sql<string>`coalesce(sum(${setLogs.weightKg} * ${setLogs.reps}), 0)` })
      .from(setLogs)
      .innerJoin(workoutLogs, eq(setLogs.workoutLogId, workoutLogs.id))
      .where(and(eq(workoutLogs.userId, userId), lte(workoutLogs.date, period.to))),
  ])

  // 第一份 AI 課表之前用的是範例課表；版本太多、只讀到較新的部分時，用讀到的最舊版本代替
  const before = history.length === MAX_PLAN_VERSIONS ? history[0].plan : mockPlan
  const planFor = (date: string): TrainingPlan => history.findLast((v) => v.since <= date)?.plan ?? before
  const experience = questionnaire?.answers.experience
  const activeSince = active.createdAt ? isoDateOf(active.createdAt) : null

  const report = buildReport({
    from: period.from,
    planFor,
    planSince: history.at(-1)?.since ?? null,
    logs,
    sets: rows.map((r) => ({ ...r, weightKg: r.weightKg === null ? null : Number(r.weightKg) })),
    // 最早一期之前的紀錄不滿兩週，不拿來比較
    hasPrevious: periods.at(-1)!.from < period.from,
    experience: experience ?? 'intermediate',
    weightKg: body.weightKg,
  })

  return {
    periods,
    nextReadyOn,
    page: {
      report,
      isLatest: period === periods[0],
      generated: active.generated,
      planChangedOn: activeSince !== null && activeSince > period.to ? activeSince : null,
      experience: experience ?? 'intermediate',
      experienceKnown: experience !== undefined,
      sports,
      total: { since: first, days: total.days, sets: total.sets, volumeKg: Math.round(Number(total.volumeKg)) },
    },
  }
}

// 首頁的通知：最新一期的報告，這兩週有訓練紀錄才通知
export async function getLatestReportPeriod(userId: string, today: string): Promise<{ from: string; to: string } | null> {
  const first = await getFirstLogDate(userId)
  const latest = first ? reportPeriods(first, today).ready.at(-1) : undefined
  if (!latest) return null
  const [row] = await db
    .select({ id: workoutLogs.id })
    .from(workoutLogs)
    .where(and(eq(workoutLogs.userId, userId), between(workoutLogs.date, latest.from, latest.to)))
    .limit(1)
  return row ? latest : null
}
