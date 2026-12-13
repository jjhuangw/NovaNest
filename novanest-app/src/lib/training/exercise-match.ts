import { normalizeExerciseName } from './exercise-catalog'

// 把某一天記錄的各組對應到目前課表上的動作，回傳「課表位置 → 紀錄裡的位置（exercise_index）」。
// 先比名稱：課表調整順序或重新產生後，同一個動作的位置可能和記錄時不同；
// 名稱對不到時才看位置：當天換成其他動作，或之後在課表頁永久替換前的舊動作。
// 每個紀錄位置只對應到一個課表動作；對不到的課表動作沒有值。
export function matchLoggedExercises(
  planned: readonly { name: string }[],
  logged: readonly { exerciseIndex: number; exerciseName: string }[],
): Map<number, number> {
  // 紀錄裡各位置的動作名稱（同一個位置的各組名稱相同，取第一組）
  const loggedNames = new Map<number, string>()
  for (const s of logged) {
    if (!loggedNames.has(s.exerciseIndex)) loggedNames.set(s.exerciseIndex, normalizeExerciseName(s.exerciseName))
  }

  const result = new Map<number, number>()
  const used = new Set<number>()
  planned.forEach((e, i) => {
    const key = normalizeExerciseName(e.name)
    // 同名的紀錄優先取同一個位置
    let match = loggedNames.get(i) === key ? i : undefined
    if (match === undefined) {
      for (const [k, name] of loggedNames) {
        if (name === key && !used.has(k)) {
          match = k
          break
        }
      }
    }
    if (match !== undefined && !used.has(match)) {
      result.set(i, match)
      used.add(match)
    }
  })
  planned.forEach((_, i) => {
    if (!result.has(i) && loggedNames.has(i) && !used.has(i)) {
      result.set(i, i)
      used.add(i)
    }
  })
  return result
}
