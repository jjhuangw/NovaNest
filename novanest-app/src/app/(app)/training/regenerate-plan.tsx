'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { useI18n } from '@/lib/i18n/client'
import { regeneratePlanAction, type RegenerateState } from './actions'
import { GenerateButton } from './setup/generate-button'

export interface RegenerateFact {
  label: string
  value: string
  // 例如體重旁的「更新體重」
  link?: { href: string; label: string }
}

// 課表頁的「產生新的課表」：不用重填問卷，沿用答案與最新的身體資料，可以寫下這次想調整的地方。
// 產生要 1–2 分鐘；失敗時留在原處顯示原因，已輸入的文字保留
export default function RegeneratePlan({
  facts,
  quota,
  blocked,
  noteMax,
  suggestedNote,
  suggestedFrom,
}: {
  facts: RegenerateFact[]
  // 還能產生幾次的說明（管理員為不受限制的說明）
  quota: string | null
  // 次數用完時的說明（含何時可以再產生）；還有次數時為 null
  blocked: string | null
  noteMax: number
  // 體態頁教練分析建議的調整，預先填入，可以修改
  suggestedNote: string | null
  suggestedFrom: 'analysis' | 'report' | null
}) {
  const { t } = useI18n()
  const tr = t.training.regenerate
  const [state, formAction] = useActionState<RegenerateState, FormData>(regeneratePlanAction, null)
  const [note, setNote] = useState(suggestedNote?.slice(0, noteMax) ?? '')

  return (
    <section id="new-plan" aria-labelledby="new-plan-heading" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 lg:grid-cols-2">
        <div>
          <h2 id="new-plan-heading" className="text-2xl font-bold">
            {tr.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">{tr.desc}</p>
          <h3 className="mt-8 text-xs font-semibold uppercase tracking-widest">{tr.uses}</h3>
          <dl className="mt-3 divide-y divide-line border-y border-line text-sm">
            {facts.map((f) => (
              <div key={f.label} className="grid grid-cols-[4.5rem_1fr] gap-4 py-3">
                <dt className="font-semibold">{f.label}</dt>
                <dd>
                  {f.value}
                  {f.link && (
                    <Link href={f.link.href} className="ml-3 whitespace-nowrap text-xs font-semibold underline underline-offset-4">
                      {f.link.label}
                    </Link>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <Link href="/training/setup?edit=1" className="mt-4 inline-block text-sm font-semibold underline underline-offset-4">
            {tr.editAnswers}
          </Link>
        </div>

        <form
          action={formAction}
          // 會用掉一次產生次數並取代目前的課表，先確認，避免誤觸
          onSubmit={(e) => {
            if (!window.confirm(tr.confirm)) e.preventDefault()
          }}
          className="self-start bg-stone p-6"
        >
          <label htmlFor="new-plan-note" className="text-xs font-semibold uppercase tracking-wider">
            {tr.noteLabel}
          </label>
          {suggestedNote && <p className="mt-2 text-xs leading-relaxed text-muted">{suggestedFrom === 'report' ? tr.fromReport : tr.fromAnalysis}</p>}
          <textarea
            id="new-plan-note"
            name="note"
            rows={suggestedNote ? 7 : 3}
            maxLength={noteMax}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={tr.notePlaceholder}
            disabled={blocked !== null}
            className="mt-2 w-full border border-line bg-surface px-4 py-3 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
          />
          <p className="text-right text-xs tabular-nums text-muted">
            {note.length} / {noteMax}
          </p>
          <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-muted">
            <li>・{tr.replaces}</li>
            <li>・{tr.keepsSwaps}</li>
          </ul>
          {blocked ? (
            <p className="mt-4 border-l-2 border-accent bg-surface px-3 py-2 text-sm text-accent">{blocked}</p>
          ) : (
            quota && <p className="mt-4 text-xs font-semibold">{quota}</p>
          )}
          {state?.error && (
            <p role="alert" className="mt-4 border-l-2 border-accent bg-surface px-3 py-2 text-sm text-accent">
              {state.error}
            </p>
          )}
          <div className="mt-5">
            <GenerateButton label={tr.button} pendingLabel={tr.pending} primary disabled={blocked !== null} />
          </div>
        </form>
      </div>
    </section>
  )
}
