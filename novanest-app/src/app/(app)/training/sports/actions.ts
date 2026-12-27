'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { getQuestionnaire, saveQuestionnaire } from '@/lib/training/questionnaire-store'
import { getSportPrograms } from '@/lib/training/sport-program-store'
import { isProgramSport } from '@/lib/training/sport-programs'
import { SPORTS } from '@/lib/training/sports'

// 運動頁「加進每週課表」：只更新問卷裡的運動，其他答案不變。不會自動產生課表
export async function saveWeeklySportsAction(input: unknown): Promise<{ ok: boolean }> {
  const session = await getSession()
  if (!session) redirect('/login')
  const parsed = z.array(z.enum(SPORTS)).max(SPORTS.length).safeParse(input)
  if (!parsed.success) return { ok: false }
  try {
    const [saved, { programs }] = await Promise.all([getQuestionnaire(session.userId), getSportPrograms(session.userId)])
    if (!saved) return { ok: false }
    // 有專屬教練課表的運動不在頁面的選項裡，問卷原本選過的要留著（停用專項後會再排進每週課表）
    const keep = saved.answers.sports.filter((s) => isProgramSport(s) && programs.get(s)?.plan)
    const next = new Set([...parsed.data, ...keep])
    await saveQuestionnaire(session.userId, { ...saved.answers, sports: SPORTS.filter((s) => next.has(s)) })
  } catch (e) {
    console.error('Saving weekly sports failed', e)
    return { ok: false }
  }
  revalidatePath('/training', 'layout')
  return { ok: true }
}
