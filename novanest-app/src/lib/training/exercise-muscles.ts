// 由動作名稱判斷訓練到的肌群（主要 1、次要 0.5，和課表的計數方式相同）。
// 換成替代動作時課表上沒有它的肌群資料：先對應圖解目錄的標準名稱，再依動作類型判斷。中英文名稱都適用。
import { findCatalogEntry, matchCatalog } from './exercise-catalog'
import type { Muscle } from './plan'

export type MuscleWeights = Partial<Record<Muscle, number>>

// 由上往下取第一個符合的規則，所以容易混淆的（腿彎舉與彎舉、直立划船與划船）放在前面
const RULES: [RegExp, MuscleWeights][] = [
  // 有氧不計入肌群訓練量
  [/跑步|慢跑|快走|飛輪|滑步機|橢圓機|划船機（?有氧|登階機|爬樓梯機|treadmill|\bbike\b|cycling|elliptical|rowing machine|stair climber|jump rope|跳繩/, {}],
  [/雙槓|撐體|\bdips?\b/, { triceps: 1, chest: 0.5, shoulders: 0.5 }],
  [/(窄握|窄距|鑽石).*(臥推|挺身)|(close-grip|diamond).*(bench|push)/, { triceps: 1, chest: 0.5, shoulders: 0.5 }],
  [/三頭|碎顱|tricep|pushdown|skull ?crusher|dumbbell kickback/, { triceps: 1 }],
  [/提踵|calf raise/, { calves: 1 }],
  [/棒式|平板支撐|捲腹|抬腿|舉腿|死蟲|俄羅斯|轉體|抗旋轉|伐木|健腹輪|腹|仰臥起坐|登山者|plank|crunch|leg raise|dead bug|twist|pallof|chop|rollout|sit-?up|mountain climber|\babs?\b/, { core: 1 }],
  [/腿彎舉|腿後勾|臀腿抬升|leg curl|hamstring curl|glute-ham/, { posterior: 1 }],
  [/腿伸展|腿伸屈|leg extension/, { quads: 1 }],
  [/臀推|臀橋|後踢腿|驢踢|髖外展|髖內收|髖屈伸|側走|蚌殼|蚌式|hip thrust|glute bridge|glute kickback|abduct|adduct|lateral walk|pull-through|clamshell/, { posterior: 1 }],
  [/硬舉|早安|背部伸展|deadlift|rack pull|good morning|back extension/, { posterior: 1, back: 0.5 }],
  [/擺盪|甩擺|swing/, { posterior: 1, core: 0.5 }],
  [/蹲|腿推|倒蹬|弓步|弓箭步|跨步|登階|上箱|靠牆坐|squat|leg press|lunge|step-?up|wall sit/, { quads: 1, posterior: 0.5 }],
  [/面拉|後三角|反向飛鳥|反向蝴蝶|俯身.*飛鳥|拉開|face pull|rear.?delt|reverse (fly|pec)|pull-?apart/, { shoulders: 1, back: 0.5 }],
  [/聳肩|shrug/, { back: 1 }],
  [/側平舉|前平舉|直立划船|外旋|lateral raise|front raise|upright row|external rotation/, { shoulders: 1 }],
  [/肩推|阿諾|頭上推|過頭推|派克|shoulder press|overhead press|arnold|military press|pike push/, { shoulders: 1, triceps: 0.5 }],
  [/夾胸|飛鳥|蝴蝶機|\bfly\b|flyes|pec deck|crossover/, { chest: 1 }],
  [/臥推|胸推|地挺身|bench press|chest press|floor press|push-?ups?\b|dumbbell press|incline.*press/, { chest: 1, shoulders: 0.5, triceps: 0.5 }],
  [/直臂下拉|仰臥拉舉|straight-arm|pullover/, { back: 1 }],
  [/下拉|引體|划船|pull-?down|pull-?ups?\b|chin-?ups?\b|\brows?\b/, { back: 1, biceps: 0.5 }],
  [/彎舉|二頭|\bcurls?\b|biceps?/, { biceps: 1 }],
]

// 認不出這個動作時回傳 null
export function musclesByName(name: string): MuscleWeights | null {
  const canonical = findCatalogEntry(matchCatalog(name))?.zh ?? name
  const text = canonical.normalize('NFKC').toLowerCase()
  return RULES.find(([pattern]) => pattern.test(text))?.[1] ?? null
}
