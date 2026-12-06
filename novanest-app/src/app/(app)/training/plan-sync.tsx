'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { planVersionAction } from './actions'

// 手機瀏覽器回到這一頁時（切換分頁、從背景回來、往回滑），常直接顯示之前留下的畫面，
// 不會重新向伺服器取得。在課表頁換過動作後，另一個分頁的紀錄頁就會停在舊的動作名稱。
// 回到前景時確認課表版本，和畫面上的不同才重新載入；沒改過就不動，不會清掉正在輸入的紀錄。
export default function PlanSync({ planId }: { planId: string | null }) {
  const router = useRouter()
  const lastCheck = useRef(0)

  useEffect(() => {
    async function check() {
      if (document.visibilityState !== 'visible') return
      // pageshow 與 visibilitychange 可能同時觸發，短時間內只確認一次
      const now = Date.now()
      if (now - lastCheck.current < 2000) return
      lastCheck.current = now
      try {
        const current = await planVersionAction()
        if (current !== planId) router.refresh()
      } catch {
        // 離線或連線失敗：維持目前畫面，下次回到前景再確認
      }
    }
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) check()
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [planId, router])

  return null
}
