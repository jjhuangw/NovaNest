import Link from 'next/link'
import type { ProgressStatus } from '@/lib/photos/analysis'
import type { SavedAnalysis } from '@/lib/photos/analysis-store'
import type { Messages } from '@/lib/i18n/messages'
import { isoDateOf } from '@/lib/training/dates'
import AnalyzeForm, { DeleteAnalysisButton } from './analyze-form'

const slash = (iso: string) => iso.replaceAll('-', '/')

const STATUS_STYLE: Record<ProgressStatus, string> = {
  on_track: 'bg-foreground text-background',
  mixed: 'border border-foreground',
  off_track: 'bg-accent text-white',
  too_early: 'border border-line text-muted',
}

// 教練分析：最新一份結果，以及開始（或重新）分析的表單
export default function AnalysisSection({
  saved,
  hint,
  setupNeeded,
  hasNewPhotos,
  planIsNewer,
  quota,
  blocked,
  t,
}: {
  saved: SavedAnalysis | null
  // 還不能分析的原因（尚未啟用、未滿 18 歲）；可以分析時為 null
  hint: string | null
  // 還沒有問卷或 AI 課表
  setupNeeded: boolean
  // 分析之後又上傳了較新的照片
  hasNewPhotos: boolean
  // 分析之後已經產生過新的課表，建議可能已經套用
  planIsNewer: boolean
  quota: string | null
  blocked: string | null
  t: Messages
}) {
  const ta = t.bodyAnalysis
  return (
    <section id="analysis" aria-labelledby="analysis-heading" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <h2 id="analysis-heading" className="text-2xl font-bold">
          {ta.title}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted">{ta.desc}</p>

        {saved && (
          <div className="mt-8">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className={`px-3 py-1 text-xs font-semibold ${STATUS_STYLE[saved.analysis.status]}`}>{ta.statuses[saved.analysis.status]}</span>
              <span className="text-xs text-muted">
                {ta.basis(slash(saved.photoDate), saved.baselineDate && slash(saved.baselineDate))}
                {' · '}
                {ta.analyzedOn(slash(isoDateOf(saved.createdAt)))}
              </span>
            </div>
            <p className="mt-4 max-w-3xl leading-relaxed">{saved.analysis.summary}</p>

            <div className="mt-8 grid gap-10 lg:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-widest">{ta.observations}</h3>
                <dl className="mt-3 divide-y divide-line border-y border-line text-sm">
                  {saved.analysis.observations.map((o, i) => (
                    <div key={i} className="grid gap-1 py-3 sm:grid-cols-[6rem_1fr] sm:gap-4">
                      <dt className="font-semibold">{o.area}</dt>
                      <dd className="leading-relaxed">{o.detail}</dd>
                    </div>
                  ))}
                </dl>
                {saved.analysis.habits.length > 0 && (
                  <>
                    <h3 className="mt-8 text-xs font-semibold uppercase tracking-widest">{ta.habits}</h3>
                    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed marker:text-line">
                      {saved.analysis.habits.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>

              <div className="self-start bg-stone p-6">
                <h3 className="text-xs font-semibold uppercase tracking-widest">{ta.planChanges}</h3>
                {saved.analysis.planChanges.length === 0 ? (
                  <p className="mt-3 text-sm leading-relaxed">{ta.keepPlan}</p>
                ) : (
                  <ol className="mt-3 space-y-4 text-sm leading-relaxed">
                    {saved.analysis.planChanges.map((c, i) => (
                      <li key={i} className="grid grid-cols-[1.5rem_1fr]">
                        <span className="font-bold tabular-nums">{i + 1}</span>
                        <span>
                          <span className="font-semibold">{c.change}</span>
                          <span className="mt-0.5 block text-muted">{c.reason}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {saved.analysis.planNote &&
                  (planIsNewer ? (
                    <p className="mt-6 text-sm text-muted">{ta.planIsNewer}</p>
                  ) : (
                    <>
                      <Link
                        href="/training?from=analysis#new-plan"
                        className="mt-6 inline-block bg-foreground px-8 py-3 text-center text-sm font-semibold text-background transition-opacity hover:opacity-85"
                      >
                        {ta.apply}
                      </Link>
                      <p className="mt-2 text-xs leading-relaxed text-muted">{ta.applyHint}</p>
                    </>
                  ))}
              </div>
            </div>
            {saved.analysis.photoTip && (
              <p className="mt-6 max-w-3xl text-sm text-muted">
                <span className="font-semibold text-foreground">{ta.photoTip}</span>
                {saved.analysis.photoTip}
              </p>
            )}
            <p className="mt-6 text-xs text-muted">{ta.disclaimer}</p>
            <div className="mt-2">
              <DeleteAnalysisButton />
            </div>
          </div>
        )}

        <div className="mt-8">
          {hint ? (
            <p className="bg-stone px-6 py-6 text-sm text-muted">{hint}</p>
          ) : setupNeeded ? (
            <p className="bg-stone px-6 py-6 text-sm">
              {ta.setupNeeded}{' '}
              <Link href="/training/setup" className="font-semibold underline underline-offset-4">
                {ta.setupLink}
              </Link>
            </p>
          ) : (
            <AnalyzeForm again={saved !== null} hasNewPhotos={hasNewPhotos} quota={quota} blocked={blocked} />
          )}
        </div>
      </div>
    </section>
  )
}
