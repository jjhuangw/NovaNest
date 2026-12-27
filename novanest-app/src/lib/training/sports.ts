// 重量訓練以外的運動：問卷的選項、課表上以時間記錄的項目，以及估算熱量用的代謝當量（MET）。
// MET 取自 Compendium of Physical Activities（2011），選一般或中等強度的項目。
export const SPORTS = [
  'running',
  'cycling',
  'swimming',
  'hiking',
  'yoga',
  'pilates',
  'dance',
  'skateboarding',
  'climbing',
  'boxing',
  'basketball',
  'badminton',
  'tennis',
  'table_tennis',
  'volleyball',
  'soccer',
] as const

// 課表上可以出現的種類：問卷的運動，加上每個訓練日最後的伸展（不是問卷選項）
export const PLAN_SPORTS = [...SPORTS, 'stretching'] as const
export type Sport = (typeof PLAN_SPORTS)[number]

export const SPORT_MET: Record<Sport, number> = {
  running: 8.3, // 跑步，約 8 km/h
  cycling: 7.5, // 騎自行車，一般
  swimming: 5.8, // 游泳來回，輕鬆到中等
  hiking: 6.0, // 健行、登山
  stretching: 2.3, // 伸展，輕度
  yoga: 2.5, // 哈達瑜伽
  pilates: 3.0, // 皮拉提斯，一般
  dance: 5.0, // 舞蹈課（芭蕾、現代、爵士）
  skateboarding: 5.0, // 滑板，一般、中等強度
  climbing: 5.8, // 攀岩，低到中等難度
  boxing: 5.5, // 拳擊，打沙包
  basketball: 6.5, // 籃球，一般
  badminton: 5.5, // 羽球，一般
  tennis: 7.3, // 網球，一般
  table_tennis: 4.0, // 桌球
  volleyball: 4.0, // 排球
  soccer: 7.0, // 足球，休閒
}

// 比重量訓練（MET 3.5）輕的運動（瑜珈、皮拉提斯）：只有這類運動的日子，飲食目標以休息日的活動量計算
export function isLightSport(sport: Sport | undefined): boolean {
  return sport !== undefined && SPORT_MET[sport] < 3.5
}

export function isSport(value: unknown): value is Sport {
  return typeof value === 'string' && (PLAN_SPORTS as readonly string[]).includes(value)
}

// 以時間記錄的項目：其他運動，以及次數寫成「20 分鐘」的有氧。紀錄時只填分鐘數，不填重量。
export function isTimed(exercise: { reps: string; sport?: Sport } | undefined): boolean {
  return Boolean(exercise && (exercise.sport || /分鐘|min/i.test(exercise.reps)))
}

// 運動頁的分類（每種運動剛好屬於一類）
export const SPORT_CATEGORIES = {
  endurance: ['running', 'cycling', 'swimming', 'hiking', 'dance'],
  mindBody: ['yoga', 'pilates'],
  ball: ['basketball', 'badminton', 'tennis', 'table_tennis', 'volleyball', 'soccer'],
  skill: ['skateboarding', 'climbing', 'boxing'],
} as const satisfies Record<string, readonly (typeof SPORTS)[number][]>
