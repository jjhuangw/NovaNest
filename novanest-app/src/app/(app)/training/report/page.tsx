import Link from 'next/link'
import { connection } from 'next/server'
import PageHeader from '@/components/page-header'
import { loadForUser } from '@/lib/auth/session'
import type { Messages } from '@/lib/i18n/messages'
import { getI18n } from '@/lib/i18n/server'
import { formatRate } from '@/lib/training/completion'
import { formatDate, todayISO } from '@/lib/training/dates'
import { formatSets } from '@/lib/training/muscles'
import { planText } from '@/lib/training/plan-copy'
import { getActivePlan } from '@/lib/training/plan-store'
import type { LiftReport, MuscleReport, TrainingReport } from '@/lib/training/report'
import { reportPlanNote } from '@/lib/training/report-note'
import { getTrainingReport, type ReportPage } from '@/lib/training/report-store'
import { MarkReportSeen } from './report-seen'

export const instant = false

const PERIOD_CHIPS = 6
const number = (n: number) => Math.round(n).toLocaleString('en-US')

export default async function TrainingReportPage(props: PageProps<'/training/report'>) {
  const { from } = await props.searchParams
  // 「今天」必須依每次請求計算，不能在預先渲染時決定
  await connection()
  const today = todayISO()
  const {
    session,
    data: [{ periods, nextReadyOn, page }, active, { locale, t }],
  } = await loadForUser((userId) =>
    Promise.all([getTrainingReport(userId, today, typeof from === 'string' ? from : undefined), getActivePlan(userId), getI18n()]),
  )
  const tr = t.report
  const text = planText(locale, active.plan, active.translation)
  const range = (p: { from: string; to: string }) => `${formatDate(p.from)} – ${formatDate(p.to)}`

  return (
    <div>
      <PageHeader eyebrow="Training report" title={tr.title} intro={page ? tr.period(range(page.report)) : tr.intro}>
        {nextReadyOn && <p className="mt-3 text-xs text-muted">{tr.next(formatDate(nextReadyOn))}</p>}
        <Link href="/training/log" className="mt-4 inline-block text-sm font-semibold underline-offset-4 hover:underline">
          ← {t.trends.backToLog}
        </Link>
      </PageHeader>

      <div className="mx-auto max-w-6xl px-6 py-8 sm:py-10">
        {periods.length > 1 && (
          <nav aria-label={tr.choosePeriod} className="mb-8 flex flex-wrap gap-2">
            {periods.slice(0, PERIOD_CHIPS).map((p) => {
              const on = p.from === page?.report.from
              return (
                <Link
                  key={p.from}
                  href={`/training/report?from=${p.from}`}
                  aria-current={on ? 'page' : undefined}
                  className={`border px-3 py-1.5 text-sm tabular-nums ${on ? 'border-foreground bg-foreground text-background' : 'border-line hover:border-foreground'}`}
                >
                  {range(p)}
                </Link>
              )
            })}
          </nav>
        )}

        {page ? (
          <>
            {page.isLatest && <MarkReportSeen userId={session.userId} from={page.report.from} />}
            <div className="grid gap-12">
              <VerdictSection page={page} t={t} />
              <Overview page={page} t={t} />
              <MuscleSection page={page} t={t} />
              <LiftSection report={page.report} displayName={text.exercise} t={t} />
              <Method page={page} t={t} />
            </div>
          </>
        ) : (
          <p className="bg-stone px-6 py-10 text-center text-muted">{nextReadyOn ? tr.notYet(formatDate(nextReadyOn)) : tr.noLogs}</p>
        )}
      </div>
    </div>
  )
}

function VerdictSection({ page, t }: { page: ReportPage; t: Messages }) {
  const { report } = page
  const tr = t.report
  const { stats, muscles, lifts, verdict } = report
  const names = (list: MuscleReport[]) => list.map((m) => t.muscles[m.muscle]).join(t.setup.listSeparator)
  const by = (cause: MuscleReport['cause']) => muscles.filter((m) => m.cause === cause)
  const count = (trend: LiftReport['trend']) => lifts.filter((l) => l.trend === trend).length

  // 判斷依據：只列數字與事實，結論由上方的規則得出
  const facts: string[] = []
  if (stats.rate !== null) facts.push(tr.facts.completion(stats.trainedDays, stats.trainingDays, formatRate(stats.rate)))
  if (verdict !== 'insufficient') {
    const ok = muscles.filter((m) => m.status === 'ok')
    const high = muscles.filter((m) => m.status === 'high')
    if (ok.length) facts.push(tr.facts.inRange(names(ok)))
    if (by('plan').length) facts.push(tr.facts.planLow(names(by('plan'))))
    if (by('missed').length) facts.push(tr.facts.missed(names(by('missed'))))
    if (by('unplanned').length) facts.push(tr.facts.unplanned(names(by('unplanned'))))
    if (high.length) facts.push(tr.facts.high(names(high)))
    if (lifts.length) facts.push(tr.facts.lifts(count('up'), count('flat'), count('down')))
  }

  const note = reportPlanNote(report, t)
  // 只有最新一期、而且之後沒有換過課表時，建議才適用於目前的課表
  const carryNote = note !== null && page.isLatest && !page.planChangedOn
  return (
    <section aria-labelledby="verdict-heading" className="border-l-4 border-foreground bg-stone p-5 sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">{tr.verdictLabel}</p>
      <h2 id="verdict-heading" className="mt-2 text-2xl font-bold sm:text-3xl">
        {tr.verdicts[verdict].title}
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed sm:text-base">{tr.verdicts[verdict].desc}</p>

      {note && (
        <div className="mt-5 max-w-3xl">
          <h3 className="text-sm font-bold">{tr.suggestion}</h3>
          <p className="mt-1 text-sm leading-relaxed">{note}</p>
        </div>
      )}

      <h3 className="mt-6 text-sm font-bold">{tr.basis}</h3>
      <ul className="mt-2 max-w-3xl list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-muted">
        {facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>

      {page.planChangedOn && <p className="mt-6 text-sm text-muted">{tr.planChanged(formatDate(page.planChangedOn))}</p>}

      {/* 有建議時帶著建議產生新課表；其他結論也能自己調整，但用次要樣式，不鼓勵沒必要的更換 */}
      <div className="mt-6">
        <Link
          href={!page.generated ? '/training/setup' : carryNote ? '/training?from=report#new-plan' : '/training#new-plan'}
          className={`inline-block border border-foreground px-6 py-3 text-xs font-semibold uppercase tracking-widest transition-opacity hover:opacity-85 ${
            carryNote ? 'bg-foreground text-background' : ''
          }`}
        >
          {!page.generated ? tr.setupCta : carryNote ? tr.adjustCta : tr.manualCta} →
        </Link>
        {page.generated && <p className="mt-2 text-xs text-muted">{carryNote ? tr.adjustHint : tr.manualHint}</p>}
      </div>
    </section>
  )
}

function Overview({ page, t }: { page: ReportPage; t: Messages }) {
  const { stats, previous } = page.report
  const tr = t.report
  const diff = (now: number, before: number | undefined, unit = '') => {
    if (before === undefined) return null
    const d = Math.round(now) - Math.round(before)
    return d === 0 ? tr.same : tr.versus(`${d > 0 ? '+' : '−'}${number(Math.abs(d))}${unit}`)
  }
  const tiles: { label: string; value: string; delta: string | null }[] = [
    { label: tr.stats.days, value: `${stats.trainedDays} / ${stats.trainingDays}`, delta: diff(stats.trainedDays, previous?.trainedDays) },
    {
      label: tr.stats.rate,
      value: formatRate(stats.rate),
      delta: stats.rate === null || previous?.rate == null ? null : diff(stats.rate * 100, previous.rate * 100, tr.points),
    },
    { label: tr.stats.volume, value: `${number(stats.volumeKg)} kg`, delta: diff(stats.volumeKg, previous?.volumeKg, ' kg') },
    { label: tr.stats.minutes, value: tr.minutes(number(stats.minutes)), delta: diff(stats.minutes, previous?.minutes) },
    { label: tr.stats.kcal, value: `${number(stats.kcal)} kcal`, delta: diff(stats.kcal, previous?.kcal) },
  ]
  return (
    <section aria-labelledby="overview-heading">
      <h2 id="overview-heading" className="text-xl font-bold">
        {tr.overview}
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-5">
        {tiles.map((s) => (
          <div key={s.label} className="bg-background p-4 last:col-span-2 sm:last:col-span-1">
            <dt className="text-xs text-muted">{s.label}</dt>
            <dd className="mt-1">
              <span className="text-xl font-bold">{s.value}</span>
              {s.delta && <span className="mt-0.5 block text-xs text-muted">{s.delta}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {page.sports.length > 0 && (
        <p className="mt-3 text-sm">
          {page.sports.map((s) => tr.sport(t.sportPlans.names[s.sport], s.sessions, number(s.minutes))).join(t.setup.listSeparator)}
        </p>
      )}
      <p className="mt-3 text-sm text-muted">
        {tr.total(page.total.since.replaceAll('-', '/'), number(page.total.days), number(page.total.sets), number(page.total.volumeKg))}
      </p>
    </section>
  )
}

const STATUS_ICON: Record<MuscleReport['status'], string> = { ok: '✓', low: '↓', high: '↑' }

// 每個肌群一列：長條是每週平均完成組數，灰底是參考範圍；數字與狀態文字都直接寫出來，不只靠顏色
function MuscleSection({ page, t }: { page: ReportPage; t: Messages }) {
  const { muscles } = page.report
  const tr = t.report
  const max = Math.max(...muscles.flatMap((m) => [m.completed, m.range[1]])) * 1.05
  const pct = (n: number) => `${(n / max) * 100}%`
  return (
    <section aria-labelledby="muscles-heading">
      <h2 id="muscles-heading" className="text-xl font-bold">
        {tr.muscles}
      </h2>
      <p className="mt-1 text-sm text-muted">{tr.musclesHint}</p>
      <ul aria-hidden className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-r" style={{ background: 'var(--chart-1)' }} />
          {tr.legendDone}
        </li>
        <li className="flex items-center gap-2">
          <span className="h-4 w-5 bg-track" />
          {tr.legendRange}
        </li>
      </ul>
      <table className="mt-4 w-full text-sm">
        <caption className="sr-only">{tr.muscles}</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th scope="col" className="py-2 pr-2 font-normal">{t.muscleMap.colMuscle}</th>
            <th scope="col" className="w-full py-2 pr-3 font-normal">{tr.colDone}</th>
            <th scope="col" className="hidden whitespace-nowrap py-2 pr-4 text-right font-normal sm:table-cell">{tr.colPlanned}</th>
            <th scope="col" className="hidden whitespace-nowrap py-2 pr-4 text-right font-normal sm:table-cell">{tr.colPrevious}</th>
            <th scope="col" className="hidden whitespace-nowrap py-2 pr-4 text-right font-normal sm:table-cell">{tr.colRange}</th>
            <th scope="col" className="whitespace-nowrap py-2 font-normal">{t.muscleMap.colStatus}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {muscles.map((m) => (
            <tr key={m.muscle}>
              <th scope="row" className="min-w-16 py-3 pr-2 text-left font-semibold leading-tight">
                {t.muscles[m.muscle]}
                <span className="mt-0.5 block text-xs font-normal tabular-nums text-muted sm:hidden">
                  <span className="sr-only">{tr.colRange} </span>
                  {m.range[0]}–{m.range[1]}
                </span>
              </th>
              <td className="py-3 pr-3">
                <div className="flex items-center gap-2">
                  <div aria-hidden className="relative h-5 min-w-0 flex-1">
                    <div className="absolute inset-y-0 bg-track" style={{ left: pct(m.range[0]), width: pct(m.range[1] - m.range[0]) }} />
                    <div className="absolute inset-y-[5px] left-0 rounded-r" style={{ width: pct(m.completed), background: 'var(--chart-1)' }} />
                  </div>
                  <span className="w-8 shrink-0 text-right font-semibold tabular-nums">{formatSets(round(m.completed))}</span>
                </div>
              </td>
              <td className="hidden py-3 pr-4 text-right tabular-nums sm:table-cell">{formatSets(round(m.planned))}</td>
              <td className="hidden py-3 pr-4 text-right tabular-nums text-muted sm:table-cell">{m.previous === null ? '—' : formatSets(round(m.previous))}</td>
              <td className="hidden whitespace-nowrap py-3 pr-4 text-right tabular-nums text-muted sm:table-cell">
                {m.range[0]}–{m.range[1]}
              </td>
              <td className="whitespace-nowrap py-3 text-xs">
                <span aria-hidden className="mr-1">{STATUS_ICON[m.status]}</span>
                {m.cause ? tr.causes[m.cause] : tr.status[m.status]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

const round = (n: number) => Math.round(n * 10) / 10

const TREND_ICON: Record<LiftReport['trend'], string> = { up: '↑', flat: '→', down: '↓' }

function LiftSection({ report, displayName, t }: { report: TrainingReport; displayName: (name: string) => string; t: Messages }) {
  const tr = t.report
  // 有變化的先列出來，持平的收合
  const changed = report.lifts.filter((l) => l.trend !== 'flat')
  const flat = report.lifts.filter((l) => l.trend === 'flat')
  const list = (lifts: LiftReport[]) => (
    <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
      {lifts.map((l) => (
        <li key={l.name} className="flex items-baseline justify-between gap-3 py-2.5">
          <span className="min-w-0 font-semibold">{displayName(l.name)}</span>
          <span className="flex shrink-0 items-baseline gap-3 whitespace-nowrap tabular-nums">
            <span className="text-muted">
              {round(l.before)} → {round(l.after)} kg
            </span>
            <span className="min-w-24 text-right sm:min-w-32">
              <span aria-hidden>{TREND_ICON[l.trend]}</span> {tr.trend[l.trend]} {l.change > 0 ? '+' : l.change < 0 ? '−' : ''}
              {Math.abs(round(l.change * 100))}%
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
  return (
    <section aria-labelledby="lifts-heading">
      <h2 id="lifts-heading" className="text-xl font-bold">
        {tr.lifts}
      </h2>
      <p className="mt-1 text-sm text-muted">{tr.liftsHint}</p>
      {report.lifts.length === 0 ? (
        <p className="mt-4 bg-stone px-6 py-8 text-center text-sm text-muted">{report.previous ? tr.liftsEmpty : tr.liftsFirst}</p>
      ) : (
        <>
          {changed.length > 0 && list(changed)}
          {flat.length > 0 && (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold underline-offset-4 hover:underline">{tr.flatLifts(flat.length)}</summary>
              {list(flat)}
            </details>
          )}
        </>
      )}
      <Link href="/training/trends" className="mt-4 inline-block text-sm font-semibold underline-offset-4 hover:underline">
        {t.trends.link} →
      </Link>
    </section>
  )
}

function Method({ page, t }: { page: ReportPage; t: Messages }) {
  const tr = t.report
  return (
    <details className="border-t border-line pt-4">
      <summary className="cursor-pointer text-sm font-semibold underline-offset-4 hover:underline">{tr.method}</summary>
      <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
        <li>{page.experienceKnown ? tr.methodRange(t.setup.experiences[page.experience].label) : tr.methodRangeUnknown}</li>
        {tr.methodItems.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </details>
  )
}
