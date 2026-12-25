import 'server-only'
import { unstable_rethrow } from 'next/navigation'
import { and, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db/client'
import { bodyPhotos } from '@/lib/db/schema'
import { isPose, type Pose } from './poses'
import { SIGNED_URL_TTL_SECONDS, storage } from './storage'

export interface PhotoView {
  id: string
  takenOn: string
  pose: Pose
  weightKg: number | null
  notes: string | null
  url: string | null
}

export interface PhotoRecord {
  takenOn: string
  pose: Pose
  weightKg: number | null
  storagePath: string
}

// 依拍攝日期新到舊列出，不產生網址（給教練分析挑照片用）
export async function listPhotoRecords(userId: string): Promise<PhotoRecord[]> {
  const rows = await db
    .select({ takenOn: bodyPhotos.takenOn, pose: bodyPhotos.pose, weightKg: bodyPhotos.weightKg, storagePath: bodyPhotos.storagePath })
    .from(bodyPhotos)
    .where(eq(bodyPhotos.userId, userId))
    .orderBy(desc(bodyPhotos.takenOn), desc(bodyPhotos.createdAt))
  return rows.map((r) => ({ ...r, pose: isPose(r.pose) ? r.pose : 'front', weightKg: r.weightKg === null ? null : Number(r.weightKg) }))
}

export async function downloadPhoto(path: string): Promise<Uint8Array> {
  const { data, error } = await storage().download(path)
  if (error) throw error
  return new Uint8Array(await data.arrayBuffer())
}

// 依拍攝日期新到舊列出，並附上短效簽章網址
export async function listPhotos(userId: string): Promise<PhotoView[]> {
  const rows = await db
    .select()
    .from(bodyPhotos)
    .where(eq(bodyPhotos.userId, userId))
    .orderBy(desc(bodyPhotos.takenOn), desc(bodyPhotos.createdAt))
  if (rows.length === 0) return []

  // 儲存空間沒設定或暫時連不上時仍列出紀錄，只是沒有圖片，不讓整頁打不開
  let urls = new Map<string | null, string | null>()
  try {
    const { data, error } = await storage().createSignedUrls(
      rows.map((r) => r.storagePath),
      SIGNED_URL_TTL_SECONDS,
    )
    if (error) throw error
    urls = new Map(data.map((d) => [d.path, d.signedUrl]))
  } catch (e) {
    // Next.js 結束預先渲染時會中斷 fetch，Supabase 把它包在 originalError，要交還給 Next.js 處理
    unstable_rethrow((e as { originalError?: unknown }).originalError ?? e)
    console.error('Signing photo URLs failed', e)
  }

  return rows.map((r) => ({
    id: r.id,
    takenOn: r.takenOn,
    pose: isPose(r.pose) ? r.pose : 'front',
    weightKg: r.weightKg === null ? null : Number(r.weightKg),
    notes: r.notes,
    url: urls.get(r.storagePath) ?? null,
  }))
}

export async function countPhotos(userId: string) {
  const rows = await db.select({ takenOn: bodyPhotos.takenOn }).from(bodyPhotos).where(eq(bodyPhotos.userId, userId)).orderBy(desc(bodyPhotos.takenOn))
  return { count: rows.length, latest: rows[0]?.takenOn ?? null }
}

export async function addPhoto(input: {
  userId: string
  takenOn: string
  pose: Pose
  weightKg: number | null
  notes: string | null
  file: { bytes: Uint8Array; contentType: string; extension: string }
}) {
  const path = `${input.userId}/${crypto.randomUUID()}.${input.file.extension}`
  const { error } = await storage().upload(path, input.file.bytes, { contentType: input.file.contentType, upsert: false })
  if (error) throw error

  try {
    await db.insert(bodyPhotos).values({
      userId: input.userId,
      takenOn: input.takenOn,
      pose: input.pose,
      storagePath: path,
      weightKg: input.weightKg === null ? null : String(input.weightKg),
      notes: input.notes,
    })
  } catch (e) {
    // 資料寫入失敗時移除已上傳的檔案，避免留下孤兒檔
    await storage().remove([path])
    throw e
  }
}

// 只刪除屬於該使用者的照片
export async function deletePhoto(userId: string, photoId: string) {
  // 先確認儲存空間可用，避免只刪掉紀錄卻留下照片檔案
  const files = storage()
  const [row] = await db
    .delete(bodyPhotos)
    .where(and(eq(bodyPhotos.id, photoId), eq(bodyPhotos.userId, userId)))
    .returning({ storagePath: bodyPhotos.storagePath })
  if (!row) return false
  const { error } = await files.remove([row.storagePath])
  if (error) console.error('Failed to remove photo file', row.storagePath, error)
  return true
}
