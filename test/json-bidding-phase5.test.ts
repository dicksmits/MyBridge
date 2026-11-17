import { describe, it, expect, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { evalueerConditie } from '../src/engine/jsonBiddingEngine';
import type { BiedConditie } from '../src/engine/biddingSchema';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import {
  bepaalBiedContext,
  bepaalBieding,
  setActiefJsonSysteem,
  setActiefBiedSysteem,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function basisContext(
  biedverloop: BiedContext['biedverloop'] = [],
  overrides: Partial<BiedContext> = {}
): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
    speler: 'south',
    ...overrides,
  };
}

describe('Sessie 127 — Subproject Biedsystemen (Fase 5): Reverse, Vierde Kleur, Lebensohl & Multi-Landy', () => {
  afterEach(() => {
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
  });

  describe('1. Validatie JSON-bibliotheek & nieuwe families', () => {
    it('bevat de 4 nieuwe conventiefamilies en valideert alle 3 systeemprofielen foutloos', () => {
      const familieIds = ALLE_BASIS_FAMILIES.map((f) => f.id);
      expect(familieIds).toContain('reverse');
      expect(familieIds).toContain('vierde-kleur');
      expect(familieIds).toContain('lebensohl');
      expect(familieIds).toContain('multi-landy');

      for (const systeem of INGEBOUWDE_JSON_SYSTEMEN) {
        const validatie = valideerBiedSysteemData({
          systeem,
          regels: ALLE_BASIS_REGELS,
          families: ALLE_BASIS_FAMILIES,
        });
        expect(validatie.isGeldig).toBe(true);
        expect(validatie.fouten).toEqual([]);
      }
    });
  });

  describe('2. ConditionEvaluator uitbreidingen (stopperInKleur, isSansAtout zonder kleur)', () => {
    it('evalueert stopperInKleur op laatsteTegenstanderKleur en vierdeKleur correct', () => {
      const handMetHartenStopper = maakHand([
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vier],
        [Kleur.Klaveren, Rang.Twee],
      ]); // Stopper in ♥ (Axx) en ♦ (Kx+), geen stopper in ♣/♠

      const lebensohlCtx = basisContext([
        { type: BodType.Bod, niveau: 1, isSansAtout: true },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      ]);

      const condMetStopper: BiedConditie = {
        biedverloopPatroon: '^1SA-2H$',
        stopperInKleur: { laatsteTegenstanderKleur: true },
      };
      const condZonderStopper: BiedConditie = {
        biedverloopPatroon: '^1SA-2H$',
        stopperInKleur: { laatsteTegenstanderKleur: false },
      };

      expect(evalueerConditie(condMetStopper, lebensohlCtx, handMetHartenStopper)).toBe(true);
      expect(evalueerConditie(condZonderStopper, lebensohlCtx, handMetHartenStopper)).toBe(false);

      const fsfCtx = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]); // 4e kleur = Klaveren

      const condGeen4eStopper: BiedConditie = {
        stopperInKleur: { vierdeKleur: false },
      };
      expect(evalueerConditie(condGeen4eStopper, fsfCtx, handMetHartenStopper)).toBe(true);
    });
  });

  describe('3. Reverse (Omkering)', () => {
    const reverseHand18 = maakHand([
      [Kleur.Schoppen, Rang.Aas],
      [Kleur.Schoppen, Rang.Heer],
      [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Vrouw],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Zes],
    ]); // 18 HCP, 5♦ + 4♥, 3♠-4♥-5♦-1♣

    const zwakkeReverseVorm13 = maakHand([
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Zes],
      [Kleur.Klaveren, Rang.Drie],
    ]); // 13 HCP, 5♦ + 4♥

    const ctx1d1s = basisContext([
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
      { type: BodType.Pas },
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
      { type: BodType.Pas },
    ]);

    it('openaar biedt reverse 2♥ na 1♦ - 1♠ met 18 HCP en 5♦ + 4♥ in Biedermeijer Blauw', () => {
      const res = bepaalBieding(reverseHand18, ctx1d1s, 'nbb-biedermeijer-blauw');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
      expect(res.bod.alert).toBe(true);
      expect(res.analyse.herkomst.regelId).toBe('reverse-1d-2h');
      expect(res.analyse.herkomst.systeemId).toBe('nbb-biedermeijer-blauw');
    });

    it('openaar biedt GEEN reverse met 13 HCP (grensgeval) en niet wanneer reverse in systeemprofiel uit staat (Groen)', () => {
      const resZwak = bepaalBieding(zwakkeReverseVorm13, ctx1d1s, 'nbb-biedermeijer-blauw');
      expect(resZwak.analyse.herkomst.familieId).not.toBe('reverse');
      expect(resZwak.bod.kleur).not.toBe(BiedKleur.Harten);

      const resGroen = bepaalBieding(reverseHand18, ctx1d1s, 'nbb-biedermeijer-groen');
      expect(resGroen.analyse.herkomst.familieId).not.toBe('reverse');
      expect(resGroen.bod.kleur).not.toBe(BiedKleur.Harten);
    });
  });

  describe('4. Vierde Kleur (Fourth Suit Forcing)', () => {
    const fsfHand12 = maakHand([
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Tien],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Klaveren, Rang.Heer],
      [Kleur.Klaveren, Rang.Zeven],
      [Kleur.Klaveren, Rang.Vier],
      [Kleur.Klaveren, Rang.Twee],
    ]); // 13 HCP, 5♥, 2♠, 2♦, 4♣ (geen ♣ stopper? Kxxx is geen stopper? Kxxx IS een stopper in onze helper: K + len >= 2! Hand is 5♥!)

    const fsfHandZonderStopper12 = maakHand([
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Tien],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Klaveren, Rang.Negen],
      [Kleur.Klaveren, Rang.Zeven],
      [Kleur.Klaveren, Rang.Vijf],
      [Kleur.Klaveren, Rang.Vier],
      [Kleur.Klaveren, Rang.Twee],
    ]); // 14 HCP, 4♥, 2♦, 2♠, 5♣ zonder stopper in ♣ (97542)

    const fsfZwak9 = maakHand([
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Tien],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Klaveren, Rang.Vrouw],
      [Kleur.Klaveren, Rang.Zeven],
      [Kleur.Klaveren, Rang.Vijf],
      [Kleur.Klaveren, Rang.Vier],
      [Kleur.Klaveren, Rang.Twee],
    ]); // 9 HCP (< 12 HCP)

    it('biedt 2♣ (2-niveau) en 3♣ (3-niveau) vierde kleur met manchekracht (12+ HCP)', () => {
      const ctx2Level = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);
      const res2c = bepaalBieding(fsfHandZonderStopper12, ctx2Level, 'nbb-biedermeijer-blauw');
      expect(res2c.bod.type).toBe(BodType.Bod);
      expect(res2c.bod.niveau).toBe(2);
      expect(res2c.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(res2c.bod.alert).toBe(true);
      expect(res2c.analyse.herkomst.regelId).toBe('fsf-2c-na-1d-1h-1s');

      const ctx3Level = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      const hand3c = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Tien],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vier],
        [Kleur.Klaveren, Rang.Twee],
      ]); // 13 HCP, 5♠, geen ♣ stopper
      const res3c = bepaalBieding(hand3c, ctx3Level, 'nbb-biedermeijer-blauw');
      expect(res3c.bod.type).toBe(BodType.Bod);
      expect(res3c.bod.niveau).toBe(3);
      expect(res3c.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(res3c.bod.alert).toBe(true);
      expect(res3c.analyse.herkomst.regelId).toBe('fsf-3c-na-1d-1s-2h');
    });

    it('biedt GEEN vierde kleur bij < 12 HCP, na competitief tussenbod of in Biedermeijer Groen', () => {
      const ctx2Level = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const resZwak = bepaalBieding(fsfZwak9, ctx2Level, 'nbb-biedermeijer-blauw');
      expect(resZwak.analyse.herkomst.familieId).not.toBe('vierde-kleur');

      const resGroen = bepaalBieding(fsfHand12, ctx2Level, 'nbb-biedermeijer-groen');
      expect(resGroen.analyse.herkomst.familieId).not.toBe('vierde-kleur');

      const ctxCompetitief = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      const resComp = bepaalBieding(fsfHandZonderStopper12, ctxCompetitief, 'nbb-biedermeijer-blauw');
      expect(resComp.analyse.herkomst.familieId).not.toBe('vierde-kleur');
    });
  });

  describe('5. Lebensohl (na tussenbod op onze 1SA-opening)', () => {
    const zwakRuiten = maakHand([
      [Kleur.Schoppen, Rang.Zeven],
      [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Negen],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Ruiten, Rang.Zes],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Zes],
      [Kleur.Klaveren, Rang.Drie],
      [Kleur.Klaveren, Rang.Twee],
    ]); // 4 HCP, 6♦

    const zwakKlaveren = maakHand([
      [Kleur.Schoppen, Rang.Zeven],
      [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Negen],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Zes],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Heer],
      [Kleur.Klaveren, Rang.Boer],
      [Kleur.Klaveren, Rang.Acht],
      [Kleur.Klaveren, Rang.Zes],
      [Kleur.Klaveren, Rang.Vier],
      [Kleur.Klaveren, Rang.Twee],
    ]); // 4 HCP, 6♣

    const mancheMetHartenStopper = maakHand([
      [Kleur.Schoppen, Rang.Heer],
      [Kleur.Schoppen, Rang.Boer],
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Zeven],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Vrouw],
      [Kleur.Klaveren, Rang.Tien],
      [Kleur.Klaveren, Rang.Vijf],
      [Kleur.Klaveren, Rang.Twee],
    ]); // 13 HCP, 3-3-3-4, Axx ♥ stopper

    const mancheZonderHartenStopper = maakHand([
      [Kleur.Schoppen, Rang.Heer],
      [Kleur.Schoppen, Rang.Boer],
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Negen],
      [Kleur.Harten, Rang.Zeven],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Vrouw],
      [Kleur.Klaveren, Rang.Tien],
      [Kleur.Klaveren, Rang.Vijf],
      [Kleur.Klaveren, Rang.Twee],
    ]); // 13 HCP, 3-3-3-4, GEEN ♥ stopper

    const ctx1sa2h = basisContext([
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
    ]);

    it('stuurt zwakke handen via 2SA -> 3♣ om op 3-niveau te stoppen (3♦ / Pas)', () => {
      const res2sa = bepaalBieding(zwakRuiten, ctx1sa2h, 'nbb-biedermeijer-blauw');
      expect(res2sa.bod.niveau).toBe(2);
      expect(res2sa.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(res2sa.bod.alert).toBe(true);
      expect(res2sa.analyse.herkomst.regelId).toBe('lebensohl-2sa-zwak');

      const ctxOpener = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      const res3c = bepaalBieding(mancheMetHartenStopper, ctxOpener, 'nbb-biedermeijer-blauw');
      expect(res3c.bod.niveau).toBe(3);
      expect(res3c.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(res3c.bod.alert).toBe(true);
      expect(res3c.analyse.herkomst.regelId).toBe('lebensohl-opener-3c-verplicht');

      const ctxNa3c = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      const res3d = bepaalBieding(zwakRuiten, ctxNa3c, 'nbb-biedermeijer-blauw');
      expect(res3d.bod.niveau).toBe(3);
      expect(res3d.bod.kleur).toBe(BiedKleur.Ruiten);
      expect(res3d.analyse.herkomst.regelId).toBe('lebensohl-rebid-zwak-3d');

      const resPas = bepaalBieding(zwakKlaveren, ctxNa3c, 'nbb-biedermeijer-blauw');
      expect(resPas.bod.type).toBe(BodType.Pas);
      expect(resPas.analyse.herkomst.regelId).toBe('lebensohl-rebid-zwak-pas-3c');
    });

    it('onderscheidt mancheforcing handen zonder stopper (direct 3SA, fast denies) vs met stopper (2SA relais, slow shows) en filtert per systeemprofiel', () => {
      const resDirect3sa = bepaalBieding(mancheZonderHartenStopper, ctx1sa2h, 'nbb-biedermeijer-blauw');
      expect(resDirect3sa.bod.niveau).toBe(3);
      expect(resDirect3sa.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(resDirect3sa.analyse.herkomst.regelId).toBe('lebensohl-direct-3sa');

      const resMetStopper = bepaalBieding(mancheMetHartenStopper, ctx1sa2h, 'nbb-biedermeijer-blauw');
      expect(resMetStopper.bod.niveau).toBe(2);
      expect(resMetStopper.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(resMetStopper.bod.alert).toBe(true);
      expect(resMetStopper.analyse.herkomst.regelId).toBe('lebensohl-2sa-met-stopper');

      const resGroen = bepaalBieding(zwakRuiten, ctx1sa2h, 'nbb-biedermeijer-groen');
      expect(resGroen.analyse.herkomst.familieId).not.toBe('lebensohl');
    });
  });

  describe('6. Multi-Landy (verdediging tegen 1SA-opening van tegenpartij)', () => {
    const landy54Hand = maakHand([
      [Kleur.Schoppen, Rang.Heer],
      [Kleur.Schoppen, Rang.Boer],
      [Kleur.Schoppen, Rang.Tien],
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Zes],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Zeven],
      [Kleur.Klaveren, Rang.Twee],
    ]); // 10 HCP, 5♠ + 4♥

    const multi2dHand = maakHand([
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Tien],
      [Kleur.Harten, Rang.Zeven],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Schoppen, Rang.Negen],
      [Kleur.Schoppen, Rang.Drie],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Zes],
      [Kleur.Klaveren, Rang.Drie],
    ]); // 6 HCP, 6♥

    const muiderberg2hHand = maakHand([
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Zeven],
      [Kleur.Harten, Rang.Drie],
      [Kleur.Klaveren, Rang.Aas],
      [Kleur.Klaveren, Rang.Zes],
      [Kleur.Klaveren, Rang.Vier],
      [Kleur.Klaveren, Rang.Twee],
      [Kleur.Schoppen, Rang.Negen],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Ruiten, Rang.Drie],
    ]); // 10 HCP, 5♥ + 4♣

    const muiderberg2sHand = maakHand([
      [Kleur.Schoppen, Rang.Heer],
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Boer],
      [Kleur.Schoppen, Rang.Zeven],
      [Kleur.Schoppen, Rang.Drie],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Zes],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Ruiten, Rang.Twee],
      [Kleur.Harten, Rang.Negen],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Klaveren, Rang.Acht],
      [Kleur.Klaveren, Rang.Drie],
    ]); // 10 HCP, 5♠ + 4♦

    const unusual2saHand = maakHand([
      [Kleur.Klaveren, Rang.Heer],
      [Kleur.Klaveren, Rang.Vrouw],
      [Kleur.Klaveren, Rang.Tien],
      [Kleur.Klaveren, Rang.Zeven],
      [Kleur.Klaveren, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Schoppen, Rang.Negen],
      [Kleur.Harten, Rang.Zes],
      [Kleur.Harten, Rang.Vier],
    ]); // 10 HCP, 5♣ + 5♦

    const ctxNa1SA = bepaalBiedContext([
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
    ]);

    it('kiest 2♣ (5-4+ hoog), 2♦ (6-krt hoog), 2♥ (5♥+4m), 2♠ (5♠+4m) en 2SA (beide lage kleuren)', () => {
      const r2c = bepaalBieding(landy54Hand, ctxNa1SA, 'nbb-biedermeijer-blauw');
      expect(r2c.bod.niveau).toBe(2);
      expect(r2c.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(r2c.bod.alert).toBe(true);
      expect(r2c.analyse.herkomst.regelId).toBe('multi-landy-2c');

      const r2d = bepaalBieding(multi2dHand, ctxNa1SA, 'nbb-biedermeijer-blauw');
      expect(r2d.bod.niveau).toBe(2);
      expect(r2d.bod.kleur).toBe(BiedKleur.Ruiten);
      expect(r2d.bod.alert).toBe(true);
      expect(r2d.analyse.herkomst.regelId).toBe('multi-landy-2d');

      const r2h = bepaalBieding(muiderberg2hHand, ctxNa1SA, 'nbb-biedermeijer-blauw');
      expect(r2h.bod.niveau).toBe(2);
      expect(r2h.bod.kleur).toBe(BiedKleur.Harten);
      expect(r2h.bod.alert).toBe(true);
      expect(r2h.analyse.herkomst.regelId).toBe('multi-landy-2h');

      const r2s = bepaalBieding(muiderberg2sHand, ctxNa1SA, 'nbb-biedermeijer-blauw');
      expect(r2s.bod.niveau).toBe(2);
      expect(r2s.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(r2s.bod.alert).toBe(true);
      expect(r2s.analyse.herkomst.regelId).toBe('multi-landy-2s');

      const r2sa = bepaalBieding(unusual2saHand, ctxNa1SA, 'nbb-biedermeijer-blauw');
      expect(r2sa.bod.niveau).toBe(2);
      expect(r2sa.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(r2sa.bod.alert).toBe(true);
      expect(r2sa.analyse.herkomst.regelId).toBe('multi-landy-2sa');
    });

    it('filtert Multi-Landy op systeemprofiel (uit in Groen/ACOL) en vuurt niet op eigen 1SA of vlakke hand', () => {
      const rGroen = bepaalBieding(landy54Hand, ctxNa1SA, 'nbb-biedermeijer-groen');
      expect(rGroen.analyse.herkomst.familieId).not.toBe('multi-landy');

      const rAcol = bepaalBieding(landy54Hand, ctxNa1SA, 'acol-standaard');
      expect(rAcol.analyse.herkomst.familieId).not.toBe('multi-landy');

      const ctxEigen1SA = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      const rEigen = bepaalBieding(landy54Hand, ctxEigen1SA, 'nbb-biedermeijer-blauw');
      expect(rEigen.analyse.herkomst.familieId).not.toBe('multi-landy');

      const vlakkeHand = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 4-3-3-3 (geen 5-4+!)
      const rVlak = bepaalBieding(vlakkeHand, ctxNa1SA, 'nbb-biedermeijer-blauw');
      expect(rVlak.analyse.herkomst.familieId).not.toBe('multi-landy');
    });
  });

  describe('7. ConventionManagerView UI-integratie', () => {
    it('toont alle vier Fase 5 conventiefamilies met aan/uit status in ConventionManagerView', () => {
      setActiefJsonSysteem('nbb-biedermeijer-blauw');
      const html = renderToStaticMarkup(createElement(ConventionManagerView));
      expect(html).toContain('data-testid="json-familie-reverse"');
      expect(html).toContain('data-testid="json-familie-vierde-kleur"');
      expect(html).toContain('data-testid="json-familie-lebensohl"');
      expect(html).toContain('data-testid="json-familie-multi-landy"');
      expect(html).toContain('data-testid="json-familie-toggle-reverse"');
      expect(html).toContain('data-testid="json-familie-toggle-multi-landy"');
    });
  });
});
