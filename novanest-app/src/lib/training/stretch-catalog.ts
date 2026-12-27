// 伸展動作目錄：課表的「訓練後伸展」從這裡挑動作，課表頁顯示示範圖與說明（不呼叫 AI、不計次數）。
// 圖片和重訓動作一樣取自 free-exercise-db，放在 public/exercises/{id}-0.webp（起始）與 -1.webp（結束）。
// 名稱同時寫在教練的 prompt（trainer-prompt.ts「訓練後伸展」），改名稱時要一起改。
import type { Locale } from '@/lib/i18n/config'
import type { GuideSections } from './exercise-guide'
import type { Muscle } from './plan'

export interface Stretch {
  id: string
  name: Record<Locale, string>
  muscles: Muscle[]
  // 其他叫法；由上往下比對，較明確的動作放在前面
  pattern: RegExp
  guide: Record<Locale, GuideSections>
}

export const STRETCHES: Stretch[] = [
  {
    id: "Elbows_Back",
    name: { 'zh-TW': "站姿擴胸伸展", en: "Standing chest opener" },
    muscles: ["chest"],
    pattern: /擴胸|胸部伸展|胸大肌伸展|門框|chest (opener|stretch)|doorway|pec stretch/i,
    guide: {
      'zh-TW': {
        setup: [
          "站直，雙腳與臀部同寬，膝蓋放鬆。",
          "雙手扶在下背，手指朝下。",
        ],
        steps: [
          "肩膀往後、往下放。",
          "吐氣，把兩邊手肘慢慢往後靠近，胸口往前打開。",
          "停留時保持自然呼吸，結束後慢慢放開。",
        ],
        force: [
          "胸口前側和肩膀前側有拉開的感覺。",
          "吐氣時再多打開一點點，不要用力硬夾。",
        ],
        mistakes: [
          "下背跟著往後拱 → 腹部輕輕收緊，只打開胸口。",
          "聳肩 → 先把肩膀往下放，再夾手肘。",
        ],
      },
      en: {
        setup: [
          "Stand tall with your feet hip-width apart and knees soft.",
          "Place your hands on your lower back, fingers pointing down.",
        ],
        steps: [
          "Roll your shoulders back and down.",
          "Breathe out and slowly draw your elbows toward each other, opening your chest.",
          "Keep breathing as you hold, then release slowly.",
        ],
        force: [
          "You should feel it across the front of your chest and shoulders.",
          "Open a little further on each breath out. Don’t force it.",
        ],
        mistakes: [
          "Arching your lower back → brace your abs lightly and open only the chest.",
          "Shrugging → drop your shoulders before you squeeze your elbows.",
        ],
      },
    },
  },
  {
    id: "Childs_Pose",
    name: { 'zh-TW': "嬰兒式", en: "Child’s pose" },
    muscles: ["back"],
    pattern: /嬰兒式|child.?s pose/i,
    guide: {
      'zh-TW': {
        setup: [
          "跪在墊子上，腳背貼地，膝蓋與臀部同寬。",
          "膝蓋不舒服時，在大腿和小腿之間墊一條毛巾。",
        ],
        steps: [
          "臀部往後坐向腳跟。",
          "上半身往前趴，雙手往前伸，額頭靠近墊子。",
          "停留時每次吐氣，臀部再往後沉一點。",
        ],
        force: [
          "背部兩側和下背有拉長的感覺。",
          "肩頸放鬆，慢慢用鼻子吸氣、嘴巴吐氣。",
        ],
        mistakes: [
          "臀部翹高 → 膝蓋再打開一點，先讓臀部往後坐。",
          "脖子用力撐著 → 額頭靠在墊子或手背上。",
        ],
      },
      en: {
        setup: [
          "Kneel on a mat with the tops of your feet down and knees hip-width apart.",
          "If your knees are uncomfortable, put a towel between your thighs and calves.",
        ],
        steps: [
          "Sit your hips back toward your heels.",
          "Fold forward, reach your arms out in front and lower your forehead toward the mat.",
          "Let your hips sink back a little more on each breath out.",
        ],
        force: [
          "You should feel your lower back and the sides of your back lengthen.",
          "Relax your neck and shoulders. Breathe in through your nose and out through your mouth.",
        ],
        mistakes: [
          "Hips lifting high → widen your knees and sit back first.",
          "Holding your neck up → rest your forehead on the mat or your hands.",
        ],
      },
    },
  },
  {
    id: "Cat_Stretch",
    name: { 'zh-TW': "貓式拱背伸展", en: "Cat stretch" },
    muscles: ["back"],
    pattern: /貓式|貓牛|拱背|\bcat\b/i,
    guide: {
      'zh-TW': {
        setup: [
          "四足跪姿，手在肩膀正下方，膝蓋在臀部正下方。",
          "背部先保持平直。",
        ],
        steps: [
          "吐氣，腹部收緊，把背往天花板拱起，頭自然下垂。",
          "停留並慢慢呼吸。",
          "吸氣，回到背部平直的位置。",
        ],
        force: [
          "中背和下背有往上撐開的感覺。",
          "手掌輕輕推地，肩胛骨之間會更有感覺。",
        ],
        mistakes: [
          "只有低頭、背沒有動 → 先收腹、尾骨往下捲，再低頭。",
          "手肘彎曲 → 手臂伸直推地，但不要鎖死。",
        ],
      },
      en: {
        setup: [
          "Start on all fours with your hands under your shoulders and knees under your hips.",
          "Begin with a flat back.",
        ],
        steps: [
          "Breathe out, brace your abs and round your back toward the ceiling, letting your head hang.",
          "Hold and breathe slowly.",
          "Breathe in and return to a flat back.",
        ],
        force: [
          "You should feel your mid and lower back open upward.",
          "Press lightly into the floor to feel it more between your shoulder blades.",
        ],
        mistakes: [
          "Only dropping your head → brace your abs and tuck your tailbone first.",
          "Bending your elbows → keep your arms long, but not locked.",
        ],
      },
    },
  },
  {
    id: "One_Arm_Against_Wall",
    name: { 'zh-TW': "扶牆背闊肌伸展", en: "Wall lat stretch" },
    muscles: ["back"],
    pattern: /背闊肌|闊背|\blats?\b/i,
    guide: {
      'zh-TW': {
        setup: [
          "面向牆站立，距離約一個腳掌。",
          "一手舉高、手肘彎曲，前臂靠在牆上。",
        ],
        steps: [
          "前臂固定在牆上，身體慢慢往牆的方向靠。",
          "感覺到腋下外側拉開時停住。",
          "完成後換邊。",
        ],
        force: [
          "腋下到背部外側有拉長的感覺。",
          "往那一側肋骨吸氣，會更有感覺。",
        ],
        mistakes: [
          "肩膀前側夾痛 → 手放低一點，或站遠一點。",
          "用下背往前頂 → 腹部收緊，用整個身體靠近牆。",
        ],
      },
      en: {
        setup: [
          "Stand facing a wall, about a foot’s length away.",
          "Raise one arm, bend the elbow and rest your forearm on the wall.",
        ],
        steps: [
          "Keep the forearm still and slowly lean your body toward the wall.",
          "Stop when you feel a stretch below your armpit.",
          "Switch sides.",
        ],
        force: [
          "You should feel it from your armpit down the outer side of your back.",
          "Breathe into the ribs on that side to feel it more.",
        ],
        mistakes: [
          "Pinching at the front of the shoulder → lower your arm or stand further away.",
          "Pushing from your lower back → brace your abs and lean with your whole body.",
        ],
      },
    },
  },
  {
    id: "Shoulder_Stretch",
    name: { 'zh-TW': "橫臂肩部伸展", en: "Cross-body shoulder stretch" },
    muscles: ["shoulders"],
    pattern: /橫臂|橫過胸前|肩部伸展|後三角|三角肌伸展|cross-?body|shoulder stretch/i,
    guide: {
      'zh-TW': {
        setup: [
          "站直或坐直，肩膀放鬆。",
          "一手伸直，橫過胸前。",
        ],
        steps: [
          "用另一手扣住上臂或手肘，把手臂往胸口拉近。",
          "感覺到肩膀後側拉開時停住。",
          "完成後換邊。",
        ],
        force: [
          "肩膀後側和外側有拉開的感覺。",
          "肩膀往下放，拉的感覺會更集中。",
        ],
        mistakes: [
          "聳肩 → 先把肩膀往下放，再拉手臂。",
          "身體跟著轉 → 胸口保持朝前。",
        ],
      },
      en: {
        setup: [
          "Stand or sit tall with relaxed shoulders.",
          "Bring one straight arm across your chest.",
        ],
        steps: [
          "Hold the upper arm or elbow with your other arm and draw it toward your chest.",
          "Stop when you feel the back of your shoulder stretch.",
          "Switch sides.",
        ],
        force: [
          "You should feel it at the back and outside of your shoulder.",
          "Keep the shoulder down to focus the stretch.",
        ],
        mistakes: [
          "Shrugging → lower your shoulder before you pull.",
          "Twisting your body → keep your chest facing forward.",
        ],
      },
    },
  },
  {
    id: "Triceps_Stretch",
    name: { 'zh-TW': "過頭三頭伸展", en: "Overhead triceps stretch" },
    muscles: ["triceps"],
    pattern: /三頭|triceps/i,
    guide: {
      'zh-TW': {
        setup: [
          "站直或坐直，腹部輕輕收緊。",
          "一手舉高、手肘彎曲，手掌放到頸後或上背。",
        ],
        steps: [
          "另一手扶住手肘，輕輕往頭的方向帶。",
          "感覺到上臂後側拉開時停住。",
          "完成後換邊。",
        ],
        force: [
          "上臂後側有拉長的感覺，腋下附近也可能有感覺。",
          "保持自然呼吸，手肘朝上。",
        ],
        mistakes: [
          "低頭或脖子往前頂 → 頭保持在身體正上方。",
          "下背往後拱 → 收緊腹部，肋骨往下放。",
        ],
      },
      en: {
        setup: [
          "Stand or sit tall with your abs lightly braced.",
          "Raise one arm, bend the elbow and place your hand behind your neck or upper back.",
        ],
        steps: [
          "Hold the elbow with your other hand and guide it gently toward your head.",
          "Stop when you feel the back of your upper arm stretch.",
          "Switch sides.",
        ],
        force: [
          "You should feel it along the back of your upper arm, and maybe near your armpit.",
          "Breathe naturally and keep the elbow pointing up.",
        ],
        mistakes: [
          "Pushing your head forward → keep it stacked over your body.",
          "Arching your lower back → brace your abs and lower your ribs.",
        ],
      },
    },
  },
  {
    id: "Standing_Biceps_Stretch",
    name: { 'zh-TW': "雙手後握二頭伸展", en: "Hands-behind-back biceps stretch" },
    muscles: ["biceps"],
    pattern: /二頭|biceps/i,
    guide: {
      'zh-TW': {
        setup: [
          "站直，雙腳與臀部同寬。",
          "雙手在身後互握，手臂伸直。",
        ],
        steps: [
          "肩膀往後、往下放。",
          "手臂慢慢往後、往上抬，抬到有拉開的感覺就停住。",
          "慢慢放下，回到起始位置。",
        ],
        force: [
          "上臂前側和肩膀前側有拉開的感覺。",
          "抬高幾公分就可能有感覺，不用抬很高。",
        ],
        mistakes: [
          "上半身往前倒 → 站直，抬到能站直的高度就好。",
          "手肘彎曲 → 先伸直手臂再往上抬。",
        ],
      },
      en: {
        setup: [
          "Stand tall with your feet hip-width apart.",
          "Clasp your hands behind your back with your arms straight.",
        ],
        steps: [
          "Roll your shoulders back and down.",
          "Slowly lift your arms back and up until you feel a stretch.",
          "Lower slowly to the start.",
        ],
        force: [
          "You should feel it along the front of your upper arms and shoulders.",
          "A few centimeters may be enough. You don’t need to lift high.",
        ],
        mistakes: [
          "Leaning forward → stand tall and lift only as far as you can stay upright.",
          "Bending your elbows → straighten your arms before you lift.",
        ],
      },
    },
  },
  {
    id: "On_Your_Side_Quad_Stretch",
    name: { 'zh-TW': "側躺大腿前側伸展", en: "Side-lying quad stretch" },
    muscles: ["quads"],
    pattern: /大腿前側|股四頭|quad/i,
    guide: {
      'zh-TW': {
        setup: [
          "側躺在墊子上，頭枕在下方的手臂上。",
          "下方的腿微彎，讓身體穩定。",
        ],
        steps: [
          "上方的膝蓋彎曲，用手抓住腳背或腳踝。",
          "把腳跟輕輕拉向臀部，大腿與身體成一直線。",
          "完成後換邊。",
        ],
        force: [
          "大腿前側有拉長的感覺。",
          "臀部輕輕夾緊，大腿前側會更有感覺。",
        ],
        mistakes: [
          "膝蓋往前跑 → 讓大腿往後，和身體成一直線。",
          "膝蓋有壓迫感 → 腳跟離臀部遠一點；抓不到腳時用毛巾套住腳踝。",
        ],
      },
      en: {
        setup: [
          "Lie on your side on a mat with your head on your lower arm.",
          "Bend your lower leg slightly for balance.",
        ],
        steps: [
          "Bend your top knee and hold the top of your foot or your ankle.",
          "Gently pull the heel toward your glutes, keeping your thigh in line with your body.",
          "Switch sides.",
        ],
        force: [
          "You should feel it along the front of your thigh.",
          "Squeeze your glutes lightly to feel it more.",
        ],
        mistakes: [
          "Knee drifting forward → bring your thigh back in line with your body.",
          "Pressure in the knee → let the heel move away from your glutes. Use a towel around the ankle if you can’t reach.",
        ],
      },
    },
  },
  {
    id: "Kneeling_Hip_Flexor",
    name: { 'zh-TW': "跪姿髖屈肌伸展", en: "Kneeling hip flexor stretch" },
    muscles: ["quads"],
    pattern: /髖屈|髂腰|hip flexor/i,
    guide: {
      'zh-TW': {
        setup: [
          "單膝跪在墊子上，另一腳踩在前方。",
          "後腳腳背貼地，上半身保持直立。",
        ],
        steps: [
          "臀部輕輕夾緊，骨盆微微往後捲。",
          "身體重心慢慢往前移，直到後腿髖部前側拉開。",
          "完成後換邊。",
        ],
        force: [
          "後腿的髖部前側和大腿前側上方有感覺。",
          "往前移一點點就夠，重點是骨盆不要往前傾。",
        ],
        mistakes: [
          "下背往後拱 → 先夾臀、收腹，再往前移。",
          "膝蓋跪著會痛 → 墊一條摺好的毛巾。",
        ],
      },
      en: {
        setup: [
          "Kneel on one knee on a mat with your other foot in front.",
          "Rest the top of your back foot on the floor and stay upright.",
        ],
        steps: [
          "Squeeze your glutes lightly and tuck your pelvis.",
          "Shift your weight forward until the front of your back hip stretches.",
          "Switch sides.",
        ],
        force: [
          "You should feel it at the front of your back hip and upper thigh.",
          "A small shift is enough. Keep your pelvis from tipping forward.",
        ],
        mistakes: [
          "Arching your lower back → squeeze your glutes and brace before you shift.",
          "Sore knee → kneel on a folded towel.",
        ],
      },
    },
  },
  {
    id: "Seated_Floor_Hamstring_Stretch",
    name: { 'zh-TW': "坐姿腿後側伸展", en: "Seated hamstring stretch" },
    muscles: ["posterior"],
    pattern: /坐姿.*腿後|坐姿體前彎|seated.*hamstring/i,
    guide: {
      'zh-TW': {
        setup: [
          "坐在墊子上，一腳伸直，另一腳彎曲、腳掌靠近大腿內側。",
          "伸直腳的腳尖朝上。",
        ],
        steps: [
          "先坐直，吸氣把背拉長。",
          "吐氣，從髖部往前彎，雙手往腳的方向伸。",
          "有拉開的感覺就停住，完成後換邊。",
        ],
        force: [
          "伸直腿的大腿後側有拉長的感覺。",
          "摸不到腳沒關係，可以扶著小腿。",
        ],
        mistakes: [
          "用力彎背去摸腳 → 背保持拉長，從髖部往前。",
          "膝蓋後方刺痛或發麻 → 膝蓋微彎，減少前彎的幅度。",
        ],
      },
      en: {
        setup: [
          "Sit on a mat with one leg straight and the other bent, foot near your inner thigh.",
          "Point the toes of your straight leg up.",
        ],
        steps: [
          "Sit tall and lengthen your back as you breathe in.",
          "Breathe out and hinge forward from your hips, reaching toward your foot.",
          "Stop when you feel a stretch, then switch sides.",
        ],
        force: [
          "You should feel it along the back of your straight leg.",
          "You don’t have to reach your foot. Holding your shin is fine.",
        ],
        mistakes: [
          "Rounding hard to reach your foot → keep your back long and hinge from the hips.",
          "Sharp pain or tingling behind the knee → bend the knee slightly and ease off.",
        ],
      },
    },
  },
  {
    id: "Leg-Up_Hamstring_Stretch",
    name: { 'zh-TW': "仰躺腿後側伸展", en: "Lying hamstring stretch" },
    muscles: ["posterior"],
    pattern: /仰躺.*腿後|腿後側|膕|hamstring/i,
    guide: {
      'zh-TW': {
        setup: [
          "仰躺在墊子上，一腳平放。",
          "另一腳抬起、膝蓋彎曲，雙手抱住大腿後側。",
        ],
        steps: [
          "大腿保持不動，慢慢把膝蓋伸直，腳往天花板抬。",
          "感覺到大腿後側拉開時停住，膝蓋可以微彎。",
          "完成後換邊。",
        ],
        force: [
          "抬起那一腿的大腿後側有拉長的感覺。",
          "頭和肩膀放鬆靠在墊子上。",
        ],
        mistakes: [
          "臀部離開墊子 → 腿放低一點。",
          "拉著膝蓋後方 → 改抱大腿後側；抱不到時用毛巾繞過大腿。",
        ],
      },
      en: {
        setup: [
          "Lie on your back on a mat with one leg flat.",
          "Lift the other leg with the knee bent and hold behind your thigh.",
        ],
        steps: [
          "Keep the thigh still and slowly straighten the knee, foot toward the ceiling.",
          "Stop when the back of your thigh stretches. A slight bend is fine.",
          "Switch sides.",
        ],
        force: [
          "You should feel it along the back of the raised thigh.",
          "Let your head and shoulders rest on the mat.",
        ],
        mistakes: [
          "Hips lifting off the mat → lower the leg a little.",
          "Pulling behind the knee → hold the back of your thigh, or loop a towel around it.",
        ],
      },
    },
  },
  {
    id: "Ankle_On_The_Knee",
    name: { 'zh-TW': "仰躺臀部伸展", en: "Lying figure-four glute stretch" },
    muscles: ["posterior"],
    pattern: /臀|梨狀肌|4 ?字|glute|figure.?(four|4)|piriformis/i,
    guide: {
      'zh-TW': {
        setup: [
          "仰躺，雙膝彎曲，雙腳踩地。",
          "一腳的腳踝放在另一腳的膝蓋上方，像數字 4。",
        ],
        steps: [
          "雙手抱住下方那條腿的大腿後側。",
          "把大腿慢慢拉向胸口，感覺到臀部拉開時停住。",
          "完成後換邊。",
        ],
        force: [
          "腳踝跨上去的那一側，臀部外側有拉開的感覺。",
          "頭和肩膀放鬆靠在墊子上。",
        ],
        mistakes: [
          "脖子用力抬頭 → 頭靠回墊子，抱不到大腿時用毛巾輔助。",
          "膝蓋有扭轉的不適 → 腳踝勾起，並減少拉近的幅度。",
        ],
      },
      en: {
        setup: [
          "Lie on your back with your knees bent and feet flat.",
          "Rest one ankle just above the other knee, making a figure four.",
        ],
        steps: [
          "Hold behind the thigh of your lower leg.",
          "Draw the thigh toward your chest until you feel your glutes stretch.",
          "Switch sides.",
        ],
        force: [
          "You should feel it in the outer glute of the crossed leg.",
          "Let your head and shoulders rest on the mat.",
        ],
        mistakes: [
          "Straining your neck → rest your head and use a towel if you can’t reach your thigh.",
          "Twisting discomfort in the knee → flex your ankle and pull in less.",
        ],
      },
    },
  },
  {
    id: "Calf_Stretch_Hands_Against_Wall",
    name: { 'zh-TW': "推牆小腿伸展", en: "Wall calf stretch" },
    muscles: ["calves"],
    pattern: /小腿|calf|calves/i,
    guide: {
      'zh-TW': {
        setup: [
          "面向牆站立，雙手推牆。",
          "一腳在前、膝蓋微彎，另一腳往後踩、膝蓋伸直。",
        ],
        steps: [
          "後腳腳跟踩實地面，腳尖朝前。",
          "身體慢慢往牆靠近，直到後腳小腿拉開。",
          "完成後換邊。",
        ],
        force: [
          "後腳的小腿後側有拉長的感覺。",
          "後腳往後踩遠一點，感覺會更明顯。",
        ],
        mistakes: [
          "後腳腳跟離地 → 站近一點，先把腳跟踩穩。",
          "後腳腳尖往外轉 → 腳尖對準牆面。",
        ],
      },
      en: {
        setup: [
          "Stand facing a wall with your hands against it.",
          "Step one foot forward with the knee soft, and the other back with the knee straight.",
        ],
        steps: [
          "Press your back heel into the floor with the toes facing forward.",
          "Lean toward the wall until your back calf stretches.",
          "Switch sides.",
        ],
        force: [
          "You should feel it along the calf of your back leg.",
          "Step further back to feel it more.",
        ],
        mistakes: [
          "Back heel lifting → stand closer and plant the heel first.",
          "Back foot turning out → point your toes at the wall.",
        ],
      },
    },
  },
  {
    id: "Standing_Lateral_Stretch",
    name: { 'zh-TW': "站姿側彎伸展", en: "Standing side bend stretch" },
    muscles: ["core"],
    pattern: /側彎|側腹|體側|腹部伸展|side (bend|stretch)|lateral stretch|oblique/i,
    guide: {
      'zh-TW': {
        setup: [
          "站直，雙腳與肩同寬。",
          "一手放在頭後方或舉高，另一手自然下垂。",
        ],
        steps: [
          "先把身體往上拉長。",
          "吐氣，上半身往手下垂的那一側彎。",
          "感覺到側腹拉開時停住，完成後換邊。",
        ],
        force: [
          "從側腹到腋下有拉長的感覺。",
          "往被拉開的那一側吸氣。",
        ],
        mistakes: [
          "身體往前倒或轉向 → 想像身體夾在兩面牆之間。",
          "用手壓頭 → 手只輕輕放著，不要拉脖子。",
        ],
      },
      en: {
        setup: [
          "Stand tall with your feet shoulder-width apart.",
          "Place one hand behind your head or reach it up. Let the other arm hang.",
        ],
        steps: [
          "Lengthen your body upward first.",
          "Breathe out and bend toward the hanging arm.",
          "Stop when your side stretches, then switch sides.",
        ],
        force: [
          "You should feel it from your waist up to your armpit.",
          "Breathe into the side you’re stretching.",
        ],
        mistakes: [
          "Leaning forward or twisting → imagine you’re between two walls.",
          "Pulling on your head → rest your hand lightly and don’t pull your neck.",
        ],
      },
    },
  },
]
