import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import { bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import { type BiedSysteem, type BiedSysteemProfiel } from '../src/engine/biddingSchema';
import {
  CONVENTIE_CATALOGUS_CATEGORIEEN,
  CONVENTIE_CONFLICT_MATRIX,
  bouwConventieCatalogus,
  genereerConventieCatalogusMarkdown,
  detecteerSysteemConflicten,
} from '../src/engine/systemCardHelpers';
import { haalActieveTaalOp, stelActieveTaalIn } from '../src/i18n';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function bod(niveau: number, kleur: BiedKleur): Bieding {
  return {
    type: BodType.Bod,
    niveau,
    kleur,
    ...(kleur === BiedKleur.SansAtout ? { isSansAtout: true } : {}),
  };
}

const PAS: Bieding = { type: BodType.Pas };
const DBL: Bieding = { type: BodType.Double };

function maakContext(
  biedverloop: Bieding[] = [],
  fase: BiedContext['fase'] = 'opening',
  isCompetitief = false
): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: biedverloop.some((b) => b.type === BodType.Double),
    isRegedoubleerd: false,
    ronde: fase,
    fase,
    biedverloopVolledig: biedverloop,
    isCompetitief,
    kwetsbaarheid: { wij: false, zij: false },
  };
}

describe('Opdracht 199 — Regressietests NBB Lesbrieven (Rood 2 & 3) + Nieuwe Conventie-Catalogus', () => {
  const oorspronkelijkeTaal = haalActieveTaalOp();

  afterEach(() => {
    stelActieveTaalIn(oorspronkelijkeTaal);
  });

  const blauwBasis = (): BiedSysteemProfiel =>
    JSON.parse(
      JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!)
    ) as BiedSysteemProfiel;

  const maakMultiSysteem = (multiOpties?: Record<string, string>): BiedSysteemProfiel => {
    const base = blauwBasis();
    return {
      ...base,
      id: 'nbb-rood-2-multi-2d',
      naam: 'NBB Biedermeijer Rood 2 — Multi 2♦',
      ingebouwd: false,
      isReadOnly: false,
      isStandaard: false,
      actieveFamilies: {
        ...base.actieveFamilies,
        'zwakke-twee': false,
        'zwakke-twee-5-6-ogust': false,
        muiderberg: false,
        'multi-2d': true,
      },
      familieKeuzes: {
        ...(base.familieKeuzes ?? {}),
        ...(multiOpties ? { 'multi-2d': multiOpties } : {}),
      },
    };
  };

  const maakMuiderbergSysteem = (): BiedSysteemProfiel => {
    const base = blauwBasis();
    return {
      ...base,
      id: 'nbb-rood-2-muiderberg',
      naam: 'NBB Biedermeijer Rood 2 — Muiderberg 2♥/2♠',
      ingebouwd: false,
      isReadOnly: false,
      isStandaard: false,
      actieveFamilies: {
        ...base.actieveFamilies,
        'zwakke-twee': false,
        'zwakke-twee-5-6-ogust': false,
        'multi-2d': false,
        muiderberg: true,
      },
    };
  };

  const maakVerdedigingsSysteem = (): BiedSysteemProfiel => {
    const base = blauwBasis();
    return {
      ...base,
      id: 'nbb-rood-3-verdediging',
      naam: 'NBB Biedermeijer Rood 3 — Verdediging Multi & Muiderberg',
      ingebouwd: false,
      isReadOnly: false,
      isStandaard: false,
      actieveFamilies: {
        ...base.actieveFamilies,
        'verdediging-multi-muiderberg': true,
      },
    };
  };

  describe('1. Biedermeijer Rood 2 — Quizhanden & Voorbeeldspellen (Spel 1 t/m 8)', () => {
    const openerZwakke2HMin = maakHand([
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Negen],
      [Kleur.Harten, Rang.Acht],
      [Kleur.Harten, Rang.Vijf],
      [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Zeven],
      [Kleur.Klaveren, Rang.Vier],
    ]); // 6 HCP, 6-kaart ♥ (minimum)

    const openerZwakke2HMax = maakHand([
      [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Aas],
      [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Tien],
      [Kleur.Harten, Rang.Acht],
      [Kleur.Harten, Rang.Zes],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Heer],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Negen],
      [Kleur.Klaveren, Rang.Zes],
      [Kleur.Klaveren, Rang.Drie],
    ]); // 9 HCP, 6-kaart ♥ (maximum)

    const openerZwakke2SMin = maakHand([
      [Kleur.Schoppen, Rang.Heer],
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Negen],
      [Kleur.Schoppen, Rang.Zes],
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Zeven],
      [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Acht],
      [Kleur.Klaveren, Rang.Vijf],
    ]); // 6 HCP, 6-kaart ♠ (minimum)

    const openerZwakke2SMax = maakHand([
      [Kleur.Schoppen, Rang.Aas],
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Boer],
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Vrouw],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Zeven],
      [Kleur.Klaveren, Rang.Vijf],
      [Kleur.Klaveren, Rang.Twee],
    ]); // 10 HCP, 6-kaart ♠ (maximum)

    it('Spel 1 & 2 (Rood 2): 2♦ – 2♥ pass-or-correct (openaar past met zwakke 2♥ en corrigeert naar 2♠ met zwakke 2♠)', () => {
      const sys = maakMultiSysteem();

      // Openaar opent 2♦ (Alert)
      const openH = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        maakContext([]),
        openerZwakke2HMin
      );
      expect(openH.bod).toBe('2D');
      expect(openH.gekozenRegel?.alert).toBe(true);

      // Antwoorder met zwakke hand (5 HCP) biedt 2♥ (Alert, pass-or-correct)
      const zwakkeAntwoorder = maakHand([
        [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctxNa2D = maakContext([bod(2, BiedKleur.Ruiten), PAS], 'eerste_antwoord');
      const antw2H = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2D,
        zwakkeAntwoorder
      );
      expect(antw2H.bod).toBe('2H');
      expect(antw2H.gekozenRegel?.alert).toBe(true);

      // Spel 1: Openaar met ♥ past op 2♥
      const ctxNa2D2H = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Harten), PAS],
        'herbieding'
      );
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2H,
          openerZwakke2HMin
        ).bod
      ).toBe('PAS');

      // Spel 2: Openaar met ♠ corrigeert op 2♥ naar 2♠
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2H,
          openerZwakke2SMin
        ).bod
      ).toBe('2S');
    });

    it('Spel 3 (Rood 2): 2♦ – 2♠ manche-invite tegenover ♥ (10–13 HCP met 3+ ♥), tevens om te spelen tegenover ♠', () => {
      const sys = maakMultiSysteem();
      const ctxNa2D = maakContext([bod(2, BiedKleur.Ruiten), PAS], 'eerste_antwoord');

      // Antwoorder met 11 HCP en 3-kaart ♥ maar korte ♠ biedt 2♠ (Alert)
      const inviteTegenoverHarten = maakHand([
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Vijf],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const antw2S = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2D,
        inviteTegenoverHarten
      );
      expect(antw2S.bod).toBe('2S');
      expect(antw2S.gekozenRegel?.alert).toBe(true);

      const ctxNa2D2S = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Schoppen), PAS],
        'herbieding'
      );

      // Openaar met ♠ past op 2♠
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2S,
          openerZwakke2SMax
        ).bod
      ).toBe('PAS');

      // Openaar met minimum ♥ (6–7 HCP) corrigeert naar 3♥
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2S,
          openerZwakke2HMin
        ).bod
      ).toBe('3H');

      // Openaar met maximum ♥ (8–10 HCP) accepteert de invite en springt naar 4♥
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2S,
          openerZwakke2HMax
        ).bod
      ).toBe('4H');
    });

    it('Spel 4 (Rood 2): 2♦ – 2♥ – 2SA sterke SA-variant (23–24 HCP balanced)', () => {
      const sysSterkeSA = maakMultiSysteem({
        alleenZwakkeTweeHoog: 'nee',
        inclusiefSterkeSA: 'ja',
      });

      const hand23Sa = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Twee],
      ]); // 23 HCP, 3-3-3-4

      const open2D = bepaalBiedingMetJSON(
        sysSterkeSA,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        maakContext([]),
        hand23Sa
      );
      expect(open2D.bod).toBe('2D');
      expect(open2D.gekozenRegel?.alert).toBe(true);

      // Na 2♦ – 2♥ herbiedt openaar 2SA (23–24 HCP gebalanceerd)
      const ctxNa2D2H = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Harten), PAS],
        'herbieding'
      );
      const rebid2SA = bepaalBiedingMetJSON(
        sysSterkeSA,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2D2H,
        hand23Sa
      );
      expect(rebid2SA.bod).toBe('2SA');

      // Na 2♦ – 2SA herbiedt openaar 3SA
      const ctxNa2D2SA = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.SansAtout), PAS],
        'herbieding'
      );
      expect(
        bepaalBiedingMetJSON(
          sysSterkeSA,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2SA,
          hand23Sa
        ).bod
      ).toBe('3SA');
    });

    it('Spel 5 (Rood 2): 2♦ – 2♥ – 3♣ / 3♦ semiforcing in een lage kleur (8–9 speelslagen)', () => {
      const sysSemiLaag = maakMultiSysteem({
        alleenZwakkeTweeHoog: 'nee',
        inclusiefSemiforcingLaag: 'ja',
      });

      const handSemiforcingKlaver = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Drie],
      ]); // 20 HCP, 6-kaart ♣, 8.5 speelslagen

      const open2D = bepaalBiedingMetJSON(
        sysSemiLaag,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        maakContext([]),
        handSemiforcingKlaver
      );
      expect(open2D.bod).toBe('2D');

      const ctxNa2D2H = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Harten), PAS],
        'herbieding'
      );
      const rebid3C = bepaalBiedingMetJSON(
        sysSemiLaag,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2D2H,
        handSemiforcingKlaver
      );
      expect(rebid3C.bod).toBe('3C');
    });

    it('Spel 6 (Rood 2): 2♦ – 2SA F-relay (14+ HCP) met Standaard én Omgedraaid antwoordschema (3♣/3♦/3♥/3♠)', () => {
      const sysStandaard = maakMultiSysteem({ relais2saSchema: 'standaard' });
      const sysOmgedraaid = maakMultiSysteem({ relais2saSchema: 'omgedraaid' });

      const sterkeAntwoorder17 = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Twee],
      ]);

      const ctxNa2D = maakContext([bod(2, BiedKleur.Ruiten), PAS], 'eerste_antwoord');
      const resp2SA = bepaalBiedingMetJSON(
        sysStandaard,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2D,
        sterkeAntwoorder17
      );
      expect(resp2SA.bod).toBe('2SA');
      expect(resp2SA.gekozenRegel?.alert).toBe(true);

      const ctxNa2D2SA = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.SansAtout), PAS],
        'herbieding'
      );

      // Standaard schema: 3♣ = max ♥, 3♦ = max ♠, 3♥ = min ♥, 3♠ = min ♠
      expect(
        bepaalBiedingMetJSON(
          sysStandaard,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2SA,
          openerZwakke2HMax
        ).bod
      ).toBe('3C');
      expect(
        bepaalBiedingMetJSON(
          sysStandaard,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2SA,
          openerZwakke2SMax
        ).bod
      ).toBe('3D');
      expect(
        bepaalBiedingMetJSON(
          sysStandaard,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2SA,
          openerZwakke2HMin
        ).bod
      ).toBe('3H');
      expect(
        bepaalBiedingMetJSON(
          sysStandaard,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2SA,
          openerZwakke2SMin
        ).bod
      ).toBe('3S');

      // Omgedraaid schema: 3♣ = min ♥, 3♦ = min ♠, 3♥ = max ♥, 3♠ = max ♠
      expect(
        bepaalBiedingMetJSON(
          sysOmgedraaid,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2SA,
          openerZwakke2HMin
        ).bod
      ).toBe('3C');
      expect(
        bepaalBiedingMetJSON(
          sysOmgedraaid,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2SA,
          openerZwakke2SMin
        ).bod
      ).toBe('3D');
      expect(
        bepaalBiedingMetJSON(
          sysOmgedraaid,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2SA,
          openerZwakke2HMax
        ).bod
      ).toBe('3H');
      expect(
        bepaalBiedingMetJSON(
          sysOmgedraaid,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D2SA,
          openerZwakke2SMax
        ).bod
      ).toBe('3S');
    });

    it('Spel 7 (Rood 2): 2♦ – 4♣ converteerbaar manchebod (openaar biedt 4♥/4♠) en 2♦ – 3♥/3♠ preëmptief converteerbaar', () => {
      const sysConv = maakMultiSysteem({ vierKlaverRuitenAntwoord: 'converteerbaar' });
      const ctxNa2D = maakContext([bod(2, BiedKleur.Ruiten), PAS], 'eerste_antwoord');

      // Antwoorder met 12 HCP en 4♠-4♥ biedt 4♣ (Alert: "bied je hoge kleur op 4-niveau")
      const mancheFitBeideHoog = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Tien],
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const antw4C = bepaalBiedingMetJSON(
        sysConv,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2D,
        mancheFitBeideHoog
      );
      expect(antw4C.bod).toBe('4C');
      expect(antw4C.gekozenRegel?.alert).toBe(true);

      const ctxNa2D4C = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(4, BiedKleur.Klaveren), PAS],
        'herbieding'
      );
      expect(
        bepaalBiedingMetJSON(
          sysConv,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D4C,
          openerZwakke2HMin
        ).bod
      ).toBe('4H');
      expect(
        bepaalBiedingMetJSON(
          sysConv,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2D4C,
          openerZwakke2SMin
        ).bod
      ).toBe('4S');
    });

    it('Spel 8 (Rood 2): Muiderberg 2♥ / 2♠ (5-kaart hoog + 4+ lage kleur) met 2SA vraagbod (3♣ min / 3♦ max ♦ / 3♥ max ♣) en 3♣ pass-or-correct', () => {
      const sysMuid = maakMuiderbergSysteem();

      const openerMuid2SMaxKlaver = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Zes],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Vier],
        [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 5♠ + 4♣

      const open2S = bepaalBiedingMetJSON(
        sysMuid,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        maakContext([]),
        openerMuid2SMaxKlaver
      );
      expect(open2S.bod).toBe('2S');
      expect(open2S.gekozenRegel?.alert).toBe(true);

      // Antwoorder met 17 HCP vraagt met 2SA (Alert, MF)
      const antwoorder17 = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Tien],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const ctxNa2S = maakContext([bod(2, BiedKleur.Schoppen), PAS], 'eerste_antwoord');
      const vraag2SA = bepaalBiedingMetJSON(
        sysMuid,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2S,
        antwoorder17
      );
      expect(vraag2SA.bod).toBe('2SA');
      expect(vraag2SA.gekozenRegel?.alert).toBe(true);

      // Openaar met max (8–10 HCP) en 4+ ♣ antwoordt 3♥ (Alert)
      const ctxNa2S2SA = maakContext(
        [bod(2, BiedKleur.Schoppen), PAS, bod(2, BiedKleur.SansAtout), PAS],
        'herbieding'
      );
      const rebid3H = bepaalBiedingMetJSON(
        sysMuid,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2S2SA,
        openerMuid2SMaxKlaver
      );
      expect(rebid3H.bod).toBe('3H');
      expect(rebid3H.gekozenRegel?.alert).toBe(true);

      // Antwoorder met 3-kaart ♠ zet het eindcontract in 4♠
      const ctxNa2S2SA3H = maakContext(
        [
          bod(2, BiedKleur.Schoppen),
          PAS,
          bod(2, BiedKleur.SansAtout),
          PAS,
          bod(3, BiedKleur.Harten),
          PAS,
        ],
        'herbieding'
      );
      expect(
        bepaalBiedingMetJSON(
          sysMuid,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2S2SA3H,
          antwoorder17
        ).bod
      ).toBe('4S');
    });
  });

  describe('2. Biedermeijer Rood 3 — Quizhanden & Voorbeeldspellen Verdediging (Spel 1 t/m 8)', () => {
    it('Spel 1 & 2 (Rood 3): Directe Dbl op Multi 2♦ — Variant (a) 13–15 HCP gebalanceerd (past na 2♥) vs. Variant (b) 19+ HCP (herbiedt na 2♥)', () => {
      const sys = maakVerdedigingsSysteem();
      const ctxDirect2D = maakContext([bod(2, BiedKleur.Ruiten)], 'volgbod', true);

      // Spel 1: 14 HCP 4-3-3-3 gebalanceerd -> X (Alert), daarna PAS op partners 2♥
      const hand14Bal = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const dbl14 = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDirect2D,
        hand14Bal
      );
      expect(dbl14.bod).toBe('X');
      expect(dbl14.gekozenRegel?.alert).toBe(true);

      const ctxRebidNa2H = maakContext(
        [bod(2, BiedKleur.Ruiten), DBL, PAS, bod(2, BiedKleur.Harten), PAS],
        'competitief',
        true
      );
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxRebidNa2H,
          hand14Bal
        ).bod
      ).toBe('PAS');

      // Spel 2: 20 HCP met 5-kaart ♠ -> X (Alert), daarna herbiedt 3♠ over partners 2♥
      const hand20Sterk = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Tien],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect2D,
          hand20Sterk
        ).bod
      ).toBe('X');
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxRebidNa2H,
          hand20Sterk
        ).bod
      ).toBe('3S');
    });

    it('Spel 3 (Rood 3): (2♦) – Dbl – (pas) – 2SA mancheforcing relay (12+ HCP) waarbij doubleerder vierkaarten van onderaf biedt', () => {
      const sys = maakVerdedigingsSysteem();
      const ctxPartnerNaX = maakContext(
        [bod(2, BiedKleur.Ruiten), DBL, PAS],
        'competitief',
        true
      );

      const partner13Hcp = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Vier],
      ]);

      const relay2SA = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxPartnerNaX,
        partner13Hcp
      );
      expect(relay2SA.bod).toBe('2SA');
      expect(relay2SA.gekozenRegel?.alert).toBe(true);
      expect(relay2SA.gekozenRegel?.forcingStatus).toBe('manche-forcing');

      const ctxNaRelay = maakContext(
        [bod(2, BiedKleur.Ruiten), DBL, PAS, bod(2, BiedKleur.SansAtout), PAS],
        'competitief',
        true
      );
      const doubleerder4D4S = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Vijf],
      ]); // 4♦ en 4♠, slechts 2♣ -> biedt 3♦ van onderaf
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNaRelay,
          doubleerder4D4S
        ).bod
      ).toBe('3D');
    });

    it('Spel 4 (Rood 3): Directe volgbiedingen op Multi 2♦ — 2♥/2♠ goede 5+ kaart (12–15 HCP), 2SA (16–18 HCP + 3♣ Niemeijer) en 3♣–3SA', () => {
      const sys = maakVerdedigingsSysteem();
      const ctxDirect2D = maakContext([bod(2, BiedKleur.Ruiten)], 'volgbod', true);

      // Goede 5-kaart ♥ (♥ A H 10 6 2, 13 HCP) -> 2♥
      const goede5Harten = maakHand([
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect2D,
          goede5Harten
        ).bod
      ).toBe('2H');

      // 17 HCP gebalanceerd -> 2SA, gevolgd door 3♣ Niemeijer
      const hand17Sa = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect2D,
          hand17Sa
        ).bod
      ).toBe('2SA');
    });

    it('Spel 5 (Rood 3): Vierde hand na 2♦ – pas – 2♥ – Dbl (informatiedoublet op 2♥ met korte ♥)', () => {
      const sys = maakVerdedigingsSysteem();
      const ctx4eNa2H = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Harten)],
        'competitief',
        true
      );

      const vierdeHandKortHarten = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Drie],
      ]); // 14 HCP, 4-2-3-4

      const dbl4e = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctx4eNa2H,
        vierdeHandKortHarten
      );
      expect(dbl4e.bod).toBe('X');
      expect(dbl4e.gekozenRegel?.id).toBe('vmm-multi-4e-hand-x-na-2h');
    });

    it('Spel 6 (Rood 3): Uitpas-doublet 2♦ – pas – 2♥ – pas – pas – Dbl (10–12 HCP, korte ♥) + strafpas door partner', () => {
      const sys = maakVerdedigingsSysteem();
      const ctxUitpas = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Harten), PAS, PAS],
        'competitief',
        true
      );

      const uitpas11KortH = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Vijf],
        [Kleur.Klaveren, Rang.Drie],
      ]); // 11 HCP, 4-2-3-4

      const resUitpasX = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxUitpas,
        uitpas11KortH
      );
      expect(resUitpasX.bod).toBe('X');
      expect(resUitpasX.gekozenRegel?.id).toBe('vmm-multi-uitpas-x-na-2h');

      // Partner met 5-kaart ♥ A H V 9 4 (10 HCP) zet om in straf door te passen
      const partnerStrafH = maakHand([
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vier],
      ]);
      const ctxNaUitpasX = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Harten), PAS, PAS, DBL, PAS],
        'competitief',
        true
      );
      const strafPas = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNaUitpasX,
        partnerStrafH
      );
      expect(strafPas.bod).toBe('PAS');
      expect(strafPas.gekozenRegel?.id).toBe('vmm-multi-uitpas-strafpas-2h');
    });

    it('Spel 7 & 8 (Rood 3): Verdediging tegen Muiderberg 2♥ / 2♠ — Dbl (direct & 4e hand), 2SA, 3SA, 3-niveau volgbod en Cue-bod 3♥/3♠ (Alert, MF)', () => {
      const sys = maakVerdedigingsSysteem();
      const ctxDirect2S = maakContext([bod(2, BiedKleur.Schoppen)], 'volgbod', true);
      const ctx4e2S = maakContext([bod(2, BiedKleur.Schoppen), PAS, PAS], 'volgbod', true);

      // Spel 7a: Direct informatiedoublet op 2♠ Muiderberg (14 HCP, 2♠-4♥-3♦-4♣)
      const direct14KortS = maakHand([
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect2S,
          direct14KortS
        ).bod
      ).toBe('X');

      // Spel 7b: 4e hand heropeningsdoublet vanaf ~10 HCP op 2♠ – pas – pas (11 HCP, korte ♠)
      const vierdeHand11KortS = maakHand([
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Vijf],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctx4e2S,
          vierdeHand11KortS
        ).bod
      ).toBe('X');

      // Spel 8: Cue-bod 3♠ over 2♠ Muiderberg (Alert, 17+ HCP mancheforcing zonder 4-kaart ♥ en zonder ♠-stop)
      const handCue3S = maakHand([
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const cue3S = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDirect2S,
        handCue3S
      );
      expect(cue3S.bod).toBe('3S');
      expect(cue3S.gekozenRegel?.alert).toBe(true);
      expect(cue3S.gekozenRegel?.forcingStatus).toBe('manche-forcing');
    });
  });

  describe('3. Nieuwe Conventie-Catalogus (docs/bidding/CONVENTIE_CATALOGUS.md & UI/Export-koppeling)', () => {
    it('inventariseert alle 44 conventiefamilies in de 4 categorieën inclusief sub-opties en conflictmatrix', () => {
      const catalogus = bouwConventieCatalogus('nl');

      // Alle 4 verplichte hoofdcategorieën aanwezig
      expect(CONVENTIE_CATALOGUS_CATEGORIEEN.map((c) => c.titel)).toEqual([
        'Openingen',
        'Antwoorden & Herbiedingen',
        'Competitief & Verdediging',
        'Slem',
      ]);

      // Bevat alle ingebouwde biedsystemen + voorbeeldsystemen
      expect(catalogus.biedsystemen.length).toBeGreaterThanOrEqual(5);
      expect(catalogus.biedsystemen.some((s) => s.id === 'nbb-biedermeijer-groen')).toBe(true);
      expect(catalogus.biedsystemen.some((s) => s.id === 'nbb-biedermeijer-blauw')).toBe(true);
      expect(catalogus.biedsystemen.some((s) => s.id === 'standaard-vijfkaart-hoog')).toBe(true);
      expect(catalogus.biedsystemen.some((s) => s.id === 'nbb-standaard-hoog-clubspelers')).toBe(
        true
      );
      expect(catalogus.biedsystemen.some((s) => s.id === 'acol-standaard')).toBe(true);

      // Alle 44 basis-conventiefamilies zijn exact één keer ingedeeld in de catalogus
      const alleCatalogusFamilies = catalogus.categorieen.flatMap((c) => c.families);
      expect(alleCatalogusFamilies.length).toBe(ALLE_BASIS_FAMILIES.length);
      for (const fam of ALLE_BASIS_FAMILIES) {
        const gevonden = alleCatalogusFamilies.find((item) => item.id === fam.id);
        expect(gevonden, `Familie ${fam.id} ontbreekt in catalogus`).toBeDefined();
        expect(gevonden!.regels.length).toBeGreaterThan(0);
      }

      // Controleer Multi 2♦ met alle 5 configureerbare sub-opties en conflicten
      const multiItem = alleCatalogusFamilies.find((f) => f.id === 'multi-2d')!;
      expect(multiItem.categorieTitel).toBe('Openingen');
      expect(multiItem.subOpties.map((o) => o.sleutel)).toEqual([
        'alleenZwakkeTweeHoog',
        'inclusiefSterkeSA',
        'inclusiefSemiforcingLaag',
        'relais2saSchema',
        'vierKlaverRuitenAntwoord',
      ]);
      expect(multiItem.conflicteertMet).toContain('zwakke-twee');
      expect(multiItem.conflicteertMet).toContain('muiderberg');

      // Controleer Muiderberg 2♥/2♠ en Verdediging tegen Multi & Muiderberg
      const muiderbergItem = alleCatalogusFamilies.find((f) => f.id === 'muiderberg')!;
      expect(muiderbergItem.categorieTitel).toBe('Openingen');
      expect(muiderbergItem.conflicteertMet).toContain('zwakke-twee');
      expect(muiderbergItem.conflicteertMet).toContain('multi-2d');

      const verdedigingItem = alleCatalogusFamilies.find(
        (f) => f.id === 'verdediging-multi-muiderberg'
      )!;
      expect(verdedigingItem.categorieTitel).toBe('Competitief & Verdediging');
      expect(verdedigingItem.nbbHerkomst).toContain('Biedermeijer Rood 3');
      expect(verdedigingItem.regels.some((r) => r.alert)).toBe(true);

      // Controleer dat de gedeelde CONVENTIE_CONFLICT_MATRIX en detecteerSysteemConflicten dezelfde exclusieve groepen gebruiken
      expect(CONVENTIE_CONFLICT_MATRIX.length).toBeGreaterThanOrEqual(11);
      for (const conflictGroep of CONVENTIE_CONFLICT_MATRIX) {
        expect(conflictGroep.familieIds.length).toBeGreaterThan(1);
        const testProfiel: BiedSysteem = {
          ...blauwBasis(),
          actieveFamilies: {
            ...blauwBasis().actieveFamilies,
            ...Object.fromEntries(conflictGroep.familieIds.map((fid) => [fid, true])),
          },
        };
        const gevondenConflicten = detecteerSysteemConflicten(testProfiel);
        expect(
          gevondenConflicten.some((c) => c.id === conflictGroep.conflictId),
          `Conflictgroep ${conflictGroep.exclusieveGroep} (${conflictGroep.conflictId}) wordt niet gedetecteerd door detecteerSysteemConflicten`
        ).toBe(true);
      }
    });

    it('houdt docs/bidding/CONVENTIE_CATALOGUS.md volledig synchroon met de gegenereerde catalogus', () => {
      const docPad = path.resolve(process.cwd(), 'docs/bidding/CONVENTIE_CATALOGUS.md');
      expect(fs.existsSync(docPad)).toBe(true);

      const opSchijf = fs.readFileSync(docPad, 'utf-8');
      const gegenereerd = genereerConventieCatalogusMarkdown('nl');

      expect(opSchijf.trim()).toBe(gegenereerd.trim());

      // Essentiële inhoudelijke controles op het markdown-document
      expect(opSchijf).toContain('# MyBridge Conventie-Catalogus');
      expect(opSchijf).toContain('## 1. Ingebouwde Biedsystemen');
      expect(opSchijf).toContain('## 2. Wederzijdse Uitsluitingen & Conflictmatrix');
      expect(opSchijf).toContain('### Categorie 1: Openingen');
      expect(opSchijf).toContain('### Categorie 2: Antwoorden & Herbiedingen');
      expect(opSchijf).toContain('### Categorie 3: Competitief & Verdediging');
      expect(opSchijf).toContain('### Categorie 4: Slem');
      expect(opSchijf).toContain('multi-2d');
      expect(opSchijf).toContain('muiderberg');
      expect(opSchijf).toContain('verdediging-multi-muiderberg');
      expect(opSchijf).toContain('alleenZwakkeTweeHoog');
      expect(opSchijf).toContain('relais2saSchema');
    });
  });
});
