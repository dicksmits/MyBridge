# Architectuurdocument Module 3: Declaratieve Bied-DSL, Conventies & Tactische Heuristieken

**Module:** Module 3 (Biedmotor, Biedsystemen & Tactisch Biedgedrag)  
**Status:** Definitief Uitgebreid Ontwerp  
**Gerelateerde Componenten:** `biddingEngine.ts`, `auction.ts`, `ConventionManagerView.tsx`, `BiddingBox.tsx`  

---

## 1. Visie & Doelstelling

Biedsystemen in bridge zijn notoir complex: van de Nederlandse standaard *Biedermeijer* tot *Acol*, *SAYC* en *Precision Club*. Veel software-engines proberen dit op te lossen met duizenden hardcoded `if-else` regels of ondoordringbare tekst-parsers. 

Onze architectuur hanteert een strikt **3-laags declaratief model**, aangevuld met een **tactische heuristiek-laag**. Hierdoor is het systeem niet alleen deterministisch en bliksemsnel, maar vertoont het ook menselijke, sluwere eigenschappen zoals preëmptief bieden, kwetsbaarheidstactiek en ervaringsregels.

---

## 2. De 3-Laags Hiërarchie

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      NIVEAU 3: BIEDSYSTEEM                              │
│  Biedermeijer Rood │ Precision Club │ Acol │ Eigen Clubprofiel          │
│  - Basisparameters (5-krt hoog, sterke 1SA 15-17, etc.)                │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ bevat
┌────────────────────────────────    ┴────────────────────────────────────┐
│                  NIVEAU 2: CONVENTIE FAMILIE (BUNDELS)                  │
│  1SA-Behandeling │ Slemconventies │ Tweekleurenpakket │ Openingen     │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ bevat
┌────────────────────────────────────┴────────────────────────────────────┐
│                  NIVEAU 1: ENKELE CONVENTIE (ATOMAIR)                   │
│  Stayman 2♣ │ Jacoby Transfer │ RKC Blackwood 4SA │ Muiderberg 2♠       │
└─────────────────────────────────────────────────────────────────────────┘
```

* **Niveau 1 (Atomair):** Losse afgebakende biedconcepten met regels, alerts en uitleg (bijv. Stayman 2♣).
* **Niveau 2 (Conventie Familie):** Logische bundels van samenhangende conventies die als één geheel aan- of uitgezet kunnen worden (bijv. *1SA-Antwoorden*, *Slemconventies*).
* **Niveau 3 (Biedsysteem):** Het overkoepelende profiel met basisparameters (zoals 4- vs 5-kaart hoog en het SA-bereik) en actieve families.

---

## 3. Verrijkte BiedContext & Competitief Bieden (LHO/RHO)

Om te zorgen dat robots reageren op de tegenstander, evalueert de motor een verrijkte `BiedContext`:

```typescript
export interface BiedContext {
  ronde: 'opening' | 'eerste_antwoord' | 'volgbod' | 'herbieding_opener' | 'competitief';
  laatsteBiedingPartner?: string;
  laatsteBiedingTegenstander?: string;  // Bod van RHO (direct voor jou)
  bodLinkerTegenstander?: string;       // Bod van LHO (tussen partner en jou)
  isGedoubleerd?: boolean;
  kwetsbaarheid: {
    wij: Kwetsbaarheid;
    zij: Kwetsbaarheid;
  };
  biedverloopVolledig?: string[];
}
```

* **Onderscheid LHO & RHO:** De motor maakt onderscheid tussen een bod van de linkertegenstander (interferentie) en de rechtertegenstander.
* **Competitieve Situaties:** Biedregels kunnen specifiek worden getriggerd zodra de tegenpartij zich in de veiling mengt (bijv. volgboden, straf- of informatiedoubletten).

---

## 4. De Tactische & Heuristische Laag (Ervaringsregels & Bluf)

Naast de strikte wiskundige regels (Milton Work HCP en kleurlengtes), bevat de biedmotor een **heuristische evaluatielaag** om menselijk bridge-gedrag na te bootsen:

### 4.1 Kwetsbaarheidstactiek ("Niet kwetsbaar tegen wel")
* Spelers durven niet-kwetsbaar veel meer risico te nemen (obstructief bieden, lichte volgboden, preëmptieve openingen). 
* *Implementatie:* De motor past drempelwaarden aan. Bij een gunstige kwetsbaarheid zakt de vereiste HCP-grens voor een preempt of volgbod met 2 à 3 punten, mits de kleurlengte toereikend is.

### 4.2 De Wet van de Totale Slagen (Law of Total Tricks)
* Bij een bewezen fit (bijv. een 8-kaart of 9-kaart fit) evalueert de motor of doorbieden op niveau 2 of 3 statistisch gerechtvaardigd is op basis van het gezamenlijke trucs-potentieel, ongeacht de absolute HCP-kracht.

### 4.3 Ervaringsheuristiek (Bluf & Preventie)
* *Voorbeeld:* *"Niet kwetsbaar tegen wel laten we 2 harten of 2 schoppen door de tegenpartij nooit ongemoeid spelen, tenzij we een extreme misfit of een nul-hand hebben."*
* *Implementatie:* Regels kunnen `tactischeModifiers` meekrijgen die op basis van de score-situatie en het niveau van de tegenstander verhinderen dat de robot te snel past ("balans in de veiling behouden").

---

## 5. De Evaluatiecyclus van de Biedmotor

Wanneer een robot aan de beurt is, doorloopt `evalueerBiedRegels()` de volgende stappen:
1. **Context & Hand Analyse:** Bepaal de HCP, lengtepunten, steunpunten en de actuele `BiedContext` (inclusief kwetsbaarheid en LHO/RHO acties).
2. **Actieve Regels Filteren:** Verzamel alle regels uit de actieve families van het gekozen systeem.
3. **Voorwaarden & Heuristiek Toetsen:** Controleer of de hand en de context voldoen aan de harde voorwaarden én pas de heuristische gewichten toe (bijv. agressiever bieden bij gunstige kwetsbaarheid).
4. **Prioriteitssortering:** De regel met de hoogste `prioriteit` wint.
5. **Natuurlijke Fallback:** Als geen conventie matcht, valt het systeem terug op de natuurlijke basisregels van het systeem.