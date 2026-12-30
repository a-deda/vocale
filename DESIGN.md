---
name: Vocale
description: Italiaans oefenen als een ritje met de tram. Eén lijn per dag, één eindpunt per week.
colors:
  paper: "oklch(0.945 0.006 225)"
  sheet: "oklch(0.99 0.003 225)"
  press: "oklch(0.905 0.008 225)"
  ink: "oklch(0.22 0.018 262)"
  ink-weak: "oklch(0.45 0.02 255)"
  steel: "oklch(0.72 0.02 240)"
  hair: "oklch(0.86 0.01 240)"
  rubber-stud: "oklch(0.31 0.018 262)"
  arancio: "oklch(0.72 0.18 50)"
  blu: "oklch(0.46 0.19 262)"
  lilla: "oklch(0.75 0.125 322)"
  giallo: "oklch(0.86 0.165 92)"
  celeste: "oklch(0.79 0.095 228)"
  bruno: "oklch(0.42 0.075 45)"
  tramgroen: "oklch(0.41 0.075 165)"
  goed: "oklch(0.52 0.135 152)"
  goed-tint: "oklch(0.93 0.05 152)"
  fout: "oklch(0.53 0.2 27)"
  fout-tint: "oklch(0.935 0.03 27)"
  stempel: "oklch(0.44 0.17 285)"
typography:
  word-xl:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "56px"
    fontWeight: 620
    lineHeight: 1.05
  roll-hero:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "96px"
    fontWeight: 760
    lineHeight: 1
  roll-lg:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "64px"
    fontWeight: 760
    lineHeight: 1
  roll-md:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "45px"
    fontWeight: 760
    lineHeight: 1
  title-lg:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "42px"
    fontWeight: 680
    lineHeight: 1.05
  title:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "33px"
    fontWeight: 680
    lineHeight: 1.12
  sentence-lg:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "29px"
    fontWeight: 620
    lineHeight: 1.25
  wordmark:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "27px"
    fontWeight: 680
    lineHeight: 1
    letterSpacing: "-0.045em"
  sentence:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 620
    lineHeight: 1.2
  wordmark-sm:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 680
    lineHeight: 1
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 680
    lineHeight: 1.28
  badge:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 680
    lineHeight: 1
  section:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 680
    lineHeight: 1.39
  button:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 680
    lineHeight: 1.4
  body:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 440
    lineHeight: 1.5
  compact:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 440
    lineHeight: 1.4
  small:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "14.5px"
    fontWeight: 440
    lineHeight: 1.38
  caption:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 440
    lineHeight: 1.38
  tick:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.2
rounded:
  sign: "10px"
  key: "8px"
  bar: "4px"
  flap: "5px"
  mark: "3px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    typography: "{typography.button}"
    rounded: "{rounded.sign}"
    padding: "0 20px"
    height: "54px"
  button-light:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.sign}"
    padding: "0 20px"
    height: "54px"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.sign}"
    padding: "0 20px"
    height: "54px"
  card:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sign}"
    padding: "20px"
  board-parole:
    backgroundColor: "{colors.arancio}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sign}"
  board-lezione:
    backgroundColor: "{colors.tramgroen}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.sign}"
  roll-digit:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    typography: "{typography.roll-md}"
    rounded: "{rounded.flap}"
    width: "35px"
    height: "54px"
---

# Design System: Vocale

## 1. Overview

**Creative North Star: "De Tramlijn"**

Vocale leent zijn vormtaal van de Italiaanse metro- en trambewegwijzering: geëmailleerde borden in de kleur van hun lijn, lichtgrijze stationswanden, zwarte noppenvloer, klapcijfers op het vertrekbord en een vervoersbewijs dat je afstempelt. Dat is meer dan aankleding, want het systeem doet werk. Een dag is een rit in een paar stukken, met een tussenhalte na elk stuk. Grammatica loopt in vijf lijnen. De weekles is het eindpunt, de capolinea. Een geoefende dag is een stempel op je kaartje. Een vrije dag heet sciopero, omdat elke Italiaan weet dat er dan niets rijdt.

De scène: iemand staat om half acht bij de halte, telefoon in één hand, daglicht op het scherm, en heeft vijf minuten. Vandaar een licht scherm, grote vlakken kleur die zeggen waar je bent, en tekst die je zonder moeite leest.

De metafoor houdt op waar hij in de weg gaat zitten. Titels en plekken mogen Italiaans zijn, knoppen zijn gewoon Nederlands.

**Key Characteristics:**
- Volle kleurvlakken met betekenis: kleur is een lijn, nooit versiering.
- Eén variabel lettertype dat met zijn breedte praat: breed voor Italiaans, smal voor cijfers op het bord.
- Vlak. Diepte komt van kleur op kleur, niet van schaduw.
- Krappe hoeken. Alleen haltes en lijntekens zijn rond.
- Beweging verklaart iets: de wagen rijdt naar de volgende halte, de stempel valt.

## 2. Colors: The Linee Palette

Alle kleuren staan als OKLCH-kanalen in `src/index.css`. Dat bestand is de bron; dit document volgt.

### Primary
- **Arancio** (`oklch(0.72 0.18 50)`): de woordenlijn. Het oranje van de Milanese tram. Tekst erop is altijd Ink.
- **Tramgroen** (`oklch(0.41 0.075 165)`): je opgenomen lessen. Tekst erop is Sheet.

### Secondary
Vijf lijnen, elk een groep constructies met een eigen icoon.
- **Blu** (`oklch(0.46 0.19 262)`): congiuntivo, een vraagteken. Ook de focusrand.
- **Lilla** (`oklch(0.75 0.125 322)`): ipotesi, een splitsing.
- **Giallo** (`oklch(0.86 0.165 92)`): tempi, een klok. Verdund ook de achtergrond van een waarschuwing.
- **Celeste** (`oklch(0.79 0.095 228)`): pronomi, een verwisseling.
- **Bruno** (`oklch(0.42 0.075 45)`): frase, een schakel.

### Tertiary
- **Goed** (`oklch(0.52 0.135 152)`) en **Fout** (`oklch(0.53 0.2 27)`), met hun tinten voor vlakken.
- **Stempel** (`oklch(0.44 0.17 285)`): de inkt van de datumstempel, en verder nergens.

### Neutral
- **Paper** (`oklch(0.945 0.006 225)`): de wand. Achtergrond van elk scherm.
- **Sheet** (`oklch(0.99 0.003 225)`): borden zonder lijn, kaarten, invoervelden, tekst op een donker bord.
- **Press** (`oklch(0.905 0.008 225)`): ingedrukt, uitgeschakeld, het spoor onder een keuzebalk.
- **Ink** (`oklch(0.22 0.018 262)`): tekst, primaire knoppen, klapcijfers, noppenvloer (met `oklch(0.31 0.018 262)` als nop).
- **Ink Weak** (`oklch(0.45 0.02 255)`): bijschriften. Haalt 4,5:1 op Paper én op Sheet.
- **Steel** en **Hair**: assen, haarlijnen, een halte waar je nog niet was.

### Named Rules

**The Line Rule.** Een kleurvlak zegt op welke lijn je zit, en niets anders. Staat er een lijnkleur, dan staat het icoon van die lijn erbij.

**The Icon Rule.** In een cirkel staat een icoon, nooit een letter of een cijfer. Een letter in een cirkel leest als een profiel zonder foto. De iconen staan op één plek, in `src/components/tram/lines.ts`.

**The Verdict Rule.** Groen en rood betekenen goed en fout. Er is geen groene of rode lijn, geen groene knop en geen rood accent. Een oordeel heeft altijd ook een woord.

## 3. Typography

**Font:** Archivo Variable, zelf gehost, met de assen breedte (62 tot 125%) en gewicht.

**Character:** een schreefloze letter met de stevigheid van een bord. Eén familie, waarvan de breedte het werk doet dat elders een tweede lettertype doet.

### Hierarchy
- **Italiaans** (`.italian`, breedte 112%, gewicht 620): alles wat Italiaans is, van een woord op het bord (56px) tot een voorbeeldzin (26 tot 29px).
- **Bord** (`.sign`, breedte 106%, gewicht 680): titels (33px, op een breed scherm 42px), koppen (18 tot 21px) en knoppen (17px).
- **Klapcijfer** (`.roll`, breedte 74%, gewicht 760): de reeks en één hoofdcijfer per blok (45, 64 of 96px).
- **Body** (gewicht 440, 16px, regelhoogte 1,5): al het andere. Lopende uitleg niet breder dan 65 tekens.
- **Klein** (14,5px) voor bijschriften, **13px** voor aslabels, **12px** alleen in de onderbalk.

### Named Rules

**The Width Rule.** Breed is Italiaans, gewoon is Nederlands, smal is een getal op een bord. Je ziet aan de letter al welke taal het is.

**The Fixed Size Rule.** Maten zijn vast, geen vloeiende `clamp()`. Een app wordt op één afstand gebruikt. Een lang woord krijgt een kleinere stap uit dezelfde reeks.

## 4. Elevation

Vlak. Er zijn geen schaduwen als diepte. Lagen ontstaan door kleur: Paper, daarop Sheet, daarop een bord in lijnkleur. Een paneel dat over het scherm schuift krijgt een doorzichtige Ink-laag eronder en verder niets.

Het vervoersbewijs is de enige uitzondering op de rechthoek: twee halve maantjes in de korte kant (`.ticket`) en een stippellijn waar het afscheurt.

### Named Rules

**The Enamel Rule.** Een bord is een egaal vlak. Geen verloop, geen glans, geen gloed, geen glas.

## 5. Components

### Buttons
- **Vorm:** 10px hoeken, minstens 54px hoog, volle breedte op de telefoon.
- **Primary:** Ink met Sheet-tekst. Eén per scherm. Op een donker bord wordt dat **light** (Sheet met Ink-tekst).
- **Quiet:** een binnenrand van 2px in Ink op 22%, voor de tweede keuze.
- **Hover en ingedrukt:** alleen een kleurstap, 150ms. Geen beweging.
- **Focus:** 3px rand met 2px ruimte, Blu op licht, Sheet op een donker bord.

### Boards
Het bovenste deel van een les, vol in de kleur van de lijn, met de vraag erop. Eronder, op Paper, het antwoord. In een les is er geen navigatie.

### Track
De voortgang in een les: een spoor met de wagen erop. Schuift in 300ms op bij elk antwoord.

### Ticket
De reeks op klapcijfers, en de week als strook van zeven vakken. Een geoefende dag krijgt een datumstempel zoals van de kaartjesautomaat: een rechthoek met de datum in het Italiaans, een beetje scheef, een beetje uit het midden en met plekjes zonder inkt. Draai en plek hangen alleen van de datum af, dus een stempel verspringt nooit. Hij blijft leesbaar en raakt hooguit de rand van het vak ernaast. Een sciopero krijgt een pauzeteken. Direct na een les valt de stempel (320ms).

### Line map
Haltes als cirkels op een dikke lijn (9px). Gevuld is gedaan, open is nog te gaan. De haltenaam is een link over de volle breedte.

### Ride board
Het vertrek op Vandaag. Het hele bord is de knop: Arancio, twee regels tekst en een ronde pijl. Er staat niet bij wat erin zit of hoe lang het duurt. Na de rit wordt het een wit bord met een vinkje, "Gereden. Nog een rit?".

### Tiles
Vier witte tegels van gelijke maat, twee aan twee, elk helemaal aan te tikken. Bovenaan het icoon in de kleur van de lijn, eronder de naam en één regel. Nooit meer dan vier. Heeft er een niets te bieden, dan komt er een andere voor in de plaats.

### Changing card
Onder de tegels wisselt één kaart mee. Op de dag van een les en de dag erna: hoeveel je zelf zei, naast je docent. Op andere dagen: je thema's, met de zwakste om meteen te oefenen.

### Theme ring
Vierentwintig vakken, één per thema. Hoe voller het vak, hoe groter het deel dat je nu naar schatting kent. In het midden het totaal. Op Woorden kun je een vak aantikken; de lijst eronder zegt hetzelfde in woorden.

### Station
De tussenhalte in een rit. Bovenaan op het lijnbord wat het stuk opleverde, met de rit als spoor: een stip per stuk, de tram waar je bent. Eronder de naam van het volgende stuk en hoe lang het duurt. "Rijd door" is de volle knop, "Stap uit" de stille. Geen aftelling en geen aansporing.

### Quick card
Eén woord, één veld. Er is geen knop om na te kijken als het goed is: het volgende woord staat er meteen, en het vorige blijft klein onder het veld staan met de juiste accenten. Vanaf vijf achter elkaar staat de reeks erbij. Bij een misser ligt het antwoord in Fout-tint open; je leest het en rijdt met Enter of "Verder" door. Overtypen hoeft niet: het woord komt later in de rit terug, en dan uit je hoofd. Er loopt geen klok, want lezen kost de een meer tijd dan de ander. Het invoerveld blijft al die tijd hetzelfde element met de focus, ook als het uit beeld is, anders klapt op een telefoon het toetsenbord dicht.

### Sentence board
Een zin op het lijnbord, met een dikke streep op de open plek die zich vult terwijl je typt. Het Nederlandse woord waar het om gaat, staat als Ink-blokje in de vertaling. Een tweede open plek is gestippeld en komt daarna aan de beurt. Na het nakijken is het weer een gewone zin.

### Inputs
Sheet met een binnenrand van 2px, die bij focus 3px en vol Ink wordt. Onder een Italiaans antwoord staat een rij accentletters, want niet ieder toetsenbord heeft ze bij de hand.

### Verdict
Komt van onderen op, in de tint van goed of fout, met een woord, het juiste antwoord en in één zin waarom.

### Level scale
Negen stappen van A1 tot C2, met een smalle plus waar het raamwerk er een kent. Wat waarschijnlijk is, is Ink. Eronder staat per onderdeel waarop de schatting rust, en wat er nog niet gemeten is.

### Charts
Staven op één as, 4px afgeronde top, één kleur per grafiek. Jij en je docent samen: Tramgroen naast Steel, met het percentage erachter. Een trendlijn is gestippeld en begint bij vier lessen; is het verschil kleiner dan een tiende, dan heet het gelijk. Prognose is een open staaf. Bij elke grafiek hoort een tabel, achter "Toon als tabel". Te weinig metingen: geen staaf maar een zin.

### Navigation
Vijf bestemmingen onderaan op de telefoon, links op een scherm vanaf 1024px. Het menu zit rechtsboven, op een breed scherm in de balk.

## 6. Do's and Don'ts

### Do:
- **Do** één ding groot en gekleurd maken op Vandaag, en de rest als witte tegel eronder.
- **Do** elk lijnvlak zijn icoon geven, zodat het ook zonder kleur klopt.
- **Do** `lang="it"` zetten op alles wat Italiaans is.
- **Do** controleren op 320, 390 en 1280 pixels breed, en met het toetsenbord open.
- **Do** zeggen wat er mist als iets niet werkt, met de knop die het oplost.
- **Do** beweging binnen 150 tot 340ms houden met `cubic-bezier(0.22, 1, 0.36, 1)`, en haar uitzetten bij verminderde beweging.

### Don't:
- **Don't** groen of rood gebruiken voor iets anders dan goed en fout.
- **Don't** letters of cijfers in een cirkel zetten.
- **Don't** op Vandaag uitleggen wat er in de rit zit.
- **Don't** een lijnkleur gebruiken als versiering of als achtergrond van een gewone kaart.
- **Don't** confetti, muntjes, levens, ranglijsten of een mascotte toevoegen.
- **Don't** een gemiste dag inwrijven. Zeg wat het kaartje nu doet.
- **Don't** een achterstand tellen. Wat iemand nu kent mag, hoeveel er nog openstaat niet.
- **Don't** paarse verlopen, glaskaarten of een donkere standaardstijl: zo ziet elke leer-app eruit.
- **Don't** een gekleurde streep langs de zijkant van een kaart zetten.
- **Don't** een cijfer tonen zonder genoeg metingen, of een prognose zonder dat erbij te zeggen.
- **Don't** knoppen in het Italiaans of in trambeeldspraak schrijven.
