// 計時器的提示音，組間休息與間歇計時共用。只在瀏覽器使用
let audioContext: AudioContext | null = null

// 瀏覽器只允許在使用者操作時啟用音效，所以在按下開始時先建立 AudioContext
export function unlockAudio() {
  try {
    audioContext ??= new AudioContext()
    if (audioContext.state === 'suspended') void audioContext.resume()
  } catch {
    audioContext = null
  }
}

// 依序播放幾聲短音；offsets 為每一聲開始的秒數
export function beep(offsets: number[] = [0, 0.3, 0.6], frequency = 880, length = 0.2) {
  if (!audioContext) return
  const now = audioContext.currentTime
  for (const offset of offsets) {
    const osc = audioContext.createOscillator()
    const gain = audioContext.createGain()
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.3, now + offset)
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + length)
    osc.connect(gain).connect(audioContext.destination)
    osc.start(now + offset)
    osc.stop(now + offset + length)
  }
}
