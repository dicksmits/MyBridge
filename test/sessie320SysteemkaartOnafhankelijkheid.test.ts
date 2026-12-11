import { describe, it, expect } from 'vitest';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import {
  bepaalSysteemKenmerken,
  voegSysteemRegelsSamen,
} from '../src/engine/jsonBiddingEngine';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Deal, type Hand, type Kaart, type Speler } from '../src/types/cards';
import bridgeTvRaw from '../examples/bridge-tv/bridge-tv.json';
import precisionRaw from '../examples/precision/precision.json';

type BiedingMetSpeler = Bieding & { speler: Speler };

const bridgeTvSysteem = bridgeTvRaw as unknown as BiedSysteem;
const precisionSysteem = precisionRaw as unknown as BiedSysteem;

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function haalIngebouwdSysteem(id: string): BiedSysteem {
  const gevonden = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === id);
  if (!gevonden) {
    throw new Error(`Onbekend ingebouwd systeem: ${id}`);
  }
  return gevonden;
}

function simuleerVolledigeVeiling(
  deal: Deal,
  dealer: Speler,
  systeem: string | BiedSysteem
): {
  calls: BiedingMetSpeler[];
  regelIds: string[];
  contract: { niveau: number; kleur: BiedKleur; leider: Speler } | null;
} {
  const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
  const startIdx = volgorde.indexOf(dealer);
  const calls: BiedingMetSpeler[] = [];
  const regelIds: string[] = [];
  let pasStreak = 0;
  let heeftBod = false;

  for (let stap = 0; stap < 48; stap++) {
    const sp = volgorde[(startIdx + stap) % 4]!;
    const ctx = bepaalBiedContext(calls, { speler: sp, dealer });
    const res = bepaalBieding(deal[sp], ctx, systeem);
    calls.push({ ...res.bod, speler: sp });
    regelIds.push(res.analyse.herkomst.regelId ?? '');
    if (res.bod.type === BodType.Pas) {
      pasStreak++;
      if ((heeftBod && pasStreak >= 3) || (!heeftBod && pasStreak >= 4)) break;
    } else {
      heeftBod = true;
      pasStreak = 0;
    }
  }

  let laatsteBod: { niveau: number; kleur: BiedKleur; speler: Speler } | null = null;
  for (const c of calls) {
    if (c.type === BodType.Bod && c.niveau !== undefined && c.kleur !== undefined) {
      laatsteBod = { niveau: c.niveau, kleur: c.kleur, speler: c.speler };
    }
  }
  if (!laatsteBod) return { calls, regelIds, contract: null };

  const isNs = laatsteBod.speler === 'north' || laatsteBod.speler === 'south';
  const eersteInKleur = calls.find(
    (c) =>
      c.type === BodType.Bod &&
      c.kleur === laatsteBod.kleur &&
      (c.speler === 'north' || c.speler === 'south') === isNs
  );

  return {
    calls,
    regelIds,
    contract: {
      niveau: laatsteBod.niveau,
      kleur: laatsteBod.kleur,
      leider: eersteInKleur?.speler ?? laatsteBod.speler,
    },
  };
}

describe('Sessie 320 — Systeemkaart-onafhankelijkheid & cross-systeem validatie', () => {
  describe('1. Dynamische afleiding van systeemkenmerken (zonder hardcoded systeem-IDs)', () => {
    it('leidt kenmerken correct af voor ingebouwde en externe systemen', () => {
      const club = haalIngebouwdSysteem('nbb-standaard-hoog-clubspelers');
      const groen = haalIngebouwdSysteem('nbb-biedermeijer-groen');
      const acol = haalIngebouwdSysteem('acol-standaard');

      const kClub = bepaalSysteemKenmerken(
        club,
        ALLE_BASIS_FAMILIES,
        voegSysteemRegelsSamen(club, ALLE_BASIS_REGELS).alleRegels
      );
      expect(kClub).toEqual({
        hogeKleurLengte: 5,
        eenSaBereik: 'sterk',
        tweeOverEenForcing: '1-ronde-forcing',
        sterkeEenKlaver: false,
      });

      const kGroen = bepaalSysteemKenmerken(
        groen,
        ALLE_BASIS_FAMILIES,
        voegSysteemRegelsSamen(groen, ALLE_BASIS_REGELS).alleRegels
      );
      expect(kGroen).toEqual({
        hogeKleurLengte: 4,
        eenSaBereik: 'sterk',
        tweeOverEenForcing: '1-ronde-forcing',
        sterkeEenKlaver: false,
      });

      const kAcol = bepaalSysteemKenmerken(
        acol,
        ALLE_BASIS_FAMILIES,
        voegSysteemRegelsSamen(acol, ALLE_BASIS_REGELS).alleRegels
      );
      expect(kAcol).toEqual({
        hogeKleurLengte: 4,
        eenSaBereik: 'zwak',
        tweeOverEenForcing: '1-ronde-forcing',
        sterkeEenKlaver: false,
      });

      const kBtv = bepaalSysteemKenmerken(
        bridgeTvSysteem,
        ALLE_BASIS_FAMILIES,
        voegSysteemRegelsSamen(bridgeTvSysteem, ALLE_BASIS_REGELS).alleRegels
      );
      expect(kBtv).toEqual({
        hogeKleurLengte: 5,
        eenSaBereik: 'sterk',
        tweeOverEenForcing: 'manche-forcing',
        sterkeEenKlaver: false,
      });

      const kPrec = bepaalSysteemKenmerken(
        precisionSysteem,
        ALLE_BASIS_FAMILIES,
        voegSysteemRegelsSamen(precisionSysteem, ALLE_BASIS_REGELS).alleRegels
      );
      expect(kPrec).toEqual({
        hogeKleurLengte: 5,
        eenSaBereik: 'sterk',
        tweeOverEenForcing: 'manche-forcing',
        sterkeEenKlaver: true,
      });
    });

    it('leidt kenmerken volledig dynamisch af voor een onbekende externe/aangepaste systeemkaart', () => {
      const externCustom: BiedSysteem = {
        id: 'extern-custom-4k-zwak-sa-sterke-klaver',
        naam: 'Extern Custom Systeem',
        ingebouwd: false,
        actieveFamilies: {
          'opening-1-vijfkaart-hoog': false,
          'opening-1-montreal-4432': false,
          'opening-1-vierkaart-hoog': false,
          'opening-1sa-15-17': false,
          'opening-1sa-12-14': false,
          'twee-over-een-gf': false,
          'custom-openingen': true,
        },
        customFamilies: [
          {
            id: 'custom-openingen',
            naam: 'Eigen Openingen',
            standaardActief: true,
          },
        ],
        customRules: [
          {
            id: 'custom-open-1c-sterk',
            naam: 'Custom Sterke 1♣',
            familieId: 'custom-openingen',
            biedFase: 'opening',
            prioriteit: 99,
            condities: { hcp: { min: 16, max: 37 }, biedverloopPatroon: '^(PAS(-PAS)*)?$' },
            bod: '1C',
            alert: true,
            standaardActief: true,
          },
          {
            id: 'custom-open-1h-4k',
            naam: 'Custom 4-kaart 1♥',
            familieId: 'custom-openingen',
            biedFase: 'opening',
            prioriteit: 90,
            condities: {
              hcp: { min: 11, max: 15 },
              kleurLengte: { harten: { min: 4 } },
              biedverloopPatroon: '^(PAS(-PAS)*)?$',
            },
            bod: '1H',
            standaardActief: true,
          },
          {
            id: 'custom-open-1sa-zwak',
            naam: 'Custom Zwakke 1SA (12–14)',
            familieId: 'custom-openingen',
            biedFase: 'opening',
            prioriteit: 95,
            condities: {
              hcp: { min: 12, max: 14 },
              verdeling: ['4333', '4432', '5332'],
              biedverloopPatroon: '^(PAS(-PAS)*)?$',
            },
            bod: '1SA',
            standaardActief: true,
          },
        ],
      };

      const kenmerken = bepaalSysteemKenmerken(
        externCustom,
        ALLE_BASIS_FAMILIES,
        voegSysteemRegelsSamen(externCustom, ALLE_BASIS_REGELS).alleRegels
      );
      expect(kenmerken).toEqual({
        hogeKleurLengte: 4,
        eenSaBereik: 'zwak',
        tweeOverEenForcing: '1-ronde-forcing',
        sterkeEenKlaver: true,
      });
    });
  });

  describe('2. 4-kaart hoog vs. 5-kaart hoog (2-over-1 uitgestelde hoge-kleursteun)', () => {
    // Board #35 Noord: ♠862 ♥AH107 ♦A10 ♣AB43 (16 HCP, exact 3♠) na 1♠ – 2♣ – 2♦
    const noordDrieSchoppen = maakHand([
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Zes],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Tien],
      [Kleur.Harten, Rang.Zeven],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Tien],
      [Kleur.Klaveren, Rang.Aas],
      [Kleur.Klaveren, Rang.Boer],
      [Kleur.Klaveren, Rang.Vier],
      [Kleur.Klaveren, Rang.Drie],
    ]);

    const noordVierSchoppen = maakHand([
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Zes],
      [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Tien],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Tien],
      [Kleur.Klaveren, Rang.Aas],
      [Kleur.Klaveren, Rang.Boer],
      [Kleur.Klaveren, Rang.Vier],
      [Kleur.Klaveren, Rang.Drie],
    ]);

    const ctxNa1S2C2D = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      { speler: 'north', dealer: 'south' }
    );

    it('in 5-kaart hoog (NBB Standaard Hoog) steunt antwoorder met 3♠ naar 4♠ (5+3=8 fit)', () => {
      const res = bepaalBieding(noordDrieSchoppen, ctxNa1S2C2D, 'nbb-standaard-hoog-clubspelers');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('in 4-kaart hoog (Biedermeijer Groen & Acol) steunt antwoorder NIET naar 4♠ met slechts 3♠ maar kiest 3SA', () => {
      for (const sysId of ['nbb-biedermeijer-groen', 'acol-standaard']) {
        const res = bepaalBieding(noordDrieSchoppen, ctxNa1S2C2D, sysId);
        expect(res.bod.type).toBe(BodType.Bod);
        expect(res.bod.niveau).toBe(3);
        expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
      }
    });

    it('in 4-kaart hoog (Biedermeijer Groen) steunt antwoorder WEL naar 4♠ bij gegarandeerde 4-4 fit (4♠)', () => {
      const res = bepaalBieding(noordVierSchoppen, ctxNa1S2C2D, 'nbb-biedermeijer-groen');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('3. Limit-raise acceptatie gebonden aan major-raises-standaard (niet op preëmptieve 3♠)', () => {
    // Openaar 14 HCP, 5-3-3-2 (Zar 28): accepteert limit-raise 1♠ – 3♠ naar 4♠ (geen slem-cuebid),
    // maar mag op preëmptieve 3♠ (Bergen / Bridge TV) NIET verhogen
    const openaar14Hcp = maakHand([
      [Kleur.Schoppen, Rang.Aas],
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Tien],
      [Kleur.Schoppen, Rang.Zeven],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Zes],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Ruiten, Rang.Vrouw],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Klaveren, Rang.Negen],
      [Kleur.Klaveren, Rang.Vijf],
    ]);

    const ctxNa1S3S = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      { speler: 'south', dealer: 'south' }
    );

    it('NBB Standaard Hoog (major-raises-standaard: true) accepteert limit-raise 1♠–3♠ naar 4♠', () => {
      const res = bepaalBieding(openaar14Hcp, ctxNa1S3S, 'nbb-standaard-hoog-clubspelers');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(res.analyse.herkomst.regelId).toBe('rebid-opener-accept-limit-4s');
    });

    it('Bergen Raises (major-raises-standaard: false, 1♠–3♠ is preëmptief) triggert NIET rebid-opener-accept-limit-4s', () => {
      const basis = haalIngebouwdSysteem('nbb-standaard-hoog-clubspelers');
      const metBergen: BiedSysteem = {
        ...basis,
        id: 'test-bergen-raises',
        actieveFamilies: {
          ...basis.actieveFamilies,
          'major-raises-standaard': false,
          'bergen-raises': true,
        },
      };
      const res = bepaalBieding(openaar14Hcp, ctxNa1S3S, metBergen);
      expect(res.analyse.herkomst.regelId).not.toBe('rebid-opener-accept-limit-4s');
      expect(res.bod.type).toBe(BodType.Pas);
    });

    it('Bridge TV (major-raises-standaard: false) triggert NIET rebid-opener-accept-limit-4s op preëmptieve 1♠–3♠', () => {
      const res = bepaalBieding(openaar14Hcp, ctxNa1S3S, bridgeTvSysteem);
      expect(res.analyse.herkomst.regelId).not.toBe('rebid-opener-accept-limit-4s');
    });
  });

  describe('4. Zwakke 1SA (12–14, Acol) vs. Sterke 1SA (15–17) na negatief doublet', () => {
    // Openaar met 16 HCP gebalanceerd, 4♦, 3♥, ♠-stopper (H10x) opent in Acol 1♦ (te sterk voor 12–14 1SA)
    // en moet na 1♦ – (1♠) – X – Pas 1SA herbieden (15–17)!
    const openaar16HcpStopper = maakHand([
      [Kleur.Schoppen, Rang.Heer],
      [Kleur.Schoppen, Rang.Tien],
      [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Acht],
      [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Aas],
      [Kleur.Klaveren, Rang.Zeven],
      [Kleur.Klaveren, Rang.Twee],
    ]);

    const ctxOpenerNaNegX = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      { speler: 'south', dealer: 'south' }
    );

    it('in Zwakke 1SA (Acol) herbiedt openaar met 16 HCP en ♠-stopper 1SA na negatief doublet', () => {
      const res = bepaalBieding(openaar16HcpStopper, ctxOpenerNaNegX, 'acol-standaard');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(res.analyse.herkomst.regelId).toBe('negatief-doublet-rebid-1sa-stopper');
    });

    // Antwoorder met 10 HCP na 1♦ – (1♠) – X – Pas – 1SA – Pas:
    // - in Sterke 1SA (1SA-rebid = 12–14): 2SA (inviterend, 22–24 samen)
    // - in Zwakke 1SA (1SA-rebid = 15–17): 3SA (manche, 25–27 samen!)
    const antwoorder10Hcp = maakHand([
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Zes],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Zeven],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Vrouw],
      [Kleur.Ruiten, Rang.Tien],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Heer],
      [Kleur.Klaveren, Rang.Negen],
      [Kleur.Klaveren, Rang.Vijf],
      [Kleur.Klaveren, Rang.Twee],
    ]);

    const ctxRespNa1SaRebid = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      { speler: 'north', dealer: 'south' }
    );

    it('in Sterke 1SA (NBB Standaard Hoog) inviteert antwoorder met 10 HCP naar 2SA', () => {
      const res = bepaalBieding(antwoorder10Hcp, ctxRespNa1SaRebid, 'nbb-standaard-hoog-clubspelers');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('in Zwakke 1SA (Acol) biedt antwoorder met 10 HCP direct 3SA tegen 15–17 1SA-herbieding', () => {
      const res = bepaalBieding(antwoorder10Hcp, ctxRespNa1SaRebid, 'acol-standaard');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
    });
  });

  describe('5. Zwakke vs. Intermediate sprongvolgbiedingen (advancer-regels)', () => {
    // Hand met 6 HCP, 4♥ (A874), singleton ♦: preëmptief 4♥ na zwak 2♥-sprongvolgbod,
    // maar NIET via advancer-sprongsteun-4h-na-zwak-2h als zwakke-sprongvolgbiedingen UIT staat!
    const advancerZwak4Harten = maakHand([
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Negen],
      [Kleur.Harten, Rang.Zeven],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Tien],
      [Kleur.Klaveren, Rang.Acht],
      [Kleur.Klaveren, Rang.Zes],
      [Kleur.Klaveren, Rang.Drie],
      [Kleur.Klaveren, Rang.Twee],
    ]);

    const ctxNaZwak2H = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ],
      { speler: 'west', dealer: 'north' }
    );

    it('met zwakke-sprongvolgbiedingen UIT en intermediate AAN vuurt advancer-sprongsteun-4h-na-zwak-2h NIET', () => {
      const basis = haalIngebouwdSysteem('nbb-standaard-hoog-clubspelers');
      const metIntermediate: BiedSysteem = {
        ...basis,
        id: 'test-intermediate-sprong',
        actieveFamilies: {
          ...basis.actieveFamilies,
          'zwakke-sprongvolgbiedingen': false,
          'intermediate-sprongvolgbiedingen': true,
        },
      };
      const res = bepaalBieding(advancerZwak4Harten, ctxNaZwak2H, metIntermediate);
      expect(res.analyse.herkomst.regelId).not.toBe('advancer-sprongsteun-4h-na-zwak-2h');
      expect(res.analyse.herkomst.regelId).not.toBe('advancer-steun-3h-na-zwak-2h');
    });
  });

  describe('6. 2/1 Mancheforcing & Bridge TV (Board #39 geen 4SA-runaway + 2/1 GF guards)', () => {
    it('Bridge TV op Board #39 eindigt schoon in 3SA zonder 4SA-runaway of vangnetten', () => {
      const deal = parseDealFromPbn(
        'N:AJ2.QT82.A2.9732 K76.A65.Q98.KJT5 QT983.J97.643.84 54.K43.KJT75.AQ6'
      );
      const res = simuleerVolledigeVeiling(deal, 'south', bridgeTvSysteem);
      expect(res.contract?.niveau).toBe(3);
      expect(res.contract?.kleur).toBe(BiedKleur.SansAtout);
      expect(['east', 'west']).toContain(res.contract?.leider);
      expect(res.regelIds.filter((id) => id.startsWith('forcing-vangnet-'))).toEqual([]);
    });

    it('in 2/1 mancheforcing (Bridge TV) vuurt inviterende 10–11 HCP 3♠-regel (1-ronde-forcing) NIET', () => {
      const resp11Hcp3S = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const ctx = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        { speler: 'north', dealer: 'south' }
      );
      const res = bepaalBieding(resp11Hcp3S, ctx, bridgeTvSysteem);
      expect(res.analyse.herkomst.regelId).not.toBe('rebid-responder-2o1-3s-invite');
    });

    it('in 2/1 mancheforcing mag openaar met 12 HCP minimum NIET passen op 1♠–2♣–2♦–3♠', () => {
      const basis = haalIngebouwdSysteem('nbb-standaard-hoog-clubspelers');
      const met2o1Gf: BiedSysteem = {
        ...basis,
        id: 'test-2o1-gf',
        actieveFamilies: {
          ...basis.actieveFamilies,
          'twee-over-een-gf': true,
        },
      };
      const openaar12Min = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctx = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south', dealer: 'south' }
      );
      const res = bepaalBieding(openaar12Min, ctx, met2o1Gf);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('7. Klassiek Blackwood & Geen-azenvraag (Board #3 zonder forcing-vangnet)', () => {
    const dealBoard3 = parseDealFromPbn(
      'N:65.KJT.A2.AQJ986 QJT974.985.63.32 2.AQ3.KJ875.KT75 AK83.7642.QT94.4'
    );

    it('Biedermeijer Groen & Acol (klassiek-blackwood: true, rkcb: false) bieden Board #3 schoon naar 6♣ zonder vangnet', () => {
      for (const sysId of ['nbb-biedermeijer-groen', 'acol-standaard']) {
        const res = simuleerVolledigeVeiling(dealBoard3, 'south', sysId);
        expect(res.contract?.kleur).toBe(BiedKleur.Klaveren);
        expect(res.contract?.niveau).toBe(6);
        expect(res.regelIds.filter((id) => id.startsWith('forcing-vangnet-'))).toEqual([]);
      }
    });

    it('een systeem ZONDER rkcb/klassiek-blackwood/avarelli tekent na 1♦–2♣–3♣–4♣ schoon af in 5♣ zonder vangnet', () => {
      const basis = haalIngebouwdSysteem('nbb-standaard-hoog-clubspelers');
      const zonderAzenvraag: BiedSysteem = {
        ...basis,
        id: 'test-zonder-azenvraag',
        actieveFamilies: {
          ...basis.actieveFamilies,
          rkcb: false,
          'klassiek-blackwood': false,
          avarelli: false,
        },
      };
      const res = simuleerVolledigeVeiling(dealBoard3, 'south', zonderAzenvraag);
      expect(res.contract?.kleur).toBe(BiedKleur.Klaveren);
      expect(res.contract?.niveau).toBe(5);
      expect(res.regelIds.filter((id) => id.startsWith('forcing-vangnet-'))).toEqual([]);
    });
  });

  describe('8. Sterke kunstmatige 1♣ (Precision): geen natuurlijke 1♣ competitieve aannames', () => {
    // Precision 1♣ (16+ HCP) – (1♥) – 2♦ – Pas: openaar heeft 16 HCP gebalanceerd met ♥-stopper.
    // Mag NIET de natuurlijke 12–14 HCP comp-opener-2sa-na-2niveau-vrij regel vuren!
    const precOpener16Hcp = maakHand([
      [Kleur.Schoppen, Rang.Aas],
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Zes],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Tien],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Vrouw],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Aas],
      [Kleur.Klaveren, Rang.Vrouw],
      [Kleur.Klaveren, Rang.Zeven],
      [Kleur.Klaveren, Rang.Twee],
    ]);

    const ctxPrecComp = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      { speler: 'south', dealer: 'south' }
    );

    it('Precision (sterkeEenKlaver: true) vuurt NIET natuurlijke 1♣ comp-opener-*-regels', () => {
      const res = bepaalBieding(precOpener16Hcp, ctxPrecComp, precisionSysteem);
      expect(res.analyse.herkomst.regelId).not.toBe('comp-opener-2sa-na-2niveau-vrij');
      expect(res.analyse.herkomst.regelId).not.toBe('comp-opener-3sa-na-2niveau-vrij');
    });
  });

  describe('9. Validator & B16 meertaligheid voor systeemKenmerk en nieuwe regels', () => {
    it('valideerBiedSysteemData keurt ongeldige systeemKenmerk-waarden af', () => {
      const ongeldigeRegel = {
        id: 'test-ongeldig-kenmerk',
        naam: 'Test',
        familieId: 'herbiedingen',
        biedFase: 'herbieding' as const,
        prioriteit: 50,
        condities: {
          systeemKenmerk: {
            hogeKleurLengte: 6 as unknown as 4 | 5,
            eenSaBereik: 'mega' as unknown as 'zwak' | 'sterk',
          },
        },
        bod: 'PAS',
        standaardActief: true,
      };
      const val = valideerBiedSysteemData({
        regels: [ongeldigeRegel],
        families: ALLE_BASIS_FAMILIES,
      });
      expect(val.isGeldig).toBe(false);
      expect(val.fouten.some((f) => f.includes('hogeKleurLengte'))).toBe(true);
      expect(val.fouten.some((f) => f.includes('eenSaBereik'))).toBe(true);
    });

    it('nieuwe 5♣/5♦-aftekenregels in rebids.json hebben volledige NL/EN/FR teksten (B16)', () => {
      for (const id of ['rebid-opener-5c-na-2o1-4c', 'rebid-opener-5d-na-2o1-4d']) {
        const regel = ALLE_BASIS_REGELS.find((r) => r.id === id);
        expect(regel, `Regel ${id} ontbreekt`).toBeDefined();
        expect(typeof regel!.naam).toBe('object');
        const naam = regel!.naam as { nl?: string; en?: string; fr?: string };
        expect(naam.nl?.trim().length).toBeGreaterThan(0);
        expect(naam.en?.trim().length).toBeGreaterThan(0);
        expect(naam.fr?.trim().length).toBeGreaterThan(0);
        const uitleg = regel!.uitleg as { nl?: string; en?: string; fr?: string };
        expect(uitleg.nl?.trim().length).toBeGreaterThan(0);
        expect(uitleg.en?.trim().length).toBeGreaterThan(0);
        expect(uitleg.fr?.trim().length).toBeGreaterThan(0);
      }
    });
  });
});
