import 'server-only'
import { cache } from 'react'
import { and, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db/client'
import { planTranslations, trainingPlans } from '@/lib/db/schema'
import { isLocale, type Locale } from '@/lib/i18n/config'
import { getLocale } from '@/lib/i18n/server'
import { normalizeExerciseName } from './exercise-catalog'
import { mockPlan, type DayKey, type TrainingPlan } from './plan'
import type { PlanText } from './plan-copy'
import { trainingPlanSchema } from './plan-schema'
import { parsePlanText } from './plan-translation'
import { withStretching } from './stretching'

export interface ActivePlan {
  plan: TrainingPlan
  // false 代表還沒有 AI 課表，使用範例課表
  generated: boolean
  createdAt: Date | null
  id: string | null
  // 課表文字的語言；範例課表兩種語言都有，為 null
  locale: Locale | null
  // 課表語言與目前語系不同時，目前語系的翻譯（還沒翻譯時為 null）
  translation: PlanText | null
}

// 使用者最新的 AI 課表與目前語系的翻譯（同一次查詢）；沒有或格式不符時退回範例課表。
// 同一個請求內重複呼叫只查一次資料庫。
export const getActivePlan = cache(async (userId: string): Promise<ActivePlan> => {
  const locale = await getLocale()
  const row = await latestPlanRow(userId, locale)
  if (row) {
    const parsed = trainingPlanSchema.safeParse(row.plan)
    if (parsed.success) {
      const planLocale = isLocale(row.locale) ? row.locale : null
      return {
        plan: withStretching(parsed.data, planLocale ?? locale),
        generated: true,
        createdAt: row.createdAt,
        id: row.id,
        locale: planLocale,
        translation: planLocale !== locale && row.translation ? parsePlanText(row.translation) : null,
      }
    }
    console.error('Stored training plan failed validation', row.id)
  }
  return { plan: mockPlan, generated: false, createdAt: null, id: null, locale: null, translation: null }
})

async function latestPlanRow(userId: string, locale: Locale) {
  try {
    const [row] = await db
      .select({
        id: trainingPlans.id,
        plan: trainingPlans.plan,
        locale: trainingPlans.locale,
        createdAt: trainingPlans.createdAt,
        translation: planTranslations.text,
      })
      .from(trainingPlans)
      .leftJoin(planTranslations, and(eq(planTranslations.planId, trainingPlans.id), eq(planTranslations.locale, locale)))
      .where(eq(trainingPlans.userId, userId))
      .orderBy(desc(trainingPlans.createdAt))
      .limit(1)
    return row
  } catch (e) {
    // 還沒建立翻譯資料表（尚未執行 0003_plan_translations.sql）：照常顯示課表，只是沒有翻譯
    const err = e as { code?: string; cause?: { code?: string } }
    if ((err.code ?? err.cause?.code) !== '42P01') throw e
    const [row] = await db
      .select({ id: trainingPlans.id, plan: trainingPlans.plan, locale: trainingPlans.locale, createdAt: trainingPlans.createdAt })
      .from(trainingPlans)
      .where(eq(trainingPlans.userId, userId))
      .orderBy(desc(trainingPlans.createdAt))
      .limit(1)
    return row ? { ...row, translation: null } : undefined
  }
}

// 目前課表的版本（最新一筆的 id）；沒有 AI 課表時為 null。頁面回到前景時用來判斷課表是否在別處改過
export async function latestPlanId(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: trainingPlans.id })
    .from(trainingPlans)
    .where(eq(trainingPlans.userId, userId))
    .orderBy(desc(trainingPlans.createdAt))
    .limit(1)
  return row?.id ?? null
}

export async function savePlan(userId: string, plan: TrainingPlan, locale: Locale, model: string) {
  await db.insert(trainingPlans).values({ userId, plan, locale, model })
}

// 使用者在課表頁替換動作：以修改後的課表存成新版本（最新一筆即目前課表），
// 沿用原本的語言與模型，並把已有的翻譯一起複製過去，不必重新翻譯。舊版本與過去的紀錄不變。
export async function saveEditedPlan(input: { userId: string; fromPlanId: string; plan: TrainingPlan }) {
  await db.transaction(async (tx) => {
    const [from] = await tx
      .select({ locale: trainingPlans.locale, model: trainingPlans.model })
      .from(trainingPlans)
      .where(and(eq(trainingPlans.id, input.fromPlanId), eq(trainingPlans.userId, input.userId)))
    if (!from) throw new Error('Plan not found')
    const [created] = await tx
      .insert(trainingPlans)
      .values({ userId: input.userId, plan: input.plan, locale: from.locale, model: from.model })
      .returning({ id: trainingPlans.id })
    // 翻譯資料表不存在（尚未執行 0003_plan_translations.sql）時略過；用 savepoint 避免整個交易失敗
    try {
      await tx.transaction(async (sp) => {
        const translations = await sp
          .select({ locale: planTranslations.locale, text: planTranslations.text, model: planTranslations.model })
          .from(planTranslations)
          .where(eq(planTranslations.planId, input.fromPlanId))
        if (translations.length > 0) {
          await sp.insert(planTranslations).values(translations.map((r) => ({ ...r, planId: created.id })))
        }
      })
    } catch (e) {
      const err = e as { code?: string; cause?: { code?: string } }
      if ((err.code ?? err.cause?.code) !== '42P01') throw e
    }
  })
}

// 使用者各版本課表在某一天、各位置（exercise_index）用過的動作名稱，格式為「位置|正規化名稱」。
// 紀錄頁用來分辨紀錄裡和課表不同的名稱是「當天換動作」，還是之後在課表頁永久替換前的舊動作（後者不算換動作）。
export async function pastPlanNames(userId: string, day: DayKey): Promise<Set<string>> {
  const rows = await db
    .select({ plan: trainingPlans.plan })
    .from(trainingPlans)
    .where(eq(trainingPlans.userId, userId))
    .orderBy(desc(trainingPlans.createdAt))
    .limit(50)
  const names = new Set<string>()
  for (const { plan } of rows) {
    const days = (plan as { days?: { day?: unknown; exercises?: { name?: unknown }[] }[] } | null)?.days
    const exercises = Array.isArray(days) ? days.find((d) => d?.day === day)?.exercises : undefined
    if (!Array.isArray(exercises)) continue
    exercises.forEach((e, i) => {
      if (typeof e?.name === 'string') names.add(`${i}|${normalizeExerciseName(e.name)}`)
    })
  }
  return names
}
