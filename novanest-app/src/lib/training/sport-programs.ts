// 專項課表：跑步、滑板、瑜珈、冥想各有自己的教練、問卷與課表，和重量訓練課表分開（見 sport-coach-prompts.ts）。
// 這裡是不需要資料庫的部分：選項、問卷與課表的驗證格式、熱量估算，頁面與伺服器共用。
import { z } from 'zod'
import { DAY_KEYS, type DayKey } from './plan'
import { INJURIES } from './questionnaire'
import { SPORT_MET } from './sports'

export const PROGRAM_SPORTS = ['running', 'skateboarding', 'yoga', 'meditation'] as const
export type ProgramSport = (typeof PROGRAM_SPORTS)[number]

export function isProgramSport(value: unknown): value is ProgramSport {
  return typeof value === 'string' && (PROGRAM_SPORTS as readonly string[]).includes(value)
}

export const SESSION_MINUTES = [20, 30, 45, 60, 90] as const
export const MEDITATION_MINUTES = [5, 10, 15, 20, 30] as const

// 跑步
export const RUN_GOALS = ['race', 'base'] as const
export const RACE_DISTANCES = ['5k', '10k', 'half', 'full'] as const
export const RUN_LEVELS = ['new', 'occasional', 'regular', 'experienced'] as const

// 滑板
export const SKATE_GOALS = ['tricks', 'cruise'] as const
export const SKATE_LEVELS = ['never', 'basics', 'ollie', 'intermediate'] as const
export const SKATE_TERRAIN = ['flat', 'street', 'park', 'bowl', 'commute'] as const
export const SKATE_GEAR = ['helmet', 'wrist', 'knee', 'elbow'] as const

// 瑜珈
export const YOGA_GOALS = ['flexibility', 'strength', 'relax', 'recovery'] as const
export const YOGA_LEVELS = ['never', 'beginner', 'regular', 'experienced'] as const
export const YOGA_FOCUS = ['hips', 'hamstrings', 'back', 'shoulders', 'core', 'balance'] as const
export const YOGA_PROPS = ['mat', 'block', 'strap', 'bolster', 'chair'] as const
// 需要避開某些體位法的狀況
export const YOGA_CONDITIONS = ['pregnancy', 'blood_pressure', 'glaucoma', 'osteoporosis'] as const

// 冥想
export const MEDITATION_GOALS = ['stress', 'sleep', 'focus', 'performance'] as const
export const MEDITATION_LEVELS = ['never', 'beginner', 'regular', 'experienced'] as const
export const MEDITATION_STYLES = ['breath', 'body_scan', 'walking', 'kindness', 'visualization'] as const
export const MEDITATION_TIMES = ['morning', 'midday', 'after_workout', 'bedtime'] as const
// 需要調整練習方式的狀況
export const MEDITATION_CONDITIONS = ['anxiety', 'trauma', 'treatment', 'heart_lung'] as const

const shortText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => s || null)
    .nullable()

const common = {
  // 可以練的日子；空陣列代表都可以，由教練安排
  days: z.array(z.enum(DAY_KEYS)).max(7),
  // 每週練幾次
  sessionsPerWeek: z.number().int().min(1).max(7),
  sessionMinutes: z.number().int().min(5).max(180),
  injuries: z.array(z.enum(INJURIES)),
  note: shortText(300),
}

export const runningAnswersSchema = z.object({
  sport: z.literal('running'),
  goal: z.enum(RUN_GOALS),
  // 只有目標是比賽時才有意義
  raceDistance: z.enum(RACE_DISTANCES).nullable(),
  raceDate: z.iso.date().nullable(),
  targetTime: shortText(40),
  level: z.enum(RUN_LEVELS),
  weeklyKm: z.number().min(0).max(300).nullable(),
  longestRunKm: z.number().min(0).max(100).nullable(),
  ...common,
})

export const skateAnswersSchema = z.object({
  sport: z.literal('skateboarding'),
  goal: z.enum(SKATE_GOALS),
  // 想學的招式（目標是招式時）
  targetTricks: shortText(200),
  level: z.enum(SKATE_LEVELS),
  terrain: z.array(z.enum(SKATE_TERRAIN)).max(SKATE_TERRAIN.length),
  gear: z.array(z.enum(SKATE_GEAR)).max(SKATE_GEAR.length),
  ...common,
})

export const yogaAnswersSchema = z.object({
  sport: z.literal('yoga'),
  goal: z.enum(YOGA_GOALS),
  // 想學的體位法
  targetPoses: shortText(200),
  level: z.enum(YOGA_LEVELS),
  focus: z.array(z.enum(YOGA_FOCUS)).max(YOGA_FOCUS.length),
  props: z.array(z.enum(YOGA_PROPS)).max(YOGA_PROPS.length),
  conditions: z.array(z.enum(YOGA_CONDITIONS)).max(YOGA_CONDITIONS.length),
  ...common,
})

export const meditationAnswersSchema = z.object({
  sport: z.literal('meditation'),
  goal: z.enum(MEDITATION_GOALS),
  level: z.enum(MEDITATION_LEVELS),
  styles: z.array(z.enum(MEDITATION_STYLES)).max(MEDITATION_STYLES.length),
  times: z.array(z.enum(MEDITATION_TIMES)).max(MEDITATION_TIMES.length),
  conditions: z.array(z.enum(MEDITATION_CONDITIONS)).max(MEDITATION_CONDITIONS.length),
  ...common,
})

export const sportAnswersSchema = z.discriminatedUnion('sport', [runningAnswersSchema, skateAnswersSchema, yogaAnswersSchema, meditationAnswersSchema])
export type RunningAnswers = z.infer<typeof runningAnswersSchema>
export type SkateAnswers = z.infer<typeof skateAnswersSchema>
export type YogaAnswers = z.infer<typeof yogaAnswersSchema>
export type MeditationAnswers = z.infer<typeof meditationAnswersSchema>
export type SportAnswers = z.infer<typeof sportAnswersSchema>

export const DEFAULT_SPORT_ANSWERS: { running: RunningAnswers; skateboarding: SkateAnswers; yoga: YogaAnswers; meditation: MeditationAnswers } = {
  running: {
    sport: 'running',
    goal: 'base',
    raceDistance: null,
    raceDate: null,
    targetTime: null,
    level: 'occasional',
    weeklyKm: null,
    longestRunKm: null,
    days: [],
    sessionsPerWeek: 3,
    sessionMinutes: 45,
    injuries: [],
    note: null,
  },
  skateboarding: {
    sport: 'skateboarding',
    goal: 'cruise',
    targetTricks: null,
    level: 'basics',
    terrain: [],
    gear: [],
    days: [],
    sessionsPerWeek: 2,
    sessionMinutes: 60,
    injuries: [],
    note: null,
  },
  yoga: {
    sport: 'yoga',
    goal: 'flexibility',
    targetPoses: null,
    level: 'beginner',
    focus: [],
    props: ['mat'],
    conditions: [],
    days: [],
    sessionsPerWeek: 2,
    sessionMinutes: 30,
    injuries: [],
    note: null,
  },
  meditation: {
    sport: 'meditation',
    goal: 'stress',
    level: 'never',
    styles: [],
    times: [],
    conditions: [],
    days: [],
    sessionsPerWeek: 5,
    sessionMinutes: 10,
    injuries: [],
    note: null,
  },
}

// 課表上每一次練習的類型：easy 輕鬆、moderate 中等、hard 高強度（間歇、節奏跑）、long 長距離、skill 技巧練習
export const INTENSITIES = ['easy', 'moderate', 'hard', 'long', 'skill'] as const
export type Intensity = (typeof INTENSITIES)[number]

const text = (max: number) => z.string().trim().min(1).max(max)
const list = (max: number, itemMax = 300) => z.array(text(itemMax)).max(max)

const sessionSchema = z.object({
  name: text(60),
  intensity: z.enum(INTENSITIES),
  minutes: z.number().int().min(5).max(300),
  // 跑步才有；滑板、瑜珈與只看時間的練習沒有
  distanceKm: z.number().min(0.5).max(60).optional(),
  // 怎麼練：熱身、主課表、配速或招式步驟、收操
  details: list(8, 600),
  // 動作要點與常見錯誤（「錯誤 → 修正」）。1.11.0 產生的課表沒有，重新產生後才有
  keyPoints: list(4, 160).optional(),
  mistakes: list(3, 160).optional(),
})

const sportDaySchema = z.object({
  day: z.enum(DAY_KEYS),
  // 沒有練習的日子為「休息」或「重訓日」等
  title: text(40),
  sessions: z.array(sessionSchema).max(2),
  notes: list(4),
})

export const sportPlanSchema = z
  .object({
    sport: z.enum(PROGRAM_SPORTS),
    title: text(60),
    goal: text(200),
    // 教練對整份課表的說明：為什麼這樣排、怎麼和重訓搭配
    summary: text(600),
    weeks: z.number().int().min(2).max(30),
    // 週期：每個階段幾週、重點，以及每週的練習怎麼調整
    phases: z
      .array(z.object({ name: text(40), weeks: text(30), focus: text(300) }))
      .min(1)
      .max(6),
    // 一週的課表（目前的階段）
    days: z.array(sportDaySchema).length(7),
    guidelines: z.array(z.object({ title: text(40), items: list(6) })).max(6),
    // 每週記錄或觀察的項目，例如配速、心跳、能不能穩定完成某個招式
    milestones: list(8, 200),
    safetyNotes: list(6),
  })
  .refine((p) => new Set(p.days.map((d) => d.day)).size === 7, { message: 'days must cover each weekday once' })

export type SportPlan = z.infer<typeof sportPlanSchema>
export type SportSession = SportPlan['days'][number]['sessions'][number]

export function sportDay(plan: SportPlan, day: DayKey) {
  return plan.days.find((d) => d.day === day)!
}

export function sessionsPerWeekOf(plan: SportPlan): number {
  return plan.days.filter((d) => d.sessions.length > 0).length
}

// 跑步的代謝當量依配速（Compendium of Physical Activities 2011，跑步 6.4–16.1 km/h）；沒有距離時用 8 km/h 的 8.3
const RUN_PACE_MET: [kmh: number, met: number][] = [
  [6.4, 6.0],
  [8.0, 8.3],
  [9.7, 9.8],
  [10.8, 10.5],
  [11.3, 11.0],
  [12.1, 11.8],
  [13.8, 12.3],
  [14.5, 12.8],
  [16.1, 14.5],
]

export function runningMet(minutes: number, distanceKm: number | null): number {
  if (!distanceKm || minutes <= 0) return SPORT_MET.running
  const kmh = distanceKm / (minutes / 60)
  // 比快走還慢時視為快走與慢跑交替
  if (kmh < RUN_PACE_MET[0][0]) return 5
  let met = RUN_PACE_MET[0][1]
  for (const [speed, m] of RUN_PACE_MET) if (kmh >= speed) met = m
  return met
}

// 覺得很累（強度 4–5）時用的代謝當量：滑板激烈 6.0；瑜珈一般（哈達）2.5，力量瑜珈 4.0（Compendium 2011）
const HARD_MET: Record<Exclude<ProgramSport, 'running' | 'meditation'>, number> = { skateboarding: 6.0, yoga: 4.0 }

// 一次練習消耗的熱量（含這段時間的基礎代謝）。冥想和靜坐休息差不多，不估算
export function sportSessionCalories(input: {
  sport: ProgramSport
  minutes: number
  distanceKm: number | null
  effort: number | null
  weightKg: number | null
}): number | null {
  if (input.sport === 'meditation' || !input.weightKg || input.minutes <= 0) return null
  const met =
    input.sport === 'running'
      ? runningMet(input.minutes, input.distanceKm)
      : input.effort !== null && input.effort >= 4
        ? HARD_MET[input.sport]
        : SPORT_MET[input.sport]
  return Math.round(met * input.weightKg * (input.minutes / 60))
}

// 配速（每公里幾分幾秒），例如 6:15
export function formatPace(minutes: number, distanceKm: number): string {
  const secondsPerKm = Math.round((minutes * 60) / distanceKm)
  return `${Math.floor(secondsPerKm / 60)}:${String(secondsPerKm % 60).padStart(2, '0')}`
}

export const SPORT_LOG_LIMITS = { minutes: { min: 1, max: 600 }, distanceKm: { min: 0.1, max: 200 }, noteMax: 200 } as const
