# Vocale – Openstaande taken

## Legenda
- [ ] Te doen
- [x] Afgerond

---

## 1. Inline bewerking van woorden en vertalingen tijdens sessie

Tijdens een studie-sessie moet de gebruiker een woord of vertaling subtiel kunnen aanpassen zonder de sessie te onderbreken.

- [x] Klein bewerkingsicoontje (potlood) tonen naast het woord in de vraagkaart (naast de mute-knop in de header)
- [x] Klikken opent een compacte overlay-editor voor het woord én de vertaling
- [x] Opslaan werkt direct via Supabase; de kaart herlaadt met de gecorrigeerde waarde
- [x] Beschikbaar in alle kaarttypes via de Study-header (één plek, alle modi)

---

## 2. Willekeurige betekenis tonen bij woorden met meerdere betekenissen

Als een woord meerdere betekenissen heeft, mag er telkens maar één worden getoond.

- [x] Bij het laden van een kaart: willekeurig één betekenis selecteren uit de lijst (per cardId + mode)
- [x] Dezelfde selectie doorgeven aan de mc-antwoordopties (consistent juiste keuze)
- [x] Toegepast op MC (IntroCard) en productie NL→IT (ProductionCard nl_it)
- [ ] Gedrag verifiëren voor FlashcardCard en ListeningCard indien relevant

---

## 3. Totale beheersing op dashboard loopt niet op

Oorzaak: `getMasteryScore` las SM-2 legacy-velden (`repetitions`, `interval`) die nooit worden
bijgewerkt door FSRS-sessies.

- [x] Oorzaak opgespoord (SM-2/FSRS-disconnect)
- [x] Dashboard gebruikt nu `getFsrsMasteryScore` op basis van FSRS-stabiliteit
- [x] Word.status wordt na elke review gesynchroniseerd vanuit FSRS (via `persistReview` in Study)

---

## 4. Stats-pagina – blokje 'Prestatie' klopt niet

Zelfde oorzaak als #3: word.status nooit bijgewerkt door FSRS.

- [x] Status-counts (stabiel / herhaling / lerend / nieuw) worden nu live afgeleid van FSRS-states
- [x] Nauwkeurigheidsscore werkt onafhankelijk via sessiedata (was al correct)

---

## 5. Stats-pagina – blokje 'Activiteit' toont niets voor 7 en 30 dagen

Code is correct; sessieopslag en date-mapping kloppen. Vermoedelijke oorzaak: nog geen voltooide sessies in de database,
of `words_studied = 0` in opgeslagen sessies. Te monitoren na gebruik met de gecorrigeerde word-sync.

- [ ] Na een sessie verifiëren dat de balken zichtbaar zijn in de 7- en 30-dagenweergave
- [ ] Indien nog steeds leeg: `study_sessions`-tabel controleren op `words_studied`-waarden

---

## 6. Stats-pagina – 'Lastigste woorden' updaten niet

Zelfde oorzaak als #3/#4.

- [x] Hardste woorden gebaseerd op `getFsrsMasteryScore` + `consecutiveErrors` (nu gesynchroniseerd)

---

## 7. Stats-pagina – link 'Bekijk alle' geeft 404

Route was `/wordbank`; de correcte route is `/toevoegen`.

- [x] Link "Bekijk alle →" gecorrigeerd naar `/toevoegen`
- [x] Klikbare rijen in de 'Lastigste woorden'-lijst ook gecorrigeerd

---

## 8. Woorden-algoritme – introductie strikt scheiden van productie

Eis: luisteren/meerkeuze zijn uitsluitend kennismakingsvormen voor gloednieuwe
woorden. Zodra een woord geïntroduceerd is, moet het altijd getypt worden.

- [x] `buildSession` herschreven naar drie heldere situaties: getypt → getypte
      reviews; geïntroduceerd-maar-niet-getypt → typen; gloednieuw → één
      kennismaking (luisteren óf meerkeuze)
- [x] Luisteren/meerkeuze komen nooit meer terug als (overdue) review zodra een
      woord ooit gezien is — dat was de oude bron van herhaalde herkenning
- [x] Na een correcte luister-kennismaking wordt het woord, net als bij
      meerkeuze, in dezelfde sessie alsnog getypt (herkenning → productie)
- [x] Unit-tests (`src/lib/fsrs.test.ts`) bewaken de invariant, incl. een
      willekeurige-mix-test ("blijf nagaan")

---

## 9. Stats – correct & consistent

- [x] Woordenbank-beheersing gebruikt nu `getFsrsMasteryScore` i.p.v. de legacy
      SM-2 `getMasteryScore` (las velden die FSRS nooit bijwerkt → altijd te laag)
- [x] `words_studied` per sessie telt unieke woorden i.p.v. élke getoonde kaart
      (intro + getypte follow-up + herkansingen) → eerlijke dag-/doeltellingen
- [x] Sessietellers (woorden/goed/fout) afgeleid uit één per-woord eindresultaat,
      zodat `goed + fout = woorden` en de laatste-antwoord-off-by-one weg is

---

## 10. Grammatica, weekles en Tramlijn

- [x] Twintig constructies met uitleg, oefenbank en eigen planning
- [x] Dagroute, weekles, dagreeks met vrije dagen en aparte weekreeks
- [x] Fouten uit opgenomen lessen als oefening, plus zelf invullen
- [x] Statistiek: ritme, tempo, in één keer goed, vast worden
- [x] Migratie `20261224000000_add_grammar.sql` draaien in Supabase
- [x] Vier oudere kolommen toevoegen die in de database nog ontbraken: `client_id`, `effective_grade`, `input_medium`, `think_ms`
- [x] Nagaan of Aiuto in hetzelfde project draait (README, stap 7): nee, het heeft een eigen project
- [x] Aiuto naar het project van Vocale verhuizen, met een andere naam voor zijn tabel `review_logs`
- [ ] AI-variabelen in Vercel zetten en één keer echt proberen (README, stap 8)
- [ ] Na drie weken kijken of de weekles vaak genoeg wordt afgemaakt. Zo niet: korter maken, niet strenger
- [ ] Na een maand kijken welke constructies steeds bovenaan staan en of de oefenbank daar genoeg variatie heeft
- [ ] Op een echte iPhone nagaan: toetsenbord in een les, voorlezen, app op het beginscherm

---

## 11. De ringlijn en woorden in zinnen

- [x] Vierentwintig haltes, één per dag; de achterstand is weg
- [x] Woorden oefenen in zinnen, los terug wat je mist, en een zin rangeren aan het eind
- [x] Grammatica put uit dezelfde zinnen
- [x] Eén ring op Vandaag, Woorden, Grammatica en het eindscherm
- [x] Migratie `20261228000000_add_sentences.sql` draaien en de zinnen laden
- [ ] Geplande taak die nieuwe woorden een halte en zinnen geeft: staat klaar, heeft nog een Supabase-koppeling nodig
- [ ] Na een ronde kijken of je de zin herkent in plaats van het woord. Zo ja: meer zinnen per woord, of wisselende blokken
- [ ] Na zes weken kijken of een halte nog genoeg te doen geeft. Zitten de woorden vast, dan zijn nieuwe woorden de brandstof
- [ ] Na een maand het schema `backup` weghalen, als de verbeterde woordenlijst goed bevalt

---

## 12. Rit met tussenhaltes

- [x] Een rit in stukken van ongeveer drie minuten, in wisselende vorm en volgorde
- [x] Snelrit: het hele woord typen, en vanzelf door
- [x] Struikelwoorden: mis op drie verschillende dagen, tot ze een maand blijven hangen
- [x] Woorden: zoeken bovenaan, haltes eronder, een eigen pagina per woord
- [x] Een sessie telt als goed wat in één keer goed was, niet wat na de herkansing goed was
- [ ] Snelrit op een echte telefoon proberen: springt het toetsenbord nergens dicht, blijft er niets van het vorige woord staan
- [ ] Na een week kijken hoe vaak er na de eerste tussenhalte wordt doorgereden. Zelden: dan is het eerste stuk te lang of het tweede te saai
- [ ] Na drie weken kijken of woorden uit de snelrit even goed blijven hangen als woorden in een zin. Zo niet: minder in de snelrit
- [x] Bij een misser in de snelrit het antwoord tonen in plaats van laten overtypen
- [x] Antwoorden zonder verbinding bewaren en later versturen, net als de planning
- [ ] Een stuk bewaren als de telefoon de app op de achtergrond afsluit: de antwoorden zijn dan veilig, de sessie zelf nog niet

---

## 13. Lesfouten als heldere oefening

- [x] Haperingen, stopwoordjes en afgebroken starts uit wat je in een les zei, op elk scherm en in elke oefening
- [x] Een open plek per verschil, met wat je zei, waar het om gaat en de Nederlandse zin
- [x] Dezelfde regel in een nieuwe zin, gemaakt door de analyse in Aiuto
- [x] Geen oefening van een zin die je alleen kunt raden, en geen inzicht van een zin die niet te lezen is
- [x] Bestaande lessen in Aiuto opnieuw laten analyseren
- [x] "Ad", "ed" en "fra" goedrekenen waar ze net zo goed zijn als "a", "e" en "tra"
- [x] Je fout uit het citaat halen als de analyse hem al verbeterd had
- [x] Bij woordkeuze de eerste letter geven, want daar past vaak meer dan één woord
- [ ] Na twee lessen nakijken of de nieuwe zinnen kloppen: goed Italiaans, één antwoord mogelijk, en past de uitleg er ook bij

---

## 14. Eén rit rond je les

- [x] De ronde langs de haltes is weg; de rit van vandaag mengt woorden, lesfouten en grammatica
- [x] Vandaag: één bord als knop, vier tegels, en een kaart die meewisselt
- [x] Iconen in plaats van letters en cijfers in cirkels, op elk scherm
- [x] Een lesfout zit vast na drie goede dagen in plaats van twee
- [x] Cijfers: minuten, wat er vast werd, wat je na een pauze ophaalde, en spreken naast je docent
- [x] Je niveau naar schatting, met een meting van twintig vragen
- [x] Een grammaticaniveau alleen als dat niveau zelf gemeten is
- [ ] Na twee weken kijken of de snelrit de les en de grammatica niet verdringt
- [ ] Na vier lessen kijken of de trend in spreken iets zegt, of vooral het onderwerp van het gesprek volgt
- [ ] Na vier lessen het geschatte niveau naast het oordeel van de docent leggen
