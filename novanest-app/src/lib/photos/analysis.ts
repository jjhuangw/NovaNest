import { z } from 'zod'

// 體態照片的教練分析結果（存在 body_analyses.result）。前後端共用，不放只能在伺服器執行的程式

// 目前離目標的進展：順利、部分順利、需要調整、資料還不夠判斷
export const PROGRESS_STATUSES = ['on_track', 'mixed', 'off_track', 'too_early'] as const
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number]

export function isProgressStatus(v: unknown): v is ProgressStatus {
  return typeof v === 'string' && (PROGRESS_STATUSES as readonly string[]).includes(v)
}

export const bodyAnalysisSchema = z.object({
  status: z.enum(PROGRESS_STATUSES),
  summary: z.string().min(1),
  observations: z.array(z.object({ area: z.string().min(1), detail: z.string().min(1) })).min(1),
  planChanges: z.array(z.object({ change: z.string().min(1), reason: z.string().min(1) })),
  // 帶到課表頁「這次想調整什麼」的文字；不需要調整時為 null
  planNote: z.string().nullable(),
  habits: z.array(z.string().min(1)),
  photoTip: z.string().nullable(),
})
export type BodyAnalysis = z.infer<typeof bodyAnalysisSchema>

// 拿來比較的照片至少要相隔幾天，太近看不出變化
export const MIN_BASELINE_DAYS = 14
// 最近一次拍攝往前幾天內的照片視為同一次（三個姿勢不一定同一天拍）
export const SAME_SESSION_DAYS = 7
// 教練分析只提供給成年人
export const MIN_ANALYSIS_AGE = 18

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

interface Shot {
  takenOn: string
  pose: string
}

// 挑出要分析的照片：每個姿勢最近的一張，加上同姿勢最早、且相隔夠久的一張（最多 6 張）。
// photos 依拍攝日期由新到舊
export function pickAnalysisPhotos<T extends Shot>(photos: T[]): { current: T; baseline: T | null }[] {
  const latest = photos[0]?.takenOn
  if (!latest) return []
  return ['front', 'side', 'back'].flatMap((pose) => {
    const list = photos.filter((p) => p.pose === pose)
    const current = list[0]
    if (!current || daysBetween(current.takenOn, latest) > SAME_SESSION_DAYS) return []
    const first = list[list.length - 1]
    return [{ current, baseline: daysBetween(first.takenOn, current.takenOn) >= MIN_BASELINE_DAYS ? first : null }]
  })
}
