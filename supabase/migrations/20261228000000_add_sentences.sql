-- Zinnen om woorden in te oefenen, en een halte per woord.
--
-- Uitvoeren in Supabase: SQL Editor, dit bestand plakken, Run. Mag vaker draaien.
-- Hoe een zin geschreven wordt staat in docs/zinnen.md.

CREATE TABLE IF NOT EXISTS public.sentences (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  -- Met haken: [1:scatola] hoort bij het eerste id in word_ids, {a|b} wisselt.
  it           TEXT NOT NULL,
  nl           TEXT NOT NULL,
  -- Geen verwijzing naar words: verdwijnt een woord, dan blijft de zin bruikbaar
  -- en wordt dat woord gewone tekst.
  word_ids     TEXT[] NOT NULL DEFAULT '{}',
  theme        TEXT,
  -- Een van de twintig constructies, met het stuk zin dat daarvoor openvalt.
  construction TEXT,
  hint         TEXT,
  form         TEXT,
  -- Weggelaten in de app omdat hij niet klopt. Zo komt hij niet opnieuw terug.
  retired      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, it)
);

-- `words.category` bestond al en was leeg. Daar staat nu de sleutel van de halte.
COMMENT ON COLUMN public.words.category IS 'Halte op de ringlijn, zie src/lib/ring/stops.ts';

ALTER TABLE public.sentences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own sentences" ON public.sentences;
CREATE POLICY "own sentences" ON public.sentences
  FOR ALL USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sentences TO authenticated;

-- De API kent een nieuwe tabel pas na een herlaadbeurt van het schema.
NOTIFY pgrst, 'reload schema';
