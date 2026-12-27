import 'server-only'
import { cache } from 'react'
import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db/client'
import { aiUsage, appSettings } from '@/lib/db/schema'
import type { Session } from '@/lib/auth/session'
import { todayISO } from '@/lib/training/dates'
import type { AiFeature } from './usage'
import type { Plan } from '@/lib/user/plan'

// AI 使用上限，防止大量呼叫造成費用失控。以 ai_usage 的紀錄計算（只有拿到回應的呼叫才會計費與記錄）。
// 「每天」以台灣時間 0 點起算。同時送出多個請求時可能略為超過，這個規模可以接受。

// 各方案（Free／Pro）每位使用者的次數與期間（照片與營養標示分析共用一個額度）、體態照片上限、
// 短時間內的總次數、全站每天的總次數。管理員可以在後台「AI 用量」調整，存在 app_settings；沒有設定時使用這裡的預設值。
export const LIMIT_GROUPS = ['food_image', 'food_name', 'plan', 'plan_translate', 'exercise_guide', 'exercise_swap', 'body_analysis'] as const
export type LimitGroup = (typeof LIMIT_GROUPS)[number]

const GROUP_FEATURES: Record<LimitGroup, AiFeature[]> = {
  // 專項課表（跑步、滑板、瑜珈、冥想）和重量訓練課表共用「產生課表」的次數
  plan: ['plan', 'sport_plan'],
  plan_translate: ['plan_translate'],
  food_image: ['food_photo', 'food_label'],
  food_name: ['food_name'],
  exercise_guide: ['exercise_guide'],
  exercise_swap: ['exercise_swap'],
  body_analysis: ['body_analysis'],
}

export function limitGroupOf(feature: AiFeature): LimitGroup {
  if (feature === 'food_photo' || feature === 'food_label') return 'food_image'
  if (feature === 'sport_plan') return 'plan'
  return feature
}

// day：台灣時間今天 0 點起算；month：最近 30 天
export const PERIODS = ['day', 'month'] as const
export type Period = (typeof PERIODS)[number]

const count = (max: number) => z.number().int().min(0).max(max)
const allowance = (max: number) => z.object({ count: count(max), period: z.enum(PERIODS) })
const tierSchema = z.object({
  food_image: allowance(10000),
  food_name: allowance(10000),
  plan: allowance(1000),
  plan_translate: allowance(1000),
  // 動作說明：產生一次後所有人共用，只有第一個打開的人會用到次數
  exercise_guide: allowance(10000),
  // 依手邊器材建議替代動作：同一個動作與器材查過就共用，不會再用到次數
  exercise_swap: allowance(10000),
  // 體態照片的教練分析
  body_analysis: allowance(1000),
  // 體態照片最多幾張（不是 AI 功能，但同樣依方案限制）
  photos: count(10000),
})
export type TierLimits = z.infer<typeof tierSchema>

export const aiLimitsSchema = z.object({
  tiers: z.object({ free: tierSchema, pro: tierSchema }),
  // 短時間內的總次數（所有 AI 功能合計），擋下連續狂按或腳本
  burst: z.object({ calls: count(1000).min(1), minutes: z.number().int().min(1).max(1440) }),
  // 全站每天的總次數，作為費用的最後一道保險
  globalDaily: z.number().int().min(1).max(100000),
})
export type AiLimits = z.infer<typeof aiLimitsSchema>

// 加入方案之前存的格式（只有一組每天的次數），讀到時當作 Pro 每天的次數
const legacySchema = z.object({
  daily: z.object({ food_image: count(1000), food_name: count(1000), plan: count(100), plan_translate: count(100) }),
  burst: aiLimitsSchema.shape.burst,
  globalDaily: aiLimitsSchema.shape.globalDaily,
})

function envGlobalDaily(): number {
  const n = Number(process.env.AI_DAILY_GLOBAL_LIMIT)
  return Number.isInteger(n) && n > 0 ? n : 500
}

export function defaultAiLimits(): AiLimits {
  return {
    tiers: {
      free: {
        food_image: { count: 3, period: 'day' },
        food_name: { count: 10, period: 'day' },
        // 重量訓練與四位專屬教練共用，每種課表可以各產生一次
        plan: { count: 5, period: 'month' },
        plan_translate: { count: 2, period: 'month' },
        exercise_guide: { count: 20, period: 'day' },
        exercise_swap: { count: 5, period: 'day' },
        body_analysis: { count: 2, period: 'month' },
        photos: 12,
      },
      pro: {
        food_image: { count: 300, period: 'month' },
        food_name: { count: 1000, period: 'month' },
        plan: { count: 10, period: 'month' },
        plan_translate: { count: 20, period: 'month' },
        exercise_guide: { count: 1000, period: 'month' },
        exercise_swap: { count: 300, period: 'month' },
        body_analysis: { count: 10, period: 'month' },
        photos: 500,
      },
    },
    burst: { calls: 15, minutes: 10 },
    globalDaily: envGlobalDaily(),
  }
}

// 之後新增的功能（例如 exercise_guide）在舊的設定裡沒有值，用預設值補上
function withNewGroups(value: unknown): unknown {
  const v = value as { tiers?: Record<string, Record<string, unknown>> } | null
  if (!v || typeof v !== 'object' || !v.tiers || typeof v.tiers !== 'object') return value
  const d = defaultAiLimits().tiers
  const tiers = Object.fromEntries(
    Object.entries(v.tiers).map(([plan, tier]) => [plan, plan in d && tier && typeof tier === 'object' ? { ...d[plan as Plan], ...tier } : tier]),
  )
  return { ...v, tiers }
}

function parseLimits(value: unknown): AiLimits | null {
  const parsed = aiLimitsSchema.safeParse(withNewGroups(value))
  if (parsed.success) return parsed.data
  const legacy = legacySchema.safeParse(value)
  if (!legacy.success) return null
  const d = defaultAiLimits()
  const daily = (n: number) => ({ count: n, period: 'day' as const })
  return {
    ...d,
    tiers: {
      free: d.tiers.free,
      pro: {
        food_image: daily(legacy.data.daily.food_image),
        food_name: daily(legacy.data.daily.food_name),
        plan: daily(legacy.data.daily.plan),
        plan_translate: daily(legacy.data.daily.plan_translate),
        exercise_guide: d.tiers.pro.exercise_guide,
        exercise_swap: d.tiers.pro.exercise_swap,
        body_analysis: d.tiers.pro.body_analysis,
        photos: d.tiers.pro.photos,
      },
    },
    burst: legacy.data.burst,
    globalDaily: legacy.data.globalDaily,
  }
}

const SETTINGS_KEY = 'ai_limits'

// 同一個請求只讀一次；資料表不存在（尚未執行 0004_app_settings.sql）或格式不符時用預設值
export const getAiLimits = cache(async (): Promise<AiLimits> => {
  try {
    const [row] = await db.select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, SETTINGS_KEY))
    return (row && parseLimits(row.value)) ?? defaultAiLimits()
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } }
    if ((err.code ?? err.cause?.code) !== '42P01') throw e
    return defaultAiLimits()
  }
})

export async function saveAiLimits(limits: AiLimits, adminId: string) {
  await db
    .insert(appSettings)
    .values({ key: SETTINGS_KEY, value: limits, updatedBy: adminId, updatedAt: new Date() })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: limits, updatedBy: adminId, updatedAt: new Date() } })
}

export type LimitResult =
  | { ok: true }
  | { ok: false; reason: 'daily' | 'monthly' | 'burst' | 'global'; limit: number; plan: Plan }

function taipeiDayStart(): Date {
  // 台灣沒有日光節約時間，固定 +08:00
  return new Date(`${todayISO()}T00:00:00+08:00`)
}

function windowStart(period: Period): Date {
  return period === 'day' ? taipeiDayStart() : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
}

export async function checkAiLimit(session: Session, feature: AiFeature): Promise<LimitResult> {
  const limits = await getAiLimits()
  const group = limitGroupOf(feature)
  const allowance = limits.tiers[session.plan][group]
  const dayStart = taipeiDayStart()
  const userStart = windowStart(allowance.period)
  const burstStart = new Date(Date.now() - limits.burst.minutes * 60 * 1000)
  const since = new Date(Math.min(dayStart.getTime(), userStart.getTime(), burstStart.getTime()))
  const mine = sql`${aiUsage.userId} = ${session.userId}`

  const [row] = await db
    .select({
      used: sql<number>`count(*) filter (where ${mine} and ${inArray(aiUsage.feature, GROUP_FEATURES[group])} and ${aiUsage.createdAt} >= ${userStart})::int`,
      burst: sql<number>`count(*) filter (where ${mine} and ${aiUsage.createdAt} >= ${burstStart})::int`,
      global: sql<number>`count(*) filter (where ${aiUsage.createdAt} >= ${dayStart})::int`,
    })
    .from(aiUsage)
    .where(and(gte(aiUsage.createdAt, since)))

  const plan = session.plan
  if (row.global >= limits.globalDaily) return { ok: false, reason: 'global', limit: limits.globalDaily, plan }
  // 管理員測試時不受個人上限限制，但仍受全站上限保護
  if (session.role === 'admin') return { ok: true }
  if (row.burst >= limits.burst.calls) return { ok: false, reason: 'burst', limit: limits.burst.calls, plan }
  if (row.used >= allowance.count) {
    return { ok: false, reason: allowance.period === 'day' ? 'daily' : 'monthly', limit: allowance.count, plan }
  }
  return { ok: true }
}

// 設定頁顯示：每個功能今天與最近 30 天各用了幾次（不必先知道使用者的方案，可以和登入檢查同時查詢）
export async function getUsageCounts(userId: string): Promise<Record<LimitGroup, Record<Period, number>>> {
  const monthStart = windowStart('month')
  const dayStart = taipeiDayStart()
  const fields: Record<string, ReturnType<typeof sql<number>>> = {}
  for (const g of LIMIT_GROUPS) {
    const inGroup = inArray(aiUsage.feature, GROUP_FEATURES[g])
    fields[`${g}_day`] = sql<number>`count(*) filter (where ${inGroup} and ${aiUsage.createdAt} >= ${dayStart})::int`
    fields[`${g}_month`] = sql<number>`count(*) filter (where ${inGroup} and ${aiUsage.createdAt} >= ${monthStart})::int`
  }
  const [row] = await db
    .select(fields)
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), gte(aiUsage.createdAt, monthStart < dayStart ? monthStart : dayStart)))
  return Object.fromEntries(
    LIMIT_GROUPS.map((g) => [g, { day: Number(row?.[`${g}_day`] ?? 0), month: Number(row?.[`${g}_month`] ?? 0) }]),
  ) as Record<LimitGroup, Record<Period, number>>
}

// 某個功能最近 30 天每次使用的時間（由舊到新），用來顯示還能用幾次、用完時什麼時候可以再用。
// 不必先知道使用者的方案，可以和登入檢查同時查詢；再用 allowanceStatus 依方案計算
export async function getUsageTimes(userId: string, group: LimitGroup): Promise<Date[]> {
  const rows = await db
    .select({ createdAt: aiUsage.createdAt })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), inArray(aiUsage.feature, GROUP_FEATURES[group]), gte(aiUsage.createdAt, windowStart('month'))))
    .orderBy(asc(aiUsage.createdAt))
  return rows.map((r) => r.createdAt)
}

export interface AllowanceStatus {
  limit: number
  period: Period
  used: number
  remaining: number
  // 管理員不受個人上限限制（仍受短時間與全站上限保護）
  unlimited: boolean
  // 用完時下一次可以使用的時間；上限為 0 時為 null
  nextAt: Date | null
}

const DAY_MS = 24 * 60 * 60 * 1000

// 依方案計算某個功能的個人額度：已用幾次、還剩幾次、用完時何時可以再用（與 checkAiLimit 的個人上限一致）
export function allowanceStatus(limits: AiLimits, session: Session, group: LimitGroup, times: Date[]): AllowanceStatus {
  const { count, period } = limits.tiers[session.plan][group]
  const start = windowStart(period).getTime()
  const inWindow = times.filter((t) => t.getTime() >= start)
  const used = inWindow.length
  let nextAt: Date | null = null
  if (count > 0 && used >= count) {
    // 每天：明天 0 點；最近 30 天：讓次數降到上限以下的那一筆滿 30 天時
    nextAt = period === 'day' ? new Date(taipeiDayStart().getTime() + DAY_MS) : new Date(inWindow[used - count].getTime() + 30 * DAY_MS)
  }
  return { limit: count, period, used, remaining: Math.max(0, count - used), unlimited: session.role === 'admin', nextAt }
}

// 後台顯示今天全站用了多少
export async function globalUsageToday(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(aiUsage)
    .where(gte(aiUsage.createdAt, taipeiDayStart()))
  return row.n
}
