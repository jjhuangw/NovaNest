import Image from 'next/image'
import Link from 'next/link'
import { connection } from 'next/server'
import { loadForUser } from '@/lib/auth/session'
import PageHeader from '@/components/page-header'
import { getI18n } from '@/lib/i18n/server'
import { todayKey } from '@/lib/training/dates'
import { getSportPrograms } from '@/lib/training/sport-program-store'
import { PROGRAM_SPORTS, sessionsPerWeekOf, sportDay, type ProgramSport } from '@/lib/training/sport-programs'

export const instant = false

// 首頁封面裡對應這兩種運動的照片（週二跑步、週六滑板）
const COVERS: Record<ProgramSport, string> = { running: '/images/covers/tue.jpg', skateboarding: '/images/covers/sat.jpg' }

// 專項課表的入口：每種運動一張卡片，顯示是否已有課表與今天的練習
export default async function SportProgramsPage() {
  await connection()
  const {
    data: [{ t }, programs],
  } = await loadForUser((userId) => Promise.all([getI18n(), getSportPrograms(userId)]))
  const tp = t.sportPlans
  const today = todayKey()

  return (
    <div>
      <PageHeader eyebrow={tp.eyebrow} title={tp.hubTitle} intro={tp.hubIntro} />
      <section className="mx-auto max-w-6xl px-6 py-8 sm:py-12">
        {!programs.available && <p className="mb-6 border-l-2 border-accent bg-stone px-3 py-2 text-sm">{tp.unavailable}</p>}
        <ul className="grid gap-6 md:grid-cols-2">
          {PROGRAM_SPORTS.map((sport) => {
            const program = programs.programs.get(sport)
            const plan = program?.plan ?? null
            const sessions = plan ? sportDay(plan, today).sessions : []
            const status = plan
              ? `${tp.planSummary(plan.weeks, sessionsPerWeekOf(plan))}・${sessions.length ? tp.todaySession(sessions[0].name, sessions[0].minutes) : tp.todayRest}`
              : program?.answers
                ? tp.noPlan
                : null
            return (
              <li key={sport}>
                <Link
                  href={`/training/sports/${sport}`}
                  aria-disabled={!programs.available}
                  className={`group flex h-full flex-col border border-line transition-colors hover:border-foreground ${programs.available ? '' : 'pointer-events-none opacity-60'}`}
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-stone">
                    <Image src={COVERS[sport]} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted">{tp.coaches[sport]}</p>
                    <h2 className="mt-1 text-xl font-bold">{plan?.title ?? tp.names[sport]}</h2>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{plan?.goal ?? tp.pitch[sport]}</p>
                    {status && <p className="mt-4 text-sm font-semibold">{status}</p>}
                    <span className="mt-5 text-xs font-semibold uppercase tracking-widest underline-offset-4 group-hover:underline">
                      {plan ? tp.open : program?.answers ? tp.continueSetup : tp.start} →
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
        <p className="mt-6 text-xs text-muted">{tp.sharedQuota}</p>
      </section>
    </div>
  )
}
