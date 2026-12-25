import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// 體態照片存放在私有 bucket，只能由伺服器以 service role 存取，
// 再對已登入的本人發出短效簽章網址。
export const PHOTO_BUCKET = 'body-photos'
export const SIGNED_URL_TTL_SECONDS = 60 * 60

// 環境變數沒有設定：重試也不會成功，要由管理員處理
export class StorageConfigError extends Error {}

// 儲存空間設定有問題時回傳原因（給管理員看，不含金鑰）；其他暫時性的錯誤回傳 null
export function storageConfigProblem(e: unknown): string | null {
  if (e instanceof StorageConfigError) return e.message
  const message = e instanceof Error ? e.message : ''
  if (/bucket not found/i.test(message)) return `Bucket "${PHOTO_BUCKET}" not found`
  if (/invalid supabaseurl/i.test(message)) return 'SUPABASE_URL is not a valid URL'
  if (/jws|jwt|signature|api key|unauthorized|row-level security/i.test(message)) return `SUPABASE_SERVICE_ROLE_KEY was rejected (${message})`
  return null
}

let client: SupabaseClient | null = null

export function storage() {
  if (!client) {
    const url = process.env.SUPABASE_URL?.trim()
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    const missing = [!url && 'SUPABASE_URL', !key && 'SUPABASE_SERVICE_ROLE_KEY'].filter(Boolean)
    if (!url || !key) throw new StorageConfigError(`${missing.join(', ')} is not set`)
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  }
  return client.storage.from(PHOTO_BUCKET)
}
