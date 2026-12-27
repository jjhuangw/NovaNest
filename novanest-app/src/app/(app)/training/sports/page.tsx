import Image from 'next/image'
import Link from 'next/link'
import { connection } from 'next/server'
import PageHeader from '@/components/page-header'
import { loadForUser } from '@/lib/auth/session'
import { getI18n } from '@/lib/i18n/server'
import { todayKey } from '@/lib/training/dates'
import { planText } from '@/lib/training/plan-copy'
import { getActivePlan } from '@/lib/training/plan-store'
import { getQuestionnaire } from '@/lib/training/questionnaire-store'
import { getSportPrograms } from '@/lib/training/sport-program-store'
import { isProgramSport, PROGRAM_SPORTS, sessionsPerWeekOf, sportDay, type ProgramSport } from '@/lib/training/sport-programs'
import { SPORTS } from '@/lib/training/sports'
import TrainingTabs from '../training-tabs'
import WeeklySports from './weekly-sports'

export const instant = false

const COVERS: Record<ProgramSport, string> = {
  running: '/images/covers/tue.jpg',
  skateboarding: '/images/covers/sat.jpg',
  yoga: '/images/covers/wed.jpg',
  meditation: '/images/meditation.jpg',
}

// 運動頁：我的運動（重訓、專項課表、排進每週課表的運動）、專屬教練、可以加進每週課表的運動
export default async function SportsPage() {
  await connection()
  const {
    data: [{ locale, t }, programs, active, questionnaire],
  } = await loadForUser((userId) => Promise.all([getI18n(), getSportPrograms(userId), getActivePlan(userId), getQuestionnaire(userId)]))
  const tp = t.sportPlans
  const today = todayKey()
  const text = planText(locale, active.plan, active.translation)

  const planOf = (s: ProgramSport) => programs.programs.get(s)?.plan ?? null
  const coached = PROGRAM_SPORTS.filter((s) => planOf(s))
  const available = PROGRAM_SPORTS.filter((s) => !planOf(s))

  // 有專屬教練課表的運動不會排進每週課表，所以不列在這裡
  const hasCoachPlan = (s: string) => isProgramSport(s) && planOf(s) !== null
  const selected = (questionnaire?.answers.sports ?? []).filter((s) => !hasCoachPlan(s))
  const planned = new Set(active.plan.days.flatMap((d) => d.exercises.map((e) => e.sport)))
  const pending = selected.filter((s) => !planned.has(s))
  // 有專屬教練的運動請到教練那裡；之前已經選進每週課表的仍列出，才能取消
  const options = SPORTS.filter((s) => !isProgramSport(s) || selected.includes(s))

  const mine: { key: string; href: string | null; name: string; detail: string }[] = [
    { key: 'strength', href: '/training', name: tp.strength, detail: tp.strengthToday(text.day(today).title) },
    ...coached.map((sport) => {
      const plan = planOf(sport)!
      const session = sportDay(plan, today).sessions[0]
      return {
        key: sport,
        href: `/training/sports/${sport}`,
        name: tp.names[sport],
        detail: `${tp.planSummary(plan.weeks, sessionsPerWeekOf(plan))}・${session ? tp.todaySession(session.name, session.minutes) : tp.todayRest}`,
      }
    }),
    ...selected.map((s) => ({ key: `weekly-${s}`, href: null, name: t.setup.sportItems[s], detail: planned.has(s) ? tp.inPlan : tp.notInPlan })),
  ]

  return (
    <div>
      <TrainingTabs current="sports" t={t} />
      <PageHeader eyebrow={tp.eyebrow} title={tp.hubTitle} intro={tp.hubIntro} />
      <div className="mx-auto max-w-6xl space-y-14 px-6 py-8 sm:py-12">
        <section aria-labelledby="mine-heading">
          <h2 id="mine-heading" className="text-xl font-bold">
            {tp.mine}
          </h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {mine.map((m) => {
              const row = (
                <>
                  <span className="min-w-0">
                    <span className="block font-semibold">{m.name}</span>
                    <span className="mt-0.5 block text-sm text-muted">{m.detail}</span>
                  </span>
                  {m.href && (
                    <span className="shrink-0 text-xs font-semibold uppercase tracking-widest underline-offset-4 group-hover:underline">{tp.open} →</span>
                  )}
                </>
              )
              return (
                <li key={m.key}>
                  {m.href ? (
                    <Link href={m.href} className="group flex items-center justify-between gap-4 py-4">
                      {row}
                    </Link>
                  ) : (
                    <div className="flex items-center justify-between gap-4 py-4">{row}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>

        {available.length > 0 && (
          <section aria-labelledby="coach-heading">
            <h2 id="coach-heading" className="text-xl font-bold">
              {tp.coachSection}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">{tp.coachSectionHint}</p>
            {!programs.available && <p className="mt-4 border-l-2 border-accent bg-stone px-3 py-2 text-sm">{tp.unavailable}</p>}
            <ul className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {available.map((sport) => (
                <li key={sport}>
                  <Link
                    href={`/training/sports/${sport}`}
                    aria-disabled={!programs.available}
                    className={`group flex h-full flex-col border border-line transition-colors hover:border-foreground ${programs.available ? '' : 'pointer-events-none opacity-60'}`}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-stone">
                      <Image
                        src={COVERS[sport]}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="text-lg font-bold">{tp.coaches[sport]}</h3>
                      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{tp.pitch[sport]}</p>
                      <span className="mt-5 text-xs font-semibold uppercase tracking-widest underline-offset-4 group-hover:underline">
                        {programs.programs.get(sport)?.answers ? tp.continueSetup : tp.start} →
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted">{tp.sharedQuota}</p>
          </section>
        )}

        <section aria-labelledby="weekly-heading">
          <h2 id="weekly-heading" className="text-xl font-bold">
            {tp.weeklySection}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">{tp.weeklySectionHint}</p>
          {pending.length > 0 && (
            <div className="mt-5 flex flex-col gap-3 border-l-2 border-accent bg-stone p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm">{tp.weeklyPending(pending.map((s) => t.setup.sportItems[s]).join(t.setup.listSeparator))}</p>
              <Link href={active.generated ? '/training#new-plan' : '/training/setup'} className="shrink-0 text-xs font-semibold uppercase tracking-widest underline underline-offset-4">
                {tp.weeklyPendingCta} →
              </Link>
            </div>
          )}
          <div className="mt-6">
            {questionnaire ? (
              <WeeklySports options={options} initial={selected} />
            ) : (
              <p className="bg-stone px-6 py-8 text-center text-sm">
                {tp.weeklyNeedsSetup}{' '}
                <Link href="/training/setup" className="font-semibold underline underline-offset-4">
                  {tp.weeklySetupCta} →
                </Link>
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
