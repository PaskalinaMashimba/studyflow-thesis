-- StudyFlow Relational Database Schema (PostgreSQL 16)
-- Follows PostgreSQL best practices:
--   - bigint generated always as identity primary keys
--   - text over artificial varchar limits (with explicit CHECK constraints where needed)
--   - timestamptz for all timestamps
--   - Explicit B-tree indexes on every foreign key column and common query patterns
--   - Strict ON DELETE CASCADE to uphold privacy and immediate material removal rights

CREATE TABLE IF NOT EXISTS users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS courses (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  code TEXT NOT NULL DEFAULT '',
  semester TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#1B2A4A',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS courses_user_id_idx ON courses (user_id);

CREATE TABLE IF NOT EXISTS materials (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  author_name TEXT NOT NULL DEFAULT 'Student Notes',
  source_reference TEXT NOT NULL DEFAULT 'Personal Lecture Notes',
  file_name TEXT NOT NULL,
  file_mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  file_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  page_count INTEGER NOT NULL DEFAULT 1 CHECK (page_count >= 1),
  word_count INTEGER NOT NULL DEFAULT 0 CHECK (word_count >= 0),
  extracted_text TEXT NOT NULL,
  privacy_scope TEXT NOT NULL DEFAULT 'private' CHECK (privacy_scope = 'private'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS materials_user_id_idx ON materials (user_id);
CREATE INDEX IF NOT EXISTS materials_course_id_idx ON materials (course_id);
CREATE INDEX IF NOT EXISTS materials_user_created_idx ON materials (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS summaries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  material_id BIGINT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  overview TEXT NOT NULL,
  key_concepts JSONB NOT NULL DEFAULT '[]'::jsonb,
  sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  study_tips JSONB NOT NULL DEFAULT '[]'::jsonb,
  provider TEXT NOT NULL DEFAULT 'gemini' CHECK (provider IN ('gemini', 'extractive-fallback')),
  model_name TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  chunk_count INTEGER NOT NULL DEFAULT 1 CHECK (chunk_count >= 1),
  processing_ms INTEGER NOT NULL DEFAULT 0 CHECK (processing_ms >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS summaries_material_id_idx ON summaries (material_id);
CREATE INDEX IF NOT EXISTS summaries_user_id_idx ON summaries (user_id);

CREATE TABLE IF NOT EXISTS quizzes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  material_id BIGINT REFERENCES materials(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai')),
  provider TEXT NOT NULL DEFAULT 'manual' CHECK (provider IN ('manual', 'gemini', 'extractive-fallback')),
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('beginner', 'medium', 'expert')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS quizzes_user_id_idx ON quizzes (user_id);
CREATE INDEX IF NOT EXISTS quizzes_course_id_idx ON quizzes (course_id);
CREATE INDEX IF NOT EXISTS quizzes_material_id_idx ON quizzes (material_id);

CREATE TABLE IF NOT EXISTS questions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quiz_id BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question_order INTEGER NOT NULL DEFAULT 1 CHECK (question_order >= 1),
  topic TEXT NOT NULL DEFAULT 'General',
  prompt TEXT NOT NULL CHECK (char_length(trim(prompt)) >= 5),
  options JSONB NOT NULL CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) >= 2),
  correct_index INTEGER NOT NULL CHECK (correct_index >= 0),
  explanation TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS questions_quiz_id_idx ON questions (quiz_id);
CREATE INDEX IF NOT EXISTS questions_quiz_order_idx ON questions (quiz_id, question_order);

CREATE TABLE IF NOT EXISTS attempts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  course_id BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'solo' CHECK (mode IN ('solo', 'challenge', 'pair')),
  challenge_id BIGINT,
  score_percent NUMERIC(5,2) NOT NULL CHECK (score_percent >= 0 AND score_percent <= 100),
  correct_count INTEGER NOT NULL CHECK (correct_count >= 0),
  total_questions INTEGER NOT NULL CHECK (total_questions >= 1),
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  answers_detail JSONB NOT NULL DEFAULT '[]'::jsonb,
  weak_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  taken_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS attempts_user_id_idx ON attempts (user_id);
CREATE INDEX IF NOT EXISTS attempts_quiz_id_idx ON attempts (quiz_id);
CREATE INDEX IF NOT EXISTS attempts_course_id_idx ON attempts (course_id);
CREATE INDEX IF NOT EXISTS attempts_user_taken_idx ON attempts (user_id, taken_at DESC);

-- Optional Social Learning Extension (Slide 11):
-- Peer Challenges & Pair Quiz Sessions (shares ONLY quiz questions via opt-in invite code,
-- NEVER exposes underlying private teacher PDFs or extracted lecture text!)
CREATE TABLE IF NOT EXISTS quiz_challenges (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  share_code TEXT NOT NULL UNIQUE,
  creator_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  course_name TEXT NOT NULL,
  quiz_title TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'challenge' CHECK (mode IN ('challenge', 'pair')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'active', 'completed')),
  questions_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS quiz_challenges_creator_idx ON quiz_challenges (creator_user_id);
CREATE INDEX IF NOT EXISTS quiz_challenges_quiz_idx ON quiz_challenges (quiz_id);

CREATE TABLE IF NOT EXISTS challenge_participants (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  challenge_id BIGINT NOT NULL REFERENCES quiz_challenges(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  score_percent NUMERIC(5,2),
  correct_count INTEGER,
  total_questions INTEGER,
  duration_seconds INTEGER,
  answers_detail JSONB NOT NULL DEFAULT '[]'::jsonb,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  UNIQUE (challenge_id, user_id)
);

CREATE INDEX IF NOT EXISTS challenge_participants_challenge_idx ON challenge_participants (challenge_id);
CREATE INDEX IF NOT EXISTS challenge_participants_user_idx ON challenge_participants (user_id);

-- Async AI job audit log (for loading states, reliability metrics, and observability)
CREATE TABLE IF NOT EXISTS ai_jobs (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  material_id BIGINT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL CHECK (job_type IN ('summary', 'quiz')),
  status TEXT NOT NULL CHECK (status IN ('queued', 'chunking', 'generating', 'validating', 'completed', 'failed')),
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
  result_id BIGINT,
  error_message TEXT,
  provider TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ai_jobs_user_id_idx ON ai_jobs (user_id);
CREATE INDEX IF NOT EXISTS ai_jobs_material_id_idx ON ai_jobs (material_id);

-- Per-subject step-by-step study plan broken down from teacher notes
CREATE TABLE IF NOT EXISTS study_plan_steps (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL CHECK (step_order >= 1),
  title TEXT NOT NULL,
  target_level TEXT NOT NULL DEFAULT 'beginner' CHECK (target_level IN ('beginner', 'medium', 'expert')),
  summary TEXT NOT NULL,
  key_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  topic_tag TEXT NOT NULL DEFAULT 'General',
  quiz_id BIGINT REFERENCES quizzes(id) ON DELETE SET NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS study_plan_steps_course_idx ON study_plan_steps (course_id, step_order);
CREATE INDEX IF NOT EXISTS study_plan_steps_user_idx ON study_plan_steps (user_id);

-- Side AI tutor follow-up chat grounded in the subject's uploaded materials
CREATE TABLE IF NOT EXISTS tutor_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  material_id BIGINT REFERENCES materials(id) ON DELETE SET NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  provider TEXT NOT NULL DEFAULT 'extractive-fallback',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tutor_messages_course_idx ON tutor_messages (course_id, created_at ASC);
CREATE INDEX IF NOT EXISTS tutor_messages_user_idx ON tutor_messages (user_id);

-- Server-side JWT revocation list (enables true session invalidation on logout)
CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS revoked_tokens_expires_idx ON revoked_tokens (expires_at);

-- Privacy-preserving security audit trail (never stores passwords or private document contents)
CREATE TABLE IF NOT EXISTS security_audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('success', 'failure')),
  ip_address TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS security_audit_logs_created_idx ON security_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS security_audit_logs_user_idx ON security_audit_logs (user_id);
