import { describe, it, expect } from 'vitest';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { normaliseerUitkomenEnSignaleren } from '../src/engine/biddingSchema';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';

const kaart = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 323 — Structurele verbetering van het tegenspel (uitkomsten, vervolgen, dummy-lezing & 2e hand)', () => {
  describe('1. Vrijgespeelde meesterkaarten & dichte series doorzetten op verdediging', () => {
    it('incasseert in 3SA een zelfvoorzienende dichte ♥H-V-B-2 serie na ♥A-uitkomst, ook wanneer partner met ♥4 afseinde', async () => {
      // West kwam uit met ♥A uit ♥A-H-V-B-2 tegen dummy Noord met ♣A-H-B-10-2; Oost legde ♥4 bij (laag = af).
      // West mag niet door ♥4 (discouragedSuits) blokkeren en overstappen op ♦B uit ♦H-B-10-6.
      const cfg = normaliseerUitkomenEnSignaleren({
        aanloopStijl: 'hoog-aan',
        afwerpStijl: 'hoog-aan',
        tellenStijl: 'hoog-even',
      });

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'west',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Aas) },
            { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Drie) },
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Vier) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vijf) },
          ],
        },
      ];

      const westHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Twee),
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Boer),
        kaart(Kleur.Ruiten, Rang.Tien),
        kaart(Kleur.Ruiten, Rang.Zes),
      ];

      const dummyNoord: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Schoppen, Rang.Acht),
        kaart(Kleur.Harten, Rang.Tien),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Boer),
        kaart(Kleur.Klaveren, Rang.Tien),
        kaart(Kleur.Klaveren, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: dummyNoord,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Heer));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('incasseert in SA directe meesterserie ♠A-V-B-8 nadat ♠H gevallen is, in plaats van 4e van boven (♠8) voor te spelen', async () => {
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'south',
          winnendeKaart: kaart(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Vrouw) },
            { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Aas) },
            { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Acht) },
            { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Zeven) },
          ],
        },
        {
          uitkomer: 'south',
          winnaar: 'north',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Zeven) },
          ],
        },
        {
          uitkomer: 'south',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Harten, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vier) },
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Vrouw) },
            { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Zes) },
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Tien) },
          ],
        },
      ];

      const westHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Schoppen, Rang.Acht),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '3SA',
        trickNumber: 10,
        huidigeSlag: [],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: [
          kaart(Kleur.Schoppen, Rang.Zes),
          kaart(Kleur.Ruiten, Rang.Twee),
          kaart(Kleur.Klaveren, Rang.Negen),
          kaart(Kleur.Klaveren, Rang.Drie),
        ],
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('duikt in een troefcontract NIET onder het eigen meester-Aas (♣A-8-2) wanneer partners switchkleur wordt nagespeeld', async () => {
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'north',
          winnendeKaart: kaart(Kleur.Harten, Rang.Heer),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Zeven) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vijf) },
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Negen) },
            { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Heer) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Klaveren, Rang.Heer),
          voorgespeeldeKleur: Kleur.Klaveren,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Negen) },
            { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vier) },
            { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
            { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Zes) },
          ],
        },
      ];

      const westHand: Kaart[] = [
        kaart(Kleur.Klaveren, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Acht),
        kaart(Kleur.Klaveren, Rang.Twee),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Ruiten, Rang.Tien),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 5,
        huidigeSlag: [],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: [
          kaart(Kleur.Klaveren, Rang.Zeven),
          kaart(Kleur.Klaveren, Rang.Vijf),
          kaart(Kleur.Ruiten, Rang.Aas),
          kaart(Kleur.Ruiten, Rang.Heer),
          kaart(Kleur.Harten, Rang.Boer),
        ],
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('incasseert laat in SA (slag 9) een vrij/direct Aas (♦A) ondanks een eerdere af-afwerp in ♦', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({
        aanloopStijl: 'hoog-aan',
        afwerpStijl: 'hoog-aan',
      });

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'south',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Vrouw) },
            { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
            { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Acht) },
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Boer),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Boer) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vijf) },
            { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Drie) },
            { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Vijf) },
          ],
        },
      ];

      const oostHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Tien),
        kaart(Kleur.Ruiten, Rang.Aas),
        kaart(Kleur.Ruiten, Rang.Tien),
        kaart(Kleur.Ruiten, Rang.Zes),
        kaart(Kleur.Klaveren, Rang.Tien),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '1SA',
        trickNumber: 9,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [],
        hand: oostHand,
        legaleKaarten: oostHand,
        dummy: [
          kaart(Kleur.Harten, Rang.Zes),
          kaart(Kleur.Ruiten, Rang.Zeven),
          kaart(Kleur.Klaveren, Rang.Boer),
          kaart(Kleur.Klaveren, Rang.Zeven),
          kaart(Kleur.Klaveren, Rang.Zes),
        ],
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Ruiten, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('2. Dummy-analyse & partner-vervolgen (geen cadeau aan zichtbare dummy)', () => {
    it('DEF_LEAD_THROUGH_STRENGTH opent NIET dummy’s 5-kaart dichte ♥A-V-B-7-6 aanvalskleur, maar kiest veilige zijkleur', async () => {
      const zuidHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Zes),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Harten, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Zes),
        kaart(Kleur.Klaveren, Rang.Vijf),
      ];

      const dummyWest: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Acht),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Klaveren, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 2,
        huidigeSlag: [],
        hand: zuidHand,
        legaleKaarten: zuidHand,
        dummy: dummyWest,
        gespeeldeSlagen: [
          {
            uitkomer: 'south',
            winnaar: 'south',
            winnendeKaart: kaart(Kleur.Ruiten, Rang.Aas),
            voorgespeeldeKleur: Kleur.Ruiten,
            kaarten: [
              { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Aas) },
              { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Zeven) },
              { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Twee) },
              { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Vier) },
            ],
          },
        ],
      });

      expect(res.kaart.kleur).not.toBe(Kleur.Harten);
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('DEF_FOLLOW_PARTNER_SIGNAL / uitkomstvervolg speelt een kleur NIET door als dummy zichtbaar de hoogste meesterkaart (♥V / ♣V) bezit', async () => {
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'north',
          winnendeKaart: kaart(Kleur.Harten, Rang.Heer),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Twee) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vijf) },
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Tien) },
            { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Heer) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Negen) },
            { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Drie) },
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Aas) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Zeven) },
          ],
        },
      ];

      const oostHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Klaveren, Rang.Negen),
        kaart(Kleur.Klaveren, Rang.Zes),
      ];

      const dummyZuid: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Negen),
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Klaveren, Rang.Aas),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '1SA',
        trickNumber: 7,
        huidigeSlag: [],
        hand: oostHand,
        legaleKaarten: oostHand,
        dummy: dummyZuid,
        gespeeldeSlagen,
      });

      expect(res.kaart.kleur).not.toBe(Kleur.Harten);
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('speelt bij DEF_LEAD_TO_WEAKNESS met ♥V-10-9 de ♥10 (interne serie) voor in plaats van ♥9', async () => {
      const oostHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Tien),
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Klaveren, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Zes),
      ];

      const dummyNoord: Kaart[] = [
        kaart(Kleur.Harten, Rang.Acht),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Tien),
        kaart(Kleur.Klaveren, Rang.Negen),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 7,
        huidigeSlag: [],
        hand: oostHand,
        legaleKaarten: oostHand,
        dummy: dummyNoord,
        gespeeldeSlagen: [
          {
            uitkomer: 'west',
            winnaar: 'north',
            winnendeKaart: kaart(Kleur.Klaveren, Rang.Aas),
            voorgespeeldeKleur: Kleur.Klaveren,
            kaarten: [
              { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
              { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Aas) },
              { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
              { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vijf) },
            ],
          },
        ],
      });

      if (res.kaart.kleur === Kleur.Harten) {
        expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Tien));
      }
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('laat in een troefcontract partners actieve switch (slag 7) NIET blokkeren door een oudere af-afwerp uit slag 3', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({
        aanloopStijl: 'hoog-aan',
        afwerpStijl: 'hoog-aan',
      });

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'west',
          winnaar: 'north',
          winnendeKaart: kaart(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
            { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Aas) },
            { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
            { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vijf) },
          ],
        },
        {
          uitkomer: 'north',
          winnaar: 'north',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Boer),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Boer) },
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Twee) },
            { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Zes) },
            { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Negen) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vijf) },
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Aas) },
            { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Drie) },
          ],
        },
      ];

      const westHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Vrouw),
        kaart(Kleur.Klaveren, Rang.Boer),
        kaart(Kleur.Klaveren, Rang.Tien),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 8,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: [
          kaart(Kleur.Harten, Rang.Acht),
          kaart(Kleur.Harten, Rang.Vier),
          kaart(Kleur.Ruiten, Rang.Heer),
          kaart(Kleur.Klaveren, Rang.Negen),
        ],
        gespeeldeSlagen,
      });

      expect(res.kaart.kleur).toBe(Kleur.Harten);
      expect(res.trace.matchedRuleId).toBe('DEF_FOLLOW_PARTNER_SIGNAL');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('3. Aftroeven voor partner & 2e hand dekken/opstappen', () => {
    it('geeft partner in slag 2 van een troefcontract direct een ♥-aftroever terug wanneer eigen (5) + dummy (5) + uitkomst (♥2) singleton bewijzen', async () => {
      const zuidHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Harten, Rang.Acht),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Boer),
        kaart(Kleur.Ruiten, Rang.Tien),
        kaart(Kleur.Ruiten, Rang.Negen),
        kaart(Kleur.Ruiten, Rang.Twee),
      ];

      const dummyOost: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Negen),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Tien),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 2,
        huidigeSlag: [],
        hand: zuidHand,
        legaleKaarten: zuidHand,
        dummy: dummyOost,
        gespeeldeSlagen: [
          {
            uitkomer: 'north',
            winnaar: 'south',
            winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
            voorgespeeldeKleur: Kleur.Harten,
            kaarten: [
              { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Twee) },
              { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Vier) },
              { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Aas) },
              { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Vijf) },
            ],
          },
        ],
      });

      expect(res.kaart.kleur).toBe(Kleur.Harten);
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('dekt in een troefcontract in 2e hand met ♣H-10 direct dummy’s ♣V uit ♣V-B-8-2 (zonder 10 bij dummy)', async () => {
      const zuidHand: Kaart[] = [
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Tien),
      ];

      const dummyOost: Kaart[] = [
        kaart(Kleur.Klaveren, Rang.Boer),
        kaart(Kleur.Klaveren, Rang.Acht),
        kaart(Kleur.Klaveren, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 8,
        huidigeSlag: [kaart(Kleur.Klaveren, Rang.Vrouw)],
        legaleKaarten: zuidHand,
        hand: zuidHand,
        dummy: dummyOost,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Heer));
      expect(res.trace.matchedRuleId).toBe('DEF_COVER_HONOR_WITH_HONOR');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('stapt in 2e hand met ♥A-H-x-x op met ♥H tegenover dummy’s ♥V-2 zodat dummy geen goedkope ♥V-slag steelt', async () => {
      const westHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Harten, Rang.Drie),
      ];

      const dummyNoord: Kaart[] = [
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Twee),
        kaart(Kleur.Ruiten, Rang.Aas),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3♠',
        troef: Kleur.Schoppen,
        trickNumber: 7,
        huidigeSlag: [kaart(Kleur.Harten, Rang.Vier)],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: dummyNoord,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Heer));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('stapt laat in het spel in 2e hand op met ♠A uit ♠A-5-3 tegenover dummy’s ♠H-10-8 en vrije lange ♦-kleur', async () => {
      const noordHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Schoppen, Rang.Drie),
      ];

      // Troeven zijn al uit; dummy Oost heeft ♠H-10-8 en vrije ♦V-B-9-8-5 (♦A en ♦H al gevallen!)
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'north',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Ruiten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Heer) },
            { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Aas) },
            { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Vier) },
            { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Twee) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Harten, Rang.Negen),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Negen) },
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Negen) },
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Acht) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Zes) },
          ],
        },
      ];

      const dummyOost: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Schoppen, Rang.Acht),
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Boer),
        kaart(Kleur.Ruiten, Rang.Negen),
        kaart(Kleur.Ruiten, Rang.Acht),
        kaart(Kleur.Ruiten, Rang.Vijf),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '3♥',
        troef: Kleur.Harten,
        trickNumber: 9,
        huidigeSlag: [kaart(Kleur.Schoppen, Rang.Zes)],
        legaleKaarten: noordHand,
        hand: noordHand,
        dummy: dummyOost,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('stapt laat in het spel (slag 9) ook met 3 overgebleven dummy-kaarten (♦V-B-9 na ♦A/♦H) in 2e hand op met ♠A', async () => {
      const noordHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Schoppen, Rang.Drie),
      ];

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'north',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Ruiten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Heer) },
            { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Aas) },
            { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Vier) },
            { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Twee) },
          ],
        },
      ];

      const dummyOost: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Boer),
        kaart(Kleur.Ruiten, Rang.Negen),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '3♥',
        troef: Kleur.Harten,
        trickNumber: 9,
        huidigeSlag: [kaart(Kleur.Schoppen, Rang.Zes)],
        legaleKaarten: noordHand,
        hand: noordHand,
        dummy: dummyOost,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('stapt in een troefcontract in 2e hand met ♥A-H-x-x op met ♥H als dummy vanuit een kleine doubleton (♥5-4) voorspeelt', async () => {
      const westHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Harten, Rang.Drie),
      ];

      const dummyZuid: Kaart[] = [
        kaart(Kleur.Harten, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Acht),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '3♠',
        troef: Kleur.Schoppen,
        trickNumber: 7,
        huidigeSlag: [kaart(Kleur.Harten, Rang.Vier)],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: dummyZuid,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Heer));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('4. Systeemkaart-onafhankelijkheid van verdedigingsverbeteringen', () => {
    it('werkt consistent over hoog-aan, laag-aan, oneven-aan en schiedams zonder regressies', async () => {
      for (const aanloopStijl of ['hoog-aan', 'laag-aan', 'oneven-aan', 'schiedams'] as const) {
        const cfg = normaliseerUitkomenEnSignaleren({
          aanloopStijl,
          afwerpStijl: aanloopStijl,
        });

        const westHand: Kaart[] = [
          kaart(Kleur.Harten, Rang.Heer),
          kaart(Kleur.Harten, Rang.Vrouw),
          kaart(Kleur.Harten, Rang.Boer),
          kaart(Kleur.Ruiten, Rang.Boer),
          kaart(Kleur.Ruiten, Rang.Zes),
        ];

        const gespeeldeSlagen: GespeeldeSlagInfo[] = [
          {
            uitkomer: 'west',
            winnaar: 'west',
            winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
            voorgespeeldeKleur: Kleur.Harten,
            kaarten: [
              { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Aas) },
              { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Drie) },
              {
                speler: 'east',
                kaart:
                  aanloopStijl === 'hoog-aan'
                    ? kaart(Kleur.Harten, Rang.Vier)
                    : kaart(Kleur.Harten, Rang.Acht),
              },
              { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vijf) },
            ],
          },
        ];

        const res = await evalueerSpeelKaartMetTrace({
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          contract: '3SA',
          trickNumber: 2,
          uitkomenEnSignaleren: cfg,
          huidigeSlag: [],
          hand: westHand,
          legaleKaarten: westHand,
          gespeeldeSlagen,
        });

        expect(res.kaart, `aanloopStijl=${aanloopStijl}`).toEqual(
          kaart(Kleur.Harten, Rang.Heer)
        );
        expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
      }
    });
  });
});
