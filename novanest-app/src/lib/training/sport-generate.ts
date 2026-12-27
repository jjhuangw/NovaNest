import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import type { Locale } from '@/lib/i18n/config'
import { getMessages } from '@/lib/i18n/messages'
import { recordAiUsage } from '@/lib/ai/usage'
import type { Gender } from '@/lib/user/body'
import { DAY_KEYS, type TrainingPlan } from './plan'
import { MEDITATION_COACH_PROMPT, RUNNING_COACH_PROMPT, SKATE_COACH_PROMPT, YOGA_COACH_PROMPT } from './sport-coach-prompts'
import {
  INTENSITIES,
  sportPlanSchema,
  type Intensity,
  type MeditationAnswers,
  type ProgramSport,
  type RunningAnswers,
  type SkateAnswers,
  type SportAnswers,
  type SportPlan,
  type YogaAnswers,
} from './sport-programs'

export const SPORT_PLAN_MODEL = 'claude-sonnet-5-5'

const PROMPTS: Record<ProgramSport, string> = {
  running: RUNNING_COACH_PROMPT,
  skateboarding: SKATE_COACH_PROMPT,
  yoga: YOGA_COACH_PROMPT,
  meditation: MEDITATION_COACH_PROMPT,
}

// 模型輸出的格式。數值範圍不放在這裡（結構化輸出不支援），回來後再以 sportPlanSchema 驗證。
// intensity 用字串：模型寫了清單外的值時改成預設值，不讓整份課表失敗
const outputSchema = z.object({
  title: z.string(),
  goal: z.string(),
  summary: z.string(),
  weeks: z.number(),
  phases: z.array(z.object({ name: z.string(), weeks: z.string(), focus: z.string() })),
  days: z.array(
    z.object({
      day: z.enum(DAY_KEYS),
      title: z.string(),
      sessions: z.array(
        z.object({
          name: z.string(),
          intensity: z.string().describe(INTENSITIES.join('、')),
          minutes: z.number(),
          distanceKm: z.number().describe('沒有距離時填 0'),
          details: z.array(z.string()),
          keyPoints: z.array(z.string()),
          mistakes: z.array(z.string()),
        }),
      ),
      notes: z.array(z.string()),
    }),
  ),
  guidelines: z.array(z.object({ title: z.string(), items: z.array(z.string()) })),
  milestones: z.array(z.string()),
  safetyNotes: z.array(z.string()),
})

export interface SportProfile {
  gender: Gender | null
  heightCm: number | null
  weightKg: number | null
  age: number | null
}

const LANGUAGE: Record<Locale, string> = { 'zh-TW': '繁體中文（台灣）', en: 'English' }

// 把問卷整理成給專項教練看的學員資料（固定用中文標籤，輸出語言另外指定）
export function describeAthlete(answers: SportAnswers, profile: SportProfile, strength: TrainingPlan | null, locale: Locale, today: string): string {
  const m = getMessages('zh-TW')
  const tp = m.sportPlans
  const join = (items: string[]) => items.join('、')
  const injuries = answers.injuries.length ? join(answers.injuries.map((i) => m.setup.injuryItems[i])) : '沒有'
  const days = answers.days.length ? join(DAY_KEYS.filter((d) => answers.days.includes(d)).map((d) => m.days[d])) : '都可以，由教練安排'

  const lines = [
    `學員資料（${tp.names[answers.sport]}）`,
    `- 今天日期：${today}`,
    `- 性別：${profile.gender === 'male' ? '男' : profile.gender === 'female' ? '女' : '未提供'}；年齡：${profile.age ?? '未提供'}；身高：${
      profile.heightCm === null ? '未提供' : `${profile.heightCm} cm`
    }；體重：${profile.weightKg === null ? '未提供' : `${profile.weightKg} kg`}`,
    ...describeSport(answers),
    `- 每週想練：${answers.sessionsPerWeek} 次，每次約 ${answers.sessionMinutes} 分鐘；可以練的日子：${days}`,
    `- 傷病：${injuries}`,
    `- 補充說明：${answers.note ?? '沒有'}`,
    `- 輸出語言：${LANGUAGE[locale]}`,
    '',
    describeStrength(strength),
  ]
  return lines.join('\n')
}

function describeSport(answers: SportAnswers): string[] {
  switch (answers.sport) {
    case 'running':
      return describeRunning(answers)
    case 'skateboarding':
      return describeSkate(answers)
    case 'yoga':
      return describeYoga(answers)
    case 'meditation':
      return describeMeditation(answers)
  }
}

function describeRunning(a: RunningAnswers): string[] {
  const tp = getMessages('zh-TW').sportPlans
  const goal =
    a.goal === 'race'
      ? `${tp.runGoals.race.label}：${a.raceDistance ? tp.raceDistances[a.raceDistance] : '距離未定'}${a.raceDate ? `，比賽日期 ${a.raceDate}` : '，還沒有比賽日期'}${
          a.targetTime ? `，目標成績 ${a.targetTime}` : '，以完賽為主'
        }`
      : `${tp.runGoals.base.label}（${tp.runGoals.base.desc}）`
  return [
    `- 目標：${goal}`,
    `- 跑步程度：${tp.runLevels[a.level].label}（${tp.runLevels[a.level].desc}）`,
    `- 最近每週跑量：${a.weeklyKm === null ? '不清楚' : `約 ${a.weeklyKm} 公里`}；最近最長一次：${a.longestRunKm === null ? '不清楚' : `約 ${a.longestRunKm} 公里`}`,
  ]
}

function describeSkate(a: SkateAnswers): string[] {
  const tp = getMessages('zh-TW').sportPlans
  const join = (items: string[]) => items.join('、')
  const goal = a.goal === 'tricks' ? `${tp.skateGoals.tricks.label}${a.targetTricks ? `：想學 ${a.targetTricks}` : ''}` : `${tp.skateGoals.cruise.label}（${tp.skateGoals.cruise.desc}）`
  return [
    `- 目標：${goal}`,
    `- 滑板程度：${tp.skateLevels[a.level].label}（${tp.skateLevels[a.level].desc}）`,
    `- 練習場地：${a.terrain.length ? join(a.terrain.map((x) => tp.terrain[x])) : '未指定'}`,
    `- 有的護具：${a.gear.length ? join(a.gear.map((x) => tp.gear[x])) : '沒有'}`,
  ]
}

function describeYoga(a: YogaAnswers): string[] {
  const tp = getMessages('zh-TW').sportPlans
  const join = (items: string[]) => items.join('、')
  return [
    `- 目標：${tp.yogaGoals[a.goal].label}（${a.goal}：${tp.yogaGoals[a.goal].desc}）`,
    `- 瑜珈程度：${tp.yogaLevels[a.level].label}（${a.level}：${tp.yogaLevels[a.level].desc}）`,
    `- 想加強的部位：${a.focus.length ? join(a.focus.map((x) => tp.yogaFocus[x])) : '未指定'}`,
    `- 想學的體位法：${a.targetPoses ?? '沒有'}`,
    `- 有的輔具：${a.props.length ? join(a.props.map((x) => tp.yogaProps[x])) : '沒有'}`,
    `- 需要避開某些姿勢的狀況：${a.conditions.length ? join(a.conditions.map((x) => tp.yogaConditions[x])) : '沒有'}`,
  ]
}

function describeMeditation(a: MeditationAnswers): string[] {
  const tp = getMessages('zh-TW').sportPlans
  const join = (items: string[]) => items.join('、')
  return [
    `- 目標：${tp.meditationGoals[a.goal].label}（${a.goal}：${tp.meditationGoals[a.goal].desc}）`,
    `- 冥想程度：${tp.meditationLevels[a.level].label}（${a.level}：${tp.meditationLevels[a.level].desc}）`,
    `- 想練的方式：${a.styles.length ? join(a.styles.map((x) => tp.meditationStyles[x])) : '由教練安排'}`,
    `- 方便的時段：${a.times.length ? join(a.times.map((x) => tp.meditationTimes[x])) : '都可以'}`,
    `- 需要調整練習方式的狀況：${a.conditions.length ? join(a.conditions.map((x) => tp.meditationConditions[x])) : '沒有'}`,
  ]
}

// 學員目前的重量訓練課表，讓專項教練避開腿部大重量訓練的當天與隔天
function describeStrength(plan: TrainingPlan | null): string {
  if (!plan) return '重量訓練課表：沒有'
  const days = getMessages('zh-TW').days
  return [
    '學員目前的重量訓練課表',
    ...plan.days.map((d) => {
      const strength = d.exercises.filter((e) => !e.sport)
      if (strength.length === 0) return `- ${days[d.day]}：沒有重量訓練`
      const legs = strength.some((e) => (e.muscles.quads ?? 0) >= 1 || (e.muscles.posterior ?? 0) >= 1)
      return `- ${days[d.day]} ${d.title}（${strength.length} 個動作${legs ? '，有腿部大重量訓練' : ''}）`
    }),
  ].join('\n')
}

export interface SportRevision {
  current: SportPlan
  note: string | null
}

export const SPORT_REVISION_NOTE_MAX = 200

function describeRevision({ current, note }: SportRevision): string {
  const days = getMessages('zh-TW').days
  const lines = [
    '學員正在使用的課表（請排下一份課表：延續進度，並依下面的意見調整）',
    `- ${current.title}：${current.weeks} 週`,
    ...current.days.map((d) =>
      d.sessions.length === 0 ? `- ${days[d.day]}：${d.title}` : `- ${days[d.day]}：${d.sessions.map((s) => `${s.name} ${s.minutes} 分鐘${s.distanceKm ? ` ${s.distanceKm} km` : ''}`).join('、')}`,
    ),
  ]
  if (note) lines.push('', `這次想調整的地方：${note}`)
  return lines.join('\n')
}

export type SportGenerateResult = { ok: true; plan: SportPlan } | { ok: false; reason: 'unconfigured' | 'failed' }

let client: Anthropic | null = null

export async function generateSportPlan(input: {
  userId: string
  answers: SportAnswers
  profile: SportProfile
  strength: TrainingPlan | null
  locale: Locale
  today: string
  revision?: SportRevision
}): Promise<SportGenerateResult> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, reason: 'unconfigured' }
  client ??= new Anthropic()
  const sport = input.answers.sport

  let response
  try {
    response = await client.beta.messages.parse(
      {
        model: SPORT_PLAN_MODEL,
        max_tokens: 12000,
        output_config: { effort: 'medium', format: betaZodOutputFormat(outputSchema) },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: PROMPTS[sport],
        messages: [
          {
            role: 'user',
            content: [
              describeAthlete(input.answers, input.profile, input.strength, input.locale, input.today),
              ...(input.revision ? [describeRevision(input.revision)] : []),
            ].join('\n\n'),
          },
        ],
      },
      // 在 Vercel 的 300 秒上限前結束，才能回傳錯誤訊息而不是直接被中斷
      { timeout: 280_000, maxRetries: 0 },
    )
  } catch (e) {
    console.error('Sport plan generation request failed', e)
    return { ok: false, reason: 'failed' }
  }

  const result = toSportPlan(sport, response.parsed_output, response.stop_reason)
  await recordAiUsage({ userId: input.userId, feature: 'sport_plan', response, success: result.ok })
  return result
}

type ParsedOutput = z.infer<typeof outputSchema>

// 空的清單不放進課表
const optionalList = <K extends string>(key: K, items: string[]) => (items.length ? ({ [key]: items } as Record<K, string[]>) : {})

const isIntensity = (v: string): v is Intensity => (INTENSITIES as readonly string[]).includes(v)

export function toSportPlan(sport: ProgramSport, raw: ParsedOutput | null, stopReason: string | null): SportGenerateResult {
  if (!raw) {
    console.error('Sport plan generation returned no parsable output', stopReason)
    return { ok: false, reason: 'failed' }
  }
  // 文字清單去掉空白並限制數量、數值夾在允許範圍內，避免一個欄位就讓整份課表失敗
  const clean = (items: string[], max: number, length = 300) => items.map((s) => s.trim().slice(0, length).trim()).filter(Boolean).slice(0, max)
  const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))
  const fallbackIntensity: Intensity = sport === 'skateboarding' ? 'skill' : 'easy'
  // 每個星期只保留第一筆，缺的日子補成休息
  const byDay = new Map<string, ParsedOutput['days'][number]>()
  for (const d of raw.days) if (!byDay.has(d.day)) byDay.set(d.day, d)
  const candidate = {
    sport,
    title: raw.title,
    goal: raw.goal,
    summary: raw.summary.trim().slice(0, 600),
    weeks: clamp(raw.weeks, 2, 30),
    phases: raw.phases.slice(0, 6),
    days: DAY_KEYS.map((day) => {
      const d = byDay.get(day)
      if (!d) return { day, title: '—', sessions: [], notes: [] }
      return {
        day,
        title: d.title.trim().slice(0, 40),
        notes: clean(d.notes, 4),
        sessions: d.sessions.slice(0, 2).map((s) => ({
          name: s.name.trim().slice(0, 60),
          intensity: sport !== 'meditation' && isIntensity(s.intensity) ? s.intensity : fallbackIntensity,
          minutes: clamp(s.minutes, 5, 300),
          ...(sport === 'running' && s.distanceKm >= 0.5 ? { distanceKm: Math.round(Math.min(s.distanceKm, 60) * 10) / 10 } : {}),
          details: clean(s.details, 8, 600),
          ...optionalList('keyPoints', clean(s.keyPoints ?? [], 4, 160)),
          ...optionalList('mistakes', clean(s.mistakes ?? [], 3, 160)),
        })),
      }
    }),
    guidelines: raw.guidelines.slice(0, 6).map((g) => ({ ...g, items: clean(g.items, 6) })).filter((g) => g.items.length > 0),
    milestones: clean(raw.milestones, 8, 200),
    safetyNotes: clean(raw.safetyNotes, 6),
  }
  const parsed = sportPlanSchema.safeParse(candidate)
  if (!parsed.success) {
    console.error('Generated sport plan failed validation', z.prettifyError(parsed.error))
    return { ok: false, reason: 'failed' }
  }
  return { ok: true, plan: parsed.data }
}
