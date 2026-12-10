/**
 * Sessie 340 (na Alpha 0.339) — Test-first regressiesuite (Grondregel B2)
 *
 * A. Biedvervolgen na competitief 3♦ (1m/1♥–(2x)–2♠–(Pas)–3m/3♥–(Pas))
 *    en 1♥–1♠–3♠ (12–14 HCP-gat + cuebid/slemvervolg), o.a. db3 Bord #9 en db3 Bord #7.
 * B. Kaartspelchecks:
 *    - 3e-hand partnerZekerWinnend / DEF_AVOID_UNDERRUFF_DISCARD vs bekende renonce in 4e hand
 *      (db3 Bord #9 Slag 7) en zuivere troeftrekking vóór AKQJ-nevenkleur (Slag 2).
 *    - 2e-hand dek-/opstapchecks in troefcontract (db3 Bord #7 Slag 1 ♦10 op ♦AQ2/♦J3
 *      en Slag 2 ♣3 op ♣AJ65/singleton ♣10).
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { Kleur, Rang, type Kaart, type Speler } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { bepaalBiedContext, bepaalBieding, setPaarBiedSystemen } from '../src/engine/biddingEngine';
import { simuleerBenchmarkDeal, type BenchmarkDeal } from '../src/engine/biddingBenchmark';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { laadPbnBenchmarkSpellen } from '../src/engine/fullGameBenchmark';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from '../src/engine/systemCardHelpers';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

function maakBieding(code: string): Bieding {
  if (code === 'PAS') return { type: BodType.Pas };
  if (code === 'X') return { type: BodType.Double };
  if (code === 'XX') return { type: BodType.Redouble };
  const niveau = Number(code[0]);
  const rest = code.slice(1);
  const kleurMap: Record<string, BiedKleur> = {
    C: BiedKleur.Klaveren,
    D: BiedKleur.Ruiten,
    R: BiedKleur.Ruiten,
    H: BiedKleur.Harten,
    S: BiedKleur.Schoppen,
    SA: BiedKleur.SansAtout,
    NT: BiedKleur.SansAtout,
  };
  return {
    type: BodType.Bod,
    niveau,
    kleur: kleurMap[rest],
  };
}

function bied(
  handPbn: string,
  gever: Speler,
  speler: Speler,
  verloop: string[],
  systeem = 'nbb-standaard-hoog-clubspelers'
) {
  const hand = parseHandNaarKaarten(handPbn);
  const ctx = bepaalBiedContext(verloop.map(maakBieding), {
    speler,
    dealer: gever,
    kwetsbaarheid: 'None',
  });
  return bepaalBieding(hand, ctx, systeem);
}

const DB3_BORD_9_PBN = `[Board "9"]
[Dealer "E"]
[Vulnerable "None"]
[Deal "N:T87532.92.63.742 6.53.AKQT42.AQT9 .QJT864.875.KJ85 AKQJ94.AK7.J9.63"]`;

const DB3_BORD_7_PBN = `[Board "7"]
[Dealer "S"]
[Vulnerable "None"]
[Deal "N:KJ9852.K.J3.AJ65 4.J983.T984.K972 AQT7.AQT65.AQ2.T 63.742.K765.Q843"]`;

const DB3_BORD_9_DEAL: BenchmarkDeal = {
  id: 's340-db3-9',
  categorie: 'slem',
  bron: 'db3 Bord #9',
  pbnDeal: 'N:T87532.92.63.742 6.53.AKQT42.AQT9 .QJT864.875.KJ85 AKQJ94.AK7.J9.63',
  gever: 'E',
  kwetsbaar: 'None',
  verwachting: {
    acceptabeleContracten: ['6D', '7D', '6NT', '7NT'],
    verbodenContracten: ['3D', '4D', '5D'],
  },
};

const DB3_BORD_7_DEAL: BenchmarkDeal = {
  id: 's340-db3-7',
  categorie: 'slem',
  bron: 'db3 Bord #7',
  pbnDeal: 'N:KJ9852.K.J3.AJ65 4.J983.T984.K972 AQT7.AQT65.AQ2.T 63.742.K765.Q843',
  gever: 'S',
  kwetsbaar: 'None',
  verwachting: {
    acceptabeleContracten: ['6S', '7S'],
    verbodenContracten: ['3S', '4S'],
  },
};

describe('Sessie 340 — Biedvervolgen na competitief 3♦ & 1♥–1♠–3♠ + introef- & 2e-hand-dekchecks', () => {
  beforeEach(() => {
    setPaarBiedSystemen({
      systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
      systeemIdOW: 'nbb-standaard-hoog-clubspelers',
    });
  });

  describe('A. Biedvervolgen na competitief 3♦ en 1♥–1♠–3♠ (12–14 HCP)', () => {
    it('db3 Bord #9: na 1♦ – (2♥) – 2♠ – (Pas) – 3♦ – (Pas) past West (18 HCP, 37 Zar) niet maar verkent slem', () => {
      const res = bied('AKQJ94.AK7.J9.63', 'east', 'west', ['1D', '2H', '2S', 'PAS', '3D', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBeGreaterThanOrEqual(3);
    });

    it('db3 Bord #9: volledige 4-bots veiling bereikt ruitenslem (6♦/7♦/6SA/7SA) i.p.v. 3♦', () => {
      for (const gever of ['E', 'N'] as const) {
        const res = simuleerBenchmarkDeal(
          { ...DB3_BORD_9_DEAL, gever },
          'nbb-standaard-hoog-clubspelers'
        );
        expect(['6D', '7D', '6NT', '7NT']).toContain(res.gebodenContract);
        expect(res.gebodenContract).not.toBe('3D');
      }
    });

    it('guardrail competitief 3♦: minimum 9–10 HCP vrijbod (6+ ♠, zonder fit/extra) of 12–14 HCP met stopper stopt in deelscore/3SA', () => {
      const zwak = bied('KQJ974.752.86.94', 'east', 'west', ['1D', '2H', '2S', 'PAS', '3D', 'PAS']);
      expect(zwak.bod.type === BodType.Pas || (zwak.bod.type === BodType.Bod && zwak.bod.niveau === 3 && zwak.bod.kleur === BiedKleur.Schoppen)).toBe(true);

      const drieSa = bied('AKJ84.KQ7.96.763', 'east', 'west', ['1D', '2H', '2S', 'PAS', '3D', 'PAS']);
      expect(drieSa.bod.type).toBe(BodType.Bod);
      expect(drieSa.bod.niveau).toBe(3);
      expect(drieSa.bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('db3 Bord #7: na 1♥ – 1♠ – 3♠ past Noord (13 HCP, 32 Zar, 6♠) niet maar doet een controlebod (4♣)', () => {
      const res = bied('KJ9852.K.J3.AJ65', 'south', 'north', ['1H', 'PAS', '1S', 'PAS', '3S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Klaveren);
    });

    it('db3 Bord #7: volledige 4-bots veiling bereikt schoppenslem (6♠/7♠) in clubspelers én 5-kaart hoog', () => {
      for (const sys of ['nbb-standaard-hoog-clubspelers', 'standaard-vijfkaart-hoog']) {
        for (const gever of ['S', 'E'] as const) {
          const res = simuleerBenchmarkDeal(
            { ...DB3_BORD_7_DEAL, gever },
            sys
          );
          expect(['6S', '7S']).toContain(res.gebodenContract);
          expect(res.gebodenContract).not.toBe('3S');
        }
      }
    });

    it('guardrail 12–14 HCP na 1♥ – 1♠ – 3♠ zonder slemwaarden (< 31 Zar) accepteert naar 4♠ (en voor ♥ naar 4♥)', () => {
      const resS = bied('KJ852.A4.Q93.K65', 'south', 'north', ['1H', 'PAS', '1S', 'PAS', '3S', 'PAS']);
      expect(resS.bod.type).toBe(BodType.Bod);
      expect(resS.bod.niveau).toBe(4);
      expect(resS.bod.kleur).toBe(BiedKleur.Schoppen);

      const resH = bied('A4.KJ852.Q93.K65', 'south', 'north', ['1D', 'PAS', '1H', 'PAS', '3H', 'PAS']);
      expect(resH.bod.type).toBe(BodType.Bod);
      expect(resH.bod.niveau).toBe(4);
      expect(resH.bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('B. Kaartspelchecks — 3e-hand introefcheck & 2e-hand dekchecks', () => {
    it('db3 Bord #9 Slag 7: Oost (3e hand, renonce ♠) werpt géén ♥5 af op dummy ♠H als Zuid bekende ♠-renonce + troef heeft, maar troeft hoog (≥ ♦10)', async () => {
      const [spel] = laadPbnBenchmarkSpellen(DB3_BORD_9_PBN);
      const slagen1Tm6: GespeeldeSlagInfo[] = [
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vrouw) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Drie) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Ruiten, Rang.Vijf),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vijf) },
          ],
        },
        {
          winnaar: 'east',
          winnendeKaart: k(Kleur.Klaveren, Rang.Negen),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vijf) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Zeven) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Negen) },
          ],
        },
        {
          winnaar: 'east',
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'east',
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Acht) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Zes) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Vier) },
          ],
        },
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Ruiten, Rang.Negen),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'east',
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Tien) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Boer) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Negen) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Twee) },
          ],
        },
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Ruiten, Rang.Boer),
          voorgespeeldeKleur: Kleur.Ruiten,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Boer) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Drie) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Twee) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Zeven) },
          ],
        },
      ];

      const gespeeldOost = slagen1Tm6.flatMap((s) =>
        (s.kaarten ?? []).filter((c) => c.speler === 'east').map((c) => c.kaart)
      );
      const oostHand = spel.deal.east.filter(
        (c) => !gespeeldOost.some((g) => g.kleur === c.kleur && g.rang === c.rang)
      );
      const gespeeldWest = slagen1Tm6.flatMap((s) =>
        (s.kaarten ?? []).filter((c) => c.speler === 'west').map((c) => c.kaart)
      );
      const westHand = spel.deal.west
        .filter((c) => !gespeeldWest.some((g) => g.kleur === c.kleur && g.rang === c.rang))
        .filter((c) => !(c.kleur === Kleur.Schoppen && c.rang === Rang.Heer));

      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 3, kleur: Kleur.Ruiten, isSansAtout: false, leider: 'east' },
        leiderHand: oostHand,
        dummyHand: westHand,
      });

      const res = await evalueerSpeelKaartMetTrace({
        hand: oostHand,
        legaleKaarten: oostHand,
        positie: 'east',
        troef: Kleur.Ruiten,
        huidigeSlag: [k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Drie)],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Heer) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
        ],
        gespeeldeSlagen: slagen1Tm6,
        leiderPositie: 'east',
        dummyPositie: 'west',
        dummy: westHand,
        deal: spel.deal,
        planVanAanpak: plan,
        trickNumber: 7,
      });

      expect(res.trace.matchedRuleId).not.toBe('DEF_AVOID_UNDERRUFF_DISCARD');
      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(['10', 'Q', 'K', 'A']).toContain(res.kaart.rang);
    });

    it('guardrail 3e hand: als alle vijandelijke troeven getrokken zijn, werpt Oost wél veilig af onder dummy ♠H', async () => {
      const oostHand = [
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
      ];
      const westDummy = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Zeven),
      ];
      const slagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Ruiten, Rang.Vijf),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vijf) },
          ],
        },
        {
          winnaar: 'east',
          winnendeKaart: k(Kleur.Ruiten, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Ruiten,
          uitkomer: 'east',
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Vrouw) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vier) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Negen) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Negen) },
          ],
        },
      ];
      const res = await evalueerSpeelKaartMetTrace({
        hand: oostHand,
        legaleKaarten: oostHand,
        positie: 'east',
        troef: Kleur.Ruiten,
        huidigeSlag: [k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Drie)],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Heer) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
        ],
        gespeeldeSlagen: slagen,
        leiderPositie: 'east',
        dummyPositie: 'west',
        dummy: westDummy,
        trickNumber: 8,
      });

      expect(res.kaart.kleur).not.toBe(Kleur.Ruiten);
    });

    it('db3 Bord #7 Slag 1 & Slag 2: 2e hand pakt ♦A op ♦10 (♦AQ2 tegenover ♦J3) én ♣A op ♣3 (♣AJ65 tegenover singleton ♣10)', async () => {
      const [spel] = laadPbnBenchmarkSpellen(DB3_BORD_7_PBN);

      // Slag 1: Oost komt uit met ♦10, dummy Zuid (2e hand) heeft ♦AQ2 tegenover ♦J3
      const slag1Res = await evalueerSpeelKaartMetTrace({
        hand: spel.deal.south,
        legaleKaarten: spel.deal.south.filter((c) => c.kleur === Kleur.Ruiten),
        positie: 'south',
        troef: Kleur.Schoppen,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Tien)],
        huidigeSlagSpelers: [{ speler: 'east', kaart: k(Kleur.Ruiten, Rang.Tien) }],
        gespeeldeSlagen: [],
        leiderPositie: 'north',
        dummyPositie: 'south',
        dummy: spel.deal.south,
        deal: spel.deal,
        trickNumber: 1,
      });
      expect(slag1Res.kaart.rang).toBe(Rang.Aas);

      // Slag 2 (indien Slag 1 verloren was): West speelt ♣3, leider Noord (2e hand) heeft ♣AJ65 tegenover singleton ♣10
      const slag1Verloren: GespeeldeSlagInfo = {
        winnaar: 'west',
        winnendeKaart: k(Kleur.Ruiten, Rang.Heer),
        voorgespeeldeKleur: Kleur.Ruiten,
        uitkomer: 'east',
        kaarten: [
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Tien) },
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Twee) },
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Heer) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Drie) },
        ],
      };
      const noordRest = spel.deal.north.filter(
        (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Drie)
      );
      const zuidRest = spel.deal.south.filter(
        (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Twee)
      );
      const slag2Res = await evalueerSpeelKaartMetTrace({
        hand: noordRest,
        legaleKaarten: noordRest.filter((c) => c.kleur === Kleur.Klaveren),
        positie: 'north',
        troef: Kleur.Schoppen,
        huidigeSlag: [k(Kleur.Klaveren, Rang.Drie)],
        huidigeSlagSpelers: [{ speler: 'west', kaart: k(Kleur.Klaveren, Rang.Drie) }],
        gespeeldeSlagen: [slag1Verloren],
        leiderPositie: 'north',
        dummyPositie: 'south',
        dummy: zuidRest,
        deal: spel.deal,
        trickNumber: 2,
      });
      expect(slag2Res.kaart.rang).toBe(Rang.Aas);
    });

    it('volledig 4-bots spel op db3 Bord #9 én db3 Bord #7 haalt ≥ 12 slagen zonder regressie', async () => {
      const sys = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-standaard-hoog-clubspelers')!;
      const leads = bepaalStandaardUitkomenEnSignaleren(sys);
      const uitkomsten = bepaalStandaardUitkomsten(sys);

      const spellen = laadPbnBenchmarkSpellen(`${DB3_BORD_9_PBN}\n\n${DB3_BORD_7_PBN}`);
      for (const spel of spellen) {
        const tafel = new GameTable({
          spelers: {
            north: new RobotSpeler('n', 'N', 'north', {
              hand: [...spel.deal.north],
              thinkingDelayMs: 0,
              uitkomenEnSignaleren: leads,
              uitkomsten,
            }),
            east: new RobotSpeler('e', 'E', 'east', {
              hand: [...spel.deal.east],
              thinkingDelayMs: 0,
              uitkomenEnSignaleren: leads,
              uitkomsten,
            }),
            south: new RobotSpeler('s', 'S', 'south', {
              hand: [...spel.deal.south],
              thinkingDelayMs: 0,
              uitkomenEnSignaleren: leads,
              uitkomsten,
            }),
            west: new RobotSpeler('w', 'W', 'west', {
              hand: [...spel.deal.west],
              thinkingDelayMs: 0,
              uitkomenEnSignaleren: leads,
              uitkomsten,
            }),
          },
          dealer: spel.dealer,
          vulnerability: spel.vulnerability,
          deal: spel.deal,
          systeemIdNZ: sys.id,
          systeemIdOW: sys.id,
        });
        const res = await tafel.speelVolledigSpel();
        const leiderSlagen =
          spel.boardNumber === 9 ? res.slagenEw : res.slagenNs;
        expect(leiderSlagen).toBeGreaterThanOrEqual(12);
      }
    });
  });
});
