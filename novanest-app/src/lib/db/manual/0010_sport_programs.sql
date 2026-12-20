-- 專項課表（跑步、滑板）的問卷與課表，以及專項練習的紀錄。可重複執行。
-- 程式在這兩張表不存在時仍可正常運作（專項課表頁會提示尚未啟用），先部署或先執行都可以；
-- 要使用專項課表前一定要執行。

CREATE TABLE IF NOT EXISTS "sport_programs" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "sport" text NOT NULL,
  "answers" jsonb NOT NULL,
  "answers_updated_at" timestamp DEFAULT now() NOT NULL,
  "plan" jsonb,
  "locale" text,
  "model" text,
  "plan_created_at" timestamp,
  PRIMARY KEY ("user_id", "sport")
);

CREATE TABLE IF NOT EXISTS "sport_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "sport" text NOT NULL,
  "date" date NOT NULL,
  "session_name" text,
  "minutes" integer NOT NULL,
  "distance_km" numeric(6, 2),
  "effort" integer,
  "notes" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "sport_logs_user_sport_date_idx" ON "sport_logs" ("user_id", "sport", "date");

-- 與其他資料表相同：開啟 RLS 且不設 policy，Supabase 公開 API 無法存取
ALTER TABLE "sport_programs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sport_logs" ENABLE ROW LEVEL SECURITY;
