'use client'

import { useActionState } from 'react'
import { useI18n } from '@/lib/i18n/client'
import { analyzePhotosAction, deleteAnalysisAction, type AnalyzeState } from './actions'
import { GenerateButton } from '../training/setup/generate-button'

// 開始分析：照片會傳給 AI 服務，所以每次都要勾選同意
export default function AnalyzeForm({
  again,
  hasNewPhotos,
  quota,
  blocked,
}: {
  again: boolean
  hasNewPhotos: boolean
  quota: string | null
  blocked: string | null
}) {
  const { t } = useI18n()
  const ta = t.bodyAnalysis
  const [state, formAction] = useActionState<AnalyzeState, FormData>(analyzePhotosAction, null)

  return (
    <form action={formAction} className="max-w-3xl border border-line p-6">
      {again && hasNewPhotos && <p className="mb-4 text-sm font-semibold">{ta.newPhotos}</p>}
      <p className="text-sm leading-relaxed">{ta.which}</p>
      {!blocked && (
        <label className="mt-4 flex items-start gap-3 text-sm leading-relaxed">
          <input type="checkbox" name="consent" value="1" required className="mt-1 h-4 w-4 shrink-0 accent-foreground" />
          <span>{ta.consent}</span>
        </label>
      )}
      {blocked ? (
        <p className="mt-4 border-l-2 border-accent bg-stone px-3 py-2 text-sm text-accent">{blocked}</p>
      ) : (
        quota && <p className="mt-4 text-xs font-semibold">{quota}</p>
      )}
      {state?.error && (
        <p role="alert" className="mt-4 border-l-2 border-accent bg-stone px-3 py-2 text-sm text-accent">
          {state.error}
        </p>
      )}
      <div className="mt-5">
        <GenerateButton label={again ? ta.again : ta.start} pendingLabel={ta.pending} primary={!again || hasNewPhotos} disabled={blocked !== null} />
      </div>
    </form>
  )
}

export function DeleteAnalysisButton() {
  const { t } = useI18n()
  return (
    <form
      action={deleteAnalysisAction}
      onSubmit={(e) => {
        if (!window.confirm(t.bodyAnalysis.confirmDelete)) e.preventDefault()
      }}
    >
      <button type="submit" className="text-xs text-muted underline underline-offset-4 hover:text-accent">
        {t.bodyAnalysis.delete}
      </button>
    </form>
  )
}
