'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

// 看過哪一期報告記在瀏覽器（localStorage），以帳號區分；讀不到時（例如無痕模式）照常顯示通知
const keyFor = (userId: string) => `novanest:seen-report:${userId}`

// 放在報告頁：打開最新一期後，首頁就不再通知
export function MarkReportSeen({ userId, from }: { userId: string; from: string }) {
  useEffect(() => {
    try {
      window.localStorage.setItem(keyFor(userId), from)
    } catch {}
  }, [userId, from])
  return null
}

export function ReportNotice({ userId, from, title, cta }: { userId: string; from: string; title: string; cta: string }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let seen: string | null = null
    try {
      seen = window.localStorage.getItem(keyFor(userId))
    } catch {}
    // 只在載入後判斷，伺服器與瀏覽器第一次渲染的內容才會一致
    const timer = window.setTimeout(() => setVisible(seen !== from), 0)
    return () => window.clearTimeout(timer)
  }, [userId, from])

  if (!visible) return null
  return (
    <aside className="border-b border-line bg-stone">
      <Link href="/training/report" className="group mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <span className="text-sm font-semibold">
          <span aria-hidden className="mr-2 inline-block h-2 w-2 rounded-full bg-accent align-middle" />
          {title}
        </span>
        <span className="shrink-0 text-xs font-semibold uppercase tracking-widest underline-offset-4 group-hover:underline">{cta} →</span>
      </Link>
    </aside>
  )
}
