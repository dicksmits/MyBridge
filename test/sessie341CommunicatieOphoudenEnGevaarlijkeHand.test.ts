import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type BiedCall, type Bid } from '../src/types/bidding';
import {
  evalueerSpeelKaartMetTrace,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { analyseerSASpeelplan } from '../src/engine/saSpeelplan';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { laadPbnBenchmarkSpellen } from '../src/engine/fullGameBenchmark';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { DEFAULT_BIDDING_SYSTEM_ID } from '../src/data/bidding';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 341 — Communicatie Deelblok A: Ophouden ("duiken"), gevaarlijke hand ontkoppelen & switch-rem (Rood 04)', () => {
  describe('A. Ophouden om verbindingen van de gevaarlijke hand te verbreken (Regel van Zeven, Axx vs xx/xxx/Hxx, Bath Coup & kleurcontract)', () => {
    it('Axx tegenover xxx (6 kaarten): houdt precies 1× op (Slag 1) en neemt in Slag 2 direct het Aas', async () => {
      // Zuid (leider) in 3SA: ♠A-3-2, ♥A-H-4, ♦A-5-4, ♣4-3-2
      // Noord (dummy):        ♠6-5-4, ♥6-3-2, ♦H-6-2, ♣H-V-B-10
      // Alle zijkleuren zijn gedekt; werkkleur ♣ mist ♣A (tekort > 0).
      // Regel van Zeven: 7 - 6 = 1× ophouden.
      const dummySlag1: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
      ];
      const leiderSlag1: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Harten, Rang.Vijf),
      ];

      // Slag 1: West leidt ♠7, Noord ♠4, Oost ♠V -> Zuid duikt met ♠2
      const res1 = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Schoppen, Rang.Vrouw),
        ],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Schoppen, Rang.Twee),
        ],
        hand: leiderSlag1,
        dummy: dummySlag1.filter((c) => !(c.kleur === Kleur.Schoppen && c.rang === Rang.Vier)),
        gespeeldeSlagen: [],
      });
      expect(res1.kaart).toEqual(k(Kleur.Schoppen, Rang.Twee));
      expect(res1.trace.matchedRuleId).toBe('DEC_HOLD_UP');
      expect(verifyCardPlayTraceCatalogIntegrity(res1.trace)).toBe(true);

      // Slag 2: Oost speelt ♠H terug, Zuid (2e hand) heeft ♠A-3 en dummy ♠6-5 -> 1× opgehouden is genoeg -> pak ♠A!
      const leiderSlag2 = leiderSlag1.filter(
        (c) => !(c.kleur === Kleur.Schoppen && c.rang === Rang.Twee)
      );
      const dummySlag2 = dummySlag1.filter(
        (c) => !(c.kleur === Kleur.Schoppen && c.rang === Rang.Vier)
      );
      const res2 = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [k(Kleur.Schoppen, Rang.Heer)],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Drie),
        ],
        hand: leiderSlag2,
        dummy: dummySlag2,
        gespeeldeSlagen: [
          {
            winnaar: 'east',
            winnendeKaart: k(Kleur.Schoppen, Rang.Vrouw),
            voorgespeeldeKleur: Kleur.Schoppen,
            uitkomer: 'west',
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Twee) },
            ],
          },
        ],
      });
      expect(res2.kaart).toEqual(k(Kleur.Schoppen, Rang.Aas));
      expect(res2.trace.matchedRuleId).not.toBe('DEC_HOLD_UP');
    });

    it('houdt bij 7 kaarten gecombineerd (Regel van Zeven = 0) NIET op maar neemt direct het Aas (s321 #31 patroon)', async () => {
      // Oost (leider) in 3SA: ♠7-4, ♥A-B-6-5-3, ♦V-8-2, ♣A-8-4
      // West (dummy):         ♠A-H-V-B-10-5, ♥7-2, ♦6-4, ♣H-7-3
      // Zuid leidt ♥10, West ♥2, Noord ♥H -> Oost heeft 7 harten samen (5+2) -> NIET duiken, neem ♥A!
      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const westDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '3SA',
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Harten, Rang.Tien),
          k(Kleur.Harten, Rang.Twee),
          k(Kleur.Harten, Rang.Heer),
        ],
        legaleKaarten: oostHand.filter((c) => c.kleur === Kleur.Harten),
        hand: oostHand,
        dummy: westDummy,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Harten, Rang.Aas));
      expect(res.trace.matchedRuleId).not.toBe('DEC_HOLD_UP');
    });

    it('dubbele stopper Axx tegenover Hx (5 kaarten): houdt 1× op in Slag 1 wanneer leider ≥ 2× aan slag moet laten', async () => {
      // Zuid in 3SA: ♠A-3-2, ♥A-H-4, ♦5-4-2, ♣A-H-5-2 (vaste slagen: ♠AH + ♥AH + ♣AH = 6, tekort = 3)
      // Noord dummy: ♠H-4, ♥6-5-2, ♦V-B-10-9-8, ♣6-4-3 (werkkleur ♦ mist zowel ♦A als ♦H -> 2× verliezen!)
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyNaSlag1Kaart: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      // West leidt ♠7, Noord speelt ♠4, Oost speelt ♠V -> Zuid duikt met ♠2 zodat ♠H en ♠A ronde 2 en 3 opvangen!
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Schoppen, Rang.Vrouw),
        ],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Schoppen, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyNaSlag1Kaart,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Twee));
      expect(res.trace.matchedRuleId).toBe('DEC_HOLD_UP');
    });

    it('houdt ook een vrijgekomen meester-Heer (Hxx tegenover xx na ♠A in Slag 1) in Slag 2 op', async () => {
      // Slag 1: West ♠7, Noord ♠5, Oost wint ♠A, Zuid ♠2.
      // Slag 2: Oost speelt ♠8, Zuid ♠4 (2e hand), West ♠V, Noord (4e hand) heeft ♠H-6 -> duik ♠6!
      // (Variant met ♠H-4 in 4e hand bij dummy: Zuid had ♠6-5, Noord had ♠H-4-2)
      const leiderHandSlag2: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const dummyHandSlag2: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      // Slag 2: Oost leidt ♠8, Zuid speelt ♠6, West speelt ♠V -> Noord (dummy, 4e hand) heeft ♠H-4 -> duikt ♠4!
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Acht),
          k(Kleur.Schoppen, Rang.Zes),
          k(Kleur.Schoppen, Rang.Vrouw),
        ],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Schoppen, Rang.Vier),
        ],
        hand: dummyHandSlag2,
        dummy: dummyHandSlag2,
        deal: {
          north: dummyHandSlag2,
          south: leiderHandSlag2.filter((c) => !(c.kleur === Kleur.Schoppen && c.rang === Rang.Zes)),
          east: [],
          west: [],
        },
        gespeeldeSlagen: [
          {
            winnaar: 'east',
            winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
            voorgespeeldeKleur: Kleur.Schoppen,
            uitkomer: 'west',
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Aas) },
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            ],
          },
        ],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Vier));
      expect(res.trace.matchedRuleId).toBe('DEC_HOLD_UP');
    });

    it('Bath Coup (A-V-x tegenover x-x op Heer-uitkomst in SA): duikt met de laagste kaart om A-V te bewaren', async () => {
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
      ];

      // West leidt ♠H, Noord ♠4, Oost ♠3 -> Zuid (4e hand) heeft ♠A-V-2 -> Bath Coup: duik ♠2!
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Schoppen, Rang.Drie),
        ],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Vrouw),
          k(Kleur.Schoppen, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Twee));
      expect(res.trace.matchedRuleId).toBe('DEC_HOLD_UP');
    });

    it('kleurcontract (4♠): houdt Axx tegenover xx in zijkleur op zodra vijandelijke troeven getrokken zijn', async () => {
      // Alle 5 vijandelijke troeven zijn in slagen 1-3 getrokken; nu speelt West ♥7, Noord ♥4, Oost ♥V.
      // Zuid heeft ♥A-3-2 (en nog ♠9-8, ♦H-V-B-10, ♣A-4) tegenover dummy (♥5, ♦6-5-3, ♣H-5-3-2) en mist ♦A.
      const gespeeldeTroefSlagen: SpeelContext['gespeeldeSlagen'] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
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
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zeven) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Tien) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Boer) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Zes) },
          ],
        },
      ];

      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Klaveren, Rang.Aas),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Ruiten, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 4,
        huidigeSlag: [
          k(Kleur.Harten, Rang.Zeven),
          k(Kleur.Harten, Rang.Vier),
          k(Kleur.Harten, Rang.Vrouw),
        ],
        legaleKaarten: [
          k(Kleur.Harten, Rang.Aas),
          k(Kleur.Harten, Rang.Drie),
          k(Kleur.Harten, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: gespeeldeTroefSlagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Harten, Rang.Twee));
      expect(res.trace.matchedRuleId).toBe('DEC_HOLD_UP');
    });
  });

  describe('B. Eerst gevaarlijke hand ontkoppelen / veilige volgorde vóór kwetsbare kleurontwikkeling', () => {
    it('kiest bij twee snitkansen eerst de snit richting de veilige hand (Oost) i.p.v. de directe snit richting de gevaarlijke hand (West)', async () => {
      // 3SA door Zuid. West kwam in Slag 1 uit met ♠7 (gevaarlijke hand = West; Oost = veilige hand).
      // Noord (dummy) won Slag 1 met ♠A (laatste stopper weg!).
      // Nu in Slag 2 is Noord aan slag met twee snitten:
      // - ♥ (3a direct): ♥A-V-4 in Zuid vs ♥6-5-2 in Noord -> directe snit verliest aan WEST (gevaarlijke hand!)
      // - ♦ (3b via oversteken in ♣ naar Zuid): ♦A-V-4 in Noord vs ♦6-5-2 in Zuid -> snit verliest aan OOST (veilige hand!)
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Drie),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: dummyHand,
        hand: dummyHand,
        dummy: dummyHand,
        deal: { north: dummyHand, south: leiderHand, east: [], west: [] },
        gespeeldeSlagen: [
          {
            winnaar: 'north',
            winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
            voorgespeeldeKleur: Kleur.Schoppen,
            uitkomer: 'west',
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Aas) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Vier) },
            ],
          },
        ],
      });

      // Noord steekt eerst over in ♣ naar Zuid om daarna ♦ richting Noord (veilige hand Oost) te snijden,
      // in plaats van direct ♥ richting Zuid (gevaarlijke hand West) te snijden!
      expect(res.kaart.kleur).toBe(Kleur.Klaveren);
      expect(res.trace.matchedRuleId).toBe('DEC_FINESSE');
    });

    it('speelt eerst de vermoedelijke entree van de gevaarlijke hand (geboden kleur met ontbrekend Aas) weg vóór een andere ontwikkelkleur', async () => {
      // 3SA door Zuid. West bood 1♠ en 2♦ (gevaarlijke hand = West met ♠-dreiging én ♦-entree).
      // Zuid won Slag 1 met ♠H en heeft nog ♠A over als stopper!
      // Zuid heeft zowel ♦H-V-B-5 vs ♦6-4-2 (mist ♦A — Wests entree!) als ♣H-V-B-10-4 vs ♣5-3 (mist ♣A).
      // Zuid moet EERST ♦ spelen om Wests entree weg te nemen terwijl ♠A nog staat!
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const biedverloop: Bid[] = [
        { speler: 'west', type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { speler: 'north', type: BodType.Pas },
        { speler: 'east', type: BodType.Pas },
        { speler: 'south', type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { speler: 'west', type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { speler: 'north', type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout },
        { speler: 'east', type: BodType.Pas },
        { speler: 'south', type: BodType.Pas },
        { speler: 'west', type: BodType.Pas },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        biedverloop,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [
          {
            winnaar: 'south',
            winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
            voorgespeeldeKleur: Kleur.Schoppen,
            uitkomer: 'west',
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Tien) },
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
            ],
          },
        ],
      });

      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(res.trace.matchedRuleId).toBe('DEC_SA_PLAN');
    });

    it('ontwikkelt eerst de zekere 1-verliezer werkkleur (♦H-V-B-5) vóór een snit (♥A-V-7-4) die aan de gevaarlijke hand (West) verliest', async () => {
      // 3SA door Zuid. West kwam in Slag 1 uit met ♠7; Zuid won ♠A (geen ♠-stopper meer over!).
      // Zuid heeft ♥A-V-7-4 (snit verliest aan West = gevaarlijke hand!) én ♦9-8-2 tegenover ♦H-V-B-5 (mist alleen ♦A).
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Twee),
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
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            ],
          },
        ],
      });

      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(res.trace.matchedRuleId).toBe('DEC_SA_PLAN');
    });

    it('verkiest een 1-verliezer werkkleur (♦H-V-B-10) boven een 2-verliezer kleur (♣V-B-10-9-8) wanneer de tegenpartij al een kleur aanviel', () => {
      // 3SA door Zuid na ♠-uitkomst: vaste slagen = ♠A (1) + ♥AHV (3) = 4, maar met ♥AHVB (4) + ♠A (1) = 5 -> tekort = 4 (of 3 met 6 vaste).
      // ♦H-V-B-10 vs ♦4-3-2 mist alleen ♦A (1× verliezen -> 3 slagen = contract direct binnen!).
      // ♣V-B-10-9-8 vs ♣4-3 mist zowel ♣A als ♣H (2× aan slag laten!).
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Acht),
      ];

      const plan = analyseerSASpeelplan({
        leiderHand,
        dummyHand,
        contractNiveau: 3,
        uitkomstKleur: Kleur.Schoppen,
        gespeeldeSlagenAantal: 1,
      });

      expect(plan.werkkleur).toBe(Kleur.Ruiten);
    });
  });

  describe('C. Geen blind ophouden bij gevaarlijke switch & 4-bots controle op s321 Bord #31', () => {
    it('ziet af van ophouden (neemt direct ♠A) wanneer een volledig ongedekte zijkleur (♥ zonder A/H/V, 8 kaarten uit) direct gevaarlijk is', async () => {
      // Zuid in 3SA: ♠A-3-2, ♥6-5, ♦A-H-V-4, ♣H-V-B-10
      // Noord dummy: ♠5-4,   ♥7-4-2, ♦5-3-2, ♣6-5-3-2-? (8 harten uit met A-H-V-B-10!)
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Ruiten, Rang.Zes),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Schoppen, Rang.Vrouw),
        ],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Schoppen, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Aas));
      expect(res.trace.matchedRuleId).not.toBe('DEC_HOLD_UP');
    });

    it('ziet af van ophouden wanneer een door de tegenstander geboden kleur met kwetsbare H-x direct doorgespeeld kan worden', async () => {
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Ruiten, Rang.Zes),
      ];
      const biedverloop: Bid[] = [
        { speler: 'south', type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { speler: 'west', type: BodType.Pas },
        { speler: 'north', type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { speler: 'east', type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { speler: 'south', type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout },
        { speler: 'west', type: BodType.Pas },
        { speler: 'north', type: BodType.Pas },
        { speler: 'east', type: BodType.Pas },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 1,
        biedverloop,
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Schoppen, Rang.Vrouw),
        ],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Schoppen, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Aas));
      expect(res.trace.matchedRuleId).not.toBe('DEC_HOLD_UP');
    });

    it('duikt in 4e hand NIET wanneer een goedkopere kaart dan het Aas (♠B over ♠10 uit ♠A-B-2) de slag al wint', async () => {
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 1,
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Schoppen, Rang.Tien),
        ],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Boer),
          k(Kleur.Schoppen, Rang.Twee),
        ],
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Boer));
      expect(res.trace.matchedRuleId).toBe('DEF_FOURTH_HAND_CHEAPEST_WIN');
    });

    it('volledige 4-bots controle op s321 Bord #31 (3SA door Oost): haalt ≥ 9 slagen door in Slag 1 niet blind te duiken', async () => {
      const pbnPad = path.resolve(process.cwd(), 'benchmarks/s321-500-afspelfouten-25.pbn');
      const spellen = laadPbnBenchmarkSpellen(fs.readFileSync(pbnPad, 'utf-8'));
      const bord31 = spellen.find((s) => s.boardNumber === 31);
      expect(bord31).toBeDefined();

      // Bord #31 heeft als PBN-referentiecontract 4♠ (na 1♠–2♥–2♠–2SA–4♠);
      // sinds S351 vinden de bots dat 4♠-contract. Voor deze 3SA-kaartspelcontrole
      // leggen we het historische 3SA-biedverloop (Oost als leider) rechtstreeks op tafel.
      const historische3SaVeiling: BiedCall[] = [
        { callType: 'pass', bieder: 'south' },
        { callType: 'bid', bieder: 'west', bod: { bieder: 'west', niveau: 1, kleur: 'spades' } },
        { callType: 'pass', bieder: 'north' },
        { callType: 'bid', bieder: 'east', bod: { bieder: 'east', niveau: 2, kleur: 'hearts' } },
        { callType: 'pass', bieder: 'south' },
        { callType: 'bid', bieder: 'west', bod: { bieder: 'west', niveau: 2, kleur: 'spades' } },
        { callType: 'pass', bieder: 'north' },
        { callType: 'bid', bieder: 'east', bod: { bieder: 'east', niveau: 2, kleur: 'notrump' } },
        { callType: 'pass', bieder: 'south' },
        { callType: 'bid', bieder: 'west', bod: { bieder: 'west', niveau: 3, kleur: 'notrump' } },
        { callType: 'pass', bieder: 'north' },
        { callType: 'pass', bieder: 'east' },
        { callType: 'pass', bieder: 'south' },
      ];

      const spel = bord31!;
      const tafel = new GameTable({
        dealer: spel.dealer,
        vulnerability: spel.vulnerability,
        deal: spel.deal,
        systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
        systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
        spelers: {
          north: new RobotSpeler('s341-n', 'Bot Noord', 'north', {
            hand: [...spel.deal.north],
            thinkingDelayMs: 0,
            slaBiedTraceOver: true,
            slaDdsTraceVerrijkingOver: true,
          }),
          east: new RobotSpeler('s341-e', 'Bot Oost', 'east', {
            hand: [...spel.deal.east],
            thinkingDelayMs: 0,
            slaBiedTraceOver: true,
            slaDdsTraceVerrijkingOver: true,
          }),
          south: new RobotSpeler('s341-s', 'Bot Zuid', 'south', {
            hand: [...spel.deal.south],
            thinkingDelayMs: 0,
            slaBiedTraceOver: true,
            slaDdsTraceVerrijkingOver: true,
          }),
          west: new RobotSpeler('s341-w', 'Bot West', 'west', {
            hand: [...spel.deal.west],
            thinkingDelayMs: 0,
            slaBiedTraceOver: true,
            slaDdsTraceVerrijkingOver: true,
          }),
        },
      });

      await tafel.startBiedfase(historische3SaVeiling);
      await tafel.speelSpelfase();

      expect(tafel.contract?.level).toBe(3);
      expect(tafel.contract?.suit).toBe('notrump');
      expect(tafel.leider).toBe('east');
      expect(tafel.slagenEw).toBeGreaterThanOrEqual(9);
    }, 30_000);
  });
});
