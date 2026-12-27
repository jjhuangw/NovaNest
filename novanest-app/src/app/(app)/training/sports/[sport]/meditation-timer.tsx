'use client'

import { useEffect, useRef, useState } from 'react'
import { useI18n } from '@/lib/i18n/client'
import { formatDuration } from '@/lib/training/plan'
import { beep, unlockAudio } from '@/lib/training/timer-audio'
import { useWakeLock } from '@/lib/training/use-wake-lock'

const LIMITS = { min: 1, max: 60 }

// 冥想用的倒數計時：開始與結束各一聲鐘響，中間沒有提示音，計時中不論主題都是黑底，睡前不刺眼
export default function MeditationButton({ label, minutes }: { label: string; minutes: number }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 border border-foreground px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors hover:bg-foreground hover:text-background"
      >
        {t.sportPlans.meditationTimer.button(minutes)}
      </button>
      {open && <TimerDialog label={label} initial={Math.min(LIMITS.max, minutes)} onClose={() => setOpen(false)} />}
    </>
  )
}

function TimerDialog({ label, initial, onClose }: { label: string; initial: number; onClose: () => void }) {
  const { t } = useI18n()
  const tm = t.sportPlans.meditationTimer
  const dialog = useRef<HTMLDialogElement>(null)
  const [minutes, setMinutes] = useState(initial)
  // startedAt：計時起點；pausedAt：暫停時已經過的毫秒。還沒開始時為 null
  const [run, setRun] = useState<{ startedAt: number; pausedAt: number | null } | null>(null)
  const [now, setNow] = useState(0)

  const elapsed = run ? (run.pausedAt ?? Math.max(0, now - run.startedAt)) : 0
  const seconds = Math.max(0, Math.ceil((minutes * 60_000 - elapsed) / 1000))
  const done = run !== null && seconds === 0
  const ticking = run !== null && run.pausedAt === null && !done

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  useEffect(() => {
    if (!ticking) return
    const update = () => setNow(Date.now())
    const id = setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [ticking])

  useWakeLock(ticking)

  useEffect(() => {
    if (!done) return
    beep([0, 2.5], 528, 3)
    navigator.vibrate?.([400, 300, 400])
  }, [done])

  function start() {
    unlockAudio()
    beep([0], 528, 3)
    const at = Date.now()
    setNow(at)
    setRun({ startedAt: at, pausedAt: null })
  }

  function togglePause() {
    if (!run) return
    unlockAudio()
    const at = Date.now()
    setNow(at)
    setRun(run.pausedAt === null ? { ...run, pausedAt: at - run.startedAt } : { startedAt: at - run.pausedAt, pausedAt: null })
  }

  const step = 'h-12 w-12 border border-line text-lg font-semibold hover:border-foreground disabled:opacity-40'
  const secondary = 'border border-current/40 py-4 text-sm font-semibold transition-colors hover:bg-current/15'
  return (
    <dialog
      ref={dialog}
      aria-label={tm.title}
      onClose={onClose}
      // 計時中按 Esc 或返回手勢時不關閉，避免誤觸中斷
      onCancel={(e) => {
        if (run && !done) e.preventDefault()
      }}
      className={`m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto transition-colors duration-1000 ${run && !done ? 'bg-black text-white' : 'bg-background text-foreground'}`}
    >
      <div className="mx-auto flex min-h-full max-w-md flex-col px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <p className="text-xs font-semibold uppercase tracking-widest opacity-70">{tm.title}</p>
        <p className="mt-1 font-bold">{label}</p>

        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          {!run && (
            <div role="group" aria-label={tm.minutes}>
              <p className="text-sm text-muted">{tm.minutes}</p>
              <div className="mt-4 flex items-center gap-6">
                <button type="button" aria-label={t.interval.less(tm.minutes)} disabled={minutes <= LIMITS.min} onClick={() => setMinutes(minutes - 1)} className={step}>
                  −
                </button>
                <span aria-live="polite" className="w-28 text-7xl font-black tabular-nums">
                  {minutes}
                </span>
                <button type="button" aria-label={t.interval.more(tm.minutes)} disabled={minutes >= LIMITS.max} onClick={() => setMinutes(minutes + 1)} className={step}>
                  ＋
                </button>
              </div>
            </div>
          )}
          {run && !done && (
            <>
              <p role="timer" className="text-7xl font-light tabular-nums">
                {formatDuration(seconds)}
              </p>
              <p className="mt-6 text-sm opacity-70">{tm.running}</p>
            </>
          )}
          {done && (
            <div role="status">
              <p className="text-4xl font-black">{tm.done}</p>
              <p className="mt-4 text-sm leading-relaxed text-muted">{tm.doneDetail(minutes)}</p>
            </div>
          )}
        </div>

        {!run && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-muted">{tm.hint}</p>
            <button type="button" onClick={start} className="w-full bg-accent py-4 text-sm font-semibold tracking-widest text-white transition-opacity hover:opacity-85">
              {t.interval.start}
            </button>
          </div>
        )}
        {run && !done ? (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setRun(null)} className={secondary}>
              {t.interval.stop}
            </button>
            <button type="button" onClick={togglePause} className={secondary}>
              {run.pausedAt === null ? t.timer.pause : t.timer.resume}
            </button>
          </div>
        ) : (
          <button type="button" onClick={onClose} className="mt-3 w-full border border-line py-3.5 text-sm font-semibold hover:border-foreground">
            {t.common.close}
          </button>
        )}
      </div>
    </dialog>
  )
}
