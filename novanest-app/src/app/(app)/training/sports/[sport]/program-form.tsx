'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useI18n } from '@/lib/i18n/client'
import { DAY_KEYS } from '@/lib/training/plan'
import { INJURIES } from '@/lib/training/questionnaire'
import {
  MEDITATION_CONDITIONS,
  MEDITATION_GOALS,
  MEDITATION_LEVELS,
  MEDITATION_MINUTES,
  MEDITATION_STYLES,
  MEDITATION_TIMES,
  RACE_DISTANCES,
  RUN_GOALS,
  RUN_LEVELS,
  SESSION_MINUTES,
  SKATE_GEAR,
  SKATE_GOALS,
  SKATE_LEVELS,
  SKATE_TERRAIN,
  type MeditationAnswers,
  type RunningAnswers,
  type SkateAnswers,
  type SportAnswers,
  type YogaAnswers,
  YOGA_CONDITIONS,
  YOGA_FOCUS,
  YOGA_GOALS,
  YOGA_LEVELS,
  YOGA_PROPS,
} from '@/lib/training/sport-programs'
import { saveSportAnswersAction } from './actions'

const chipClass = (selected: boolean) =>
  `min-h-11 border px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
    selected ? 'border-foreground bg-foreground text-background' : 'border-line hover:border-foreground'
  }`
const cardClass = (selected: boolean) =>
  `flex h-full w-full flex-col border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
    selected ? 'border-foreground bg-stone ring-1 ring-foreground' : 'border-line hover:border-foreground'
  }`
const inputClass =
  'block min-h-11 w-full min-w-0 border border-line bg-surface px-3 py-2.5 text-sm tabular-nums focus:border-foreground focus:outline-none'
const fieldLabel = 'mb-2 block text-xs font-semibold tracking-wider'

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

// 專項問卷：一頁填完，送出後儲存並產生課表（約 1–2 分鐘）
export default function ProgramForm({ initial, cancelHref }: { initial: SportAnswers; cancelHref: string | null }) {
  const { t } = useI18n()
  const tp = t.sportPlans
  const [answers, setAnswers] = useState<SportAnswers>(initial)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const set = (patch: Partial<RunningAnswers> | Partial<SkateAnswers> | Partial<YogaAnswers> | Partial<MeditationAnswers>) => setAnswers((a) => ({ ...a, ...patch }) as SportAnswers)

  const submit = () => {
    setError(null)
    startTransition(async () => {
      const result = await saveSportAnswersAction(answers)
      if (result?.error) setError(result.error)
    })
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="space-y-10"
    >
      <fieldset disabled={pending} className="space-y-10">
        {answers.sport === 'running' && <RunningFields answers={answers} set={set} />}
        {answers.sport === 'skateboarding' && <SkateFields answers={answers} set={set} />}
        {answers.sport === 'yoga' && <YogaFields answers={answers} set={set} />}
        {answers.sport === 'meditation' && <MeditationFields answers={answers} set={set} />}

        <Group label={tp.sessionsPerWeek}>
          {(answers.sport === 'meditation' ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6]).map((n) => (
            <button key={n} type="button" aria-pressed={answers.sessionsPerWeek === n} onClick={() => set({ sessionsPerWeek: n })} className={chipClass(answers.sessionsPerWeek === n)}>
              {tp.times(n)}
            </button>
          ))}
        </Group>

        <Group label={tp.sessionMinutes}>
          {(answers.sport === 'meditation' ? MEDITATION_MINUTES : SESSION_MINUTES).map((n) => (
            <button key={n} type="button" aria-pressed={answers.sessionMinutes === n} onClick={() => set({ sessionMinutes: n })} className={chipClass(answers.sessionMinutes === n)}>
              {tp.minutesOption(n)}
            </button>
          ))}
        </Group>

        <Group label={tp.days} hint={tp.daysHint}>
          {DAY_KEYS.map((d) => (
            <button key={d} type="button" aria-pressed={answers.days.includes(d)} onClick={() => set({ days: toggle(answers.days, d) })} className={chipClass(answers.days.includes(d))}>
              {t.days[d]}
            </button>
          ))}
        </Group>

        <Group label={tp.injuries}>
          <button type="button" aria-pressed={answers.injuries.length === 0} onClick={() => set({ injuries: [] })} className={chipClass(answers.injuries.length === 0)}>
            {tp.injuriesNone}
          </button>
          {INJURIES.map((i) => (
            <button key={i} type="button" aria-pressed={answers.injuries.includes(i)} onClick={() => set({ injuries: toggle(answers.injuries, i) })} className={chipClass(answers.injuries.includes(i))}>
              {t.setup.injuryItems[i]}
            </button>
          ))}
        </Group>

        <label className="block">
          <span className={fieldLabel}>{tp.note}</span>
          <textarea
            rows={2}
            maxLength={300}
            value={answers.note ?? ''}
            placeholder={tp.notePlaceholder}
            onChange={(e) => set({ note: e.target.value || null })}
            className="block w-full border border-line bg-surface px-3 py-2.5 text-sm focus:border-foreground focus:outline-none"
          />
        </label>
      </fieldset>

      <div className="border-t border-line pt-6">
        {error && (
          <p role="alert" className="mb-4 border-l-2 border-accent bg-stone px-3 py-2 text-sm text-accent">
            {error}
          </p>
        )}
        <p className="mb-4 text-xs text-muted">{tp.sharedQuota}</p>
        <div className="flex gap-3">
          {cancelHref && !pending && (
            <Link href={cancelHref} className="border border-line px-6 py-3.5 text-sm font-semibold uppercase tracking-widest hover:border-foreground">
              {tp.cancel}
            </Link>
          )}
          <button
            type="submit"
            disabled={pending}
            className="flex-1 bg-accent py-3.5 text-sm font-semibold uppercase tracking-widest text-white transition-opacity hover:opacity-85 disabled:opacity-60 sm:flex-none sm:px-12"
          >
            {pending ? tp.submitting : tp.submit}
          </button>
        </div>
        {pending && (
          <p role="status" className="mt-4 text-sm text-muted">
            {tp.generatingHint}
          </p>
        )}
      </div>
    </form>
  )
}

function RunningFields({ answers, set }: { answers: RunningAnswers; set: (p: Partial<RunningAnswers>) => void }) {
  const { t } = useI18n()
  const tp = t.sportPlans
  return (
    <>
      <Group label={tp.goal} cards>
        {RUN_GOALS.map((g) => (
          <button key={g} type="button" aria-pressed={answers.goal === g} onClick={() => set({ goal: g, raceDistance: g === 'race' ? (answers.raceDistance ?? '10k') : answers.raceDistance })} className={cardClass(answers.goal === g)}>
            <span className="text-sm font-bold">{tp.runGoals[g].label}</span>
            <span className="mt-1 text-xs text-muted">{tp.runGoals[g].desc}</span>
          </button>
        ))}
      </Group>

      {answers.goal === 'race' && (
        <div className="space-y-6 border-l-2 border-line pl-4">
          <Group label={tp.raceDistance}>
            {RACE_DISTANCES.map((d) => (
              <button key={d} type="button" aria-pressed={answers.raceDistance === d} onClick={() => set({ raceDistance: d })} className={chipClass(answers.raceDistance === d)}>
                {tp.raceDistances[d]}
              </button>
            ))}
          </Group>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={fieldLabel}>{tp.raceDate}</span>
              <input type="date" value={answers.raceDate ?? ''} onChange={(e) => set({ raceDate: e.target.value || null })} className={inputClass} />
            </label>
            <label className="block">
              <span className={fieldLabel}>{tp.targetTime}</span>
              <input type="text" maxLength={40} value={answers.targetTime ?? ''} placeholder={tp.targetTimePlaceholder} onChange={(e) => set({ targetTime: e.target.value || null })} className={inputClass} />
            </label>
          </div>
        </div>
      )}

      <Group label={tp.level} cards>
        {RUN_LEVELS.map((l) => (
          <button key={l} type="button" aria-pressed={answers.level === l} onClick={() => set({ level: l })} className={cardClass(answers.level === l)}>
            <span className="text-sm font-bold">{tp.runLevels[l].label}</span>
            <span className="mt-1 text-xs text-muted">{tp.runLevels[l].desc}</span>
          </button>
        ))}
      </Group>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={fieldLabel}>{tp.weeklyKm}</span>
          <input type="number" inputMode="decimal" min={0} max={300} step={1} value={answers.weeklyKm ?? ''} onChange={(e) => set({ weeklyKm: toNumber(e.target.value) })} className={inputClass} />
        </label>
        <label className="block">
          <span className={fieldLabel}>{tp.longestRunKm}</span>
          <input type="number" inputMode="decimal" min={0} max={100} step={0.5} value={answers.longestRunKm ?? ''} onChange={(e) => set({ longestRunKm: toNumber(e.target.value) })} className={inputClass} />
        </label>
      </div>
    </>
  )
}

function SkateFields({ answers, set }: { answers: SkateAnswers; set: (p: Partial<SkateAnswers>) => void }) {
  const { t } = useI18n()
  const tp = t.sportPlans
  return (
    <>
      <Group label={tp.goal} cards>
        {SKATE_GOALS.map((g) => (
          <button key={g} type="button" aria-pressed={answers.goal === g} onClick={() => set({ goal: g })} className={cardClass(answers.goal === g)}>
            <span className="text-sm font-bold">{tp.skateGoals[g].label}</span>
            <span className="mt-1 text-xs text-muted">{tp.skateGoals[g].desc}</span>
          </button>
        ))}
      </Group>

      {answers.goal === 'tricks' && (
        <label className="block border-l-2 border-line pl-4">
          <span className={fieldLabel}>{tp.targetTricks}</span>
          <input type="text" maxLength={200} value={answers.targetTricks ?? ''} placeholder={tp.targetTricksPlaceholder} onChange={(e) => set({ targetTricks: e.target.value || null })} className={inputClass} />
        </label>
      )}

      <Group label={tp.level} cards>
        {SKATE_LEVELS.map((l) => (
          <button key={l} type="button" aria-pressed={answers.level === l} onClick={() => set({ level: l })} className={cardClass(answers.level === l)}>
            <span className="text-sm font-bold">{tp.skateLevels[l].label}</span>
            <span className="mt-1 text-xs text-muted">{tp.skateLevels[l].desc}</span>
          </button>
        ))}
      </Group>

      <Group label={tp.terrainLabel}>
        {SKATE_TERRAIN.map((x) => (
          <button key={x} type="button" aria-pressed={answers.terrain.includes(x)} onClick={() => set({ terrain: toggle(answers.terrain, x) })} className={chipClass(answers.terrain.includes(x))}>
            {tp.terrain[x]}
          </button>
        ))}
      </Group>

      <Group label={tp.gearLabel}>
        {SKATE_GEAR.map((x) => (
          <button key={x} type="button" aria-pressed={answers.gear.includes(x)} onClick={() => set({ gear: toggle(answers.gear, x) })} className={chipClass(answers.gear.includes(x))}>
            {tp.gear[x]}
          </button>
        ))}
      </Group>
    </>
  )
}

function YogaFields({ answers, set }: { answers: YogaAnswers; set: (p: Partial<YogaAnswers>) => void }) {
  const { t } = useI18n()
  const tp = t.sportPlans
  return (
    <>
      <Group label={tp.goal} cards>
        {YOGA_GOALS.map((g) => (
          <button key={g} type="button" aria-pressed={answers.goal === g} onClick={() => set({ goal: g })} className={cardClass(answers.goal === g)}>
            <span className="text-sm font-bold">{tp.yogaGoals[g].label}</span>
            <span className="mt-1 text-xs text-muted">{tp.yogaGoals[g].desc}</span>
          </button>
        ))}
      </Group>

      <Group label={tp.level} cards>
        {YOGA_LEVELS.map((l) => (
          <button key={l} type="button" aria-pressed={answers.level === l} onClick={() => set({ level: l })} className={cardClass(answers.level === l)}>
            <span className="text-sm font-bold">{tp.yogaLevels[l].label}</span>
            <span className="mt-1 text-xs text-muted">{tp.yogaLevels[l].desc}</span>
          </button>
        ))}
      </Group>

      <Group label={tp.yogaFocusLabel} hint={t.setup.multiHint}>
        {YOGA_FOCUS.map((x) => (
          <button key={x} type="button" aria-pressed={answers.focus.includes(x)} onClick={() => set({ focus: toggle(answers.focus, x) })} className={chipClass(answers.focus.includes(x))}>
            {tp.yogaFocus[x]}
          </button>
        ))}
      </Group>

      <label className="block">
        <span className={fieldLabel}>{tp.targetPoses}</span>
        <input type="text" maxLength={200} value={answers.targetPoses ?? ''} placeholder={tp.targetPosesPlaceholder} onChange={(e) => set({ targetPoses: e.target.value || null })} className={inputClass} />
      </label>

      <Group label={tp.yogaPropsLabel} hint={t.setup.multiHint}>
        {YOGA_PROPS.map((x) => (
          <button key={x} type="button" aria-pressed={answers.props.includes(x)} onClick={() => set({ props: toggle(answers.props, x) })} className={chipClass(answers.props.includes(x))}>
            {tp.yogaProps[x]}
          </button>
        ))}
      </Group>

      <Group label={tp.yogaConditionsLabel} hint={tp.yogaConditionsHint}>
        {YOGA_CONDITIONS.map((x) => (
          <button key={x} type="button" aria-pressed={answers.conditions.includes(x)} onClick={() => set({ conditions: toggle(answers.conditions, x) })} className={chipClass(answers.conditions.includes(x))}>
            {tp.yogaConditions[x]}
          </button>
        ))}
      </Group>
    </>
  )
}

function MeditationFields({ answers, set }: { answers: MeditationAnswers; set: (p: Partial<MeditationAnswers>) => void }) {
  const { t } = useI18n()
  const tp = t.sportPlans
  return (
    <>
      <Group label={tp.goal} cards>
        {MEDITATION_GOALS.map((g) => (
          <button key={g} type="button" aria-pressed={answers.goal === g} onClick={() => set({ goal: g })} className={cardClass(answers.goal === g)}>
            <span className="text-sm font-bold">{tp.meditationGoals[g].label}</span>
            <span className="mt-1 text-xs text-muted">{tp.meditationGoals[g].desc}</span>
          </button>
        ))}
      </Group>

      <Group label={tp.level} cards>
        {MEDITATION_LEVELS.map((l) => (
          <button key={l} type="button" aria-pressed={answers.level === l} onClick={() => set({ level: l })} className={cardClass(answers.level === l)}>
            <span className="text-sm font-bold">{tp.meditationLevels[l].label}</span>
            <span className="mt-1 text-xs text-muted">{tp.meditationLevels[l].desc}</span>
          </button>
        ))}
      </Group>

      <Group label={tp.meditationStylesLabel} hint={tp.meditationStylesHint}>
        {MEDITATION_STYLES.map((x) => (
          <button key={x} type="button" aria-pressed={answers.styles.includes(x)} onClick={() => set({ styles: toggle(answers.styles, x) })} className={chipClass(answers.styles.includes(x))}>
            {tp.meditationStyles[x]}
          </button>
        ))}
      </Group>

      <Group label={tp.meditationTimesLabel} hint={t.setup.multiHint}>
        {MEDITATION_TIMES.map((x) => (
          <button key={x} type="button" aria-pressed={answers.times.includes(x)} onClick={() => set({ times: toggle(answers.times, x) })} className={chipClass(answers.times.includes(x))}>
            {tp.meditationTimes[x]}
          </button>
        ))}
      </Group>

      <Group label={tp.yogaConditionsLabel} hint={tp.meditationConditionsHint}>
        {MEDITATION_CONDITIONS.map((x) => (
          <button key={x} type="button" aria-pressed={answers.conditions.includes(x)} onClick={() => set({ conditions: toggle(answers.conditions, x) })} className={chipClass(answers.conditions.includes(x))}>
            {tp.meditationConditions[x]}
          </button>
        ))}
      </Group>
    </>
  )
}

function Group({ label, hint, cards, children }: { label: string; hint?: string; cards?: boolean; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className={fieldLabel}>
        {label}
        {hint && <span className="ml-2 font-normal text-muted">{hint}</span>}
      </legend>
      <div className={cards ? 'grid grid-cols-2 gap-3 lg:grid-cols-4' : 'flex flex-wrap gap-2'}>{children}</div>
    </fieldset>
  )
}
