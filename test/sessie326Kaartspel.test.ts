import { describe, it, expect } from 'vitest';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { analyseerSASpeelplan } from '../src/engine/saSpeelplan';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import { normaliseerUitkomenEnSignaleren } from '../src/engine/biddingSchema';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';

const kaart = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 326 — Structurele kaartspelverbeteringen (afspel & tegenspel)', () => {
  describe('1. Lange troefhand niet laten introeven wanneer actieve hand 0 troeven over heeft', () => {
    it('incasseert vrije nevenkleurwinnaar (♦A) vanuit dummy zonder troeven voor een afworp uit de lange troefhand i.p.v. klein in te troeven', async () => {
      // Leider Oost heeft nog troeven (♥A-H-B-6) en is renonce in ♦; dummy West heeft 0 troeven en vrije ♦A-H-V-10.
      const dummyWest: Kaart[] = [
        kaart(Kleur.Ruiten, Rang.Aas),
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Tien),
        kaart(Kleur.Klaveren, Rang.Negen),
        kaart(Kleur.Klaveren, Rang.Acht),
      ];
      const leiderOost: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Schoppen, Rang.Acht),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Klaveren, Rang.Zes),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'south',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          kaarten: [
            { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
            { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Aas) },
            { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Drie) },
            { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Ruiten, Rang.Negen),
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Negen) },
            { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Zeven) },
            { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Boer) },
            { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Zes) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Harten, Rang.Vier),
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Acht) },
            { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Vier) },
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Vier) },
            { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Vijf) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '3♥',
        troef: Kleur.Harten,
        trickNumber: 8,
        huidigeSlag: [],
        hand: dummyWest,
        legaleKaarten: dummyWest,
        dummy: dummyWest,
        deal: { north: [], south: [], east: leiderOost, west: dummyWest },
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Ruiten, Rang.Aas));
      expect(res.trace.matchedRuleId).not.toBe('DEC_RUFF_IN_SHORT_HAND');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('forceert de lange troefhand nooit tot introeven met een kleine kaart wanneer de actieve hand 0 troeven heeft', async () => {
      // Dummy West heeft 0 troeven (♣ is troef), ♥V-B-4 en ♦8-5; leider Oost heeft nog ♣A-H-V en is renonce in ♥.
      // ♥A en ♥H zijn al weg, dus ♥V is de hoogste resterende harten -> incasseren, niet ♥4!
      const dummyWest: Kaart[] = [
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Ruiten, Rang.Acht),
        kaart(Kleur.Ruiten, Rang.Vijf),
      ];
      const leiderOost: Kaart[] = [
        kaart(Kleur.Klaveren, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Zeven),
        kaart(Kleur.Schoppen, Rang.Zes),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'north',
          winnaar: 'north',
          winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Aas) },
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Twee) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Heer) },
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Drie) },
          ],
        },
        {
          uitkomer: 'north',
          winnaar: 'south',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
            { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Aas) },
            { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '2♣',
        troef: Kleur.Klaveren,
        trickNumber: 6,
        huidigeSlag: [],
        hand: dummyWest,
        legaleKaarten: dummyWest,
        dummy: dummyWest,
        deal: { north: [], south: [], east: leiderOost, west: dummyWest },
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Vrouw));
      expect(res.trace.matchedRuleId).not.toBe('DEC_RUFF_IN_SHORT_HAND');
    });
  });

  describe('2. 3e hand leider/dummy: snit-honneur laten doorlopen en blokkerend honneur deblokkeren', () => {
    it('neemt partners snit met ♠B niet over met ♠H wanneer ♠A reeds weg is en ♠V nog uitstaat', async () => {
      // ♠A is al gevallen; Oost speelt ♠B voor, Zuid legt ♠6 bij, West (dummy) heeft ♠H-10-9 terwijl ♠V nog uit is.
      const westHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Schoppen, Rang.Negen),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Vrouw),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Aas) },
            { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Acht) },
            { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 3,
        huidigeSlag: [
          kaart(Kleur.Schoppen, Rang.Boer),
          kaart(Kleur.Schoppen, Rang.Zes),
        ],
        hand: westHand,
        legaleKaarten: westHand.filter((k) => k.kleur === Kleur.Schoppen),
        dummy: westHand,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Negen));
    });

    it('neemt partners snit met ♥10 niet over met ♥A wanneer eigen hand ♥A-H-B-9-4 heeft en ♥V nog uitstaat', async () => {
      const westHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Harten, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '4♥',
        troef: Kleur.Harten,
        trickNumber: 2,
        huidigeSlag: [
          kaart(Kleur.Harten, Rang.Tien),
          kaart(Kleur.Harten, Rang.Zes),
        ],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: [
          kaart(Kleur.Harten, Rang.Twee),
          kaart(Kleur.Schoppen, Rang.Aas),
        ],
      });

      expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Vier));
    });

    it('deblokkeert ♥V uit ♥V-9 onder partners ♥H vanuit ♥H-B-10-7-5 zodat partners lange kleur niet blokkeert', async () => {
      // Zuid (leider) speelt ♥H voor vanuit ♥H-B-10-7-5 (overige ♥B-10-7-5 nog in hand); Noord (dummy) heeft ♥V-9.
      const dummyNoord: Kaart[] = [
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Ruiten, Rang.Drie),
        kaart(Kleur.Klaveren, Rang.Vier),
      ];
      const leiderZuid: Kaart[] = [
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Tien),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Vijf),
        kaart(Kleur.Klaveren, Rang.Twee),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Aas) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Twee) },
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Drie) },
            { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Vier) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '2SA',
        trickNumber: 8,
        huidigeSlag: [
          kaart(Kleur.Harten, Rang.Heer),
          kaart(Kleur.Harten, Rang.Acht),
        ],
        hand: dummyNoord,
        legaleKaarten: dummyNoord.filter((k) => k.kleur === Kleur.Harten),
        dummy: dummyNoord,
        deal: { north: dummyNoord, south: leiderZuid, east: [], west: [] },
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Vrouw));
    });

    it('crasht ♠H uit ♠H-7 NIET onder partners ♠A tegenover niet-lopende ♠V-6-4-2', async () => {
      // 6♣ door West: dummy Oost speelt ♠A voor uit ♠A-V-6-4-2; West heeft ♠H-7 -> speel klein ♠7, niet ♠H!
      const leiderWest: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Acht),
      ];
      const dummyOost: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Zes),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Schoppen, Rang.Twee),
        kaart(Kleur.Klaveren, Rang.Zeven),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '6♣',
        troef: Kleur.Klaveren,
        trickNumber: 5,
        huidigeSlag: [
          kaart(Kleur.Schoppen, Rang.Aas),
          kaart(Kleur.Schoppen, Rang.Tien),
        ],
        hand: leiderWest,
        legaleKaarten: leiderWest.filter((k) => k.kleur === Kleur.Schoppen),
        dummy: dummyOost,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Zeven));
    });
  });

  describe('3. Troef trekken met bekende renonce (gesneden troef) en zonder losse Vrouw in A-B te crashen', () => {
    it('steekt bij bewezen troefrenonce links (Noord renonce in ♦) met klein troef over naar dummy ♦V-9 om ♦B bij Zuid uit te snijden', async () => {
      // 6♦ door West: West heeft ♦H-10-7-6-3, dummy Oost heeft ♦V-9-2.
      // Op slag 2 viel ♦A en Noord toonde renonce -> Zuid heeft bewezen ♦B-8-5-4!
      const westHand: Kaart[] = [
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Tien),
        kaart(Kleur.Ruiten, Rang.Zeven),
        kaart(Kleur.Ruiten, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Drie),
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Klaveren, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Vijf),
      ];
      const dummyOost: Kaart[] = [
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Negen),
        kaart(Kleur.Ruiten, Rang.Twee),
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Harten, Rang.Twee),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Acht),
        kaart(Kleur.Klaveren, Rang.Zeven),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'north',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Klaveren, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Klaveren,
          kaarten: [
            { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Boer) },
            { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Drie) },
            { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vier) },
            { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Vrouw) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Ruiten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Aas) },
            { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
            { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Vier) },
            { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Vijf) },
          ],
        },
      ];

      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Ruiten, isSansAtout: false, leider: 'west' },
        leiderHand: westHand,
        dummyHand: dummyOost,
        dummyPositie: 'east',
      });

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '6♦',
        troef: Kleur.Ruiten,
        planVanAanpak: { ...plan, troefTrekkenNodig: true },
        trickNumber: 3,
        huidigeSlag: [],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: dummyOost,
        gespeeldeSlagen,
      });

      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(res.kaart.rang).not.toBe(Rang.Heer);
      expect(res.kaart.rang).toBe(Rang.Drie);
    });

    it('speelt klein troef uit ♥V-8-6-2 naar dummy ♥A-B-7-5-3 i.p.v. losse ♥V te crashen wanneer ♥H nog uitstaat', async () => {
      const westHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Acht),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Harten, Rang.Twee),
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Ruiten, Rang.Aas),
        kaart(Kleur.Ruiten, Rang.Vier),
        kaart(Kleur.Klaveren, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Zes),
      ];
      const dummyOost: Kaart[] = [
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Vijf),
      ];

      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Harten, isSansAtout: false, leider: 'west' },
        leiderHand: westHand,
        dummyHand: dummyOost,
        dummyPositie: 'east',
      });

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '6♥',
        troef: Kleur.Harten,
        planVanAanpak: { ...plan, troefTrekkenNodig: true },
        trickNumber: 2,
        huidigeSlag: [],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: dummyOost,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Twee));
    });
  });

  describe('4. SA-speelplan: werkkleurkeuze, lopende kleur doorzetten en laatste honneur droppen', () => {
    it('kiest ontwikkelbare ♣H-V-7-4 vs ♣6-5 als werkkleur i.p.v. een vlakke 3-3 kleur of door verdediger aangevallen kleur', () => {
      const leiderHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Acht),
        kaart(Kleur.Ruiten, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Vrouw),
        kaart(Kleur.Klaveren, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Vier),
      ];
      const dummyHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Harten, Rang.Acht),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Aas),
        kaart(Kleur.Ruiten, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Vijf),
        kaart(Kleur.Klaveren, Rang.Zes),
        kaart(Kleur.Klaveren, Rang.Vijf),
      ];

      const plan = analyseerSASpeelplan({
        leiderHand,
        dummyHand,
        contractNiveau: 3,
        uitkomstKleur: Kleur.Harten,
        gespeeldeSlagenAantal: 2,
        gespeeldeSlagen: [
          {
            uitkomer: 'west',
            winnaar: 'south',
            winnendeKaart: kaart(Kleur.Harten, Rang.Vrouw),
            voorgespeeldeKleur: Kleur.Harten,
            kaarten: [
              { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Boer) },
              { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Twee) },
              { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Negen) },
              { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vrouw) },
            ],
          },
        ],
        leiderPositie: 'south',
        dummyPositie: 'north',
      });

      expect(plan.werkkleur).toBe(Kleur.Klaveren);
    });

    it('zet in 3SA een lange meesterkleur in de hand aan slag (♥H-V-9-7-6) door i.p.v. de hand te verlaten en de kleur te stranden', async () => {
      // Noord (dummy) aan slag met ♥H-V-9-7-6 (na ♥A) en slechts ♦2; Zuid heeft ♥10 en ♦A-7-4 en ♣H-6.
      const dummyNoord: Kaart[] = [
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Twee),
        kaart(Kleur.Klaveren, Rang.Acht),
        kaart(Kleur.Klaveren, Rang.Zeven),
      ];
      const leiderZuid: Kaart[] = [
        kaart(Kleur.Harten, Rang.Tien),
        kaart(Kleur.Ruiten, Rang.Aas),
        kaart(Kleur.Ruiten, Rang.Zeven),
        kaart(Kleur.Ruiten, Rang.Vier),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Zes),
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vrouw),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'west',
          winnaar: 'north',
          winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Drie) },
            { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Aas) },
            { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Twee) },
            { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vier) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [],
        hand: dummyNoord,
        legaleKaarten: dummyNoord,
        dummy: dummyNoord,
        deal: { north: dummyNoord, south: leiderZuid, east: [], west: [] },
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Heer));
    });

    it('incasseert in 3SA ♠A om de enige resterende vijandelijke kaart (sec ♠V) te vangen i.p.v. klein naar ♠B te spelen', async () => {
      // Zuid heeft ♠A-7-2, dummy Noord heeft ♠B-9-6-5-4-3. Slag 1/2: ♠H, ♠8, ♠10 en ♠Drie zijn gespeeld (totaal 4 kaarten weg, nog 9 bij ons -> slechts 1 vijandelijke ♠V over!).
      const leiderZuid: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Schoppen, Rang.Twee),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Ruiten, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Zes),
      ];
      const dummyNoord: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Schoppen, Rang.Negen),
        kaart(Kleur.Schoppen, Rang.Zes),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Klaveren, Rang.Vijf),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'south',
          winnaar: 'south',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
            { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Acht) },
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Tien) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 3,
        huidigeSlag: [],
        hand: leiderZuid,
        legaleKaarten: leiderZuid,
        dummy: dummyNoord,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Aas));
    });
  });

  describe('5. SA-tegenspel: eigen lopende meesterkleur & door partner geretourneerde uitkomstkleur voorrang geven', () => {
    it('incasseert eigen lopende ♠A-10-8-7-5-2 (uitkomstkleur) in 1SA vóór partners zwakkere ♦-switch', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({
        aanloopStijl: 'hoog-aan',
        afwerpStijl: 'hoog-aan',
        tellenStijl: 'hoog-even',
      });
      const westHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Schoppen, Rang.Acht),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Schoppen, Rang.Twee),
        kaart(Kleur.Ruiten, Rang.Vijf),
        kaart(Kleur.Ruiten, Rang.Vier),
      ];
      const dummyNoord: Kaart[] = [
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Harten, Rang.Acht),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Ruiten, Rang.Negen),
        kaart(Kleur.Ruiten, Rang.Acht),
        kaart(Kleur.Klaveren, Rang.Vrouw),
        kaart(Kleur.Klaveren, Rang.Tien),
        kaart(Kleur.Klaveren, Rang.Vijf),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'west',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Boer) },
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Zes) },
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
            { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Ruiten, Rang.Heer),
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Zes) },
            { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Tien) },
            { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Heer) },
            { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Twee) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '1SA',
        trickNumber: 3,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: dummyNoord,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Aas));
    });

    it('zet eigen uitkomstkleur ♣ voort met ♣10 nadat partner deze zojuist op slag 2 terugspeelde naar eigen ♣A', async () => {
      // 3SA door Noord (dummy Zuid): Oost startte met ♣4, West won ♣H en speelde ♣2 terug naar Oost's ♣A.
      const eastHand: Kaart[] = [
        kaart(Kleur.Klaveren, Rang.Tien),
        kaart(Kleur.Klaveren, Rang.Negen),
        kaart(Kleur.Schoppen, Rang.Negen),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Schoppen, Rang.Drie),
        kaart(Kleur.Schoppen, Rang.Twee),
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Ruiten, Rang.Acht),
        kaart(Kleur.Ruiten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Twee),
      ];
      const dummyZuid: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Harten, Rang.Vrouw),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Tien),
        kaart(Kleur.Harten, Rang.Acht),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Vijf),
        kaart(Kleur.Ruiten, Rang.Vier),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'west',
          winnendeKaart: kaart(Kleur.Klaveren, Rang.Heer),
          voorgespeeldeKleur: Kleur.Klaveren,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Vier) },
            { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vrouw) },
            { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
            { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Drie) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          kaarten: [
            { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
            { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Acht) },
            { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Aas) },
            { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vijf) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '3SA',
        trickNumber: 3,
        huidigeSlag: [],
        hand: eastHand,
        legaleKaarten: eastHand,
        dummy: dummyZuid,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Tien));
    });
  });

  describe('6. Tegenspel: geen A-V vork verbreken in late slagen en geen sec meesterkaart in SA tegen lange dummykleur', () => {
    it('incasseert in 4♥ slag 10 geen ♣A uit ♣A-V-8 (waarmee ♣H en ♣B worden weggegeven) wanneer veilig ♦-vervolg beschikbaar is', async () => {
      const westHand: Kaart[] = [
        kaart(Kleur.Klaveren, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Vrouw),
        kaart(Kleur.Klaveren, Rang.Acht),
        kaart(Kleur.Ruiten, Rang.Boer),
      ];
      const dummyNoord: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Acht),
        kaart(Kleur.Schoppen, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Zes),
        kaart(Kleur.Klaveren, Rang.Drie),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = Array.from({ length: 9 }, (_, i) => ({
        uitkomer: 'south',
        winnaar: i === 8 ? 'west' : 'south',
        winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
        voorgespeeldeKleur: Kleur.Harten,
        kaarten: [
          { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Tien) },
          { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Twee) },
          { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Negen) },
          { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Drie) },
        ],
      }));

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♥',
        troef: Kleur.Harten,
        trickNumber: 10,
        huidigeSlag: [],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: dummyNoord,
        gespeeldeSlagen,
      });

      expect(res.kaart).not.toEqual(kaart(Kleur.Klaveren, Rang.Aas));
      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
    });

    it('incasseert in 1SA slag 7 geen singleton meester ♠B wanneer dummy nog ♠7-6-4 heeft en een veilige uitweg bestaat', async () => {
      const westHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Ruiten, Rang.Acht),
        kaart(Kleur.Klaveren, Rang.Negen),
        kaart(Kleur.Klaveren, Rang.Acht),
      ];
      const dummyNoord: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Schoppen, Rang.Zes),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Boer),
        kaart(Kleur.Klaveren, Rang.Zes),
        kaart(Kleur.Klaveren, Rang.Vijf),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'south',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Negen) },
            { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Aas) },
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'east',
          winnendeKaart: kaart(Kleur.Schoppen, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Vrouw) },
            { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Acht) },
            { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
            { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Tien) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '1SA',
        trickNumber: 7,
        huidigeSlag: [],
        hand: westHand,
        legaleKaarten: westHand,
        dummy: dummyNoord,
        gespeeldeSlagen,
      });

      expect(res.kaart).not.toEqual(kaart(Kleur.Schoppen, Rang.Boer));
    });
  });
});
