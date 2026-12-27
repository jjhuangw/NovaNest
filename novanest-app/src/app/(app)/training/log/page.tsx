import Link from 'next/link'
import { connection } from 'next/server'
import { loadForUser } from '@/lib/auth/session'
import { computeCompletion, formatRate, type DayCompletion, type DayStatus } from '@/lib/training/completion'
import {
  addDays,
  addMonths,
  dayKeyOf,
  formatDate,
  isISODate,
  monthEnd,
  monthStart,
  todayISO,
  weekStart,
} from '@/lib/training/dates'
import { getFirstLogDate, getLoggedDays, getSetCounts, getWorkoutLog, type LoggedSet } from '@/lib/training/logs'
import { computeMuscleVolume } from '@/lib/training/muscles'
import { normalizeExerciseName } from '@/lib/training/exercise-catalog'
import { matchLoggedExercises } from '@/lib/training/exercise-match'
import { getBodyData } from '@/lib/user/profile'
import { estimateWorkoutCalories } from '@/lib/training/calories'
import { isLightSport, isTimed } from '@/lib/training/sports'
import PageHeader, { HeaderStat, HeaderStats } from '@/components/page-header'
import { DAY_KEYS } from '@/lib/training/plan'
import { getActivePlan, pastPlanNames } from '@/lib/training/plan-store'
import { planText } from '@/lib/training/plan-copy'
import { getI18n } from '@/lib/i18n/server'
import type { Messages } from '@/lib/i18n/messages'
import { saveWorkoutLogAction } from './actions'
import { SavedToast, SubmitButton } from '@/components/form-feedback'
import { findInterval } from '@/lib/training/interval'
import IntervalButton from '../interval-timer'
import MuscleMap from './muscle-map'
import { RestButton, RestTimerProvider } from './rest-timer'
import StoryShare, { type StoryCard } from './story-share'
import PlanSync from '../plan-sync'
import SwapField from '../swap-field'

export const instant = false

export default async function TrainingLogPage(props: PageProps<'/training/log'>) {
  const params = await props.searchParams
  // 「今天」必須依每次請求計算，不能在預先渲染時決定
  await connection()
  const today = todayISO()
  const date = isISODate(params.date) ? params.date : today
  const savedAt = typeof params.saved === 'string' ? params.saved : null

  const week = { from: weekStart(date), to: addDays(weekStart(date), 6) }
  const monthRange = { from: monthStart(date), to: monthEnd(date) }
  // 所有查詢一次送出，並同時確認登入狀態
  const {
    session,
    data: [active, logged, log, firstLogDate, weekSetCounts, body, { locale, t }, formerNames],
  } = await loadForUser((userId) =>
    Promise.all([
      getActivePlan(userId),
      getLoggedDays(userId, week.from < monthRange.from ? week.from : monthRange.from, week.to > monthRange.to ? week.to : monthRange.to),
      getWorkoutLog(userId, date),
      getFirstLogDate(userId),
      getSetCounts(userId, week.from, week.to),
      getBodyData(userId),
      getI18n(),
      pastPlanNames(userId, dayKeyOf(date)),
    ]),
  )
  const { plan } = active
  const day = plan.days.find((d) => d.day === dayKeyOf(date))!
  const text = planText(locale, active.plan, active.translation)
  const month = Number(date.slice(5, 7))

  // 還沒有任何紀錄時，從今天開始算
  const trackingStart = firstLogDate ?? today
  const weekStats = computeCompletion(plan, week, trackingStart, today, logged)
  const monthStats = computeCompletion(plan, monthRange, trackingStart, today, logged)
  const dayStats = monthStats.days.find((d) => d.date === date)!
  const muscleVolumes = computeMuscleVolume(plan, weekStats.days, weekSetCounts)
  const completed = t.log.completed(dayStats.completedSets, dayStats.plannedSets)
  const gender = body.gender
  // 體重：最新的身體數據或體態照片，沒有時用課表上的體重
  const weightKg = body.weightKg ?? plan.currentWeightKg
  const calories = log ? estimateWorkoutCalories(log.sets, day.exercises, weightKg) : null

  // 記錄的組對應的課表項目：先比名稱，對不到（當天換了動作）時用位置
  const plannedFor = (set: LoggedSet) =>
    day.exercises.find((e) => normalizeExerciseName(e.name) === normalizeExerciseName(set.exerciseName)) ?? day.exercises[set.exerciseIndex]

  // 有儲存過的組才能打卡；圖片內容以已儲存的紀錄為準
  const storyCard: StoryCard | null =
    log && log.sets.length > 0 && date <= today
      ? {
          date: `${date.replaceAll('-', '/')} · ${t.days[day.day]}`,
          title: text.day(day.day).title,
          rate: formatRate(dayStats.rate),
          completedSets: dayStats.completedSets,
          plannedSets: dayStats.plannedSets,
          volumeKg: log.sets.reduce((sum, s) => sum + (s.weightKg ?? 0) * s.reps, 0),
          kcal: calories?.kcal ?? null,
          exercises: groupSets(log.sets).map((sets) => ({
            name: text.exercise(sets[0].exerciseName),
            sets: sets.length,
            best: isTimed(plannedFor(sets[0])) ? t.log.minutesValue(sets.reduce((sum, s) => sum + s.reps, 0)) : bestSet(sets),
          })),
          name: session.username,
        }
      : null

  // 已記錄的各組對應到課表的哪個動作：先比名稱，課表調整順序或重新產生後才不會把別的動作的重量放錯位置
  const matched = log ? matchLoggedExercises(day.exercises, log.sets) : new Map<number, number>()

  // 當天換成其他動作時，各組記在替代動作的名稱下
  // 紀錄裡的名稱是課表在同一個位置用過的舊動作（之後在課表頁永久替換了）時，不算當天換動作，
  // 否則替換前記錄的那幾天會把舊動作當成換動作的預設值；再次儲存時就記在目前課表的動作下
  const swappedName = (exerciseIndex: number, planned: string) => {
    const at = matched.get(exerciseIndex)
    const name = at === undefined ? undefined : log?.sets.find((s) => s.exerciseIndex === at)?.exerciseName
    if (!name || normalizeExerciseName(name) === normalizeExerciseName(planned)) return ''
    return formerNames.has(`${at}|${normalizeExerciseName(name)}`) ? '' : name
  }

  const setValue = (exerciseIndex: number, setNumber: number) => {
    const at = matched.get(exerciseIndex)
    return at === undefined ? undefined : log?.sets.find((s) => s.exerciseIndex === at && s.setNumber === setNumber)
  }

  return (
    <div>
      <PlanSync planId={active.id} />
      <PageHeader eyebrow="Training log" title={t.log.title} intro={t.log.intro}>
        <HeaderStats>
          <HeaderStat label={t.log.weekRate} value={formatRate(weekStats.rate)} />
          <HeaderStat label={t.log.monthRate(month)} value={formatRate(monthStats.rate)} />
          <HeaderStat label={t.log.monthDays(month)} value={`${monthStats.trainedDays} / ${monthStats.trainingDays}`} />
        </HeaderStats>
        <Link href="/training/trends" className="mt-4 inline-block text-sm font-semibold underline-offset-4 hover:underline">
          {t.trends.link} →
        </Link>
        <Link href="/training/report" className="ml-6 mt-4 inline-block text-sm font-semibold underline-offset-4 hover:underline">
          {t.report.link} →
        </Link>
      </PageHeader>

      <div className="mx-auto grid max-w-6xl gap-10 px-6 pb-28 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        {/* 手機先顯示當天的紀錄表單（主要操作），月曆與肌群訓練量放在後面；桌機左右並排 */}
        <section aria-labelledby="log-heading" className="lg:col-start-2 lg:row-start-1">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="log-heading" className="text-2xl font-bold">
              {t.log.dayHeading(formatDate(date), t.days[day.day], text.day(day.day).title)}
            </h2>
            <nav className="flex gap-4 text-sm font-semibold" aria-label={t.log.switchDate}>
              <Link href={`/training/log?date=${addDays(date, -1)}`} className="underline-offset-4 hover:underline">
                {t.log.prevDay}
              </Link>
              {date !== today && (
                <Link href="/training/log" className="underline-offset-4 hover:underline">
                  {t.common.today}
                </Link>
              )}
              <Link href={`/training/log?date=${addDays(date, 1)}`} className="underline-offset-4 hover:underline">
                {t.log.nextDay}
              </Link>
            </nav>
          </div>

          {storyCard && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <StoryShare card={storyCard} date={date} fileName={`novanest-${date}.png`} autoOpen={params.share === '1'} canUsePhoto={session.plan === 'pro'} />
              <span className="text-xs text-muted">{t.log.share.savedOnly}</span>
            </div>
          )}

          {savedAt && (
            <SavedToast
              key={savedAt}
              savedAt={savedAt}
              message={t.log.savedToast(formatDate(date), dayStats.completedSets, dayStats.plannedSets, formatRate(dayStats.rate))}
            />
          )}

          {day.exercises.length === 0 ? (
            <p className="mt-6 bg-stone px-6 py-10 text-center text-muted">{t.log.restDay}</p>
          ) : date > today ? (
            <p className="mt-6 bg-stone px-6 py-10 text-center text-muted">{t.log.future}</p>
          ) : (
            <RestTimerProvider>
              {/* key：切換日期時重新掛載，讓 defaultValue 換成該日期的紀錄 */}
              <form key={date} action={saveWorkoutLogAction} className="mt-6">
                <input type="hidden" name="date" value={date} />
                <p className="text-sm">
                  {completed.before}
                  <span className="font-bold tabular-nums">{completed.done}</span>
                  {completed.after}
                  <span className="font-bold">{formatRate(dayStats.rate)}</span>
                </p>
                {calories && (
                  <div className="mt-2 text-sm">
                    <p>{t.log.calories(calories.kcal, calories.minutes)}</p>
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-muted underline-offset-4 hover:underline">{t.log.caloriesHowLabel}</summary>
                      <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">{t.log.caloriesHow(String(Number(weightKg.toFixed(1))))}</p>
                    </details>
                  </div>
                )}

                <ol className="mt-6 space-y-8">
                  {day.exercises.map((e, i) => {
                    // 其他運動與有氧以時間記錄：只填分鐘數，沒有重量
                    const timed = isTimed(e)
                    const single = timed && e.sets === 1
                    const cue = e.cue && <p className="mt-2 text-xs text-muted">{t.training.cue(text.cue(e.name, e.cue)!)}</p>
                    // 間歇：從動作名稱、次數與提示讀出快慢秒數；讀不到但屬於有氧時也能自己設定
                    const interval = findInterval([e.reps, e.cue, e.name], e.sets > 1 ? e.sets : null)
                    const canInterval = interval !== null || (timed && !isLightSport(e.sport))
                    return (
                      <li key={e.name}>
                        <div className="flex items-baseline justify-between gap-4 border-b border-foreground pb-2">
                          <h3 className="font-bold">
                            <span className="mr-3 text-sm text-muted">{String(i + 1).padStart(2, '0')}</span>
                            {text.exercise(e.name)}
                          </h3>
                          <span className="flex shrink-0 items-center gap-3">
                            <span className="text-sm text-muted">
                              {timed ? t.training.timedVolume(e.sets, text.reps(e.name, e.reps)) : t.training.volume(e.sets, text.reps(e.name, e.reps), e.perSide)}
                            </span>
                            {canInterval && <IntervalButton label={text.exercise(e.name)} interval={interval} />}
                            {!single && !interval && <RestButton label={text.exercise(e.name)} seconds={e.restSeconds} />}
                          </span>
                        </div>
                        {/* 瑜珈、滑板、伸展等沒有「換動作」：依器材建議替代動作不適用 */}
                        {e.sport ? (
                          cue
                        ) : (
                          <SwapField
                            mode="log"
                            day={day.day}
                            exerciseIndex={i}
                            exerciseName={e.name}
                            exerciseLabel={text.exercise(e.name)}
                            planSubstitute={text.substitute(e.name, e.substitute)}
                            defaultValue={swappedName(i, e.name)}
                            muscles={e.muscles}
                            gender={gender ?? 'male'}
                          >
                            {cue}
                          </SwapField>
                        )}
                        <div className={`mt-2 grid ${timed ? 'grid-cols-[3.5rem_1fr]' : 'grid-cols-[3.5rem_1fr_1fr]'} items-center gap-x-3 gap-y-2 text-sm`}>
                          {!single && (
                            <>
                              <span />
                              {!timed && <span className="text-xs text-muted">{t.log.weight}</span>}
                              <span className="text-xs text-muted">{timed ? t.log.minutes : t.log.reps}</span>
                            </>
                          )}
                          {Array.from({ length: e.sets }, (_, s) => {
                            const n = s + 1
                            return (
                              <SetRow
                                key={n}
                                exerciseIndex={i}
                                setNumber={n}
                                reps={e.reps}
                                prev={setValue(i, n)}
                                timed={timed}
                                label={single ? t.log.minutes : undefined}
                                t={t}
                              />
                            )
                          })}
                        </div>
                      </li>
                    )
                  })}
                </ol>

                <label className="mt-8 block">
                  <span className="text-xs font-semibold uppercase tracking-wider">{t.log.notes}</span>
                  <textarea
                    name="notes"
                    rows={3}
                    defaultValue={log?.notes ?? ''}
                    placeholder={t.log.notesPlaceholder}
                    className="mt-2 w-full border border-line bg-surface px-4 py-3 text-sm focus:border-foreground focus:outline-none"
                  />
                </label>

                <SubmitButton />
              </form>
            </RestTimerProvider>
          )}
        </section>
        <section aria-labelledby="calendar-heading" className="border-t border-line pt-10 lg:col-start-1 lg:row-start-1 lg:border-0 lg:pt-0">
          <div className="flex items-center justify-between">
            <h2 id="calendar-heading" className="text-xl font-bold">
              {t.log.monthTitle(date.slice(0, 4), month)}
            </h2>
            <div className="flex gap-4 text-sm font-semibold">
              <Link href={`/training/log?date=${addMonths(date, -1)}`} className="underline-offset-4 hover:underline">
                {t.log.prevMonth}
              </Link>
              <Link href={`/training/log?date=${addMonths(date, 1)}`} className="underline-offset-4 hover:underline">
                {t.log.nextMonth}
              </Link>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-7 gap-1 text-center">
            {DAY_KEYS.map((k) => (
              <div key={k} className="pb-2 text-xs text-muted">
                {t.daysShort[k]}
              </div>
            ))}
            {Array.from({ length: DAY_KEYS.indexOf(dayKeyOf(monthRange.from)) }, (_, i) => (
              <div key={`blank-${i}`} />
            ))}
            {monthStats.days.map((d) => (
              <CalendarCell key={d.date} day={d} selected={d.date === date} isToday={d.date === today} t={t} />
            ))}
          </div>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
            <Legend className="bg-foreground" label={t.log.legendDone} />
            <Legend className="bg-stone" label={t.log.legendPartial} />
            <Legend className="border border-accent" label={t.log.legendMissed} />
            <Legend className="border border-line" label={t.log.legendOther} />
          </ul>

          <MuscleMap
            volumes={muscleVolumes}
            weekLabel={t.log.weekLabel(formatDate(week.from), formatDate(week.to))}
            gender={gender ?? 'male'}
            t={t}
          />
        </section>

      </div>
    </div>
  )
}

function SetRow({
  exerciseIndex,
  setNumber,
  reps,
  prev,
  timed,
  label,
  t,
}: {
  t: Messages
  exerciseIndex: number
  setNumber: number
  reps: string
  prev?: { weightKg: number | null; reps: number }
  // 以時間記錄：只有分鐘數（存在次數欄位），沒有重量
  timed: boolean
  label?: string
}) {
  const inputClass =
    'w-full border border-line bg-surface px-3 py-2 text-sm tabular-nums placeholder-muted/60 focus:border-foreground focus:outline-none'
  return (
    <>
      <span className="text-muted">{label ?? t.log.setN(setNumber)}</span>
      {!timed && (
        <input
          name={`weight-${exerciseIndex}-${setNumber}`}
          type="number"
          inputMode="decimal"
          min={0}
          max={1000}
          step={0.25}
          defaultValue={prev?.weightKg ?? ''}
          aria-label={t.log.setWeight(setNumber)}
          className={inputClass}
        />
      )}
      <input
        name={`reps-${exerciseIndex}-${setNumber}`}
        type="number"
        inputMode="numeric"
        min={0}
        max={1000}
        step={1}
        defaultValue={prev?.reps ?? ''}
        placeholder={reps}
        aria-label={timed ? t.log.setMinutes(setNumber) : t.log.setReps(setNumber)}
        className={inputClass}
      />
    </>
  )
}

const cellStyles: Record<DayStatus, string> = {
  done: 'bg-foreground text-background',
  partial: 'bg-stone',
  missed: 'border border-accent text-accent',
  rest: 'border border-line text-muted',
  untracked: 'border border-line text-muted/60',
  future: 'border border-line text-muted/60',
}

function CalendarCell({ day, selected, isToday, t }: { day: DayCompletion; selected: boolean; isToday: boolean; t: Messages }) {
  // 今天還沒記錄時不算「未訓練」，一天還沒結束
  const pending = isToday && day.status === 'missed'
  return (
    <Link
      href={`/training/log?date=${day.date}`}
      aria-current={selected ? 'date' : undefined}
      className={`relative flex aspect-square flex-col items-center justify-center text-sm transition-opacity hover:opacity-80 ${
        pending ? 'border border-foreground' : cellStyles[day.status]
      } ${selected ? 'outline-2 outline-offset-2 outline-foreground' : ''}`}
    >
      <span className="font-semibold tabular-nums">{Number(day.date.slice(8))}</span>
      <span className="text-[10px] leading-tight">{day.status === 'rest' ? t.log.restShort : day.rate === null || pending ? '' : formatRate(day.rate)}</span>
      {isToday && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-accent" aria-label={t.common.today} />}
    </Link>
  )
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`h-3 w-3 ${className}`} />
      {label}
    </li>
  )
}

function groupSets(sets: LoggedSet[]): LoggedSet[][] {
  const groups = new Map<number, LoggedSet[]>()
  for (const s of sets) {
    if (!groups.has(s.exerciseIndex)) groups.set(s.exerciseIndex, [])
    groups.get(s.exerciseIndex)!.push(s)
  }
  return [...groups.entries()].sort(([a], [b]) => a - b).map(([, g]) => g)
}

// 最重的一組（同重量取次數多的）；都沒填重量時顯示最多次數
function bestSet(sets: LoggedSet[]): string | null {
  const weighted = sets.filter((s) => s.weightKg !== null && s.weightKg > 0)
  if (weighted.length === 0) return `× ${Math.max(...sets.map((s) => s.reps))}`
  const best = weighted.reduce((a, b) => (b.weightKg! > a.weightKg! || (b.weightKg === a.weightKg && b.reps > a.reps) ? b : a))
  return `${Number(best.weightKg!.toFixed(2))} kg × ${best.reps}`
}
