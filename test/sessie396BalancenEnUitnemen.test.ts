import { describe, it, expect } from 'vitest';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import {
  LESBRIEF_BALANCEN_EN_UITNEMEN,
  genereerLesbriefPlatteTekst,
} from '../src/data/bidding/lesbriefBalancenEnUitnemen';
import {
  BIDDING_RULE_CATALOG,
  getBiddingRuleCatalog,
} from '../src/engine/bridge/biddingRuleCatalog';
import { bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bid } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

const maakHand = (kaarten: Array<[Kleur, Rang]>): Hand =>
  kaarten.map(([kleur, rang]): Kaart => ({ kleur, rang }));

const blauwSysteem = (): BiedSysteem => {
  const gevonden = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw');
  if (!gevonden) throw new Error('nbb-biedermeijer-blauw ontbreekt');
  return gevonden;
};

const basisContext = (
  biedverloop: Bid[],
  kwetsbaarheid: { wij: boolean; zij: boolean } = { wij: false, zij: false }
): BiedContext => ({
  biedverloop,
  isAanBod: true,
  isGedoubleerd: false,
  isRegedoubleerd: false,
  kwetsbaarheid,
  speler: 'south',
});

describe('Sessie 396 — Lesbrief & Competitieve Versterkingsronde: Balancen en Uitnemen (NBB Blauw 5 & 6)', () => {
  describe('1. Gestructureerde lesbrief & biedtheorie-catalogus (NL/EN/FR, geen **-markdown)', () => {
    it('bevat beide thema’s (Balancen & Uitnemen), kernprincipes, voorbeelden, quizvragen en Nederlandse bridgetermen zonder **', () => {
      expect(LESBRIEF_BALANCEN_EN_UITNEMEN.id).toBe('nbb-blauw-5-6-balancen-en-uitnemen');
      expect(LESBRIEF_BALANCEN_EN_UITNEMEN.titel.nl).toContain('Balancen');
      expect(LESBRIEF_BALANCEN_EN_UITNEMEN.titel.nl).toContain('Uitnemen');
      expect(LESBRIEF_BALANCEN_EN_UITNEMEN.titel.en.length).toBeGreaterThan(10);
      expect(LESBRIEF_BALANCEN_EN_UITNEMEN.titel.fr.length).toBeGreaterThan(10);

      expect(LESBRIEF_BALANCEN_EN_UITNEMEN.bronnen).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/Blauw 5/i),
          expect.stringMatching(/Blauw 6/i),
        ])
      );

      expect(LESBRIEF_BALANCEN_EN_UITNEMEN.secties.length).toBeGreaterThanOrEqual(2);
      const alleKernprincipes = LESBRIEF_BALANCEN_EN_UITNEMEN.secties.flatMap(
        (s) => s.kernprincipes
      );
      expect(alleKernprincipes.length).toBeGreaterThanOrEqual(6);

      expect(LESBRIEF_BALANCEN_EN_UITNEMEN.voorbeelden.length).toBeGreaterThanOrEqual(4);
      for (const vb of LESBRIEF_BALANCEN_EN_UITNEMEN.voorbeelden) {
        expect(vb.titel.length).toBeGreaterThan(5);
        expect(vb.biedverloop.length).toBeGreaterThan(3);
        expect(vb.aanbevolenBod.length).toBeGreaterThan(0);
        expect(vb.toelichting.length).toBeGreaterThan(20);
      }

      expect(LESBRIEF_BALANCEN_EN_UITNEMEN.quizvragen.length).toBeGreaterThanOrEqual(6);
      for (const vraag of LESBRIEF_BALANCEN_EN_UITNEMEN.quizvragen) {
        expect(vraag.vraag.length).toBeGreaterThan(10);
        expect(vraag.opties.length).toBeGreaterThanOrEqual(3);
        expect(vraag.juistAntwoordIndex).toBeGreaterThanOrEqual(0);
        expect(vraag.juistAntwoordIndex).toBeLessThan(vraag.opties.length);
        expect(vraag.uitleg.length).toBeGreaterThan(15);
      }

      const platteTekst = genereerLesbriefPlatteTekst(LESBRIEF_BALANCEN_EN_UITNEMEN);
      expect(platteTekst).not.toContain('**');
      expect(platteTekst).toContain('♠');
      expect(platteTekst).toContain('♥');
      expect(platteTekst).toContain('♦');
      expect(platteTekst).toContain('♣');
      expect(platteTekst).toMatch(/Heer/);
      expect(platteTekst).toMatch(/Vrouw/);
      expect(platteTekst).toMatch(/Boer/);
      expect(platteTekst).toMatch(/introeven/i);
      expect(platteTekst).toMatch(/snit/i);
      expect(platteTekst).toMatch(/liftprincipe/i);
      expect(platteTekst).toMatch(/sandwichpositie/i);
      expect(platteTekst).toMatch(/uitpaspositie/i);
      expect(platteTekst).toMatch(/Unusual 2SA/);
      expect(platteTekst).toMatch(/Unusual 4SA/);
    });

    it('registreert NBB Blauw 5 (Balancen) en Blauw 6 (Uitnemen) meertalig (NL/EN/FR) in BIDDING_RULE_CATALOG', () => {
      const nlIds = BIDDING_RULE_CATALOG.map((r) => r.id);
      expect(nlIds).toContain('NBB_BLAUW_5_BALANCEN');
      expect(nlIds).toContain('NBB_BLAUW_6_UITNEMEN');

      const enCatalog = getBiddingRuleCatalog(undefined, 'en');
      const frCatalog = getBiddingRuleCatalog(undefined, 'fr');

      const enBal = enCatalog.find((r) => r.id === 'NBB_BLAUW_5_BALANCEN');
      const enUit = enCatalog.find((r) => r.id === 'NBB_BLAUW_6_UITNEMEN');
      const frBal = frCatalog.find((r) => r.id === 'NBB_BLAUW_5_BALANCEN');
      const frUit = frCatalog.find((r) => r.id === 'NBB_BLAUW_6_UITNEMEN');

      expect(enBal?.name).toContain('Blue 5');
      expect(enBal?.description).toContain('2NT');
      expect(enBal?.description).not.toContain('2SA');
      expect(enUit?.name).toContain('Blue 6');
      expect(enUit?.description).toContain('4NT');

      expect(frBal?.name).toContain('Bleu 5');
      expect(frBal?.description).toContain('2SA');
      expect(frUit?.name).toContain('Bleu 6');
      expect(frUit?.description).toContain('4SA');
    });
  });

  describe('2. Sandwich- vs. uitpaspositie en misfit-voorzichtigheid (Blauw 5)', () => {
    it('past licht in sandwichpositie (1♥ – Pas – 1♠ – ?) maar balanceert actief in uitpaspositie (1♥ – Pas – 2♥ – Pas – Pas – ?)', () => {
      const sys = blauwSysteem();

      // 9 HCP met 5♠-2♥-3♦-3♣: in sandwichpositie na 1♣ – Pas – 1♥ – ? te licht met slechts 1 honneur
      const lichte5Kaart = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 9 HCP, 5♠ (1 honneur), 2♥

      const ctxSandwich = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
      ]);
      const resSandwich = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxSandwich,
        lichte5Kaart
      );
      expect(resSandwich.bod).toBe('PAS');

      // Dezelfde hand in uitpaspositie na 1♥ – Pas – 2♥ – Pas – Pas – ? balanceert actief met 2♠
      const ctxUitpas2H = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ]);
      const resUitpas = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxUitpas2H,
        lichte5Kaart
      );
      expect(resUitpas.bod).toBe('2S');
    });

    it('houdt zich aan de misfit-vuistregel ("zij geen fit, wij ook geen fit") na 1♥ – Pas – 1SA – Pas – Pas', () => {
      const sys = blauwSysteem();

      // 9 HCP, 4♠-1♥-4♦-4♣: op 1♥ – Pas – Pas wel X, maar na misfit 1♥ – Pas – 1SA – Pas – Pas passen!
      const lichteHeropener = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 9 HCP

      const ctxMisfit1SA = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ]);
      const resMisfit = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxMisfit1SA,
        lichteHeropener
      );
      expect(resMisfit.bod).toBe('PAS');

      // Met volle openingskracht (14 HCP, 4-1-4-4) mag na 1♥ – Pas – 1SA – Pas – Pas wél worden heropend met X
      const sterkeHeropener = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 14 HCP
      const resSterk = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxMisfit1SA,
        sterkeHeropener
      );
      expect(resSterk.bod).toBe('X');
    });

    it('balanceert met 1SA (11–14 HCP) in uitpaspositie na 1♦ – Pas – Pas – ?', () => {
      const sys = blauwSysteem();

      const uitbal1SAHand = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
      ]); // 13 HCP, 3-3-3-4 met ♦-stop

      const ctx1DPasPas = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ]);
      const res = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctx1DPasPas,
        uitbal1SAHand
      );
      expect(res.bod).toBe('1SA');
    });
  });

  describe('3. Heropeningsdoublet en Unusual 2SA in uitpaspositie na 2-niveau fit (Blauw 5)', () => {
    it('heropent met X na 1♥ – Pas – 2♥ – Pas – Pas – ? (kort ♥, 3+ overige kleuren) en partner antwoordt 2♠', () => {
      const sys = blauwSysteem();

      const ctx2HFit = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ]);
      const heropener2H = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 4♠-1♥-4♦-4♣
      const resX = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctx2HFit,
        heropener2H
      );
      expect(resX.bod).toBe('X');
      expect(resX.gekozenRegel?.familieId).toBe('heropenings-doublet');

      // Partner na 1♥ – Pas – 2♥ – Pas – Pas – X – Pas kiest 2♠ met 4-kaart ♠
      const ctxAntwX = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);
      const partner4S = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 6 HCP, 4♠
      const resAntw = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxAntwX,
        partner4S
      );
      expect(resAntw.bod).toBe('2S');
    });

    it('biedt Unusual 2SA (alert) na 1♠ – Pas – 2♠ – Pas – Pas – ? met 5-5 in ♣+♦ en partner kiest 3♦', () => {
      const sys = blauwSysteem();

      const ctx2SFit = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ]);
      const minors55 = maakHand([
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]); // 10 HCP, 1♠-2♥-5♦-5♣
      const res2SA = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctx2SFit,
        minors55
      );
      expect(res2SA.bod).toBe('2SA');
      expect(res2SA.gekozenRegel?.alert).toBe(true);

      // Partner kiest 3♦ na 1♠ – Pas – 2♠ – Pas – Pas – 2SA – Pas met 4♦ vs 2♣
      const ctxNa2SA = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      const partner4D = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
      ]); // 7 HCP, 4♦-2♣
      const res3D = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2SA,
        partner4D
      );
      expect(res3D.bod).toBe('3D');
    });
  });

  describe('4. Liftprincipe (Blauw 5)', () => {
    it('past nadat het uitbalanceren de tegenpartij naar 3♥ heeft geduwd (1♥ – Pas – 2♥ – Pas – Pas – 2♠ – 3♥ – Pas – Pas – ?)', () => {
      const sys = blauwSysteem();

      const ctxLift = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ]);
      const gewone5Kaart = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 5-2-3-3
      const resLift = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxLift,
        gewone5Kaart
      );
      expect(resLift.bod).toBe('PAS');
    });
  });

  describe('5. Verantwoord Uitnemen / Redbod (Blauw 6)', () => {
    it('neemt uit met 4♠ over (1♥) – 1♠ – (4♥) bij gunstige kwetsbaarheid, maar past bij ongunstige kwetsbaarheid of defensieve hand', () => {
      const sys = blauwSysteem();

      const ctx4H = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten },
      ];

      // 4-kaart ♠-steun (9+ fit), ♥-singleton, 6 HCP, 0 Azen (weinig tegenspel)
      const uitneemHand = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]); // 6 HCP, 0 Azen, 4♠, 1♥

      // Gunstige kwetsbaarheid (wij niet-kwetsbaar, zij kwetsbaar) -> 4♠ redbod
      const resGunstig = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(ctx4H, { wij: false, zij: true }),
        uitneemHand
      );
      expect(resGunstig.bod).toBe('4S');

      // Ongunstige kwetsbaarheid (wij kwetsbaar, zij niet-kwetsbaar) -> PAS
      const resOngunstig = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(ctx4H, { wij: true, zij: false }),
        uitneemHand
      );
      expect(resOngunstig.bod).toBe('PAS');

      // Defensieve hand met 2 Azen en ♥-lengte bij gunstige kwetsbaarheid -> PAS (niet uitnemen!)
      const defensieveHand = maakHand([
        [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
      ]); // 12 HCP, 2 Azen, 3♥
      const resDef = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(ctx4H, { wij: false, zij: true }),
        defensieveHand
      );
      expect(resDef.bod).toBe('PAS');
    });

    it('neemt uit met 5♣ over (1♠) – 2♣ – (4♠) bij gunstige kwetsbaarheid en past bij ongunstige kwetsbaarheid', () => {
      const sys = blauwSysteem();

      const ctx4S = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen },
      ];
      const uitneemKlaver = maakHand([
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 6 HCP, 0 Azen, 5♣, 1♠

      const resGunstig = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(ctx4S, { wij: false, zij: true }),
        uitneemKlaver
      );
      expect(resGunstig.bod).toBe('5C');

      const resOngunstig = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(ctx4S, { wij: true, zij: false }),
        uitneemKlaver
      );
      expect(resOngunstig.bod).toBe('PAS');
    });

    it('biedt Unusual 4SA (alert) als redbod met 5-5 lage kleuren over 1♠ – Pas – 4♠ bij gunstige kwetsbaarheid en partner kiest 5♣/5♦', () => {
      const sys = blauwSysteem();

      const ctx4S = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen },
      ];
      const tweekleurenMinors = maakHand([
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 9 HCP, 0 Azen, 5♦-5♣, 1♠

      // Gunstige kwetsbaarheid -> Unusual 4SA (alert)
      const res4SA = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(ctx4S, { wij: false, zij: true }),
        tweekleurenMinors
      );
      expect(res4SA.bod).toBe('4SA');
      expect(res4SA.gekozenRegel?.alert).toBe(true);

      // Ongunstige kwetsbaarheid -> PAS
      const resOngunstig = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(ctx4S, { wij: true, zij: false }),
        tweekleurenMinors
      );
      expect(resOngunstig.bod).toBe('PAS');

      // Partner kiest 5♣ na 1♠ – Pas – 4♠ – 4SA – Pas met 4♣ vs 2♦
      const ctxNa4SA = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
          { type: BodType.Pas },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
          { type: BodType.Pas },
        ],
        { wij: false, zij: true }
      );
      const partner4C = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Twee],
      ]); // 5 HCP, 4♣-2♦
      const res5C = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa4SA,
        partner4C
      );
      expect(res5C.bod).toBe('5C');
    });
  });

  describe('6. Volledige meertaligheid (B16) van alle nieuwe S396-biedregels', () => {
    it('bevat voor alle nieuwe Sessie 396-regels geldige NL-, EN- (NT) en FR- (SA) teksten', () => {
      const nieuweRegelIds = [
        'heropenings-doublet-x-2h-fit',
        'heropenings-doublet-x-2s-fit',
        'heropenings-doublet-antw-na-2h-fit-2s',
        'overcall-uitbal-1sa',
        'overcall-uitbal-2s-na-2h-fit',
        'unusual-2sa-uitbal-na-2hs-fit',
        'michaels-antw-unusual-uitbal-3c',
        'michaels-antw-unusual-uitbal-3d',
        'uitnemen-4s-na-1h-1s-4h',
        'uitnemen-5c-na-2c-4hs',
        'uitnemen-5d-na-2d-4hs',
        'unusual-4sa-uitnemen-na-4hs',
        'michaels-antw-unusual-4sa-5c',
        'michaels-antw-unusual-4sa-5d',
      ];
      const byId = new Map(ALLE_BASIS_REGELS.map((r) => [r.id, r]));
      for (const id of nieuweRegelIds) {
        const regel = byId.get(id);
        expect(regel, `Regel ${id} ontbreekt`).toBeDefined();
        expect(typeof regel!.naam).toBe('object');
        expect(typeof regel!.beschrijving).toBe('object');
        const naam = regel!.naam as { nl: string; en: string; fr: string };
        const beschr = regel!.beschrijving as { nl: string; en: string; fr: string };
        expect(naam.nl.trim().length).toBeGreaterThan(3);
        expect(naam.en.trim().length).toBeGreaterThan(3);
        expect(naam.fr.trim().length).toBeGreaterThan(3);
        expect(beschr.nl.trim().length).toBeGreaterThan(10);
        expect(beschr.en.trim().length).toBeGreaterThan(10);
        expect(beschr.fr.trim().length).toBeGreaterThan(10);
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en).not.toMatch(/\b[1-7]?SA\b/);
      }
    });
  });
});
