-- Grammatica: planning per constructie, antwoorden, persoonlijke oefeningen.
--
-- Uitvoeren in Supabase: SQL Editor, dit bestand plakken, Run. Mag vaker draaien.
--
-- De namen botsen bewust niet met die van aiuto (lessons, lesson_errors, cards,
-- lookups). Vocale leest `lessons` alleen en verandert er niets aan.

-- ── Planning per constructie ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.grammar_states (
  user_id          UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  construction     TEXT NOT NULL,
  stability        DOUBLE PRECISION,
  difficulty       DOUBLE PRECISION,
  due_date         DATE,
  last_reviewed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, construction)
);

-- ── Elk antwoord ─────────────────────────────────────────────────────────
-- Het id komt van de app, zodat opnieuw versturen nooit een dubbele rij geeft.
CREATE TABLE IF NOT EXISTS public.grammar_logs (
  id           UUID PRIMARY KEY,
  user_id      UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  construction TEXT,
  exercise_id  TEXT NOT NULL,
  source       TEXT NOT NULL,
  kind         TEXT NOT NULL,
  correct      BOOLEAN NOT NULL,
  attempt      SMALLINT NOT NULL DEFAULT 1,
  answer       TEXT NOT NULL DEFAULT '',
  response_ms  INTEGER,
  answered_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS grammar_logs_user_time
  ON public.grammar_logs (user_id, answered_at DESC);

-- ── Persoonlijke oefeningen: eigen fouten en wat de AI erbij maakt ───────
CREATE TABLE IF NOT EXISTS public.grammar_items (
  id           UUID PRIMARY KEY,
  user_id      UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  source       TEXT NOT NULL CHECK (source IN ('own', 'ai')),
  construction TEXT,
  payload      JSONB NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS grammar_items_user
  ON public.grammar_items (user_id, created_at DESC);

-- ── Wat voor les een sessie was ──────────────────────────────────────────
-- Alles van vóór vandaag was een afgemaakte woordles.
ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS kind         TEXT    NOT NULL DEFAULT 'words';
ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS construction TEXT;
ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS completed    BOOLEAN NOT NULL DEFAULT TRUE;

-- ── Alleen je eigen rijen ────────────────────────────────────────────────
ALTER TABLE public.grammar_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grammar_logs   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grammar_items  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own grammar_states" ON public.grammar_states;
CREATE POLICY "own grammar_states" ON public.grammar_states
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "own grammar_logs" ON public.grammar_logs;
CREATE POLICY "own grammar_logs" ON public.grammar_logs
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "own grammar_items" ON public.grammar_items;
CREATE POLICY "own grammar_items" ON public.grammar_items
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.grammar_states, public.grammar_logs, public.grammar_items TO authenticated;

-- De API kent nieuwe tabellen pas na een herlaadbeurt van het schema.
NOTIFY pgrst, 'reload schema';
