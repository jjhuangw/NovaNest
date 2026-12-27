import { loadForUser } from '@/lib/auth/session'
import Image from 'next/image'
import Link from 'next/link'
import { connection } from 'next/server'
import { getActivePlan } from '@/lib/training/plan-store'
import { planText } from '@/lib/training/plan-copy'
import { getI18n } from '@/lib/i18n/server'
import type { Messages } from '@/lib/i18n/messages'
import { addDays, formatDate, todayISO, todayKey, weekStart } from '@/lib/training/dates'
import { computeCompletion, formatRate, type DayCompletion, type DayStatus } from '@/lib/training/completion'
import { getFirstLogDate, getLoggedDays } from '@/lib/training/logs'
import { countPhotos } from '@/lib/photos/photos'
import { dailyTotals } from '@/lib/nutrition/entries'
import { formatAmount, UNITS } from '@/lib/nutrition/nutrients'
import { bodyProfileFrom, dayTargets, progressFor, type NutrientProgress } from '@/lib/nutrition/targets'
import { getBodyData } from '@/lib/user/profile'
import { activeSportPlans, getSportPrograms, sportsLoggedOn } from '@/lib/training/sport-program-store'
import { getLatestReportPeriod } from '@/lib/training/report-store'
import { ReportNotice } from '../training/report/report-seen'
import { sportDay } from '@/lib/training/sport-programs'

export const instant = false

// 首頁以「今天」為主：封面直接告訴使用者今天要做什麼，下面是本週訓練、今天飲食與體態紀錄的摘要
export default async function DashboardPage() {
  // 「今天」必須依每次請求計算，不能在預先渲染時決定
  await connection()
  const todayDate = todayISO()
  const week = { from: weekStart(todayDate), to: addDays(weekStart(todayDate), 6) }
  // 所有查詢一次送出，並同時確認登入狀態
  const {
    session,
    data: [active, logged, firstLogDate, photoStats, foodTotals, body, { locale, t }, programs, sportsDone, reportPeriod],
  } = await loadForUser((userId) =>
    Promise.all([
      getActivePlan(userId),
      getLoggedDays(userId, week.from, week.to),
      getFirstLogDate(userId),
      countPhotos(userId),
      dailyTotals(userId, todayDate, todayDate),
      getBodyData(userId),
      getI18n(),
      getSportPrograms(userId),
      sportsLoggedOn(userId, todayDate),
      getLatestReportPeriod(userId, todayDate),
    ]),
  )
  const td = t.dashboard
  const { plan } = active
  const today = plan.days.find((d) => d.day === todayKey())!
  const text = planText(locale, plan, active.translation)
  const title = text.day(today.day).title

  const weekStats = computeCompletion(plan, week, firstLogDate ?? todayDate, todayDate, logged)
  const todayStats = weekStats.days.find((d) => d.date === todayDate)!
  const cta =
    today.exercises.length === 0
      ? { line: td.todayRest, label: td.viewPlan, href: '/training' }
      : todayStats.status === 'done'
        ? { line: td.todayDone(title), label: td.viewLog, href: '/training/log' }
        : {
            line: td.todayTraining(title, today.exercises.length),
            label: todayStats.status === 'partial' ? td.resume : td.start,
            href: '/training/log',
          }

  // 今天的專項練習（跑步、滑板各自的課表）
  const todaySports = activeSportPlans(programs).flatMap(({ sport, plan }) => {
    const session = sportDay(plan, today.day).sessions[0]
    return session ? [{ sport, session, done: sportsDone.has(sport) }] : []
  })

  const food = foodTotals.get(todayDate)
  const foodTargets = dayTargets(plan, today.day, bodyProfileFrom(body, plan, todayDate))
  const foodProgress = food ? progressFor(food, foodTargets).filter((p) => p.key === 'kcal' || p.key === 'proteinG') : null

  return (
    <div>
      <section className="relative h-[46vh] max-h-[540px] min-h-[320px] w-full overflow-hidden bg-foreground">
        {/* 封面依星期輪換，每天一種運動 */}
        <Image src={`/images/covers/${today.day}.jpg`} alt={td.heroAlts[today.day]} fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />
        <div className="absolute inset-0 mx-auto flex max-w-6xl flex-col justify-end px-6 pb-8 text-white sm:pb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/80">{td.dateLine(formatDate(todayDate), t.days[today.day])}</p>
          <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-5xl">{td.welcome(session.username)}</h1>
          <p className="mt-2 max-w-md text-base text-white/90">{cta.line}</p>
          <Link
            href={cta.href}
            className="mt-5 inline-flex w-fit items-center bg-white px-6 py-3 text-xs font-semibold uppercase tracking-widest text-black transition-opacity hover:opacity-90"
          >
            {cta.label} →
          </Link>
        </div>
      </section>

      {/* 每兩週一份訓練報告，還沒看過最新一期時通知 */}
      {reportPeriod && (
        <ReportNotice
          userId={session.userId}
          from={reportPeriod.from}
          title={t.report.notice(`${formatDate(reportPeriod.from)} – ${formatDate(reportPeriod.to)}`)}
          cta={t.report.noticeCta}
        />
      )}

      {todaySports.length > 0 && (
        <section aria-label={t.sportPlans.dashboardToday} className="border-b border-line">
          <ul className="mx-auto flex max-w-6xl flex-col divide-y divide-line px-6 sm:flex-row sm:divide-x sm:divide-y-0">
            {todaySports.map(({ sport, session, done }) => (
              <li key={sport} className="flex-1 sm:px-6 sm:first:pl-0">
                <Link href={`/training/sports/${sport}`} className="group flex items-center justify-between gap-4 py-4">
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold uppercase tracking-widest text-muted">
                      {t.sportPlans.dashboardToday}・{t.sportPlans.names[sport]}
                    </span>
                    <span className="mt-1 block truncate font-semibold">
                      {session.name}
                      <span className="font-normal text-muted">・{t.sportPlans.sessionMeta(session.minutes, session.distanceKm ? String(session.distanceKm) : null)}</span>
                    </span>
                  </span>
                  <span className={`shrink-0 text-xs font-semibold uppercase tracking-widest ${done ? 'text-muted' : 'group-hover:underline underline-offset-4'}`}>
                    {done ? `✓ ${t.sportPlans.dashboardDone}` : `${t.sportPlans.dashboardLog} →`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label={td.overview} className="mx-auto grid max-w-6xl gap-4 px-6 py-8 sm:grid-cols-3 sm:py-12">
        <Card href="/training/log" title={td.weekTitle} cta={td.weekCta}>
          <ol className="grid grid-cols-7 gap-1 text-center">
            {weekStats.days.map((d) => (
              <WeekDay key={d.date} day={d} isToday={d.date === todayDate} t={t} />
            ))}
          </ol>
          <p className="mt-4 text-sm">
            <span className="font-bold tabular-nums">{td.weekRate(formatRate(weekStats.rate))}</span>
            <span className="text-muted">・{td.weekDays(weekStats.trainedDays, weekStats.trainingDays)}</span>
          </p>
        </Card>

        <Card href="/nutrition" title={td.nutritionTitle} cta={td.nutritionCta}>
          {foodProgress ? (
            <ul className="space-y-4">
              {foodProgress.map((p) => (
                <Meter key={p.key} progress={p} t={t} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{td.nutritionEmpty(formatAmount(foodTargets.kcal, 'kcal'), String(foodTargets.proteinG))}</p>
          )}
        </Card>

        <Card href="/progress" title={td.photosTitle} cta={photoStats.count > 0 ? td.photosCta : td.photosCtaFirst}>
          <p className="text-sm text-muted">
            {photoStats.latest ? td.photosSubtitle(photoStats.count, formatDate(photoStats.latest)) : td.photosEmpty}
          </p>
        </Card>
      </section>
    </div>
  )
}

function Card({ href, title, cta, children }: { href: string; title: string; cta: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group flex flex-col border border-line p-5 transition-colors hover:border-foreground">
      <h2 className="text-xs font-semibold uppercase tracking-widest">{title}</h2>
      <div className="mt-4 flex-1">{children}</div>
      <span className="mt-5 text-xs font-semibold uppercase tracking-widest underline-offset-4 group-hover:underline">{cta} →</span>
    </Link>
  )
}

const dayStyles: Record<DayStatus, string> = {
  done: 'bg-foreground text-background',
  partial: 'bg-stone',
  missed: 'border border-accent text-accent',
  rest: 'border border-line text-muted',
  untracked: 'border border-line text-muted/60',
  future: 'border border-line text-muted/60',
}

function WeekDay({ day, isToday, t }: { day: DayCompletion; isToday: boolean; t: Messages }) {
  // 今天還沒記錄時不算「未訓練」，一天還沒結束
  const pending = isToday && day.status === 'missed'
  const mark = day.status === 'rest' ? t.log.restShort : day.rate === null || pending ? '' : formatRate(day.rate)
  return (
    <li className={`relative flex aspect-[3/4] flex-col items-center justify-center ${pending ? 'border border-foreground' : dayStyles[day.status]}`}>
      <span className="text-xs font-semibold">{t.daysShort[day.dayKey]}</span>
      <span className="text-[9px] leading-tight tabular-nums">{mark}</span>
      {isToday && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-accent" aria-label={t.common.today} />}
    </li>
  )
}

const meterColor: Record<NutrientProgress['status'], string> = {
  met: 'bg-foreground',
  under: 'bg-foreground/40',
  over: 'bg-accent',
  empty: 'bg-transparent',
}

function Meter({ progress: p, t }: { progress: NutrientProgress; t: Messages }) {
  const unit = UNITS[p.key]
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{t.nutrition.nutrients[p.key]}</span>
        <span className="tabular-nums">
          <span className={`font-bold ${p.status === 'over' ? 'text-accent' : ''}`}>{p.value === null ? '—' : formatAmount(p.value, p.key)}</span>
          <span className="text-muted">
            {' '}
            / {formatAmount(p.target, p.key)} {unit}
          </span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 bg-stone" aria-hidden>
        <div className={`h-full ${meterColor[p.status]}`} style={{ width: `${Math.min(p.ratio, 1) * 100}%` }} />
      </div>
    </li>
  )
}
