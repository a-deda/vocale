# Zinnen en thema's

Woorden oefen je in Vocale in een zin. Die zinnen worden vooraf geschreven en staan in de tabel `sentences`. Tijdens een les wordt er niets gegenereerd, dus oefenen kost niets en werkt ook als de AI uit staat.

Zinnen en woordenlijst zijn persoonlijk en horen in de database, niet in deze map.

## Een zin

| Kolom | Wat erin staat |
| --- | --- |
| `it` | de Italiaanse zin, met haken |
| `nl` | de vertaling, met dezelfde haken |
| `word_ids` | de id's uit `words`, in de volgorde van de nummers |
| `theme` | sleutel van het thema van het eerste woord |
| `construction` | een van de twintig constructies, of leeg |
| `hint`, `form` | alleen bij een constructie: het hele werkwoord met persoon, en het stuk zin dat openvalt |
| `retired` | `true` als de zin in de app is weggehaald omdat hij niet klopt |

Er zijn twee soorten haken:

- `[1:scatole]` hoort bij het eerste id in `word_ids`, `[2:pesanti]` bij het tweede. In de zin staat de vorm die daar past, niet de vorm uit de lijst. Elk nummer staat één keer in het Italiaans. Valt een Nederlands werkwoord uit elkaar, dan krijgen beide delen hetzelfde nummer: `Ik [1:stap] bij de volgende halte [1:uit]`.
- `{oggi|domani}` is een blok dat wisselt. Het eerste blok in het Italiaans hoort bij het eerste blok in het Nederlands, met evenveel keuzes in dezelfde volgorde.

Een verzonnen voorbeeld:

```
it    Se avessi tempo, porterei [1:le scatole] in cantina {oggi|domani}.
nl    Als ik tijd had, zou ik {vandaag|morgen} [1:de dozen] naar de kelder brengen.
construction  periodo_ipotetico_2
hint  avere, io
form  avessi
```

## Regels

1. **Elk woord krijgt minstens twee zinnen**, met liefst een andere vorm of betekenis.
2. **Het antwoord is ondubbelzinnig.** De Nederlandse zin en het gemarkeerde stuk laten maar één woord uit de lijst toe.
3. **Kort en gewoon**: vier tot twaalf woorden, iets wat iemand echt zegt. Geen woordenboekzinnen.
4. **Alles binnen de haak wordt gevraagd.** Zet het lidwoord erbij als het met het woord mee geleerd moet worden, ook samengetrokken: `[1:dell'aceto]`. De app zegt dan zelf "met lidwoord". Anders blijft het erbuiten: `una [1:stanza]`.
5. **Haken om woorden staan niet in een wisselend blok**, tenzij alle keuzes hetzelfde woord bevatten.
6. **`form` komt precies één keer voor** in de zin, letterlijk zoals hij er staat. Alleen invullen als de zin de constructie echt nodig heeft.
7. **Neem andere woorden uit de lijst mee** als dat vanzelf gaat. Zo oefent één zin er meer.
8. **Leestekens zijn recht**: `'` en geen krul.

## Thema's

`words.category` bevat de sleutel van het thema, uit `src/lib/ring/stops.ts`. Een woord zonder thema doet gewoon mee in de rit van vandaag, maar los, tot het zinnen heeft. Woorden die je vanuit Aiuto naar Vocale stuurt, krijgen daar meteen een thema en zinnen. Een tweede lezer keurt die zinnen voordat ze worden bewaard; wat fout is of een ander woord toelaat, gaat er niet in.

## Nieuwe woorden

Vraag een sessie van Claude Code met toegang tot het Supabase-project om woorden zonder thema te verdelen en er zinnen bij te schrijven volgens dit bestand. Dat kan ook als geplande taak. Laat bestaande zinnen staan en verander geen voortgang.
