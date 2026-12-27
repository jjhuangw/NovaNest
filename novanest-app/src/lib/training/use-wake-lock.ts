import { useEffect } from 'react'

// 計時中保持螢幕開啟；切換 App 時系統會自動放開，回來再重新取得。不支援的瀏覽器略過
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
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
  }, [active])
}
