import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { recordAiUsage } from '@/lib/ai/usage'
import { getMessages } from '@/lib/i18n/messages'
import { REVISION_NOTE_MAX } from '@/lib/training/generate'
import { bodyAnalysisSchema, isProgressStatus, PROGRESS_STATUSES, type BodyAnalysis } from './analysis'
import { BODY_ANALYSIS_SYSTEM_PROMPT } from './analysis-prompt'
import type { Pose } from './poses'

export const BODY_ANALYSIS_MODEL = 'claude-sonnet-5-5'

// 數量與長度限制不放在這裡（結構化輸出不支援），回來後再整理並以 bodyAnalysisSchema 驗證
const outputSchema = z.object({
  assessable: z.boolean(),
  status: z.string().describe(PROGRESS_STATUSES.join(' | ')),
  summary: z.string(),
  observations: z.array(z.object({ area: z.string(), detail: z.string() })),
  planChanges: z.array(z.object({ change: z.string(), reason: z.string() })),
  planNote: z.string(),
  habits: z.array(z.string()),
  photoTip: z.string(),
})

export interface AnalysisImage {
  pose: Pose
  takenOn: string
  role: 'current' | 'baseline'
  bytes: Uint8Array
}

export type AnalyzeBodyResult =
  | { ok: true; analysis: BodyAnalysis }
  // unusable：照片無法分析，tip 說明怎麼重拍
  | { ok: false; reason: 'unusable'; tip: string | null }
  | { ok: false; reason: 'unconfigured' | 'failed' }

export function isBodyAnalyzerConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

let client: Anthropic | null = null

// context：學員資料、課表與近況（見 analysis-context.ts）
export async function analyzeBody(userId: string, images: AnalysisImage[], context: string): Promise<AnalyzeBodyResult> {
  if (!isBodyAnalyzerConfigured()) return { ok: false, reason: 'unconfigured' }
  client ??= new Anthropic()
  const poses = getMessages('zh-TW').progress.poses

  let response
  try {
    response = await client.beta.messages.parse(
      {
        model: BODY_ANALYSIS_MODEL,
        max_tokens: 16000,
        output_config: { effort: 'medium', format: betaZodOutputFormat(outputSchema) },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: BODY_ANALYSIS_SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: [
              ...images.flatMap((image) => [
                {
                  type: 'text' as const,
                  text: `${image.role === 'baseline' ? '較早的照片' : '最近的照片'}：${poses[image.pose]}，${image.takenOn}`,
                },
                {
                  type: 'image' as const,
                  source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: Buffer.from(image.bytes).toString('base64') },
                },
              ]),
              { type: 'text' as const, text: context },
            ],
          },
        ],
      },
      // 在 Vercel 的 300 秒上限前結束，才能回傳錯誤訊息
      { timeout: 240_000, maxRetries: 0 },
    )
  } catch (e) {
    console.error('Body analysis request failed', e)
    return { ok: false, reason: 'failed' }
  }

  const result = toBodyAnalysis(response.parsed_output, response.stop_reason)
  await recordAiUsage({ userId, feature: 'body_analysis', response, success: result.ok })
  return result
}

export function toBodyAnalysis(raw: z.infer<typeof outputSchema> | null, stopReason: string | null): AnalyzeBodyResult {
  if (stopReason === 'refusal') return { ok: false, reason: 'unusable', tip: null }
  if (!raw) {
    console.error('Body analysis returned no parsable output', stopReason)
    return { ok: false, reason: 'failed' }
  }
  const text = (s: string, max: number) => s.trim().slice(0, max)
  const tip = text(raw.photoTip, 300) || null
  if (!raw.assessable) return { ok: false, reason: 'unusable', tip }

  const planChanges = raw.planChanges
    .map((c) => ({ change: text(c.change, 300), reason: text(c.reason, 300) }))
    .filter((c) => c.change && c.reason)
    .slice(0, 4)
  const parsed = bodyAnalysisSchema.safeParse({
    // 清單外的值當作還無法判斷，不讓整份分析失敗
    status: isProgressStatus(raw.status) ? raw.status : 'too_early',
    summary: text(raw.summary, 800),
    observations: raw.observations
      .map((o) => ({ area: text(o.area, 60), detail: text(o.detail, 400) }))
      .filter((o) => o.area && o.detail)
      .slice(0, 6),
    planChanges,
    // 沒有建議調整時不提供帶到課表頁的文字
    planNote: planChanges.length > 0 ? text(raw.planNote.replace(/\s+/g, ' '), REVISION_NOTE_MAX) || null : null,
    habits: raw.habits.map((h) => text(h, 300)).filter(Boolean).slice(0, 3),
    photoTip: tip,
  })
  if (!parsed.success) {
    console.error('Body analysis failed validation', z.prettifyError(parsed.error))
    return { ok: false, reason: 'failed' }
  }
  return { ok: true, analysis: parsed.data }
}
