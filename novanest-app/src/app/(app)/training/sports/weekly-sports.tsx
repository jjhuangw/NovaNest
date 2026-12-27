'use client'

import { useState, useTransition } from 'react'
import { useI18n } from '@/lib/i18n/client'
import { SPORT_CATEGORIES, type SPORTS } from '@/lib/training/sports'
import { saveWeeklySportsAction } from './actions'

type WeeklySport = (typeof SPORTS)[number]

const CATEGORIES = Object.keys(SPORT_CATEGORIES) as (keyof typeof SPORT_CATEGORIES)[]

// 選擇要排進每週課表的運動（依分類），按儲存後更新問卷
export default function WeeklySports({ options, initial }: { options: WeeklySport[]; initial: WeeklySport[] }) {
  const { t } = useI18n()
  const tp = t.sportPlans
  const [saved, setSaved] = useState(initial)
  const [selected, setSelected] = useState(initial)
  const [status, setStatus] = useState<'saved' | 'failed' | null>(null)
  const [pending, startTransition] = useTransition()
  // 選擇在別處改過（例如重填問卷）時，改用新的內容
  const incoming = initial.join()
  const [seen, setSeen] = useState(incoming)
  if (incoming !== seen) {
    setSeen(incoming)
    setSaved(initial)
    if (!initial.every((s) => selected.includes(s)) || initial.length !== selected.length) setSelected(initial)
  }
  const changed = selected.length !== saved.length || selected.some((s) => !saved.includes(s))

  function toggle(sport: WeeklySport) {
    setStatus(null)
    setSelected((list) => (list.includes(sport) ? list.filter((s) => s !== sport) : [...list, sport]))
  }

  function save() {
    startTransition(async () => {
      let ok = false
      try {
        ok = (await saveWeeklySportsAction(selected)).ok
      } catch {}
      if (ok) setSaved(selected)
      setStatus(ok ? 'saved' : 'failed')
    })
  }

  return (
    <div>
      <div className="grid gap-6 sm:grid-cols-2">
        {CATEGORIES.map((c) => {
          const items = SPORT_CATEGORIES[c].filter((s) => (options as readonly string[]).includes(s))
          if (items.length === 0) return null
          return (
            <fieldset key={c} disabled={pending}>
              <legend className="mb-2 text-xs font-semibold tracking-wider">{tp.categories[c]}</legend>
              <div className="flex flex-wrap gap-2">
                {items.map((s) => {
                  const on = selected.includes(s)
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(s)}
                      className={`min-h-11 border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        on ? 'border-foreground bg-foreground text-background' : 'border-line hover:border-foreground'
                      }`}
                    >
                      {on && <span aria-hidden>✓ </span>}
                      {t.setup.sportItems[s]}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )
        })}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={save}
          disabled={!changed || pending}
          className="bg-foreground px-6 py-3 text-xs font-semibold uppercase tracking-widest text-background transition-opacity hover:opacity-85 disabled:opacity-40"
        >
          {pending ? tp.weeklySaving : tp.weeklySave}
        </button>
        <p role="status" className={`text-sm ${status === 'failed' ? 'text-accent' : 'text-muted'}`}>
          {status === 'saved' ? tp.weeklySaved : status === 'failed' ? tp.weeklyFailed : ''}
        </p>
      </div>
    </div>
  )
}
