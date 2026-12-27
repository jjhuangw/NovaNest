import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { allowanceStatus, getAiLimits, getUsageTimes } from '@/lib/ai/limits'
import { loadForUser } from '@/lib/auth/session'
import { findInterval } from '@/lib/training/interval'
import IntervalButton from '../../interval-timer'
import { SavedToast } from '@/components/form-feedback'
import PageHeader, { HeaderStat, HeaderStats } from '@/components/page-header'
import { getI18n } from '@/lib/i18n/server'
import type { Messages } from '@/lib/i18n/messages'
import { addDays, formatDate, formatDateTime, isoDateOf, todayISO, todayKey } from '@/lib/training/dates'
import { DAY_KEYS, isDayKey } from '@/lib/training/plan'
import { SPORT_REVISION_NOTE_MAX } from '@/lib/training/sport-generate'
import { getSportLogs, getSportPrograms, type SportLog } from '@/lib/training/sport-program-store'
import {
  DEFAULT_SPORT_ANSWERS,
  formatPace,
  isProgramSport,
  sessionsPerWeekOf,
  sportDay,
  sportSessionCalories,
  type ProgramSport,
  type SportPlan,
  type SportAnswers,
  type SportSession,
} from '@/lib/training/sport-programs'
import { getBodyData } from '@/lib/user/profile'
import { deleteSportLogAction, removeSportProgramAction } from './actions'
import ConfirmSubmit from './confirm-submit'
import { GenerateSportPlan, RegenerateSportPlan } from './generate-forms'
import SportLogForm from './log-form'
import MeditationButton from './meditation-timer'
import ProgramForm from './program-form'

export const instant = false
// 產生課表在這個頁面執行，約需 1–2 分鐘
export const maxDuration = 300

const intensityStyle: Record<SportSession['intensity'], string> = {
  easy: 'border-line text-muted',
  moderate: 'border-foreground/40',
  hard: 'border-accent text-accent',
  long: 'border-foreground bg-foreground text-background',
  skill: 'border-foreground/40',
}

export default async function SportProgramPage(props: PageProps<'/training/sports/[sport]'>) {
  const { sport } = await props.params
  if (!isProgramSport(sport)) notFound()
  const { day, edit, generated } = await props.searchParams
  await connection()
  const today = todayISO()
  const todayDay = todayKey()
  const selected = isDayKey(day) ? day : todayDay

  const {
    session,
    data: [{ t, locale }, programs, logs, body, limits, planUses],
  } = await loadForUser((userId) =>
    Promise.all([getI18n(), getSportPrograms(userId), getSportLogs(userId, sport, addDays(today, -27)), getBodyData(userId), getAiLimits(), getUsageTimes(userId, 'plan')]),
  )
  const tp = t.sportPlans
  const name = tp.names[sport]
  const program = programs.programs.get(sport)

  if (!programs.available) {
    return (
      <div>
        <PageHeader eyebrow={tp.eyebrow} title={tp.coaches[sport]} />
        <p className="mx-auto max-w-6xl px-6 py-10 text-sm text-muted">{tp.unavailable}</p>
      </div>
    )
  }

  // 問卷：還沒填過，或要修改答案
  if (!program?.answers || edit === '1') {
    return (
      <div>
        <PageHeader eyebrow={tp.coaches[sport]} title={tp.formTitle(name)} intro={sport === 'meditation' ? tp.meditationIntro : tp.formIntro} />
        <section className="mx-auto max-w-3xl px-6 py-8 sm:py-12">
          <ProgramForm initial={program?.answers ?? DEFAULT_SPORT_ANSWERS[sport]} cancelHref={program?.answers ? `/training/sports/${sport}` : '/training/sports'} />
        </section>
      </div>
    )
  }

  const plan = program.plan
  if (!plan) {
    return (
      <div>
        <PageHeader eyebrow={tp.coaches[sport]} title={name} intro={tp.pitch[sport]} />
        <section className="mx-auto max-w-3xl space-y-4 px-6 py-8 sm:py-12">
          <GenerateSportPlan sport={sport} initialError={null} />
          <Link href={`/training/sports/${sport}?edit=1`} className="inline-block text-sm font-semibold underline underline-offset-4">
            {tp.editAnswers}
          </Link>
        </section>
      </div>
    )
  }

  const current = sportDay(plan, selected)
  const todaySessions = sportDay(plan, todayDay).sessions
  const todayLog = logs.find((l) => l.date === today) ?? null
  const status = allowanceStatus(limits, session, 'plan', planUses)
  const blocked =
    !status.unlimited && status.remaining === 0
      ? `${t.training.regenerate.usedUp(status.limit, status.period, status.nextAt ? formatDateTime(status.nextAt) : null)}${session.plan === 'free' ? t.aiLimit.upgrade : ''}`
      : null
  const quota = status.unlimited ? t.training.regenerate.unlimited : t.training.regenerate.remaining(status.remaining, status.limit, t.plans.periods[status.period])

  return (
    <div>
      {typeof generated === 'string' && <SavedToast key={generated} savedAt={generated} message={tp.generatedToast} />}
      <PageHeader eyebrow={tp.coaches[sport]} title={plan.title} intro={plan.goal}>
        <HeaderStats>
          <HeaderStat label={tp.weeks} value={<span className="text-base sm:text-xl">{tp.weeksValue(plan.weeks)}</span>} />
          <HeaderStat label={tp.perWeek} value={<span className="text-base sm:text-xl">{tp.perWeekValue(sessionsPerWeekOf(plan))}</span>} />
          <HeaderStat
            label={tp.goalStat}
            value={
              <span className="text-base sm:text-xl">
                {goalLabel(program.answers, t)}
              </span>
            }
          />
        </HeaderStats>
        <p className="mt-4 text-xs text-muted">
          {program.planCreatedAt && tp.generatedOn(formatDate(isoDateOf(program.planCreatedAt)))}
          {' · '}
          <Link href="/training/sports" className="font-semibold text-foreground underline underline-offset-4">
            {tp.hubTitle}
          </Link>
          {' · '}
          <a href="#new-sport-plan" className="font-semibold text-foreground underline underline-offset-4">
            {tp.regenTitle}
          </a>
        </p>
        {program.planLocale && program.planLocale !== locale && <p className="mt-2 text-xs text-muted">{tp.otherLanguage}</p>}
        {!plan.days.some((d) => d.sessions.some((x) => x.keyPoints?.length)) && (
          <p className="mt-2 text-xs text-muted">
            {tp.noKeyPoints}{' '}
            <a href="#new-sport-plan" className="font-semibold text-foreground underline underline-offset-4">
              {tp.regenTitle}
            </a>
          </p>
        )}
      </PageHeader>

      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-8 sm:py-12 lg:grid-cols-[2fr_1fr] lg:gap-12">
        {/* 手機上先看到今天的紀錄表單；桌面版放在右欄 */}
        <div className="lg:col-start-2 lg:row-start-1">
          <SportLogForm
            key={`${sport}-${today}`}
            sport={sport}
            date={today}
            sessionName={todaySessions[0]?.name ?? null}
            plannedMinutes={todaySessions.reduce((sum, s) => sum + s.minutes, 0) || null}
            existing={todayLog}
            weightKg={body.weightKg}
          />
          {todayLog && (
            <form action={deleteSportLogAction} className="mt-2 text-right">
              <input type="hidden" name="sport" value={sport} />
              <input type="hidden" name="date" value={today} />
              <button type="submit" className="text-xs text-muted underline underline-offset-4 hover:text-foreground">
                {tp.logDelete}
              </button>
            </form>
          )}
          <RecentLogs logs={logs} sport={sport} weightKg={body.weightKg} t={t} />
        </div>

        <div className="lg:col-start-1 lg:row-start-1">
          <nav aria-label={tp.chooseDay}>
            <ol className="grid grid-cols-7 border-b border-line">
              {DAY_KEYS.map((key) => {
                const d = sportDay(plan, key)
                const active = key === selected
                return (
                  <li key={key}>
                    <Link
                      href={`/training/sports/${sport}?day=${key}`}
                      scroll={false}
                      aria-current={active ? 'page' : undefined}
                      className={`-mb-px block border-b-2 px-1 pb-3 pt-1 text-center transition-colors ${active ? 'border-foreground' : 'border-transparent text-muted hover:text-foreground'}`}
                    >
                      <span className="flex items-center justify-center gap-1 text-sm font-bold">
                        {t.days[key]}
                        {key === todayDay && <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-label={t.common.today} />}
                      </span>
                      <span className={`mx-auto mt-1.5 block h-1 w-6 ${d.sessions.length ? 'bg-foreground' : 'bg-line'}`} aria-hidden />
                    </Link>
                  </li>
                )
              })}
            </ol>
          </nav>

          <h2 className="mt-8 text-2xl font-bold">
            {t.days[current.day]}・{current.title}
          </h2>
          {current.sessions.length === 0 ? (
            <p className="mt-6 bg-stone px-6 py-10 text-center text-muted">{tp.restDay}</p>
          ) : (
            <ol className="mt-6 space-y-4">
              {current.sessions.map((s) => {
                // 瑜珈與冥想的時間不是快慢間歇
                const interval = sport === 'yoga' || sport === 'meditation' ? null : findInterval([...s.details, s.name])
                return (
                <li key={s.name} className="border border-line p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="font-bold">{s.name}</h3>
                    {sport === 'meditation' ? (
                      <MeditationButton label={s.name} minutes={s.minutes} />
                    ) : (
                      <span className={`border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${intensityStyle[s.intensity]}`}>{tp.intensities[s.intensity]}</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm tabular-nums text-muted">{tp.sessionMeta(s.minutes, s.distanceKm ? String(s.distanceKm) : null)}</p>
                  <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed marker:text-muted">
                    {s.details.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ol>
                  {/* 課表寫了快慢秒數，或屬於高強度的跑步時提供間歇計時 */}
                  {(interval || (sport === 'running' && s.intensity === 'hard')) && (
                    <div className="mt-4">
                      <IntervalButton label={s.name} interval={interval} />
                    </div>
                  )}
                  {Boolean(s.keyPoints?.length || s.mistakes?.length) && (
                    <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                      {s.keyPoints && s.keyPoints.length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-widest">{tp.keyPoints}</h4>
                          <ul className="mt-2 space-y-1.5 text-sm leading-relaxed">
                            {s.keyPoints.map((k) => (
                              <li key={k} className="flex gap-2">
                                <span aria-hidden className="text-accent">●</span>
                                <span>{k}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {s.mistakes && s.mistakes.length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-widest">{tp.mistakes}</h4>
                          <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-muted">
                            {s.mistakes.map((m) => (
                              <li key={m}>・{m}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </li>
                )
              })}
            </ol>
          )}
          {current.notes.length > 0 && (
            <ul className="mt-6 space-y-2 border-l-2 border-accent pl-5 text-sm leading-relaxed">
              {current.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <PlanDetails plan={plan} t={t} />

      <section id="new-sport-plan" aria-labelledby="new-sport-plan-heading" className="scroll-mt-16 border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 lg:grid-cols-2">
          <div>
            <h2 id="new-sport-plan-heading" className="text-2xl font-bold">
              {tp.regenTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">{tp.regenDesc}</p>
            <p className="mt-3 text-xs text-muted">{tp.sharedQuota}</p>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
              <Link href={`/training/sports/${sport}?edit=1`} className="text-sm font-semibold underline underline-offset-4">
                {tp.editAnswers}
              </Link>
              <RemoveButton sport={sport} label={tp.remove} confirm={tp.removeConfirm} />
            </div>
          </div>
          <RegenerateSportPlan sport={sport} noteMax={SPORT_REVISION_NOTE_MAX} quota={quota} blocked={blocked} />
        </div>
      </section>
    </div>
  )
}

function goalLabel(answers: SportAnswers, t: Messages): string {
  const tp = t.sportPlans
  if (answers.sport === 'running') return tp.runGoals[answers.goal].label
  if (answers.sport === 'yoga') return tp.yogaGoals[answers.goal].label
  if (answers.sport === 'meditation') return tp.meditationGoals[answers.goal].label
  return tp.skateGoals[answers.goal].label
}

function PlanDetails({ plan, t }: { plan: SportPlan; t: Messages }) {
  const tp = t.sportPlans
  return (
    <section className="border-t border-line">
      <div className="mx-auto max-w-6xl space-y-12 px-6 py-12">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="border border-line p-6">
            <h2 className="text-xs font-semibold uppercase tracking-widest">{tp.coachSays}</h2>
            <p className="mt-3 text-sm leading-relaxed">{plan.summary}</p>
          </div>
          {plan.safetyNotes.length > 0 && (
            <div className="border-l-2 border-accent bg-stone p-6">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-accent">{tp.safety}</h2>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed">
                {plan.safetyNotes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div>
          <h2 className="text-2xl font-bold">{tp.phases}</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plan.phases.map((p, i) => (
              <li key={p.name} className={`p-5 ${i === 0 ? 'border-2 border-foreground' : 'border border-line'}`}>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted">{p.weeks}</p>
                <h3 className="mt-1 font-bold">{p.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{p.focus}</p>
              </li>
            ))}
          </ol>
        </div>

        {plan.guidelines.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold">{tp.guidelines}</h2>
            <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {plan.guidelines.map((g) => (
                <div key={g.title}>
                  <h3 className="text-xs font-semibold uppercase tracking-widest">{g.title}</h3>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted marker:text-line">
                    {g.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        {plan.milestones.length > 0 && (
          <div className="bg-stone p-6">
            <h3 className="text-xs font-semibold uppercase tracking-widest">{tp.milestones}</h3>
            <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
              {plan.milestones.map((m) => (
                <li key={m}>・{m}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

function RecentLogs({ logs, sport, weightKg, t }: { logs: SportLog[]; sport: ProgramSport; weightKg: number | null; t: Messages }) {
  const tp = t.sportPlans
  const minutes = logs.reduce((sum, l) => sum + l.minutes, 0)
  const km = logs.reduce((sum, l) => sum + (l.distanceKm ?? 0), 0)
  return (
    <div className="mt-8">
      <h2 className="text-xs font-semibold uppercase tracking-widest">{tp.recent}</h2>
      {logs.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{tp.recentEmpty}</p>
      ) : (
        <>
          <p className="mt-2 text-xs text-muted">
            {tp.recentTotal(logs.length, minutes)}
            {sport === 'running' && km > 0 ? tp.recentKm(String(Math.round(km * 10) / 10)) : ''}
          </p>
          <ul className="mt-3 divide-y divide-line border-y border-line text-sm">
            {logs.slice(0, 8).map((l) => {
              const kcal = sportSessionCalories({ sport, minutes: l.minutes, distanceKm: l.distanceKm, effort: l.effort, weightKg })
              return (
                <li key={l.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold">{formatDate(l.date)}</span>
                    <span className="tabular-nums">{tp.sessionMeta(l.minutes, l.distanceKm ? String(l.distanceKm) : null)}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {[
                      l.sessionName,
                      l.distanceKm ? tp.pace(formatPace(l.minutes, l.distanceKm)) : null,
                      l.effort ? (sport === 'meditation' ? tp.focusLevels : tp.efforts)[l.effort - 1] : null,
                      kcal !== null ? tp.kcal(kcal) : null,
                    ]
                      .filter(Boolean)
                      .join('・')}
                  </p>
                  {l.notes && <p className="mt-1 text-xs">{l.notes}</p>}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

function RemoveButton({ sport, label, confirm }: { sport: ProgramSport; label: string; confirm: string }) {
  return (
    <form action={removeSportProgramAction}>
      <input type="hidden" name="sport" value={sport} />
      <ConfirmSubmit label={label} confirm={confirm} />
    </form>
  )
}

