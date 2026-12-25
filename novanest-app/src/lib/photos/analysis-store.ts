import 'server-only'
import { cache } from 'react'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db/client'
import { bodyAnalyses } from '@/lib/db/schema'
import { bodyAnalysisSchema, type BodyAnalysis } from './analysis'

export interface SavedAnalysis {
  analysis: BodyAnalysis
  photoDate: string
  baselineDate: string | null
  createdAt: Date
}

// available 為 false：資料表還不存在（尚未執行 0011_body_analyses.sql）
export const getBodyAnalysis = cache(async (userId: string): Promise<{ available: boolean; saved: SavedAnalysis | null }> => {
  let row
  try {
    ;[row] = await db.select().from(bodyAnalyses).where(eq(bodyAnalyses.userId, userId))
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } }
    if ((err.code ?? err.cause?.code) === '42P01') return { available: false, saved: null }
    throw e
  }
  if (!row) return { available: true, saved: null }
  const parsed = bodyAnalysisSchema.safeParse(row.result)
  if (!parsed.success) {
    console.error('Stored body analysis failed validation', userId)
    return { available: true, saved: null }
  }
  return { available: true, saved: { analysis: parsed.data, photoDate: row.photoDate, baselineDate: row.baselineDate, createdAt: row.createdAt } }
})

export async function saveBodyAnalysis(
  userId: string,
  input: { analysis: BodyAnalysis; photoDate: string; baselineDate: string | null; locale: string; model: string },
) {
  const values = {
    result: input.analysis,
    photoDate: input.photoDate,
    baselineDate: input.baselineDate,
    locale: input.locale,
    model: input.model,
    createdAt: new Date(),
  }
  await db.insert(bodyAnalyses).values({ userId, ...values }).onConflictDoUpdate({ target: bodyAnalyses.userId, set: values })
}

export async function deleteBodyAnalysis(userId: string) {
  await db.delete(bodyAnalyses).where(eq(bodyAnalyses.userId, userId))
}
