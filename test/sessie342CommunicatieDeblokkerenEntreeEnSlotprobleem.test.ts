import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 342 — Communicatie Deelblok B: Deblokkeren, entree-/troefbehoud & slotprobleem (Rood 04)', () => {
  describe('A. Tijdig deblokkeren & overnemen (1e, 3e en 4e hand)', () => {
    it('1e hand: deblokkeert solide 2-tegen-3 honneurs (♦A-H tegenover ♦V-B-10) in SA voordat overgestoken wordt', async () => {
      // 3SA door Zuid. West kwam in Slag 1 uit met ♠7; Zuid won ♠A en heeft nu:
      // ♦A-H tegenover dummy ♦V-B-10 (geen zij-entrees in dummy!).
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [
          {
            winnaar: 'south',
            winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
            voorgespeeldeKleur: Kleur.Schoppen,
            uitkomer: 'west',
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Tien) },
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            ],
          },
        ],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
      expect(res.trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');
    });

    it('1e hand: steekt na deblokkeren van ♣A-H met singleton ♣4 direct over naar dummy’s vrijgespeelde ♣V-B-10', async () => {
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Tien) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vijf) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Klaveren, Rang.Heer),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Zes) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Acht) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Zeven) },
          ],
        },
      ];

      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 4,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Klaveren, Rang.Vier));
      expect(res.trace.matchedRuleId).toBe('DEC_SA_PLAN');
    });

    it('3e hand: deblokkeert ♦V uit ♦V-B-2 onder dummy’s ♦A wanneer dummy ♦H-10-9-8 overhoudt', async () => {
      // Noord (dummy) leidt ♦A uit ♦A-H-10-9-8 (en heeft geen zij-entrees), Oost speelt ♦3.
      // Zuid (3e hand) heeft ♦V-B-2: moet ♦V deblokkeren (niet ♦2!), anders blokkeert ♦V later ♦10-9-8.
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Acht),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 3,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Aas), k(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: [
          k(Kleur.Ruiten, Rang.Vrouw),
          k(Kleur.Ruiten, Rang.Boer),
          k(Kleur.Ruiten, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Vrouw));
      expect(res.trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');
    });

    it('3e hand: neemt partners singleton ♣H over met ♣A uit ♣A-V-B-10-9 wanneer dummy geen zij-entrees heeft', async () => {
      // Zuid speelt singleton ♣H voor (laatste ♣!), West legt ♣3 bij.
      // Dummy Noord (3e hand) heeft ♣A-V-B-10-9 en GEEN zij-entrees -> moet ♣H overnemen met ♣A!
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vier),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Negen),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [k(Kleur.Klaveren, Rang.Heer), k(Kleur.Klaveren, Rang.Drie)],
        legaleKaarten: [
          k(Kleur.Klaveren, Rang.Aas),
          k(Kleur.Klaveren, Rang.Vrouw),
          k(Kleur.Klaveren, Rang.Boer),
          k(Kleur.Klaveren, Rang.Tien),
          k(Kleur.Klaveren, Rang.Negen),
        ],
        hand: dummyHand,
        dummy: dummyHand,
        deal: { north: dummyHand, south: leiderHand, east: [], west: [] },
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Klaveren, Rang.Aas));
      expect(res.trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');
    });

    it('3e hand: neemt ♣H NIET over met ♣A uit ♣A-10-9-8-7 wanneer ♣V en ♣B nog uitstaan (zou vijandelijke honneurs promoveren)', async () => {
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Aas),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zeven),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [k(Kleur.Klaveren, Rang.Heer), k(Kleur.Klaveren, Rang.Drie)],
        legaleKaarten: [
          k(Kleur.Klaveren, Rang.Aas),
          k(Kleur.Klaveren, Rang.Tien),
          k(Kleur.Klaveren, Rang.Negen),
          k(Kleur.Klaveren, Rang.Acht),
          k(Kleur.Klaveren, Rang.Zeven),
        ],
        hand: dummyHand,
        dummy: dummyHand,
        deal: { north: dummyHand, south: leiderHand, east: [], west: [] },
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Klaveren, Rang.Zeven));
    });

    it('4e hand: deblokkeert ♦H uit ♦H-3 onder dummy’s winnende ♦A (2e hand) wanneer dummy ♦V-B-10-9 overhoudt', async () => {
      // West leidt ♦4, dummy Noord (2e hand) neemt ♦A (houdt ♦V-B-10-9 over), Oost legt ♦2.
      // Zuid (4e hand) heeft ♦H-3 -> moet ♦H deblokkeren onder ♦A!
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Ruiten, Rang.Vier),
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Ruiten, Rang.Twee),
        ],
        legaleKaarten: [k(Kleur.Ruiten, Rang.Heer), k(Kleur.Ruiten, Rang.Drie)],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Heer));
      expect(res.trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');
    });

    it('4e hand: neemt dummy’s singleton ♣H (2e hand) over met ♣A uit ♣A-V-B-10-9 wanneer leider geen zij-entrees heeft', async () => {
      // West leidt ♣4, dummy Noord (2e hand) legt singleton ♣H, Oost legt ♣2.
      // Zuid (4e hand) heeft ♣A-V-B-10-9 en geen zij-entrees -> moet ♣H overnemen met ♣A!
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Negen),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Klaveren, Rang.Vier),
          k(Kleur.Klaveren, Rang.Heer),
          k(Kleur.Klaveren, Rang.Twee),
        ],
        legaleKaarten: [
          k(Kleur.Klaveren, Rang.Aas),
          k(Kleur.Klaveren, Rang.Vrouw),
          k(Kleur.Klaveren, Rang.Boer),
          k(Kleur.Klaveren, Rang.Tien),
          k(Kleur.Klaveren, Rang.Negen),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Klaveren, Rang.Aas));
      expect(res.trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');
    });
  });

  describe('B. Entree- en troefplanning richting dummy/leider', () => {
    it('trekt laatste vijandelijke troef met kleine ♠2 naar dummy’s ♠B om dummy’s vrije ♦A-H-V-B-10 (zonder zij-entrees) te bereiken', async () => {
      // 4♠ door Zuid. Na ♠A en ♠H (slagen 1-2) resteert nog 1 vijandelijke troef (♠10).
      // Zuid heeft ♠V-6-2, ♥A-4, ♦3, ♣A-4-3; dummy Noord heeft ♠B-8, ♥5-2, ♦A-H-V-B-10, ♣5 (0 zij-entrees!).
      // Zuid moet ♠2 naar dummy's ♠B spelen (niet ♠V!) zodat Noord op slag eindigt en ♦ kan cashen.
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Zeven) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vier) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Negen) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zes) },
          ],
        },
      ];

      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
      ];

      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 4, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'south' },
        leiderHand,
        dummyHand,
        dummyPositie: 'north',
        gespeeldeSlagen,
      });

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 3,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen,
        planVanAanpak: plan,
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Twee));
      expect(res.trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });

    it('spaart dummy’s laatste troef-entree (♠B) en slaat eerst ♦A uit vóór de laatste troefronde (♦H-V-B-10-9 zonder zij-entrees)', async () => {
      // 4♠ door Zuid. 2 troefronden gespeeld (nog 1 vijandelijke troef uit: ♠10).
      // Dummy Noord heeft nog precies ÉÉN troef (♠B) en ♦H-V-B-10-9 (mist ♦A, 0 zij-entrees!).
      // Als Zuid nu ♠V speelt, verdwijnt dummy's enige entree ♠B voordat ♦A eruit is!
      // Zuid moet eerst ♦2 spelen om ♦A eruit te slaan terwijl ♠B als entree blijft staan.
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Zeven) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vier) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Acht) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Negen) },
          ],
        },
      ];

      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 4, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'south' },
        leiderHand,
        dummyHand,
        dummyPositie: 'north',
        gespeeldeSlagen,
      });

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 3,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen,
        planVanAanpak: plan,
      });

      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(res.kaart.kleur).not.toBe(Kleur.Schoppen);
    });

    it('trekt gewoon hoog troef (♠V) wanneer dummy wél voldoende zij-entrees (♥A en ♣A) heeft', async () => {
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Zeven) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vier) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Negen) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zes) },
          ],
        },
      ];

      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
      ];

      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 4, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'south' },
        leiderHand,
        dummyHand,
        dummyPositie: 'north',
        gespeeldeSlagen,
      });

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 3,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen,
        planVanAanpak: plan,
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Vrouw));
      expect(res.trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });
  });

  describe('C. Slotprobleem met troever in dummy (ophouden & troef-uitstel)', () => {
    it('slotprobleem (4♠): houdt ♦A op (duikt ♦2 op ♦H) met ♦A-3-2 tegenover ♦6-4 en kleine troevers (♠7-5) in dummy', async () => {
      // 4♠ door Zuid. West komt uit met ♦H (uit ♦H-V-10), dummy Noord legt ♦4 (houdt ♦6 + ♠7-5 over), Oost legt ♦9.
      // Zuid heeft ♦A-3-2 en mist ♥A en ♣A (geen directe introef elders) -> duik ♦2 om dummy-introef en communicatie veilig te stellen!
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Ruiten, Rang.Heer),
          k(Kleur.Ruiten, Rang.Vier),
          k(Kleur.Ruiten, Rang.Negen),
        ],
        legaleKaarten: [
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Ruiten, Rang.Drie),
          k(Kleur.Ruiten, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Twee));
      expect(res.trace.matchedRuleId).toBe('DEC_HOLD_UP');
    });

    it('slotprobleem (4♠): duikt NIET wanneer dummy al direct renonce is in een andere verliezerskleur (♣)', async () => {
      // Zelfde ♦A-3-2 vs ♦6-4, maar dummy is al renonce in ♣ terwijl Zuid ♣7-5 verliezers heeft:
      // Zuid moet ♦A direct nemen om onmiddellijk ♣ in dummy in te troeven vóór een troefswitch!
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Vijf),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Ruiten, Rang.Heer),
          k(Kleur.Ruiten, Rang.Vier),
          k(Kleur.Ruiten, Rang.Negen),
        ],
        legaleKaarten: [
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Ruiten, Rang.Drie),
          k(Kleur.Ruiten, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
      expect(res.trace.matchedRuleId).not.toBe('DEC_HOLD_UP');
    });

    it('slotprobleem (4♠): duikt NIET op ♦H wanneer ♣ wijd open ligt (switch-rem blijft actief)', async () => {
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Ruiten, Rang.Heer),
          k(Kleur.Ruiten, Rang.Vier),
          k(Kleur.Ruiten, Rang.Negen),
        ],
        legaleKaarten: [
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Ruiten, Rang.Drie),
          k(Kleur.Ruiten, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
      expect(res.trace.matchedRuleId).not.toBe('DEC_HOLD_UP');
    });

    it('slotprobleem (4♠): stelt troeftrekken uit en speelt eerst ♦2 om dummy’s singleton ♦6 weg te strippen zolang dummy’s laatste troever (♠7) nog leeft', async () => {
      // 4♠ door Zuid. Zuid won Slag 1 met ♥A en heeft nu:
      // ♠A-H-V-6-2, ♥H-3, ♦5-4-2 (2 verliezers!), ♣A-2
      // Dummy Noord heeft nog precies ÉÉN kleine troever (♠7), singleton ♦6, ♥7-5-4-2, ♣7-6-5-4-3.
      // Als Zuid nu ♠A speelt, verdwijnt ♠7 en blijft Zuid zitten met 3 ♦-verliezers!
      // Zuid moet eerst ♦2 spelen (verliezer opgeven terwijl ♠7 nog leeft) i.p.v. troef te trekken.
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const gespeeldeSlagen: SpeelContext['gespeeldeSlagen'] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Vrouw) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Zes) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Aas) },
          ],
        },
      ];

      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 4, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'south' },
        leiderHand,
        dummyHand,
        dummyPositie: 'north',
        gespeeldeSlagen,
      });

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen,
        planVanAanpak: plan,
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Twee));
      expect(res.trace.matchedRuleId).not.toBe('DEC_DRAW_TRUMPS');
    });
  });
});
