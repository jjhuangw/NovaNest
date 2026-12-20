'use client'

import { useActionState, useState } from 'react'
import { useI18n } from '@/lib/i18n/client'
import type { ProgramSport } from '@/lib/training/sport-programs'
import { GenerateButton } from '../../setup/generate-button'
import { generateSportPlanAction, regenerateSportPlanAction, type SportFormState } from './actions'

function ErrorLine({ state }: { state: SportFormState }) {
  if (!state?.error) return null
  return (
    <p role="alert" className="mt-4 border-l-2 border-accent bg-surface px-3 py-2 text-sm text-accent">
      {state.error}
    </p>
  )
}

// 填過問卷但還沒有課表（或上次產生失敗）時的「產生課表」
export function GenerateSportPlan({ sport, initialError }: { sport: ProgramSport; initialError: string | null }) {
  const { t } = useI18n()
  const tp = t.sportPlans
  const [state, formAction] = useActionState<SportFormState, FormData>(generateSportPlanAction, initialError ? { error: initialError } : null)
  return (
    <form action={formAction} className="bg-stone p-6">
      <input type="hidden" name="sport" value={sport} />
      <p className="text-sm">{tp.noPlan}</p>
      <p className="mt-1 text-xs text-muted">{tp.sharedQuota}</p>
      <ErrorLine state={state} />
      <div className="mt-5">
        <GenerateButton label={tp.continueSetup} pendingLabel={tp.submitting} primary />
      </div>
    </form>
  )
}

// 課表頁下方的「產生新的課表」
export function RegenerateSportPlan({ sport, noteMax, quota, blocked }: { sport: ProgramSport; noteMax: number; quota: string | null; blocked: string | null }) {
  const { t } = useI18n()
  const tp = t.sportPlans
  const [state, formAction] = useActionState<SportFormState, FormData>(regenerateSportPlanAction, null)
  const [note, setNote] = useState('')
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm(tp.regenConfirm)) e.preventDefault()
      }}
      className="self-start bg-stone p-6"
    >
      <input type="hidden" name="sport" value={sport} />
      <label htmlFor="sport-regen-note" className="text-xs font-semibold uppercase tracking-wider">
        {tp.regenNote}
      </label>
      <textarea
        id="sport-regen-note"
        name="note"
        rows={3}
        maxLength={noteMax}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={tp.regenPlaceholder}
        disabled={blocked !== null}
        className="mt-2 w-full border border-line bg-surface px-4 py-3 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
      />
      <p className="text-right text-xs tabular-nums text-muted">
        {note.length} / {noteMax}
      </p>
      {blocked ? (
        <p className="mt-4 border-l-2 border-accent bg-surface px-3 py-2 text-sm text-accent">{blocked}</p>
      ) : (
        quota && <p className="mt-4 text-xs font-semibold">{quota}</p>
      )}
      <ErrorLine state={state} />
      <div className="mt-5">
        <GenerateButton label={tp.regenButton} pendingLabel={tp.submitting} primary disabled={blocked !== null} />
      </div>
    </form>
  )
}
