import Link from 'next/link'
import { connection } from 'next/server'
import { allowanceStatus, getAiLimits, getUsageTimes, type AllowanceStatus } from '@/lib/ai/limits'
import { loadForUser, type Session } from '@/lib/auth/session'
import { getQuestionnaire } from '@/lib/training/questionnaire-store'
import { SavedToast } from '@/components/form-feedback'
import { DAY_KEYS, formatDuration, isDayKey, type DietAdvice } from '@/lib/training/plan'
import { getBodyAnalysis } from '@/lib/photos/analysis-store'
import { REVISION_NOTE_MAX } from '@/lib/training/generate'
import type { Questionnaire } from '@/lib/training/questionnaire'
import { getBodyData, type BodyData } from '@/lib/user/profile'
import type { Messages } from '@/lib/i18n/messages'
import { getActivePlan } from '@/lib/training/plan-store'
import { planText } from '@/lib/training/plan-copy'
import { getI18n } from '@/lib/i18n/server'
import { formatDate, formatDateTime, isoDateOf, todayISO, todayKey } from '@/lib/training/dates'
import { matchCatalog } from '@/lib/training/exercise-catalog'
import { reportPlanNote } from '@/lib/training/report-note'
import { getTrainingReport } from '@/lib/training/report-store'
import { isTimed } from '@/lib/training/sports'
import PageHeader, { HeaderStat, HeaderStats } from '@/components/page-header'
import { stretchesOf } from '@/lib/training/stretching'
import { getGuides, guideKey } from '@/lib/training/exercise-guide'
import { translatePlanAction } from './actions'
import ExerciseGuide from './exercise-guide'
import PlanSync from './plan-sync'
import RegeneratePlan, { type RegenerateFact } from './regenerate-plan'
import SwapField from './swap-field'
import TranslateButton from './translate-button'

export const instant = false
// 「產生新的課表」在這個頁面執行，產生課表約需 1–2 分鐘
export const maxDuration = 300

export default async function TrainingPage(props: PageProps<'/training'>) {
  const { day, generated, translate, plan: planParam, from } = await props.searchParams
  // 「今天」必須依每次請求計算，不能在預先渲染時決定
  await connection()
  const today = todayKey()
  const selected = isDayKey(day) ? day : today
  const {
    session,
    data: [{ locale, t }, questionnaire, active, guides, body, limits, planUses, suggestion],
  } = await loadForUser((userId) =>
    Promise.all([
      getI18n(),
      getQuestionnaire(userId),
      getActivePlan(userId),
      // 這一天各動作已產生過的說明（課表與語系也是同一個請求內快取的結果）
      Promise.all([getActivePlan(userId), getI18n()]).then(([a, { locale }]) =>
        getGuides(a.plan.days.find((d) => d.day === selected)?.exercises.map((e) => e.name) ?? [], locale),
      ),
      // 「產生新的課表」要顯示的體重與剩餘次數
      getBodyData(userId),
      getAiLimits(),
      getUsageTimes(userId, 'plan'),
      // 從體態頁的教練分析過來時，把建議的調整帶進表單
      // 從訓練報告過來時也一樣
      from === 'analysis'
        ? getBodyAnalysis(userId).then((a) => ({ note: a.saved?.analysis.planNote ?? null, source: 'analysis' as const }))
        : from === 'report'
          ? Promise.all([getTrainingReport(userId, todayISO()), getI18n()]).then(([r, { t }]) => ({
              note: r.page ? reportPlanNote(r.page.report, t) : null,
              source: 'report' as const,
            }))
          : null,
    ]),
  )
  const { plan } = active
  const text = planText(locale, plan, active.translation)
  // AI 課表的語言和目前語系不同、也還沒有翻譯時，提供翻譯
  const needsTranslation = active.generated && active.locale !== null && active.locale !== locale && !active.translation
  const translateError =
    typeof translate === 'string'
      ? `${t.training.translateErrors[translate] ?? t.training.translateErrors.failed}${translate.startsWith('limit_') && planParam === 'free' ? t.aiLimit.upgrade : ''}`
      : null
  const current = plan.days.find((d) => d.day === selected)!
  const isRest = current.exercises.length === 0
  // 有 AI 課表也存過問卷時，可以不重填問卷直接產生新的課表
  const regenerate =
    active.generated && questionnaire
      ? regenerateProps(questionnaire.answers, body, allowanceStatus(limits, session, 'plan', planUses), session, t)
      : null

  return (
    <div>
      <PlanSync planId={active.id} />
      <PageHeader eyebrow="Training plan" title={text.title} intro={text.goal}>
        <HeaderStats>
          <HeaderStat label={t.training.weightGoal} value={<span className="text-base sm:text-xl">{`${plan.currentWeightKg} → ${plan.targetWeightKg} kg`}</span>} />
          <HeaderStat label={t.training.frequency} value={<span className="text-base sm:text-xl">{t.training.perWeek(plan.daysPerWeek)}</span>} />
          <HeaderStat label={t.training.duration} value={<span className="text-base sm:text-xl">{text.sessionLength}</span>} />
        </HeaderStats>
        <p className="mt-4 text-xs text-muted">
          {active.createdAt ? t.training.generatedOn(formatDate(isoDateOf(active.createdAt))) : t.training.sampleNotice}
          {' · '}
          <Link href="/training/sports" className="font-semibold text-foreground underline underline-offset-4">
            {t.sportPlans.hubLink}
          </Link>
          {regenerate && (
            <>
              {' · '}
              <a href="#new-plan" className="font-semibold text-foreground underline underline-offset-4">
                {t.training.regenerate.jump}
              </a>
            </>
          )}
        </p>
      </PageHeader>

      {(needsTranslation || active.translation) && (
        <section className="mx-auto max-w-6xl px-6 pt-8">
          {needsTranslation ? (
            <form action={translatePlanAction} className="flex flex-col gap-3 border border-line p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm">{t.training.translatePrompt}</p>
              <TranslateButton label={t.training.translate} pendingLabel={t.training.translating} />
            </form>
          ) : (
            <p className="text-xs text-muted">{t.training.translatedNote}</p>
          )}
          {translateError && <p className="mt-3 border-l-2 border-accent bg-stone px-3 py-2 text-sm text-accent">{translateError}</p>}
        </section>
      )}

      {typeof generated === 'string' && <SavedToast key={generated} savedAt={generated} message={t.training.generatedToast} />}

      {!active.generated && (
      <section className="mx-auto max-w-6xl px-6 pt-8 sm:pt-12">
        <div className="flex flex-col gap-4 border border-line p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold">{questionnaire ? t.setup.cta.doneTitle : t.setup.cta.title}</h2>
            <p className="mt-1 text-sm text-muted">{questionnaire ? t.setup.cta.doneDesc : t.setup.cta.desc}</p>
          </div>
          <Link
            href="/training/setup"
            className="shrink-0 bg-foreground px-8 py-3 text-center text-xs font-semibold uppercase tracking-widest text-background transition-opacity hover:opacity-85"
          >
            {questionnaire ? t.setup.cta.doneButton : t.setup.cta.button}
          </Link>
        </div>
      </section>
      )}

      <section className="mx-auto max-w-6xl px-6 py-8 sm:py-12">
        <nav aria-label={t.training.chooseDay}>
          <ol className="grid grid-cols-7 border-b border-line sm:flex sm:gap-1">
            {DAY_KEYS.map((key) => {
              const active = key === selected
              return (
                <li key={key}>
                  <Link
                    href={`/training?day=${key}`}
                    scroll={false}
                    aria-current={active ? 'page' : undefined}
                    className={`-mb-px block border-b-2 px-1 pb-3 pt-1 text-center transition-colors sm:px-4 sm:text-left ${
                      active ? 'border-foreground' : 'border-transparent text-muted hover:text-foreground'
                    }`}
                  >
                    <span className="flex items-center justify-center gap-1 text-sm font-bold sm:justify-start sm:gap-1.5">
                      {t.days[key]}
                      {key === today && <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-label={t.common.today} />}
                    </span>
                    <span className="hidden text-xs sm:block">{text.day(key).title}</span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </nav>

        <div className="mt-10 grid gap-10 lg:grid-cols-[2fr_1fr]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-2xl font-bold">
                {t.days[current.day]}・{text.day(current.day).title}
              </h2>
              {!isRest && (
                <Link
                  href="/training/log"
                  className="bg-foreground px-6 py-3 text-xs font-semibold uppercase tracking-widest text-background transition-opacity hover:opacity-85"
                >
                  {t.training.logToday}
                </Link>
              )}
            </div>
            {isRest ? (
              <p className="mt-6 bg-stone px-6 py-10 text-center text-muted">{t.training.restDay}</p>
            ) : (
              <ol className="mt-6 divide-y divide-line border-y border-line">
                {current.exercises.map((e, i) => {
                  const guide = guides.get(guideKey(e.name)) ?? null
                  const imageId = guide?.catalogId ?? matchCatalog(e.name)
                  const stretches = stretchesOf(e, current)
                  return (
                    <li key={e.name} className="py-4">
                      <div className="flex items-start gap-3 sm:gap-4">
                        <span className="w-6 shrink-0 pt-0.5 text-sm font-semibold text-muted">{String(i + 1).padStart(2, '0')}</span>
                        {imageId && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/exercises/${imageId}-0.webp`}
                            alt=""
                            width={72}
                            height={48}
                            loading="lazy"
                            className="h-10 w-[60px] shrink-0 bg-stone object-cover sm:h-12 sm:w-[72px]"
                          />
                        )}
                        <div className="min-w-0 flex-1 font-semibold">
                          {text.exercise(e.name)}
                          {e.cue && <span className="mt-1 block text-xs font-normal text-foreground/80">{t.training.cue(text.cue(e.name, e.cue)!)}</span>}
                          {e.substitute && (
                            <span className="mt-1 flex items-center gap-2 text-xs font-normal text-muted">
                              {/* 替代動作有示範圖時附上縮圖（原文名稱比對，翻譯後的名稱也試一次） */}
                              {(() => {
                                const subImage = matchCatalog(e.substitute) ?? matchCatalog(text.substitute(e.name, e.substitute)!)
                                return subImage ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={`/exercises/${subImage}-0.webp`} alt="" width={36} height={24} loading="lazy" className="h-6 w-9 shrink-0 bg-stone object-cover" />
                                ) : null
                              })()}
                              {t.training.substitute(text.substitute(e.name, e.substitute)!)}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 pt-0.5 text-right text-sm tabular-nums">
                          {isTimed(e) ? t.training.timedVolume(e.sets, text.reps(e.name, e.reps)) : t.training.volume(e.sets, text.reps(e.name, e.reps), e.perSide)}
                          {!(isTimed(e) && e.sets === 1) && (
                            <span className="block text-xs text-muted">{t.training.restFor(formatDuration(e.restSeconds))}</span>
                          )}
                        </span>
                      </div>
                      {/* 說明展開後占滿整列，只和編號對齊縮排 */}
                      <div className="pl-9 sm:pl-10">
                        {/* 伸展項目：逐一列出動作的示範圖與說明 */}
                        {stretches.length > 0 && (
                          <ul className="mt-3 space-y-3 border-l border-line pl-4">
                            {stretches.map((s) => (
                              <li key={s.id}>
                                <div className="flex items-center gap-3">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={`/exercises/${s.id}-1.webp`} alt="" width={60} height={40} loading="lazy" className="h-10 w-[60px] shrink-0 bg-stone object-cover" />
                                  <span className="min-w-0 text-sm font-semibold">
                                    {s.name[locale]}
                                    <span className="block text-xs font-normal text-muted">{s.muscles.map((m) => t.muscles[m]).join(t.setup.listSeparator)}</span>
                                  </span>
                                </div>
                                <ExerciseGuide
                                  name={s.name[locale]}
                                  displayName={s.name[locale]}
                                  catalogId={s.id}
                                  initialGuide={{ sections: s.guide[locale], catalogId: s.id }}
                                  stretch
                                />
                              </li>
                            ))}
                          </ul>
                        )}
                        {/* 瑜珈、滑板等其他運動不需要動作教學 */}
                        {!e.sport && <ExerciseGuide name={e.name} displayName={text.exercise(e.name)} catalogId={imageId} initialGuide={guide} />}
                        {!e.sport && (
                          <SwapField
                            mode="plan"
                            canEdit={active.generated}
                            day={current.day}
                            exerciseIndex={i}
                            exerciseName={e.name}
                            exerciseLabel={text.exercise(e.name)}
                            planSubstitute={text.substitute(e.name, e.substitute)}
                          />
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>

          <aside className="border-l-2 border-accent pl-6">
            <h3 className="text-xs font-semibold uppercase tracking-widest">{isRest ? t.training.todayPlan : t.training.focus}</h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed">
              {text.day(current.day).notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </aside>
        </div>
      </section>

      {/* 預估時程與安全提醒：放在每天的課表之後，先讓使用者看到今天要做什麼 */}
      {active.generated && <PlanExtras timeline={text.timeline} safetyNotes={text.safetyNotes} t={t} />}

      {text.diet && <DietSection diet={text.diet} t={t} />}

      <section className="border-t border-line">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <h2 className="text-2xl font-bold">{t.training.principles}</h2>
          <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {text.guidelines.map((g) => (
              <div key={g.title}>
                <h3 className="text-xs font-semibold uppercase tracking-widest">{g.title}</h3>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted marker:text-line">
                  {g.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 bg-stone p-6">
            <h3 className="text-xs font-semibold uppercase tracking-widest">{t.training.weeklyTracking}</h3>
            <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
              {text.weeklyTracking.map((item) => (
                <li key={item}>・{item}</li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted">{t.training.weeklyTrackingNote}</p>
          </div>
          {active.generated && !regenerate && (
            <Link href="/training/setup" className="mt-8 inline-block text-sm font-semibold underline underline-offset-4">
              {t.training.redo}
            </Link>
          )}
        </div>
      </section>

      {regenerate && <RegeneratePlan {...regenerate} noteMax={REVISION_NOTE_MAX} suggestedNote={suggestion?.note ?? null} suggestedFrom={suggestion?.source ?? null} />}
    </div>
  )
}

// 「產生新的課表」顯示的資料：這次會用到的問卷答案與體重、還能產生幾次（用完時改為何時可以再產生）
function regenerateProps(answers: Questionnaire, body: BodyData, status: AllowanceStatus, session: Session, t: Messages) {
  const ts = t.setup
  const tr = t.training.regenerate
  const join = (items: string[]) => items.join(ts.listSeparator)
  const days = answers.days.length ? join(DAY_KEYS.filter((d) => answers.days.includes(d)).map((d) => t.days[d])) : ts.daysAny
  const equipment = answers.venue === 'home' && answers.equipment.length ? `・${join(answers.equipment.map((e) => ts.equipmentItems[e]))}` : ''
  const facts: RegenerateFact[] = [
    { label: tr.goal, value: ts.goals[answers.goal].label },
    { label: tr.schedule, value: ts.scheduleSummary(ts.hours(answers.weeklyHours), days, ts.times[answers.timeOfDay]) },
    { label: tr.venue, value: ts.venues[answers.venue].label + equipment },
    { label: tr.sports, value: answers.sports.length ? join(answers.sports.map((s) => ts.sportItems[s])) : ts.sportsNone },
    {
      label: tr.weight,
      value: body.weightKg === null ? ts.notAnswered : `${body.weightKg} kg${body.weighedOn ? tr.weighedOn(body.weighedOn.replaceAll('-', '/')) : ''}`,
      link: { href: '/settings', label: tr.updateWeight },
    },
  ]
  const period = t.plans.periods[status.period]
  const blocked =
    !status.unlimited && status.remaining === 0
      ? `${tr.usedUp(status.limit, status.period, status.nextAt ? formatDateTime(status.nextAt) : null)}${session.plan === 'free' ? t.aiLimit.upgrade : ''}`
      : null
  const quota = status.unlimited ? tr.unlimited : tr.remaining(status.remaining, status.limit, period)
  return { facts, quota, blocked }
}

// AI 課表的預估時程與安全提醒
function PlanExtras({ timeline, safetyNotes, t }: { timeline?: string; safetyNotes?: string[]; t: Messages }) {
  if (!timeline && !safetyNotes?.length) return null
  return (
    <section className="mx-auto grid max-w-6xl gap-6 px-6 pb-12 md:grid-cols-2">
      {timeline && (
        <div className="border border-line p-6">
          <h2 className="text-xs font-semibold uppercase tracking-widest">{t.training.timeline}</h2>
          <p className="mt-3 text-sm leading-relaxed">{timeline}</p>
        </div>
      )}
      {safetyNotes && safetyNotes.length > 0 && (
        <div className="border-l-2 border-accent bg-stone p-6">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-accent">{t.training.safety}</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed">
            {safetyNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function DietSection({ diet, t }: { diet: DietAdvice; t: Messages }) {
  return (
    <section className="border-t border-line">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-2xl font-bold">{t.training.dietTitle}</h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed">{diet.summary}</p>
        <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {diet.meals.map((m) => (
            <div key={m.meal}>
              <h3 className="text-xs font-semibold uppercase tracking-widest">{t.training.meals[m.meal]}</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted marker:text-line">
                {m.ideas.map((idea) => (
                  <li key={idea}>{idea}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {diet.avoid.length > 0 && (
          <p className="mt-8 border-l-2 border-accent bg-stone px-4 py-3 text-sm">
            <span className="font-semibold">{t.training.dietAvoid}</span>
            {diet.avoid.join(t.setup.listSeparator)}
          </p>
        )}
      </div>
    </section>
  )
}
