'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { isISODate, todayISO } from '@/lib/training/dates'
import { addPhoto, countPhotos, deletePhoto } from '@/lib/photos/photos'
import { getAiLimits } from '@/lib/ai/limits'
import { jpegSize } from '@/lib/photos/jpeg'
import { MAX_EDGE, MAX_UPLOAD_BYTES, MIN_EDGE } from '@/lib/photos/limits'
import { isPose } from '@/lib/photos/poses'
import { storageConfigProblem } from '@/lib/photos/storage'
import { deleteBodyAnalysis } from '@/lib/photos/analysis-store'
import { runBodyAnalysis } from '@/lib/photos/run-analysis'
import { getI18n } from '@/lib/i18n/server'

export type UploadResult = { ok: true } | { ok: false; error: string }

export async function uploadPhotoAction(formData: FormData): Promise<UploadResult> {
  const session = await getSession()
  if (!session) redirect('/login')
  const { t: messages } = await getI18n()
  const t = messages.upload.errors

  const takenOn = formData.get('takenOn')
  if (!isISODate(takenOn) || takenOn > todayISO()) return { ok: false, error: t.date }

  const pose = formData.get('pose')
  if (!isPose(pose)) return { ok: false, error: t.pose }

  const file = formData.get('photo')
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: t.required }
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: t.serverTooBig }

  // 瀏覽器端一律縮圖並轉成 JPEG，所以這裡只接受符合尺寸的 JPEG；
  // 以檔頭判斷實際格式與尺寸，不信任瀏覽器提供的 MIME type
  const bytes = new Uint8Array(await file.arrayBuffer())
  const size = jpegSize(bytes)
  if (!size) return { ok: false, error: t.format }
  const long = Math.max(size.width, size.height)
  const short = Math.min(size.width, size.height)
  if (long > MAX_EDGE || short < MIN_EDGE) return { ok: false, error: t.dimensions }

  const weightRaw = formData.get('weightKg')
  const weight = typeof weightRaw === 'string' && weightRaw.trim() !== '' ? Number(weightRaw) : null
  if (weight !== null && (!Number.isFinite(weight) || weight < 20 || weight > 300)) return { ok: false, error: t.weight }

  const notesRaw = formData.get('notes')
  const notes = typeof notesRaw === 'string' && notesRaw.trim() ? notesRaw.trim().slice(0, 500) : null

  // 依方案限制照片張數
  const [limits, current] = await Promise.all([getAiLimits(), countPhotos(session.userId)])
  const max = limits.tiers[session.plan].photos
  if (current.count >= max) {
    return { ok: false, error: `${t.limitReached(max)}${session.plan === 'free' ? messages.aiLimit.upgrade : ''}` }
  }

  try {
    await addPhoto({
      userId: session.userId,
      takenOn,
      pose,
      weightKg: weight === null ? null : Math.round(weight * 10) / 10,
      notes,
      file: { bytes, contentType: 'image/jpeg', extension: 'jpg' },
    })
  } catch (e) {
    console.error('Photo upload failed', e)
    const problem = storageConfigProblem(e)
    if (problem) return { ok: false, error: session.role === 'admin' ? `${t.storageSetup} [${problem}]` : t.storageSetup }
    return { ok: false, error: t.failed }
  }

  revalidatePath('/progress')
  return { ok: true }
}

export async function deletePhotoAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/login')

  const id = formData.get('id')
  if (typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)) {
    await deletePhoto(session.userId, id)
  }
  revalidatePath('/progress')
}

export type AnalyzeState = { error: string } | null

export async function analyzePhotosAction(_prev: AnalyzeState, formData: FormData): Promise<AnalyzeState> {
  const session = await getSession()
  if (!session) redirect('/login')
  const { t } = await getI18n()
  const te = t.bodyAnalysis.errors
  // 照片會傳給 AI 服務，沒有同意就不分析
  if (formData.get('consent') !== '1') return { error: te.consent }

  const outcome = await runBodyAnalysis(session)
  if (outcome.ok) {
    revalidatePath('/progress')
    return null
  }
  if (outcome.reason === 'limit') {
    const personal = outcome.limit.reason === 'daily' || outcome.limit.reason === 'monthly'
    return { error: `${te.limits[outcome.limit.reason]}${personal && outcome.limit.plan === 'free' ? t.aiLimit.upgrade : ''}` }
  }
  // 照片無法分析時也用掉一次，更新畫面上的剩餘次數
  if (outcome.reason === 'unusable') revalidatePath('/progress')
  if (outcome.reason === 'unusable') return { error: outcome.tip ? `${te.unusable}${outcome.tip}` : te.unusableDefault }
  return { error: te[outcome.reason] }
}

export async function deleteAnalysisAction() {
  const session = await getSession()
  if (!session) redirect('/login')
  await deleteBodyAnalysis(session.userId)
  revalidatePath('/progress')
}
