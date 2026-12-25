import 'server-only'
import { checkAiLimit, type LimitResult } from '@/lib/ai/limits'
import type { Session } from '@/lib/auth/session'
import { getLocale } from '@/lib/i18n/server'
import { todayISO } from '@/lib/training/dates'
import { describeRevision, describeTrainee } from '@/lib/training/generate'
import { getActivePlan } from '@/lib/training/plan-store'
import { getQuestionnaire } from '@/lib/training/questionnaire-store'
import { getOtherPrograms } from '@/lib/training/sport-program-store'
import { getBodyData } from '@/lib/user/profile'
import { MIN_ANALYSIS_AGE, pickAnalysisPhotos } from './analysis'
import { describeRecentProgress } from './analysis-context'
import { getBodyAnalysis, saveBodyAnalysis } from './analysis-store'
import { analyzeBody, BODY_ANALYSIS_MODEL, isBodyAnalyzerConfigured, type AnalysisImage } from './analyze'
import { downloadPhoto, listPhotoRecords } from './photos'

export type AnalysisOutcome =
  | { ok: true }
  | { ok: false; reason: 'incomplete' | 'no_photos' | 'underage' | 'unavailable' | 'unconfigured' | 'failed' }
  | { ok: false; reason: 'unusable'; tip: string | null }
  | { ok: false; reason: 'limit'; limit: Extract<LimitResult, { ok: false }> }

// 以最近與較早的體態照片、訓練目標、課表和近況產生分析，存成最新的一份
export async function runBodyAnalysis(session: Session): Promise<AnalysisOutcome> {
  const userId = session.userId
  const today = todayISO()
  const [questionnaire, active, body, photos, stored, others, locale] = await Promise.all([
    getQuestionnaire(userId),
    getActivePlan(userId),
    getBodyData(userId),
    listPhotoRecords(userId),
    getBodyAnalysis(userId),
    getOtherPrograms(userId),
    getLocale(),
  ])
  if (!stored.available) return { ok: false, reason: 'unavailable' }
  if (!isBodyAnalyzerConfigured()) return { ok: false, reason: 'unconfigured' }
  if (!questionnaire || !active.generated || !body.gender || body.heightCm === null || body.weightKg === null) return { ok: false, reason: 'incomplete' }
  const age = body.birthYear === null ? null : Number(today.slice(0, 4)) - body.birthYear
  if (age !== null && age < MIN_ANALYSIS_AGE) return { ok: false, reason: 'underage' }
  const pairs = pickAnalysisPhotos(photos)
  if (pairs.length === 0) return { ok: false, reason: 'no_photos' }

  const limit = await checkAiLimit(session, 'body_analysis')
  if (!limit.ok) return { ok: false, reason: 'limit', limit }

  const chosen = pairs.flatMap(({ current, baseline }) => [
    ...(baseline ? [{ photo: baseline, role: 'baseline' as const }] : []),
    { photo: current, role: 'current' as const },
  ])
  const baselineDates = pairs.flatMap((p) => (p.baseline ? [p.baseline.takenOn] : [])).sort()

  try {
    const [images, progress] = await Promise.all([
      Promise.all(
        chosen.map(async ({ photo, role }): Promise<AnalysisImage> => ({ pose: photo.pose, takenOn: photo.takenOn, role, bytes: await downloadPhoto(photo.storagePath) })),
      ),
      describeRecentProgress(userId, active.plan, body, weightHistory(photos), today),
    ])
    const profile = { gender: body.gender, heightCm: body.heightCm, weightKg: body.weightKg, age }
    const context = [
      describeTrainee(questionnaire.answers, profile, locale, others),
      describeRevision({ current: active.plan, note: null }),
      progress,
    ].join('\n\n')

    const result = await analyzeBody(userId, images, context)
    if (!result.ok) return result
    await saveBodyAnalysis(userId, {
      analysis: result.analysis,
      photoDate: photos[0].takenOn,
      baselineDate: baselineDates[0] ?? null,
      locale,
      model: BODY_ANALYSIS_MODEL,
    })
    return { ok: true }
  } catch (e) {
    console.error('Body analysis failed', e)
    return { ok: false, reason: 'failed' }
  }
}

// 每個日期一筆體重，由舊到新；太多時保留第一筆與最近 7 筆
function weightHistory(photos: { takenOn: string; weightKg: number | null }[]): { date: string; kg: number }[] {
  const byDate = new Map<string, number>()
  for (const p of photos) if (p.weightKg !== null && !byDate.has(p.takenOn)) byDate.set(p.takenOn, p.weightKg)
  const all = [...byDate].map(([date, kg]) => ({ date, kg })).sort((a, b) => a.date.localeCompare(b.date))
  return all.length > 8 ? [all[0], ...all.slice(-7)] : all
}
