// 間歇計時：從課表文字（中英文）讀出「快、慢各幾秒，重複幾次」，以及計算目前進行到哪一段。
// 課表的間歇是寫在說明文字裡的，不是獨立欄位，所以已經產生的課表也能直接使用計時。

export interface IntervalConfig {
  fast: number
  slow: number
  rounds: number
}

export const DEFAULT_INTERVAL: IntervalConfig = { fast: 30, slow: 60, rounds: 8 }
export const INTERVAL_LIMITS = { seconds: { min: 5, max: 600 }, rounds: { min: 1, max: 50 } } as const
// 開始前的準備時間
export const PREPARE_SECONDS = 5

const TIME = /(\d+)\s*分鐘?\s*(\d+)\s*秒|(\d+(?:\.\d+)?)\s*(秒鐘?|分鐘?|seconds?|secs?|s(?![a-z])|minutes?|mins?)/gi
const CLAUSE = /[、，,；;。／/＋+（）()→\n]|：|:(?!\d)|接著|然後|\band\b|\bthen\b/i
// 每段最長 5 分鐘；沒有寫重複次數時，兩段合計要在 4 分鐘內才視為間歇（避免把熱身誤認成間歇）
const MAX_PHASE = 300
const MAX_CYCLE_WITHOUT_ROUNDS = 240

// 強度高低：兩段之中較高的是「快」、較低的是「慢」；沒有提到強度時為 null
function effortOf(text: string): number | null {
  if (/休|恢復|\brest|recover|\boff\b/i.test(text)) return 0
  if (/慢跑|輕鬆跑|快走|\bjog|easy run|brisk walk/i.test(text)) return 2
  if (/衝|全力|高強度|用力|加速|快|\bfast|sprint|\bhard|all[- ]out/i.test(text)) return 4
  if (/慢|走|輕鬆|緩|\bslow|\beasy|\bwalk/i.test(text)) return 1
  if (/跑|節奏|運動|動作|\brun|\bwork|\bon\b/i.test(text)) return 3
  return null
}

function secondsOf(m: RegExpMatchArray): number {
  if (m[1]) return Number(m[1]) * 60 + Number(m[2])
  return Math.round(Number(m[3]) * (/^(分|min)/i.test(m[4]) ? 60 : 1))
}

function roundsOf(text: string): number | null {
  const m =
    text.match(/[×✕*]\s*(\d+)/) ??
    text.match(/\bx\s*(\d+)/i) ??
    text.match(/(?:重複|循環|做|共)\s*(\d+)/) ??
    text.match(/(?<!週\s*)(\d+)\s*(?:組|回合|輪|趟|次|rounds?\b|sets?\b|times\b|reps?\b|[×✕]|x\b)/i)
  const n = m ? Number(m[1]) : 0
  return n >= INTERVAL_LIMITS.rounds.min && n <= INTERVAL_LIMITS.rounds.max ? n : null
}

// 讀不出一組「快＋慢」時回傳 null。fallbackRounds：文字裡沒寫次數時使用（例如課表的組數）
export function parseInterval(text: string, fallbackRounds: number | null = null): IntervalConfig | null {
  const phases: { seconds: number; effort: number | null }[] = []
  for (const clause of text.split(CLAUSE)) {
    const times = [...clause.matchAll(TIME)]
    // 「快跑 30 秒 慢走 60 秒」強度寫在時間前面；「30 秒快 60 秒慢」寫在後面
    const labelFirst = times.length > 0 && effortOf(clause.slice(0, times[0].index)) !== null
    times.forEach((m, i) => {
      const end = m.index + m[0].length
      const label =
        times.length === 1
          ? clause
          : labelFirst
            ? clause.slice(i === 0 ? 0 : times[i - 1].index + times[i - 1][0].length, m.index)
            : clause.slice(end, times[i + 1]?.index)
      phases.push({ seconds: secondsOf(m), effort: effortOf(label) })
    })
  }

  const rounds = roundsOf(text)
  // 同一句可能還有熱身等時間：符合的組合有好幾個時，取最短的一組
  let best: { fast: number; slow: number } | null = null
  for (let i = 0; i + 1 < phases.length; i++) {
    const [a, b] = [phases[i], phases[i + 1]]
    if (a.effort === null || b.effort === null || a.effort === b.effort) continue
    if ([a, b].some((p) => p.seconds < INTERVAL_LIMITS.seconds.min || p.seconds > MAX_PHASE)) continue
    if (rounds === null && a.seconds + b.seconds > MAX_CYCLE_WITHOUT_ROUNDS) continue
    const [fast, slow] = a.effort > b.effort ? [a, b] : [b, a]
    if (!best || a.seconds + b.seconds < best.fast + best.slow) best = { fast: fast.seconds, slow: slow.seconds }
  }
  return best && { ...best, rounds: rounds ?? fallbackRounds ?? DEFAULT_INTERVAL.rounds }
}

// 依序找出第一段寫了間歇的文字
export function findInterval(texts: (string | null | undefined)[], fallbackRounds: number | null = null): IntervalConfig | null {
  for (const text of texts) {
    const found = text ? parseInterval(text, fallbackRounds) : null
    if (found) return found
  }
  return null
}

export function intervalTotalSeconds(c: IntervalConfig): number {
  return (c.fast + c.slow) * c.rounds
}

export type IntervalPhase = 'prepare' | 'fast' | 'slow' | 'done'

export interface IntervalPosition {
  phase: IntervalPhase
  // 第幾組（從 1 開始）
  round: number
  // 這一段剩餘的毫秒、總長，以及結束時的經過時間（略過這一段時使用）
  remainingMs: number
  phaseMs: number
  endsAtMs: number
}

// 由經過時間計算目前位置，切換 App 或螢幕關閉後回來仍然準確
export function intervalPosition(c: IntervalConfig, elapsedMs: number): IntervalPosition {
  const prepare = PREPARE_SECONDS * 1000
  const at = (phase: IntervalPhase, round: number, start: number, length: number): IntervalPosition => ({
    phase,
    round,
    phaseMs: length,
    endsAtMs: start + length,
    remainingMs: start + length - elapsedMs,
  })
  if (elapsedMs < prepare) return at('prepare', 1, 0, prepare)
  const fast = c.fast * 1000
  const cycle = fast + c.slow * 1000
  const index = Math.floor((elapsedMs - prepare) / cycle)
  if (index >= c.rounds) return { phase: 'done', round: c.rounds, remainingMs: 0, phaseMs: 0, endsAtMs: elapsedMs }
  const start = prepare + index * cycle
  return elapsedMs < start + fast ? at('fast', index + 1, start, fast) : at('slow', index + 1, start + fast, c.slow * 1000)
}
