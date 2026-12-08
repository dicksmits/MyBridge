import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  bepaalBiedContext,
  bepaalBieding,
} from '../src/engine/biddingEngine';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { normaliseerUitkomenEnSignaleren } from '../src/engine/biddingSchema';
import {
  createBiddingTrace,
  createSuggestedBidTrace,
} from '../src/engine/bridge/tracing';
import {
  evalueerSpeelKaartMetTrace,
  evalueerSpeelKaartSync,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedCall } from '../src/types/bidding';
import { Kleur, Rang, type Kaart } from '../src/types/cards';

const FSF_SYSTEMEN = [
  'nbb-standaard-hoog-clubspelers',
  'nbb-biedermeijer-blauw',
  'standaard-vijfkaart-hoog',
  'acol-standaard',
] as const;

const BTV_PROFIEL = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../examples/bridge-tv/bridge-tv.json'), 'utf8')
) as BiedSysteemProfiel;

const FSF_REGELS = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, '../src/data/bidding/rules/reverse-and-fourth-suit.json'),
    'utf8'
  )
) as Array<{
  id: string;
  naam: string | { nl: string; en: string; fr: string };
  beschrijving: string | { nl: string; en: string; fr: string };
  familieId: string;
}>;

// Deal uit Sessie 330:
// N:AJ752.T9.AQT86.7 83.A643.J9754.Q4 KQT.J5.K32.AK853 964.KQ872..JT962
const NOORD_S330 = parseHandNaarKaarten('AJ752.T9.AQT86.7');
const OOST_S330 = parseHandNaarKaarten('83.A643.J9754.Q4');
const ZUID_S330 = parseHandNaarKaarten('KQT.J5.K32.AK853');
const WEST_S330 = parseHandNaarKaarten('964.KQ872..JT962');

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

function pas(bieder: 'north' | 'east' | 'south' | 'west'): BiedCall {
  return { callType: 'pass', bieder };
}

function bod(
  bieder: 'north' | 'east' | 'south' | 'west',
  niveau: 1 | 2 | 3 | 4 | 5 | 6 | 7,
  kleur: 'clubs' | 'diamonds' | 'hearts' | 'spades' | 'notrump'
): BiedCall {
  return {
    callType: 'bid',
    bieder,
    bod: { bieder, niveau, kleur },
  };
}

function biedKleurNaarCallKleur(
  kleur: BiedKleur
): 'clubs' | 'diamonds' | 'hearts' | 'spades' | 'notrump' {
  switch (kleur) {
    case BiedKleur.Klaveren:
      return 'clubs';
    case BiedKleur.Ruiten:
      return 'diamonds';
    case BiedKleur.Harten:
      return 'hearts';
    case BiedKleur.Schoppen:
      return 'spades';
    case BiedKleur.SansAtout:
      return 'notrump';
  }
}

describe('Sessie 330 — Vierde Kleur (1♠–2♣–2♦–2♥), Biedinspector & Tegenspel Slag 2', () => {
  describe('1. Vierde Kleur forcing na 2-over-1 (1♠ – 2♣ – 2♦ – 2♥) & slemruimte', () => {
    const veiling1S2C2D: BiedCall[] = [
      bod('north', 1, 'spades'),
      pas('east'),
      bod('south', 2, 'clubs'),
      pas('west'),
      bod('north', 2, 'diamonds'),
      pas('east'),
    ];

    it('adviseert Zuid met 16 HCP, ♠KQT en ♥J5 (zonder ♥-dekking) 2♥ als Vierde Kleur i.p.v. klakkeloos 4♠ in FSF-systemen', () => {
      const ctxZ = bepaalBiedContext(veiling1S2C2D, {
        speler: 'south',
        dealer: 'north',
        kwetsbaarheid: 'None',
      });

      for (const systeem of [...FSF_SYSTEMEN, BTV_PROFIEL] as const) {
        const id = typeof systeem === 'string' ? systeem : systeem.id;
        const res = bepaalBieding(ZUID_S330, ctxZ, systeem);
        expect(res.bod.type, `Systeem ${id}`).toBe(BodType.Bod);
        expect(res.bod.niveau, `Systeem ${id} moet 2♥ bieden`).toBe(2);
        expect(res.bod.kleur, `Systeem ${id} moet 2♥ bieden`).toBe(BiedKleur.Harten);
        expect(res.bod.alert, `Systeem ${id} moet 2♥ alerteren`).toBe(true);
        expect(res.analyse.herkomst.familieId, `Systeem ${id} moet familie vierde-kleur hebben`).toBe(
          'vierde-kleur'
        );
      }
    });

    it('herkent 2♥ in de Biedinspector (createSuggestedBidTrace & createBiddingTrace) als Vierde Kleur en schrijft het nooit toe aan 4♠-steun', () => {
      const ctxZ = bepaalBiedContext(veiling1S2C2D, {
        speler: 'south',
        dealer: 'north',
        kwetsbaarheid: 'None',
      });
      const human2H = {
        type: BodType.Bod,
        niveau: 2 as const,
        kleur: BiedKleur.Harten,
        speler: 'south' as const,
      };

      const suggestedTrace = createSuggestedBidTrace(
        ZUID_S330,
        ctxZ,
        human2H,
        { dealer: 'north', kwetsbaarheid: { wij: false, zij: false } },
        'nbb-standaard-hoog-clubspelers'
      );

      expect(suggestedTrace.selectedBid.bid).toBe('2♥');
      expect(suggestedTrace.selectedBid.familieId).toBe('vierde-kleur');
      expect(suggestedTrace.selectedBid.triggeringRuleId).not.toBe('rebid-responder-2o1-4s-steun');
      expect(suggestedTrace.selectedBid.alert).toBe(true);
      expect(suggestedTrace.selectedBid.forcingStatus).toBe('manche-forcing');
      expect(suggestedTrace.suggestedBidTrace?.selectedBid.bid).toBe('2♥');
      expect(suggestedTrace.suggestedBidTrace?.selectedBid.familieId).toBe('vierde-kleur');

      const directTrace = createBiddingTrace(
        ZUID_S330,
        ctxZ,
        human2H,
        { dealer: 'north', kwetsbaarheid: { wij: false, zij: false } },
        'nbb-standaard-hoog-clubspelers'
      );
      expect(directTrace.selectedBid.familieId).toBe('vierde-kleur');
      expect(directTrace.selectedBid.triggeringRuleId).not.toBe('rebid-responder-2o1-4s-steun');
    });

    it('laat Noord na 1♠ – 2♣ – 2♦ – 2♥ nooit passen (2♥ is forcing) en toont 5-5 met 3♦', () => {
      const veilingNa2H: BiedCall[] = [...veiling1S2C2D, bod('south', 2, 'hearts'), pas('west')];
      const ctxN = bepaalBiedContext(veilingNa2H, {
        speler: 'north',
        dealer: 'north',
        kwetsbaarheid: 'None',
      });

      for (const systeem of [...FSF_SYSTEMEN, BTV_PROFIEL] as const) {
        const id = typeof systeem === 'string' ? systeem : systeem.id;
        const res = bepaalBieding(NOORD_S330, ctxN, systeem);
        expect(res.bod.type, `Noord mag in ${id} niet passen op 4e kleur 2♥`).toBe(BodType.Bod);
        expect(res.bod.niveau, `Noord toont 5-5 in ${id} met 3♦`).toBe(3);
        expect(res.bod.kleur, `Noord toont 5-5 in ${id} met 3♦`).toBe(BiedKleur.Ruiten);
      }
    });

    it('houdt na 1♠ – 2♣ – 2♦ – 2♥ – 3♦ de slemruimte open en bereikt 6♠ wanneer de benodigde ♥-controle wel aanwezig is', () => {
      const veilingNa3D: BiedCall[] = [
        ...veiling1S2C2D,
        bod('south', 2, 'hearts'),
        pas('west'),
        bod('north', 3, 'diamonds'),
        pas('east'),
      ];
      const ctxZ = bepaalBiedContext(veilingNa3D, {
        speler: 'south',
        dealer: 'north',
        kwetsbaarheid: 'None',
      });

      // Op de echte hand zet Zuid 3♠ in (sleminteresse, niet direct afsluiten of passen)
      const resZ = bepaalBieding(ZUID_S330, ctxZ, 'nbb-standaard-hoog-clubspelers');
      expect(resZ.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });

      // Controle-scenario met extra kracht en ♥-controle (♠AJ752 ♥A9 ♦AQT86 ♣7 + ♠KQT ♥K5 ♦K32 ♣AK853):
      // het biedverloop moet kleinslem 6♠ bereiken!
      const noordMetHartenAas = parseHandNaarKaarten('AJ752.A9.AQT86.7');
      const zuidMetHartenHeer = parseHandNaarKaarten('KQT.K5.K32.AK853');
      const handen = {
        north: noordMetHartenAas,
        east: OOST_S330,
        south: zuidMetHartenHeer,
        west: WEST_S330,
      };
      const veiling: BiedCall[] = [bod('north', 1, 'spades'), pas('east')];
      const volgorde: Array<'north' | 'east' | 'south' | 'west'> = [
        'north',
        'east',
        'south',
        'west',
      ];
      let beurt = 2; // south
      let opeenvolgendePassen = 0;

      for (let stap = 0; stap < 40; stap++) {
        const speler = volgorde[beurt % 4]!;
        const ctx = bepaalBiedContext(veiling, {
          speler,
          dealer: 'north',
          kwetsbaarheid: 'None',
        });
        const r = bepaalBieding(handen[speler], ctx, 'nbb-standaard-hoog-clubspelers');
        if (r.bod.type === BodType.Pas) {
          veiling.push(pas(speler));
          opeenvolgendePassen++;
          if (opeenvolgendePassen >= 3) break;
        } else if (r.bod.type === BodType.Bod && r.bod.niveau && r.bod.kleur) {
          veiling.push(
            bod(speler, r.bod.niveau as 1 | 2 | 3 | 4 | 5 | 6 | 7, biedKleurNaarCallKleur(r.bod.kleur))
          );
          opeenvolgendePassen = 0;
        } else {
          break;
        }
        beurt++;
      }

      const eindBod = [...veiling].reverse().find((c) => c.callType === 'bid');
      expect(eindBod?.bod).toMatchObject({ niveau: 6, kleur: 'spades' });

      // Op de echte S330-hand (zonder ♥-controle: ♥T9 + ♥J5) moet het biedverloop veilig in 4♠ stoppen
      const echteHanden = {
        north: NOORD_S330,
        east: OOST_S330,
        south: ZUID_S330,
        west: WEST_S330,
      };
      const echteVeiling: BiedCall[] = [bod('north', 1, 'spades'), pas('east')];
      let echteBeurt = 2;
      let echtePassen = 0;
      for (let stap = 0; stap < 40; stap++) {
        const speler = volgorde[echteBeurt % 4]!;
        const ctx = bepaalBiedContext(echteVeiling, {
          speler,
          dealer: 'north',
          kwetsbaarheid: 'None',
        });
        const r = bepaalBieding(echteHanden[speler], ctx, 'nbb-standaard-hoog-clubspelers');
        if (r.bod.type === BodType.Pas) {
          echteVeiling.push(pas(speler));
          echtePassen++;
          if (echtePassen >= 3) break;
        } else if (r.bod.type === BodType.Bod && r.bod.niveau && r.bod.kleur) {
          echteVeiling.push(
            bod(speler, r.bod.niveau as 1 | 2 | 3 | 4 | 5 | 6 | 7, biedKleurNaarCallKleur(r.bod.kleur))
          );
          echtePassen = 0;
        } else {
          break;
        }
        echteBeurt++;
      }
      const echtEindBod = [...echteVeiling].reverse().find((c) => c.callType === 'bid');
      expect(echtEindBod?.bod).toMatchObject({ niveau: 4, kleur: 'spades' });
    });

    it('behoudt directe 4♠ bij 12–14 HCP steun en schakelt Vierde Kleur netjes uit in Biedermeijer Groen (vierde-kleur: false)', () => {
      const ctxZ = bepaalBiedContext(veiling1S2C2D, {
        speler: 'south',
        dealer: 'north',
        kwetsbaarheid: 'None',
      });

      // 13 HCP met 3-kaart ♠-steun -> directe manche 4♠ (geen onnodige slemvertraging)
      const zuid13Hcp = parseHandNaarKaarten('A83.75.K84.AQ964');
      const res13 = bepaalBieding(zuid13Hcp, ctxZ, 'nbb-standaard-hoog-clubspelers');
      expect(res13.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });

      // In Biedermeijer Groen (vierde-kleur: false, 4-kaart hoog) wordt FSF 2♥ niet geboden:
      // 3-kaart ♠ kiest 3SA (geen 8-kaart fit gegarandeerd) en 4-kaart ♠ kiest direct 4♠.
      const resGroen = bepaalBieding(ZUID_S330, ctxZ, 'nbb-biedermeijer-groen');
      expect(resGroen.analyse.herkomst.familieId).not.toBe('vierde-kleur');
      expect(resGroen.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });

      const zuidVierSchoppen = parseHandNaarKaarten('KQT9.J5.K32.AK85');
      const resGroen4S = bepaalBieding(zuidVierSchoppen, ctxZ, 'nbb-biedermeijer-groen');
      expect(resGroen4S.analyse.herkomst.familieId).not.toBe('vierde-kleur');
      expect(resGroen4S.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('alle nieuwe 2/1-FSF regels zijn volledig drietalig (NL/EN/FR) zonder SA in EN (B16)', () => {
      const nieuweRegelIds = [
        'fsf-2h-na-1s-2c-2d',
        'fsf-2s-na-1h-2c-2d',
        'fsf-opener-3d-na-1s-2c-2d-2h',
        'fsf-opener-2s-na-1s-2c-2d-2h',
        'fsf-opener-2sa-na-1s-2c-2d-2h',
        'fsf-resp-3s-slempoging-na-1s-2c-2d-2h',
      ];

      for (const regelId of nieuweRegelIds) {
        const regel = FSF_REGELS.find((r) => r.id === regelId);
        expect(regel, `Regel ${regelId} moet bestaan`).toBeDefined();
        expect(typeof regel?.naam).toBe('object');
        expect(typeof regel?.beschrijving).toBe('object');
        const naam = regel!.naam as { nl: string; en: string; fr: string };
        const beschrijving = regel!.beschrijving as { nl: string; en: string; fr: string };
        for (const taal of ['nl', 'en', 'fr'] as const) {
          expect(naam[taal].trim().length, `${regelId}.naam.${taal}`).toBeGreaterThan(0);
          expect(beschrijving[taal].trim().length, `${regelId}.beschrijving.${taal}`).toBeGreaterThan(
            0
          );
        }
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschrijving.en).not.toMatch(/\b[1-7]?SA\b/);
      }
    });
  });

  describe('2. Tegenspel West in slag 2 (4♠ door Noord na ♦-aftroever)', () => {
    it('speelt met West (♠96 ♥KQ872 ♣JT962) tegen dummy ♣AK853 in slag 2 NIET ♣J voor, maar valt harten aan', async () => {
      const slag1: GespeeldeSlagInfo = {
        uitkomer: 'east',
        winnaar: 'west',
        winnendeKaart: k(Kleur.Schoppen, Rang.Vier),
        voorgespeeldeKleur: Kleur.Ruiten,
        kaarten: [
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Vier) },
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Twee) },
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Zes) },
        ],
      };

      const westSlag2 = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const dummyZuidSlag2 = ZUID_S330.filter(
        (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Twee)
      );

      const cfg = normaliseerUitkomenEnSignaleren({
        uitkomstKleurStijl: 'hoogste-kleintje-plaatje',
        ahTegenKleur: 'aas-van-ah',
        aanloopStijl: 'hoog-aan',
        afwerpStijl: 'hoog-aan',
        tellenStijl: 'hoog-even',
      });

      const ctx = {
        positie: 'west' as const,
        leiderPositie: 'north' as const,
        dummyPositie: 'south' as const,
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 2,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [] as Kaart[],
        hand: westSlag2,
        legaleKaarten: westSlag2,
        dummy: dummyZuidSlag2,
        gespeeldeSlagen: [slag1],
      };

      const syncRes = evalueerSpeelKaartSync(ctx);
      expect(syncRes.kaart.kleur).toBe(Kleur.Harten);
      expect(syncRes.kaart).not.toEqual(k(Kleur.Klaveren, Rang.Boer));

      const traceRes = await evalueerSpeelKaartMetTrace(ctx);
      expect(traceRes.kaart.kleur).toBe(Kleur.Harten);
      expect(traceRes.kaart).not.toEqual(k(Kleur.Klaveren, Rang.Boer));
      expect(verifyCardPlayTraceCatalogIntegrity(traceRes.trace)).toBe(true);
    });
  });
});
