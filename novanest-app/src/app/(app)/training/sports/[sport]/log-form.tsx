'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { SavedToast } from '@/components/form-feedback'
import { useI18n } from '@/lib/i18n/client'
import { formatPace, SPORT_LOG_LIMITS, sportSessionCalories, type ProgramSport } from '@/lib/training/sport-programs'
import type { SportLog } from '@/lib/training/sport-program-store'
import { saveSportLogAction, type SportLogState } from './actions'

const inputClass =
  'block min-h-11 w-full min-w-0 border border-line bg-surface px-3 py-2.5 text-sm tabular-nums focus:border-foreground focus:outline-none'
const fieldLabel = 'mb-2 block text-xs font-semibold tracking-wider'

// 記錄今天的專項練習：時間、距離（跑步）、感覺多累與備註。已經記錄過時帶入原本的內容，再次儲存會覆蓋
export default function SportLogForm({
  sport,
  date,
  sessionName,
  plannedMinutes,
  existing,
  weightKg,
}: {
  sport: ProgramSport
  date: string
  sessionName: string | null
  plannedMinutes: number | null
  existing: SportLog | null
  weightKg: number | null
}) {
  const { t } = useI18n()
  const tp = t.sportPlans
  const [state, formAction] = useActionState<SportLogState, FormData>(saveSportLogAction, null)
  const [minutes, setMinutes] = useState(String(existing?.minutes ?? plannedMinutes ?? ''))
  const [distance, setDistance] = useState(existing?.distanceKm == null ? '' : String(existing.distanceKm))
  const [effort, setEffort] = useState<number | null>(existing?.effort ?? null)

  const meditation = sport === 'meditation'
  const m = Number(minutes)
  const d = distance.trim() === '' ? null : Number(distance)
  const valid = Number.isFinite(m) && m > 0
  const kcal = valid ? sportSessionCalories({ sport, minutes: m, distanceKm: d && d > 0 ? d : null, effort, weightKg }) : null
  const pace = valid && d && d > 0 ? formatPace(m, d) : null

  return (
    <form action={formAction} className="bg-stone p-5 sm:p-6">
      {state?.ok && <SavedToast key={state.savedAt} savedAt={state.savedAt} message={tp.logSaved} />}
      <input type="hidden" name="sport" value={sport} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="sessionName" value={existing?.sessionName ?? sessionName ?? ''} />
      <input type="hidden" name="effort" value={effort ?? ''} />
      <h2 className="text-lg font-bold">{existing ? tp.logDone : tp.logTitle}</h2>
      {sessionName && <p className="mt-1 text-sm text-muted">{sessionName}</p>}

      <div className={`mt-5 grid gap-4 ${sport === 'running' ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
        <label className="block">
          <span className={fieldLabel}>{tp.logMinutes}</span>
          <input
            name="minutes"
            type="number"
            inputMode="numeric"
            required
            min={SPORT_LOG_LIMITS.minutes.min}
            max={SPORT_LOG_LIMITS.minutes.max}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            className={inputClass}
          />
        </label>
        {sport === 'running' && (
          <label className="block">
            <span className={fieldLabel}>{tp.logDistance}</span>
            <input
              name="distanceKm"
              type="number"
              inputMode="decimal"
              step={0.01}
              min={SPORT_LOG_LIMITS.distanceKm.min}
              max={SPORT_LOG_LIMITS.distanceKm.max}
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              className={inputClass}
            />
          </label>
        )}
      </div>

      <fieldset className="mt-5">
        <legend className={fieldLabel}>{meditation ? tp.logFocus : tp.logEffort}</legend>
        <div className="grid grid-cols-5 gap-1">
          {(meditation ? tp.focusLevels : tp.efforts).map((label, i) => {
            const value = i + 1
            const selected = effort === value
            return (
              <button
                key={label}
                type="button"
                aria-pressed={selected}
                onClick={() => setEffort(selected ? null : value)}
                className={`min-h-11 border px-1 py-2 text-xs font-semibold transition-colors ${selected ? 'border-foreground bg-foreground text-background' : 'border-line bg-surface hover:border-foreground'}`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <label className="mt-5 block">
        <span className={fieldLabel}>{tp.logNote}</span>
        <input name="notes" type="text" maxLength={SPORT_LOG_LIMITS.noteMax} defaultValue={existing?.notes ?? ''} placeholder={meditation ? tp.meditationNotePlaceholder : tp.logNotePlaceholder} className={inputClass} />
      </label>

      {(kcal !== null || pace) && (
        <p className="mt-4 text-sm tabular-nums text-muted">{[pace && tp.pace(pace), kcal !== null && tp.kcal(kcal)].filter(Boolean).join('・')}</p>
      )}
      {state && !state.ok && (
        <p role="alert" className="mt-4 border-l-2 border-accent bg-surface px-3 py-2 text-sm text-accent">
          {state.error}
        </p>
      )}
      <SaveButton label={tp.logSave} pendingLabel={tp.logSaving} />
    </form>
  )
}

function SaveButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-5 w-full bg-foreground py-3.5 text-sm font-semibold uppercase tracking-widest text-background transition-opacity hover:opacity-85 disabled:opacity-50"
    >
      {pending ? pendingLabel : label}
    </button>
  )
}
