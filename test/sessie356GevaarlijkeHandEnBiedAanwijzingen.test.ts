import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Kaart, type Deal, type Speler } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid, type BiedCall } from '../src/types/bidding';
import {
  evalueerSpeelKaartMetTrace,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import {
  leidProfielenAfUitBiedverloop,
  berekenWaarschijnlijkhedenOnbekendeKaarten,
} from '../src/engine/ai/handCounting';
import { analyseerSASpeelplan } from '../src/engine/saSpeelplan';
import { getCardPlayRuleById } from '../src/engine/play/cardPlayRuleCatalog';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { laadPbnBenchmarkSpellen } from '../src/engine/fullGameBenchmark';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { DEFAULT_BIDDING_SYSTEM_ID } from '../src/data/bidding';
import { parseHandNaarKaarten } from '../src/engine/pbn';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

function parseDealVanPbn(pbn: string): Deal {
  const zonderPrefix = pbn.replace(/^[NESW]:/, '').trim();
  const [n, e, s, w] = zonderPrefix.split(/\s+/);
  return {
    north: parseHandNaarKaarten(n),
    east: parseHandNaarKaarten(e),
    south: parseHandNaarKaarten(s),
    west: parseHandNaarKaarten(w),
  };
}

function maakRobotsVoorDeal(deal: Deal, prefix: string): Record<Speler, RobotSpeler> {
  return {
    north: new RobotSpeler(`${prefix}-n`, 'Bot Noord', 'north', {
      hand: [...deal.north],
      thinkingDelayMs: 0,
      slaBiedTraceOver: true,
      slaDdsTraceVerrijkingOver: true,
    }),
    east: new RobotSpeler(`${prefix}-e`, 'Bot Oost', 'east', {
      hand: [...deal.east],
      thinkingDelayMs: 0,
      slaBiedTraceOver: true,
      slaDdsTraceVerrijkingOver: true,
    }),
    south: new RobotSpeler(`${prefix}-s`, 'Bot Zuid', 'south', {
      hand: [...deal.south],
      thinkingDelayMs: 0,
      slaBiedTraceOver: true,
      slaDdsTraceVerrijkingOver: true,
    }),
    west: new RobotSpeler(`${prefix}-w`, 'Bot West', 'west', {
      hand: [...deal.west],
      thinkingDelayMs: 0,
      slaBiedTraceOver: true,
      slaDdsTraceVerrijkingOver: true,
    }),
  };
}

describe('Sessie 356 — Afspelsterkte: Gevaarlijke hand (Blauw 07) & aanwijzingen uit bieden en start (Rood 09 deel 1)', () => {
  describe('A. Blauw 07 — Gevaarlijke vs. veilige hand, verspringende gevaarlijke hand & twee-richtingen-snit', () => {
    it('1. Verspringende gevaarlijke hand na Slag 1 (♥H-4 in Zuid na Wests ♥-uitkomst): kiest de ♦-snit richting Oost zodat alleen veilige hand West aan slag kan komen', async () => {
      // 3SA door Zuid. Slag 1: West start ♥7, Noord ♥2, Oost ♥10, Zuid wint ♥V (uit ♥H-V-4; ♥A zit nog bij de tegenpartij!).
      // Na Slag 1 heeft Zuid ♥H-4 (positionele stopper!): West kan ♥ niet meer zonder verlies aanvallen,
      // maar OOST kan dwars door ♥H-4 heen spelen -> OOST is de versprongen gevaarlijke hand, WEST is veilig!
      // In ♦ hebben Noord/Zuid een twee-richtingen-snit om ♦V (Zuid ♦H-10-4, Noord ♦A-B-3).
      // Zuid moet ♦4 naar ♦A spelen (om daarna ♦B door Oost te snijden -> verliest hooguit aan veilige hand West!),
      // en NIET direct ♦10 richting Noord snijden (dat verliest aan gevaarlijke hand Oost!).
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const slag1: SpeelContext['gespeeldeSlagen'] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Zeven) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Tien) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vrouw) },
          ],
        },
      ];

      // Slag 2: Zuid aan slag -> kiest lage ♦4 naar ♦A (voorbereiding op snit tegen Oost) i.p.v. ♦10 (snit tegen West)
      const resSlag2 = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: slag1,
      });

      expect(resSlag2.kaart).toEqual(k(Kleur.Ruiten, Rang.Vier));
      expect(resSlag2.trace.matchedRuleId).toBe('DEC_FINESSE');
      expect(verifyCardPlayTraceCatalogIntegrity(resSlag2.trace)).toBe(true);

      // Slag 2 in 3e hand (Noord): op Zuid ♦4 en West ♦5 stapt Noord op met ♦A (NIET ♦B snijden tegen West!)
      const resNoord3e = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [
          k(Kleur.Ruiten, Rang.Vier),
          k(Kleur.Ruiten, Rang.Vijf),
        ],
        legaleKaarten: dummyHand.filter((c) => c.kleur === Kleur.Ruiten),
        hand: dummyHand,
        dummy: dummyHand,
        deal: {
          north: dummyHand,
          south: leiderHand.filter((c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Vier)),
          east: [],
          west: [],
        },
        gespeeldeSlagen: slag1,
      });

      expect(resNoord3e.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
    });

    it('2. Twee-richtingen-snit (A-B-4 vs H-10-3) met West als gevaarlijke hand: Zuid speelt direct ♦B door West zodat alleen veilige hand Oost aan slag komt', async () => {
      // 3SA door Zuid. West kwam in Slag 1 uit met ♠7; Zuid won met ♠A (geen ♠-stopper meer over!).
      // West is nu de gevaarlijke hand; Oost is veilig.
      // Zuid heeft ♦A-B-4 tegenover Noord ♦H-10-3-2 -> Zuid moet direct ♦B spelen (snit tegen West, verliest hooguit aan Oost!).
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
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
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Zes) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            ],
          },
        ],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Boer));
      expect(res.trace.matchedRuleId).toBe('DEC_FINESSE');
    });

    it('3. SA-speelplan & laatste stopperbescherming (s325 #19 Slag 7): kiest ♠-lengteontwikkeling naar veilige hand i.p.v. laatste ♥-stopper aan de overkant weg te spelen', async () => {
      // s325 #19 na Slag 6 (3SA door Zuid):
      // West had ♠-renonce getoond; Oost houdt nog ♠V-B (2 schoppen uit), Zuid heeft ♠10-7-6 tegenover Noord ♠8!
      // ♥ werd aangevallen door West (♥A-6 in Zuid is laatste ♥-stopper; Noord heeft ♥8-4).
      // analyseerSASpeelplan moet ♠ (en NIET ♥) als werkkleur aanwijzen!
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Klaveren, Rang.Acht),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Zes),
      ];
      const gespeeldeSlagen: SpeelContext['gespeeldeSlagen'] = [
        {
          winnaar: 'east',
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Vrouw) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Drie) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Twee) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'east',
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Twee) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Negen) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Twee) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vier) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Klaveren, Rang.Heer),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Heer) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vijf) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Negen) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Tien) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Klaveren, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Drie) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vier) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vijf) },
          ],
        },
      ];

      const plan = analyseerSASpeelplan({
        leiderHand,
        dummyHand,
        contractNiveau: 3,
        uitkomstKleur: Kleur.Harten,
        gespeeldeSlagen,
        leiderPositie: 'south',
        dummyPositie: 'north',
      });
      expect(plan.werkkleur).toBe(Kleur.Schoppen);

      // Noord (dummy) aan slag in Slag 7 mag NIET ♥4/♥8 spelen (dat blaast Zuid's laatste ♥A stopper op!)
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 7,
        huidigeSlag: [],
        legaleKaarten: dummyHand,
        hand: dummyHand,
        dummy: dummyHand,
        deal: { north: dummyHand, south: leiderHand, east: [], west: [] },
        gespeeldeSlagen,
      });
      expect(res.kaart.kleur).not.toBe(Kleur.Harten);
    });
  });

  describe('B. Rood 09 deel 1 — Aanwijzingen uit bieden, exacte HCP-telling, open plaatsen & passieve start', () => {
    it('4. leidProfielenAfUitBiedverloop: herkent sterke 2♣-opening (20+ HCP, geen zwakke twee), 4-niveau preempt (8+), informatiedoublet (12+, kort in gedoubleerde kleur), 1SA-volgbod (15-18) en pas op partners 1-opening (<= 5 HCP)', () => {
      // Sterke 2♣ opening
      const prof2c = leidProfielenAfUitBiedverloop([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ]);
      expect(prof2c.north.minHcp).toBeGreaterThanOrEqual(20);
      expect(prof2c.north.maxHcp).toBeGreaterThanOrEqual(20);
      expect(prof2c.north.minKleurlengtes[Kleur.Klaveren]).toBeLessThan(6);

      // 4-niveau preempt + informatiedoublet + pas op partners 1-opening
      const prof4s = leidProfielenAfUitBiedverloop([
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'west' },
      ]);
      expect(prof4s.west.minKleurlengtes[Kleur.Schoppen]).toBeGreaterThanOrEqual(8);
      expect(prof4s.west.maxHcp).toBeLessThanOrEqual(10);

      const profDbl = leidProfielenAfUitBiedverloop([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Double, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ]);
      expect(profDbl.east.minHcp).toBeGreaterThanOrEqual(12);
      expect(profDbl.east.maxKleurlengtes[Kleur.Harten]).toBeLessThanOrEqual(3);

      const prof1SaOvercall = leidProfielenAfUitBiedverloop([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'west' },
      ]);
      expect(prof1SaOvercall.west.minHcp).toBe(15);
      expect(prof1SaOvercall.west.maxHcp).toBe(18);
      expect(prof1SaOvercall.west.isGebalanceerd).toBe(true);

      const profPasOpOpening = leidProfielenAfUitBiedverloop([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ]);
      expect(profPasOpOpening.west.maxHcp).toBeLessThanOrEqual(5);
    });

    it('5. Exacte 40-HCP telling & vervallen snit (Rood 09): gepaste hand (<= 11 HCP) die al 10 HCP toonde kan geen ontbrekende Heer (3 HCP) meer hebben -> snit afgewezen', async () => {
      // Zuid (leider) en Noord (dummy) in 3SA; West paste in 1e hand (max 11 HCP).
      // In slagen 1-3 toonde West al ♠A (4) + ♥A (4) + ♣V (2) = 10 HCP!
      // West heeft dus hooguit 1 HCP over -> West KAN ♦H (3 HCP) onmogelijk bezitten!
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const biedverloop: Bid[] = [
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const gespeeldeSlagen: SpeelContext['gespeeldeSlagen'] = [
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vier) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Zes) },
          ],
        },
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Drie) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Zes) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Klaveren, Rang.Boer),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Vier) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Zeven) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Boer) },
          ],
        },
      ];

      // 1. Handentelling zelf begrenst West's resterende HCP op <= 1 en schuift het overschot exact naar Oost!
      const kansen = berekenWaarschijnlijkhedenOnbekendeKaarten({
        bekendeKaarten: [...leiderHand, ...dummyHand],
        bekendeSpelers: ['south', 'north'],
        biedverloop,
        gespeeldeSlagen,
      });
      expect(kansen.verwachteHcp.west.max).toBeLessThanOrEqual(1);
      expect(kansen.verwachteHcp.east.min).toBeGreaterThanOrEqual(2);

      // 2. Zuid mag NIET klein ♦ spelen voor een snit op ♦H bij West (die immers onmogelijk ♦H kan hebben!)
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 4,
        biedverloop,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen,
      });
      expect(res.trace.matchedRuleId).not.toBe('DEC_FINESSE');
    });

    it('6. Preempt & open plaatsen (Rood 09): na 3♠-opening van West kiest Zuid in ♦ (A-B-4 vs H-10-3) de snit tegen Oost (meer open plaatsen)', async () => {
      // Contract: 4♥ door Zuid (troeven al getrokken). West opende 3♠ (7+ schoppen -> nog maar 6 open plaatsen vs 13 bij Oost!).
      // In ♦ (Zuid ♦A-B-4, Noord ♦H-10-3) moet Zuid tegen OOST snijden (eerst ♦4 naar ♦H, of oversteken naar Noord om ♦10 door Oost te spelen),
      // en NIET direct ♦B tegen West snijden!
      const leiderHand: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      // Gebruik een schone 4♥-positie na troeftrekken (alle 13 harten geteld: 8 bij ons + 5 gespeeld)
      const schoneSlagen: SpeelContext['gespeeldeSlagen'] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Harten, Rang.Boer),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Boer) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Twee) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Drie) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Vijf) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Harten, Rang.Tien),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Tien) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Zes) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Zeven) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Acht) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Harten, Rang.Negen),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vier) },
          ],
        },
      ];
      // In schoneSlagen zijn 9 harten gespeeld/in bezit (Zuid A,H + B,10,9; Noord V,4 + 3,7; West 2,6; Oost 5,8 -> alle 13 harten op tafel!)
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♥',
        troef: Kleur.Harten,
        trickNumber: 5,
        biedverloop,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen: schoneSlagen,
      });

      // Zuid wil tegen OOST snijden (overkant naar Zuid) -> speelt ♦4 naar ♦H (NIET ♦B tegen West!)
      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Vier));
      expect(res.trace.matchedRuleId).toBe('DEC_FINESSE');
    });

    it('7. Passieve troefstart als honneur-aanwijzing (Rood 09 p. 6-7): na een passieve troefuitkomst van West kiest Zuid in de ongeboden ♦-twee-richtingen-snit (A-B-4 vs H-10-3) de snit tegen West', async () => {
      // Geen tegenstanderbiedingen, geen gevaarlijke hand. West kwam in Slag 1 passief uit met troef (♥2)!
      // Alle troeven zijn getrokken; nu heeft Zuid ♦A-B-4 tegenover Noord ♦H-10-3.
      // Wests passieve troefstart suggereert dat West liever niet van een onbeschermde honneur (zoals ♦V) startte -> snijd ♦B tegen West!
      const leiderHand: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Schoppen, Rang.Vier),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Schoppen, Rang.Twee),
      ];
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      // Slag 1: West start passief troef ♥2! Alle 5 vijandelijke troeven zijn na 3 slagen getrokken (13 harten totaal: 2 in hand + 11 gespeeld -> maak exact 13).
      const gespeeldeSlagen: SpeelContext['gespeeldeSlagen'] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Twee) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Drie) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Vijf) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vrouw) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Harten, Rang.Boer),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Boer) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Zes) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Vier) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Zeven) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Harten, Rang.Tien),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Tien) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Acht) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Drie) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♥',
        troef: Kleur.Harten,
        trickNumber: 4,
        biedverloop,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Boer));
      expect(res.trace.matchedRuleId).toBe('DEC_FINESSE');
    });
  });

  describe('C. Concrete S354/S355 slem- en afspelgevallen (volledige 4-bots controle)', () => {
    it('8. db1 #13 (6♥ N): haalt >= 12 slagen (maakt het slem i.p.v. 10/13) door dummy-introeven in ♠ te behouden en niet diep in ♣V te snijden', async () => {
      const deal = parseDealVanPbn(
        'N:AK7654.AQT5.5.54 T83.3.JT986.KT32 .K764.AKQ4.AJ876 QJ92.J982.732.Q9'
      );
      const veiling6H: BiedCall[] = [
        { callType: 'bid', bieder: 'north', bod: { bieder: 'north', niveau: 1, kleur: 'spades' } },
        { callType: 'pass', bieder: 'east' },
        { callType: 'bid', bieder: 'south', bod: { bieder: 'south', niveau: 2, kleur: 'clubs' } },
        { callType: 'pass', bieder: 'west' },
        { callType: 'bid', bieder: 'north', bod: { bieder: 'north', niveau: 2, kleur: 'hearts' } },
        { callType: 'pass', bieder: 'east' },
        { callType: 'bid', bieder: 'south', bod: { bieder: 'south', niveau: 6, kleur: 'hearts' } },
        { callType: 'pass', bieder: 'west' },
        { callType: 'pass', bieder: 'north' },
        { callType: 'pass', bieder: 'east' },
      ];
      const tafel = new GameTable({
        dealer: 'north',
        vulnerability: 'All',
        deal,
        systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
        systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
        spelers: maakRobotsVoorDeal(deal, 's356-db1-13'),
      });
      await tafel.startBiedfase(veiling6H);
      await tafel.speelSpelfase();

      expect(tafel.contract?.level).toBe(6);
      expect(tafel.contract?.suit).toBe('hearts');
      expect(tafel.leider).toBe('north');
      expect(tafel.slagenNs).toBeGreaterThanOrEqual(12);
    }, 30_000);

    it('9. db1 #25 (6♠ N): haalt >= 12 slagen (maakt het slem i.p.v. 11/13) door in het eindspel via ♣-introever naar Noords vrije ♦-winnaars over te steken', async () => {
      const deal = parseDealVanPbn(
        'N:AQT54.85.AQJ95.8 J832.QJ96.84.KT4 K976.A43.K76.A65 .KT72.T32.QJ9732'
      );
      const veiling6S: BiedCall[] = [
        { callType: 'bid', bieder: 'north', bod: { bieder: 'north', niveau: 1, kleur: 'spades' } },
        { callType: 'pass', bieder: 'east' },
        { callType: 'bid', bieder: 'south', bod: { bieder: 'south', niveau: 6, kleur: 'spades' } },
        { callType: 'pass', bieder: 'west' },
        { callType: 'pass', bieder: 'north' },
        { callType: 'pass', bieder: 'east' },
      ];
      const tafel = new GameTable({
        dealer: 'north',
        vulnerability: 'None',
        deal,
        systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
        systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
        spelers: maakRobotsVoorDeal(deal, 's356-db1-25'),
      });
      await tafel.startBiedfase(veiling6S);
      await tafel.speelSpelfase();

      expect(tafel.contract?.level).toBe(6);
      expect(tafel.contract?.suit).toBe('spades');
      expect(tafel.leider).toBe('north');
      expect(tafel.slagenNs).toBeGreaterThanOrEqual(12);
    }, 30_000);

    it('10. s325 #19 (3SA Z): haalt >= 9 slagen (maakt 3SA i.p.v. 8/10) door ♥A-stopper te bewaren en ♠-lengte naar veilige hand te ontwikkelen', async () => {
      const pbnPad = path.resolve(process.cwd(), 'benchmarks/s325-500-kaartspel-25.pbn');
      const spellen = laadPbnBenchmarkSpellen(fs.readFileSync(pbnPad, 'utf-8'));
      const bord19 = spellen.find((s) => s.boardNumber === 19);
      expect(bord19).toBeDefined();

      const spel = bord19!;
      const tafel = new GameTable({
        dealer: spel.dealer,
        vulnerability: spel.vulnerability,
        deal: spel.deal,
        systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
        systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
        spelers: maakRobotsVoorDeal(spel.deal, 's356-s325-19'),
      });
      await tafel.startBiedfase();
      await tafel.speelSpelfase();

      expect(tafel.contract?.level).toBe(3);
      expect(tafel.contract?.suit).toBe('notrump');
      expect(tafel.leider).toBe('south');
      expect(tafel.slagenNs).toBeGreaterThanOrEqual(9);
    }, 30_000);

    it('11. s324 #8b (6♥ W): haalt >= 11 slagen (i.p.v. 10/12) door in Slag 3 in 2e hand ♠A te pakken i.p.v. gratis aan ♠V te duiken', async () => {
      const pbnPad = path.resolve(process.cwd(), 'benchmarks/s324-500-gemistSlem-25.pbn');
      const spellen = laadPbnBenchmarkSpellen(fs.readFileSync(pbnPad, 'utf-8'));
      const borden8 = spellen.filter((s) => s.boardNumber === 8);
      const bord8Hearts = borden8[1];
      expect(bord8Hearts).toBeDefined();

      const spel = bord8Hearts!;
      const tafel = new GameTable({
        dealer: spel.dealer,
        vulnerability: spel.vulnerability,
        deal: spel.deal,
        systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
        systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
        spelers: maakRobotsVoorDeal(spel.deal, 's356-s324-8b'),
      });
      await tafel.startBiedfase();
      await tafel.speelSpelfase();

      expect(tafel.contract?.level).toBe(6);
      expect(tafel.contract?.suit).toBe('hearts');
      expect(tafel.leider).toBe('west');
      expect(tafel.slagenEw).toBeGreaterThanOrEqual(11);
    }, 30_000);
  });

  describe('D. Meertalige regelcatalogus (B16 — NL / EN / FR)', () => {
    it('12. DEC_FINESSE en DEC_SA_PLAN beschrijven Blauw 07 / Rood 09 in NL, EN en FR', () => {
      for (const taal of ['nl', 'en', 'fr'] as const) {
        const finesse = getCardPlayRuleById('DEC_FINESSE', taal);
        const saPlan = getCardPlayRuleById('DEC_SA_PLAN', taal);
        expect(finesse?.description.length).toBeGreaterThan(40);
        expect(finesse?.source).toContain('356');
        expect(saPlan?.source).toContain('356');
      }
    });
  });
});
