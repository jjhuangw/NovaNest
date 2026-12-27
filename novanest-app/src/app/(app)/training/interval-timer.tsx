'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '@/lib/i18n/client'
import { formatDuration } from '@/lib/training/plan'
import { DEFAULT_INTERVAL, INTERVAL_LIMITS, intervalPosition, intervalTotalSeconds, type IntervalConfig, type IntervalPhase } from '@/lib/training/interval'
import { beep, unlockAudio } from '@/lib/training/timer-audio'

// 間歇計時的按鈕與全螢幕計時畫面。interval 為從課表讀到的秒數與組數，讀不到時用預設值，開始前都可以調整
export default function IntervalButton({ label, interval }: { label: string; interval: IntervalConfig | null }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 border border-foreground px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors hover:bg-foreground hover:text-background"
      >
        {interval ? t.interval.buttonWith(formatDuration(interval.fast), formatDuration(interval.slow), interval.rounds) : t.interval.button}
      </button>
      {/* 訓練紀錄頁的按鈕在表單裡，計時畫面放到 body 才不會影響表單 */}
      {open && createPortal(<IntervalDialog label={label} initial={interval} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

const PHASE_STYLE: Record<IntervalPhase | 'setup', string> = {
  setup: 'bg-background text-foreground',
  prepare: 'bg-background text-foreground',
  fast: 'bg-accent text-white',
  slow: 'bg-foreground text-background',
  done: 'bg-background text-foreground',
}

function IntervalDialog({ label, initial, onClose }: { label: string; initial: IntervalConfig | null; onClose: () => void }) {
  const { t } = useI18n()
  const ti = t.interval
  const dialog = useRef<HTMLDialogElement>(null)
  const [config, setConfig] = useState(initial ?? DEFAULT_INTERVAL)
  // startedAt：計時起點；pausedAt：暫停時已經過的毫秒。還沒開始時為 null
  const [run, setRun] = useState<{ startedAt: number; pausedAt: number | null } | null>(null)
  const [now, setNow] = useState(0)

  const position = run ? intervalPosition(config, run.pausedAt ?? Math.max(0, now - run.startedAt)) : null
  const phase = position?.phase ?? null
  const seconds = position ? Math.ceil(position.remainingMs / 1000) : 0
  const ticking = run !== null && run.pausedAt === null && phase !== 'done'

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  useEffect(() => {
    if (!ticking) return
    const update = () => setNow(Date.now())
    const id = setInterval(update, 100)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [ticking])

  // 計時中保持螢幕開啟；切換 App 時系統會自動放開，回來再重新取得。不支援的瀏覽器略過
  useEffect(() => {
    if (!ticking || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let ended = false
    const acquire = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (ended) void next.release()
        else lock = next
      } catch {
        // 例如省電模式不允許，計時不受影響
      }
    }
    void acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      ended = true
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release()
    }
  }, [ticking])

  // 換段時的提示音：快＝三聲高音、慢＝一聲低音
  const round = position?.round
  useEffect(() => {
    if (phase === 'fast') {
      beep([0, 0.18, 0.36], 1175, 0.16)
      navigator.vibrate?.([200, 80, 200])
    } else if (phase === 'slow') {
      beep([0], 523, 0.6)
      navigator.vibrate?.(500)
    } else if (phase === 'done') {
      beep([0, 0.3, 0.6, 0.9], 880, 0.25)
      navigator.vibrate?.([300, 150, 300, 150, 300])
    }
  }, [phase, round])

  // 每一段最後 3 秒倒數
  useEffect(() => {
    if (ticking && seconds >= 1 && seconds <= 3) beep([0], 700, 0.08)
  }, [ticking, seconds])

  function start() {
    unlockAudio()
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

  function skip() {
    if (!run || !position) return
    const at = Date.now()
    setNow(at)
    setRun({ startedAt: at - position.endsAtMs, pausedAt: run.pausedAt === null ? null : position.endsAtMs })
  }

  const { seconds: s, rounds: r } = INTERVAL_LIMITS
  return (
    <dialog
      ref={dialog}
      aria-label={ti.title}
      onClose={onClose}
      // 計時中按 Esc 或返回手勢時不關閉，避免誤觸中斷
      onCancel={(e) => {
        if (run && phase !== 'done') e.preventDefault()
      }}
      className={`m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto transition-colors ${PHASE_STYLE[phase ?? 'setup']}`}
    >
      <div className="mx-auto flex min-h-full max-w-md flex-col px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <p className="text-xs font-semibold uppercase tracking-widest opacity-70">{ti.title}</p>
        <p className="mt-1 font-bold">{label}</p>

        {!position ? (
          <>
            <div className="mt-8 divide-y divide-line border-y border-line">
              <Stepper label={ti.fast} value={formatDuration(config.fast)} step={5} current={config.fast} limits={s} onChange={(fast) => setConfig({ ...config, fast })} />
              <Stepper label={ti.slow} value={formatDuration(config.slow)} step={5} current={config.slow} limits={s} onChange={(slow) => setConfig({ ...config, slow })} />
              <Stepper label={ti.rounds} value={String(config.rounds)} step={1} current={config.rounds} limits={r} onChange={(rounds) => setConfig({ ...config, rounds })} />
            </div>
            <p className="mt-4 text-sm">{ti.total(formatDuration(intervalTotalSeconds(config)))}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted">{initial ? ti.fromPlan : ti.custom}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted">{ti.soundHint}</p>
            <div className="mt-auto space-y-3 pt-8">
              <button type="button" onClick={start} className="w-full bg-accent py-4 text-sm font-semibold tracking-widest text-white transition-opacity hover:opacity-85">
                {ti.start}
              </button>
              <button type="button" onClick={onClose} className="w-full border border-line py-3.5 text-sm font-semibold hover:border-foreground">
                {t.common.close}
              </button>
            </div>
          </>
        ) : (
          <>
            <div role="timer" className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <p aria-live="assertive" className="text-4xl font-black">
                {ti.phases[position.phase]}
              </p>
              {position.phase === 'done' ? (
                <p className="mt-4">{ti.doneDetail(config.rounds, formatDuration(intervalTotalSeconds(config)))}</p>
              ) : (
                <>
                  <p className="mt-2 text-[6.5rem] font-black leading-none tabular-nums">{formatDuration(seconds)}</p>
                  <div className="mt-6 h-1.5 w-full bg-current/20" aria-hidden>
                    <div className="h-full bg-current" style={{ width: `${100 - (position.remainingMs / position.phaseMs) * 100}%` }} />
                  </div>
                  <p className="mt-5 text-lg font-bold tabular-nums">{ti.round(position.round, config.rounds)}</p>
                  <p className="mt-1 text-sm opacity-70">
                    {position.phase !== 'fast'
                      ? position.phase === 'slow' && position.round === config.rounds
                        ? ti.last
                        : ti.next(ti.fast, formatDuration(config.fast))
                      : ti.next(ti.slow, formatDuration(config.slow))}
                  </p>
                </>
              )}
            </div>
            {position.phase === 'done' ? (
              <div className="space-y-3">
                <button type="button" onClick={onClose} className="w-full bg-foreground py-4 text-sm font-semibold text-background transition-opacity hover:opacity-85">
                  {t.common.close}
                </button>
                <button type="button" onClick={() => setRun(null)} className="w-full border border-line py-3.5 text-sm font-semibold hover:border-foreground">
                  {ti.again}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                <RunButton onClick={() => setRun(null)}>{ti.stop}</RunButton>
                <RunButton onClick={togglePause}>{run?.pausedAt === null ? t.timer.pause : t.timer.resume}</RunButton>
                <RunButton onClick={skip}>{t.timer.skip}</RunButton>
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}

function RunButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="border border-current/40 py-4 text-sm font-semibold transition-colors hover:bg-current/15">
      {children}
    </button>
  )
}

function Stepper({
  label,
  value,
  step,
  current,
  limits,
  onChange,
}: {
  label: string
  value: string
  step: number
  current: number
  limits: { min: number; max: number }
  onChange: (value: number) => void
}) {
  const { t } = useI18n()
  const set = (n: number) => onChange(Math.min(limits.max, Math.max(limits.min, n)))
  const button = 'h-11 w-11 border border-line text-lg font-semibold hover:border-foreground disabled:opacity-40'
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-4 py-4">
      <span className="font-semibold">{label}</span>
      <span className="flex items-center gap-3">
        <button type="button" aria-label={t.interval.less(label)} disabled={current <= limits.min} onClick={() => set(current - step)} className={button}>
          −
        </button>
        <span aria-live="polite" className="w-16 text-center text-xl font-bold tabular-nums">
          {value}
        </span>
        <button type="button" aria-label={t.interval.more(label)} disabled={current >= limits.max} onClick={() => set(current + step)} className={button}>
          ＋
        </button>
      </span>
    </div>
  )
}
