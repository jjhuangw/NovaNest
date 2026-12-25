-- 體態照片的教練分析：每位使用者保留最新一份（文字結果，不含照片）。可重複執行。
-- 程式在這張表不存在時仍可正常運作（體態頁會提示分析尚未啟用），先部署或先執行都可以；
-- 要使用教練分析前一定要執行。

CREATE TABLE IF NOT EXISTS "body_analyses" (
  "user_id" uuid PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "result" jsonb NOT NULL,
  "photo_date" date NOT NULL,
  "baseline_date" date,
  "locale" text NOT NULL,
  "model" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

-- 與其他資料表相同：開啟 RLS 且不設 policy，Supabase 公開 API 無法存取
ALTER TABLE "body_analyses" ENABLE ROW LEVEL SECURITY;
