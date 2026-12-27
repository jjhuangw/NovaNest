import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import type { Locale } from '@/lib/i18n/config'
import { getMessages } from '@/lib/i18n/messages'
import { recordAiUsage } from '@/lib/ai/usage'
import type { Gender } from '@/lib/user/body'
import { DAY_KEYS, DIET_MEALS, MUSCLES, type DayKey, type TrainingPlan } from './plan'
import { trainingPlanSchema } from './plan-schema'
import { CURRENT_SHAPES, findShape, TARGET_SHAPES, type Questionnaire } from './questionnaire'
import { isSport, PLAN_SPORTS, type Sport } from './sports'
import { TRAINER_SYSTEM_PROMPT } from './trainer-prompt'

export const PLAN_MODEL = 'claude-sonnet-5-5'

// 模型輸出的格式。數值範圍與選填欄位不放在這裡（結構化輸出不支援），回來後再以 trainingPlanSchema 驗證。
// 肌群改用陣列表示，避免物件的鍵不固定。
const outputSchema = z.object({
  title: z.string(),
  goal: z.string(),
  currentWeightKg: z.number(),
  targetWeightKg: z.number(),
  sessionLength: z.string(),
  nutrition: z.object({ calorieAdjustment: z.number(), proteinPerKg: z.number(), fatPerKg: z.number() }),
  days: z.array(
    z.object({
      day: z.enum(DAY_KEYS),
      title: z.string(),
      notes: z.array(z.string()),
      exercises: z.array(
        z.object({
          name: z.string(),
          sets: z.number(),
          reps: z.string(),
          perSide: z.boolean(),
          restSeconds: z.number(),
          muscles: z.array(z.object({ muscle: z.enum(MUSCLES), weight: z.number() })),
          substitute: z.string(),
          cue: z.string(),
          // 問卷選的其他運動才填種類，其他為 none。用字串而不是 enum：模型寫了清單外的值時只當作一般項目，不讓整份課表失敗
          sport: z.string().describe(`none 或 ${PLAN_SPORTS.join('、')}`),
        }),
      ),
    }),
  ),
  guidelines: z.array(z.object({ title: z.string(), items: z.array(z.string()) })),
  weeklyTracking: z.array(z.string()),
  timeline: z.string(),
  safetyNotes: z.array(z.string()),
  diet: z.object({
    summary: z.string(),
    meals: z.array(z.object({ meal: z.enum(DIET_MEALS), ideas: z.array(z.string()) })),
    avoid: z.array(z.string()),
  }),
})

export interface PlanProfile {
  gender: Gender
  heightCm: number
  weightKg: number
  age: number | null
}

const LANGUAGE: Record<Locale, string> = { 'zh-TW': '繁體中文（台灣）', en: 'English' }

// 把問卷整理成給教練看的學員資料（固定用中文標籤，輸出語言另外指定）
// 另外有專項教練的課表（跑步、滑板）：不再排進這份課表，只告訴教練哪幾天有專項練習與強度
export interface OtherProgram {
  sport: Sport
  sessions: { day: DayKey; name: string; hard: boolean }[]
}

export function describeTrainee(answers: Questionnaire, profile: PlanProfile, locale: Locale, others: OtherProgram[] = []): string {
  const ts = getMessages('zh-TW').setup
  const days = getMessages('zh-TW').days
  const join = (items: string[]) => items.join('、')
  const current = findShape(CURRENT_SHAPES[profile.gender], answers.currentShape)
  const target = findShape(TARGET_SHAPES[profile.gender], answers.targetShape)
  const currentCopy = current && ts.currentShapes[profile.gender][current.id]
  const targetCopy = target && ts.targetShapes[profile.gender][target.id]

  const venue =
    answers.venue === 'home'
      ? `居家；器材：${answers.equipment.length ? join(answers.equipment.map((e) => ts.equipmentItems[e])) : '沒有器材'}`
      : `${ts.venues[answers.venue].label}（${ts.venues[answers.venue].desc}）`
  const injuries = answers.injuries.length ? join(answers.injuries.map((i) => ts.injuryItems[i])) : '沒有'
  const allergies = answers.allergies.length ? join(answers.allergies.map((a) => ts.allergyItems[a])) : '沒有'
  const separate = new Set(others.map((o) => o.sport))
  const listed = answers.sports.filter((s) => !separate.has(s))
  const sports = listed.length ? join(listed.map((s) => `${ts.sportItems[s]}（${s}）`)) : '沒有'
  const otherLines = others.map(
    (o) =>
      `- 另有${ts.sportItems[o.sport]}教練的專項課表（不要排進這份課表；腿部大重量訓練不要排在高強度專項練習的前一天）：${
        o.sessions.length ? join(o.sessions.map((s) => `${days[s.day]} ${s.name}${s.hard ? '（高強度）' : ''}`)) : '這週沒有練習'
      }`,
  )

  return [
    '學員資料',
    `- 性別：${profile.gender === 'male' ? '男' : '女'}；年齡：${profile.age ?? '未提供'}；身高：${profile.heightCm} cm；體重：${profile.weightKg} kg`,
    `- 目標：${ts.goals[answers.goal].label}（${ts.goals[answers.goal].desc}）`,
    `- 目前體態：${currentCopy ? `體脂${currentCopy.label}（${currentCopy.desc}）` : '未選擇'}`,
    `- 理想體態：${targetCopy ? `${targetCopy.label}（體脂${targetCopy.desc}）` : '未選擇'}`,
    `- 重量訓練經驗：${ts.experiences[answers.experience].label}（${ts.experiences[answers.experience].desc}）`,
    `- 訓練時能不能感覺到目標肌肉出力：${ts.muscleFeel[answers.muscleFeel].label}（${ts.muscleFeel[answers.muscleFeel].desc}）`,
    `- 姿勢有把握的動作：${answers.knownLifts.length ? join(answers.knownLifts.map((l) => ts.knownLifts[l])) : '都沒有把握'}`,
    `- 每週可訓練總時數：${ts.hours(answers.weeklyHours)}；可訓練的日子：${
      answers.days.length ? join(answers.days.map((d) => days[d])) : '都可以，由教練安排'
    }；時段：${ts.times[answers.timeOfDay]}`,
    `- 場地：${venue}`,
    `- 想排進課表的其他運動：${sports}${answers.sportsNote ? `；補充說明：${answers.sportsNote}` : ''}`,
    ...otherLines,
    `- 傷病：${injuries}${answers.injuryNote ? `；補充說明：${answers.injuryNote}` : ''}`,
    `- 過敏或不能吃：${allergies}${answers.allergyNote ? `；其他：${answers.allergyNote}` : ''}`,
    `- 飲食習慣：${ts.diets[answers.diet]}；平常${ts.eatingOutItems[answers.eatingOut]}`,
    `- 輸出語言：${LANGUAGE[locale]}`,
  ].join('\n')
}

// 在課表頁換一份新的課表（問卷答案不變）：目前的課表（包含學員自己換過的動作）與這次想調整的地方
export interface PlanRevision {
  current: TrainingPlan
  note: string | null
}

// 「這次想調整的地方」的長度上限
export const REVISION_NOTE_MAX = 400

// 換一份新的課表時，接在學員資料後面（規則見 system prompt 的「九、換一份新的課表」）
export function describeRevision({ current, note }: PlanRevision): string {
  const days = getMessages('zh-TW').days
  const lines = [
    '目前的課表（學員正在使用的版本）',
    ...current.days.map((d) =>
      d.exercises.length === 0
        ? `- ${days[d.day]}：休息`
        : `- ${days[d.day]} ${d.title}：${d.exercises.map((e) => `${e.name} ${e.sets}×${e.reps}${e.perSide ? '（單側）' : ''}`).join('、')}`,
    ),
  ]
  if (note) lines.push('', `這次想調整的地方：${note}`)
  return lines.join('\n')
}

export type GenerateResult = { ok: true; plan: TrainingPlan } | { ok: false; reason: 'unconfigured' | 'failed' }

export function isGeneratorConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

let client: Anthropic | null = null

export async function generatePlan(
  userId: string,
  answers: Questionnaire,
  profile: PlanProfile,
  locale: Locale,
  revision?: PlanRevision,
  others: OtherProgram[] = [],
): Promise<GenerateResult> {
  if (!isGeneratorConfigured()) return { ok: false, reason: 'unconfigured' }
  client ??= new Anthropic()

  let response
  try {
    response = await client.beta.messages.parse(
      {
        model: PLAN_MODEL,
        // 一份課表約 5–8k tokens；設太大時 SDK 會因為可能超過 10 分鐘而要求改用串流
        max_tokens: 16000,
        // 課表內容多，用 medium 在品質與等待時間之間取平衡
        output_config: { effort: 'medium', format: betaZodOutputFormat(outputSchema) },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: TRAINER_SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: [describeTrainee(answers, profile, locale, others), ...(revision ? [describeRevision(revision)] : [])].join('\n\n'),
          },
        ],
      },
      // 在 Vercel 的 300 秒上限前結束，才能回傳錯誤訊息而不是直接被中斷
      { timeout: 280_000, maxRetries: 0 },
    )
  } catch (e) {
    console.error('Plan generation request failed', e)
    return { ok: false, reason: 'failed' }
  }

  const result = toPlan(response.parsed_output, response.stop_reason)
  await recordAiUsage({ userId, feature: 'plan', response, success: result.ok })
  return result
}

type ParsedOutput = z.infer<typeof outputSchema>

function toPlan(raw: ParsedOutput | null, stopReason: string | null): GenerateResult {
  if (!raw) {
    console.error('Plan generation returned no parsable output', stopReason)
    return { ok: false, reason: 'failed' }
  }

  // 轉成 TrainingPlan：肌群陣列轉物件（只保留 1 與 0.5）、空字串的選填欄位拿掉
  // 文字清單去掉空白項目並限制數量，避免模型多寫幾條就整份驗證失敗
  const clean = (items: string[], max: number) => items.map((s) => s.trim()).filter(Boolean).slice(0, max)
  // 數值夾在 plan-schema 允許的範圍內（例如有氧、棒式的休息常被寫成 0），不因一個欄位整份失敗
  const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))
  const candidate = {
    ...raw,
    daysPerWeek: 0,
    guidelines: raw.guidelines.slice(0, 8).map((g) => ({ ...g, items: clean(g.items, 8) })),
    weeklyTracking: clean(raw.weeklyTracking, 12),
    safetyNotes: clean(raw.safetyNotes, 8),
    days: raw.days.map((d) => ({
      ...d,
      notes: clean(d.notes, 8),
      exercises: d.exercises.slice(0, 12).map(({ muscles, substitute, cue, perSide, sport: rawSport, ...e }) => {
        const sport = isSport(rawSport) ? rawSport : null
        return {
          ...e,
          sets: clamp(e.sets, 1, 10),
          restSeconds: clamp(e.restSeconds, 15, 600),
          ...(perSide ? { perSide: true } : {}),
          ...(substitute.trim() ? { substitute } : {}),
          ...(cue.trim() ? { cue: cue.trim().slice(0, 160) } : {}),
          // 其他運動不計入各肌群的訓練組數（一次滑板或瑜珈不等於某個肌群的一組）
          ...(sport ? { sport } : {}),
          muscles: sport ? {} : Object.fromEntries(muscles.map((m) => [m.muscle, m.weight >= 0.75 ? 1 : 0.5])),
        }
      }),
    })),
    diet: {
      ...raw.diet,
      meals: raw.diet.meals.map((m) => ({ ...m, ideas: clean(m.ideas, 6) })).filter((m) => m.ideas.length > 0),
      avoid: clean(raw.diet.avoid, 12),
    },
  }
  const parsed = trainingPlanSchema.safeParse(candidate)
  if (!parsed.success) {
    console.error('Generated plan failed validation', z.prettifyError(parsed.error))
    return { ok: false, reason: 'failed' }
  }
  return { ok: true, plan: parsed.data }
}
