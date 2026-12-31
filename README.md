# Vocale

Italiaans oefenen: je eigen woorden, en grammatica die je te weinig gebruikt. Gebouwd met React, Vite, Supabase en Tailwind CSS. Origineel aangemaakt via Lovable.

- **De rit van vandaag**: één knop, en de app zoekt uit wat erin gaat. Woorden, lesfouten en één onderwerp uit de grammatica door elkaar, met je laatste les voorop. Wat je in die les niet paraat had, komt meteen terug, ook als het volgens de planning nog weken kon wachten. Was je weg, dan is een rit niet langer dan anders.
- **Stukken met tussenhaltes**: een minuut of drie per stuk, elk in een andere vorm. Na elk stuk is alles bewaard en kies je: uitstappen of doorrijden, tot een minuut of vijftien. Het eerste stuk telt al voor je reeks.
- **Of zelf kiezen**: de laatste les, één thema, één onderwerp of een van de twee hieronder.
- **Snelrit**: losse woorden uit de hele lijst. Je typt het hele woord, en zodra het er staat komt vanzelf het volgende.
- **Struikelwoorden**: wat op drie verschillende dagen misging, eerst los en dan in een zin, tot het naar schatting een maand blijft hangen.
- **Woorden in zinnen**: je vult je eigen woorden in, in de vorm die daar past. Wat je mist, komt in dezelfde les los terug. De zinnen zijn vooraf geschreven, zie [docs/zinnen.md](docs/zinnen.md).
- **Elke dag een korte les** van ongeveer vijf minuten, woorden of grammatica. Eén afgemaakte les houdt je dagreeks in leven. Elke zeven dagen op rij verdien je een vrije dag (sciopero, hooguit drie op voorraad), die vanzelf wordt ingezet als je een dag mist.
- **Elke week een weekles**: uitleg, vormen, zinnen bouwen, fouten vinden en zelf schrijven rond één constructie. Die heeft een eigen weekreeks.
- **Twintig constructies**, van congiuntivo tot ci en ne, met uitleg en een vaste oefenbank. Wat je fout doet, komt eerder terug.
- **Fouten uit je opgenomen lessen** (van [Aiuto](#7-lessen-uit-aiuto), of zelf ingevuld) worden oefeningen.
- **Cijfers** over je reeks, minuten per dag, in één keer goed, wat er vastzit, en hoeveel jij in een les aan het woord was naast je docent.
- **Je niveau** naar schatting, van A1 tot C2: uit het oordeel van Aiuto over je lessen en uit je eigen antwoorden op grammatica. Met een meting van twintig vragen als je het nu wilt weten.

De vormtaal staat in [DESIGN.md](DESIGN.md), het waarom in [PRODUCT.md](PRODUCT.md).

## Lokaal draaien

### Vereisten

- Node.js
- Een eigen Supabase project (los van Lovable's instantie)

### 1. Supabase project aanmaken

Maak een nieuw project aan op [supabase.com](https://supabase.com).

### 2. Google OAuth instellen

**In Google Cloud Console** ([console.cloud.google.com](https://console.cloud.google.com)):

1. Maak een project aan
2. Ga naar **APIs & Services → OAuth consent screen** → kies External → vul naam en e-mail in
3. Ga naar **APIs & Services → Credentials → Create Credentials → OAuth client ID**
   - Application type: Web application
   - Authorized redirect URIs: `https://<jouw-supabase-project-id>.supabase.co/auth/v1/callback`
4. Kopieer de **Client ID** en **Client Secret**

**In Supabase dashboard:**

1. Ga naar **Authentication → Providers → Google**
2. Zet Google aan en voer de Client ID en Secret in
3. Ga naar **Authentication → URL Configuration → Redirect URLs**
4. Voeg toe: `http://localhost:5173`

### 3. Databasetabellen aanmaken

Importeer je tabellen via **Table Editor → Import data from CSV**.

Volgorde bij foreign keys: importeer parent-tabellen eerst.

Voer daarna in de **SQL Editor** de benodigde rechten en RLS-policies in:

```sql
-- Rechten voor ingelogde gebruikers
GRANT ALL ON words TO authenticated;
GRANT ALL ON user_stats TO authenticated;
GRANT ALL ON study_sessions TO authenticated;
GRANT ALL ON profiles TO authenticated;

-- RLS policies (let op: user_id is opgeslagen als text)
CREATE POLICY "Users can read own data" ON words          FOR SELECT USING (auth.uid()::text = user_id);
CREATE POLICY "Users can read own data" ON profiles       FOR SELECT USING (auth.uid()::text = user_id);
CREATE POLICY "Users can read own data" ON study_sessions FOR SELECT USING (auth.uid()::text = user_id);
CREATE POLICY "Users can read own data" ON user_stats     FOR SELECT USING (auth.uid()::text = user_id);

CREATE POLICY "Users can write own data" ON words          FOR ALL USING (auth.uid()::text = user_id);
CREATE POLICY "Users can write own data" ON profiles       FOR ALL USING (auth.uid()::text = user_id);
CREATE POLICY "Users can write own data" ON study_sessions FOR ALL USING (auth.uid()::text = user_id);
CREATE POLICY "Users can write own data" ON user_stats     FOR ALL USING (auth.uid()::text = user_id);
```

### 3a. Grammatica toevoegen aan een bestaande database

Plak `supabase/migrations/20261224000000_add_grammar.sql` in de **SQL Editor** en klik op **Run**. Dat maakt drie tabellen (`grammar_states`, `grammar_logs`, `grammar_items`) en voegt drie kolommen toe aan `study_sessions`. Je bestaande gegevens blijven zoals ze zijn, en het bestand mag vaker draaien.

Doe je dit niet, dan werkt de app wel, maar staat je grammaticavoortgang alleen op dat ene toestel. Het menu meldt dat. Draai je de migratie later, dan gaat wat er lokaal staat alsnog naar de database.

### 3b. Zinnen en thema's toevoegen

Draai op dezelfde manier `supabase/migrations/20261228000000_add_sentences.sql`. Dat maakt de tabel `sentences`. De thema's staan in `words.category`, een kolom die er al was. Vullen doe je daarna, volgens [docs/zinnen.md](docs/zinnen.md).

Zonder zinnen oefen je woorden los. Zonder thema's is er geen overzicht per thema; de rit van vandaag werkt gewoon.

### 3c. Grens op het aantal rijen per verzoek

De REST-API van Supabase geeft per verzoek hooguit `max-rows` rijen terug
(**Settings → API → Max rows**, standaard 1000) en meldt dat niet: je krijgt een
volle array en geen fout.

Elke tabel die met het gebruik meegroeit wordt daarom in pagina's gelezen, via
`fetchAll` in `src/lib/fetch-all.ts` — met een vaste sortering, want zonder
`ORDER BY` kan paginering rijen dubbel of niet teruggeven. Voeg je een query toe
op `words`, `sentences`, `card_fsrs_states`, `study_sessions` of `review_logs`, gebruik die
helper dan ook.

Waarom dit strak moet: zonder sortering levert Postgres de rijen ruwweg in
fysieke volgorde, en een bijgewerkte rij schuift naar achteren. Uitgerekend de
zojuist beoordeelde woorden vielen zo buiten het antwoord, laadden zonder
voortgang, en verloren bij de volgende beurt hun opgebouwde geschiedenis.

### 4. User ID's bijwerken (bij data-migratie)

Als je data uit Lovable's Supabase hebt geëxporteerd, staan er oude user_id's in. Vervang ze via de SQL Editor:

```sql
UPDATE profiles          SET user_id = '<nieuw-id>' WHERE user_id = '<oud-id>';
UPDATE study_sessions    SET user_id = '<nieuw-id>' WHERE user_id = '<oud-id>';
UPDATE user_stats        SET user_id = '<nieuw-id>' WHERE user_id = '<oud-id>';
UPDATE words             SET user_id = '<nieuw-id>' WHERE user_id = '<oud-id>';
UPDATE card_fsrs_states  SET user_id = '<nieuw-id>' WHERE user_id = '<oud-id>';
UPDATE review_logs       SET user_id = '<nieuw-id>' WHERE user_id = '<oud-id>';
```

Je nieuwe user ID vind je in **Authentication → Users** na de eerste login.

> **Sla `card_fsrs_states` en `review_logs` niet over.** Die twee tabellen stonden
> hier lang niet bij, en dat had een vervelend gevolg. Blijft er een oud user_id
> in staan, dan is de rij onzichtbaar voor `SELECT` (de RLS-policy vergelijkt met
> `auth.uid()::text`) maar bezet hij nog wél de sleutel `(card_id, mode)`. Een
> nieuwe beoordeling valt dan in de conflict-tak van de upsert, raakt nul rijen
> en meldt géén fout. Gevolg: het scherm zegt dat een woord over drie dagen
> terugkomt, en de volgende dag is die planning weg en begint het woord opnieuw.
>
> Controleer of er zulke rijen zijn:
>
> ```sql
> SELECT count(*) FROM card_fsrs_states cfs
> JOIN words w ON w.id::text = cfs.card_id
> WHERE cfs.user_id IS DISTINCT FROM w.user_id::text;
> ```
>
> Staat daar niet nul, draai dan
> `supabase/migrations/20260822000000_repair_fsrs_ownership.sql`.

### 5. Omgevingsvariabelen instellen

Maak een `.env` aan in de root van het project:

```
VITE_SUPABASE_URL=https://<jouw-project-id>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<jouw-anon-key>
```

De URL en key vind je in **Project Settings → API**.

### 6. App starten

```bash
npm install
npm run dev
```

De app draait op [http://localhost:5173](http://localhost:5173).

### 7. Lessen uit Aiuto

Aiuto neemt gesprekken op en haalt de fouten eruit. Draait Aiuto in **hetzelfde Supabase-project** en log je in met **hetzelfde account**, dan leest Vocale de tabel `lessons` vanzelf mee. Vocale verandert er niets aan.

Controleer eerst of dat zo is, in de SQL Editor van het project van Vocale:

```sql
SELECT to_regclass('public.lessons') AS lessen,
       (SELECT string_agg(column_name, ', ' ORDER BY ordinal_position)
          FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'review_logs') AS kolommen_review_logs;
```

- `lessen` is leeg: Aiuto draait in een ander project. Vocale zegt dat op het scherm Lessen, en je kunt fouten daar met de hand invullen.
- `lessen` is gevuld: de koppeling werkt.

Van wat jij zei toont Vocale nooit het letterlijke transcript. Herhaalde woorden, stopwoordjes en afgebroken starts gaan eruit (`src/lib/grammar/tidy.ts`), en een fout wordt alleen een oefening als er één antwoord mogelijk is. Aiuto levert daarvoor per fout een schone zin, de vertaling en een nieuwe zin met dezelfde regel. Lessen die eerder ontleed zijn, missen die velden. Fouten daaruit die niet leesbaar te maken zijn, laat Vocale weg.

> **Let op bij een oude Aiuto.** Die gebruikte ook de naam `review_logs`, met andere kolommen dan Vocale. De huidige versie bewaart haar beoordelingen in `card_reviews`, en dan zitten de twee elkaar niet in de weg. Staan er in `review_logs` kolommen als `rating` en `state_before`, dan is de tabel van zo'n oude versie: werk Aiuto eerst bij.

### 8. AI (optioneel)

Zonder AI werkt alles met de vaste oefenbank. Met AI krijg je verse oefeningen rond je eigen fouten en wordt een zelfgeschreven zin nagekeken. De functies staan in `api/ai` en draaien op Vercel. Zet daar onder **Settings → Environment Variables**:

| Naam | Waarde |
| --- | --- |
| `ANTHROPIC_API_KEY` | een sleutel uit de Claude Console |
| `ALLOWED_EMAILS` | de e-mailadressen die de AI mogen gebruiken, met komma's ertussen |
| `ANTHROPIC_MODEL` | optioneel, bijvoorbeeld een goedkoper model |

Zet daarna een nieuwe versie live, want Vercel leest de waarden pas bij een deploy.

`ALLOWED_EMAILS` is verplicht. Iedereen kan een account maken en deze code is openbaar, dus zonder die lijst zou een vreemde op jouw rekening oefeningen kunnen laten maken. Staat de lijst leeg, dan blijft de AI dicht.

Zet nooit een sleutel in een variabele die met `VITE_` begint: die komt in de browser terecht.

Wat er naar Anthropic gaat: de zin die je schrijft, en tot acht van je eigen fouten per aanvraag. Je account, e-mailadres en opnames gaan niet mee, maar wat je in een zin zelf vertelt natuurlijk wel. Standaard gebruikt de app `claude-opus-5-6`, dat een bewaartermijn van dertig dagen vereist. Stel in de Console een maandlimiet in.

Lokaal draait `npm run dev` zonder deze functies; het menu zegt dan dat de AI niet bereikbaar is. Met `vercel dev` draaien ze wel mee.

## Controleren

```bash
npx vitest run                               # tests
npx tsc --noEmit -p tsconfig.app.json        # types van de app
npx tsc --noEmit -p api/tsconfig.json        # types van de AI-functies
npm run build
```
