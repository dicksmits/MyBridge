import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import {
  bepaalBieding,
  getActiefJsonSysteem,
  setActiefJsonSysteem,
  setActiefBiedSysteem,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { BiddingAnalysisModal } from '../src/ui/components/BiddingAnalysisModal';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function basisContext(biedverloop: BiedContext['biedverloop'] = []): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
    speler: 'south',
  };
}

describe('Sessie 126 — Subproject Biedsystemen (Fase 4): Competitief bieden, herbiedingen & UI-koppeling', () => {
  afterEach(() => {
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
  });

  describe('1. Validatie uitgebreide JSON-bibliotheek', () => {
    it('valideert alle 3 ingebouwde systemen met alle Fase 4 families en regels zonder fouten', () => {
      expect(ALLE_BASIS_FAMILIES.length).toBeGreaterThanOrEqual(13);
      expect(ALLE_BASIS_REGELS.length).toBeGreaterThanOrEqual(35);

      for (const systeem of INGEBOUWDE_JSON_SYSTEMEN) {
        const res = valideerBiedSysteemData({
          systeem,
          regels: ALLE_BASIS_REGELS,
          families: ALLE_BASIS_FAMILIES,
        });
        expect(res.isGeldig).toBe(true);
        expect(res.fouten).toEqual([]);
      }
    });
  });

  describe('2. Volgbiedingen & Informatiedoublet (overcalls.json)', () => {
    it('biedt 1♠ volgbod na 1♥ opening met 10 HCP en goede 5-kaart schoppen', () => {
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Tien],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 5♠ met A, Q
      const ctx = basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }]);
      const res = bepaalBieding(hand, ctx, 'nbb-biedermeijer-groen');

      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(res.analyse.herkomst.regelId).toBe('overcall-1s');
      expect(res.analyse.herkomst.systeemId).toBe('nbb-biedermeijer-groen');
    });

    it('biedt 2♥ volgbod na 1♠ opening met 12 HCP en 2 honneurs in 5-kaart harten', () => {
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Vijf],
      ]); // 12 HCP, 5♥ met A+K
      const ctx = basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen }]);
      const res = bepaalBieding(hand, ctx, 'nbb-biedermeijer-groen');

      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
      expect(res.analyse.herkomst.regelId).toBe('overcall-2h');
    });

    it('biedt 1SA volgbod na 1♦ opening met 16 HCP evenwichtig', () => {
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Zes],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Drie],
      ]); // 16 HCP, 4333
      const ctx = basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten }]);
      const res = bepaalBieding(hand, ctx, 'nbb-biedermeijer-groen');

      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(res.analyse.herkomst.regelId).toBe('overcall-1sa');
    });

    it('geeft informatiedoublet (X) na 1♥ opening met 13 HCP en 4-1-4-4 verdeling', () => {
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vijf],
      ]); // 13 HCP, 4♠-1♥-4♦-4♣
      const ctx = basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }]);
      const res = bepaalBieding(hand, ctx, 'nbb-biedermeijer-groen');

      expect(res.bod.type).toBe(BodType.Double);
      expect(res.analyse.herkomst.regelId).toBe('takeout-double-na-1h');
    });
  });

  describe('3. Herbiedingen Openaar & Antwoorder (rebids.json)', () => {
    it('openaar geeft enkelvoudige verhoging 2♥ (13 HCP) en sprongverhoging 3♥ (17 HCP)', () => {
      const verloop = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ];
      const ctx = basisContext(verloop);

      const minHand = maakHand([
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Zes],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Vijf],
        [Kleur.Klaveren, Rang.Drie],
      ]); // 13 HCP, 4♥
      const resMin = bepaalBieding(minHand, ctx, 'nbb-biedermeijer-groen');
      expect(resMin.bod.niveau).toBe(2);
      expect(resMin.bod.kleur).toBe(BiedKleur.Harten);
      expect(resMin.analyse.herkomst.regelId).toBe('rebid-opener-steun-2h');

      const sterkHand = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Zes],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Vijf],
        [Kleur.Klaveren, Rang.Drie],
      ]); // 17 HCP, 4♥
      const resSterk = bepaalBieding(sterkHand, ctx, 'nbb-biedermeijer-groen');
      expect(resSterk.bod.niveau).toBe(3);
      expect(resSterk.bod.kleur).toBe(BiedKleur.Harten);
      expect(resSterk.analyse.herkomst.regelId).toBe('rebid-opener-sprongsteun-3h');
    });

    it('openaar herbiedt eigen 6+ kaart harten na 1♥ - 1♠', () => {
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Zes],
      ]); // 13 HCP, 6♥
      const ctx = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);
      const res = bepaalBieding(hand, ctx, 'nbb-biedermeijer-groen');
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
      expect(res.analyse.herkomst.regelId).toBe('rebid-opener-eigen-2h');
    });

    it('openaar herbiedt 1SA systeemafhankelijk (12-14 in Groen vs 15-17 in ACOL)', () => {
      const ctx = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const hand13Balanced = maakHand([
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien],
      ]); // 13 HCP, 2-3-3-5
      const resGroen = bepaalBieding(hand13Balanced, ctx, 'nbb-biedermeijer-groen');
      expect(resGroen.bod.niveau).toBe(1);
      expect(resGroen.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(resGroen.analyse.herkomst.regelId).toBe('rebid-opener-1sa-12-14');

      const hand16Balanced = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien],
      ]); // 16 HCP, 2-3-3-5
      const resAcol = bepaalBieding(hand16Balanced, ctx, 'acol-standaard');
      expect(resAcol.bod.niveau).toBe(1);
      expect(resAcol.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(resAcol.analyse.herkomst.regelId).toBe('rebid-opener-1sa-15-17');
    });

    it('antwoorder herbiedt voorkeur 2♥ na 1♥ - 1♠ - 2♦ en sprongsteun 3♥ na 1♣ - 1♥ - 2♥', () => {
      const voorkeurHand = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Twee],
      ]); // 7 HCP, 3♥
      const ctxVoorkeur = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      const resVoorkeur = bepaalBieding(voorkeurHand, ctxVoorkeur, 'nbb-biedermeijer-groen');
      expect(resVoorkeur.bod.niveau).toBe(2);
      expect(resVoorkeur.bod.kleur).toBe(BiedKleur.Harten);
      expect(resVoorkeur.analyse.herkomst.regelId).toBe('rebid-responder-voorkeur-2h');

      const inviteHand = maakHand([
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Drie],
      ]); // 11 HCP, 4♥
      const ctxInvite = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      const resInvite = bepaalBieding(inviteHand, ctxInvite, 'nbb-biedermeijer-groen');
      expect(resInvite.bod.niveau).toBe(3);
      expect(resInvite.bod.kleur).toBe(BiedKleur.Harten);
      expect(resInvite.analyse.herkomst.regelId).toBe('rebid-responder-sprongsteun-3h');
    });
  });

  describe('4. Zwakke twee-openingen en 3-niveau speropeningen (preempts-and-slam.json)', () => {
    it('opent zwakke 2♠ (6-kaart, 8 HCP) ook in 2e hand na PAS', () => {
      const weakTwoHand = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Tien],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Drie],
      ]); // 8 HCP, 6♠
      const res = bepaalBieding(
        weakTwoHand,
        basisContext([{ type: BodType.Pas }]),
        'nbb-biedermeijer-groen'
      );
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(res.analyse.herkomst.regelId).toBe('opening-zwakke-2s');
    });

    it('opent 3♥ speropening (7-kaart, 7 HCP) boven zwakke twee', () => {
      const preemptHand = maakHand([
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zes],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Drie],
      ]); // 7 HCP, 7♥
      const res = bepaalBieding(preemptHand, basisContext(), 'nbb-biedermeijer-groen');
      expect(res.bod.niveau).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
      expect(res.analyse.herkomst.regelId).toBe('preempt-3h-harten');
    });
  });

  describe('5. Actieve systeemkoppeling & UI zichtbaarheid (ConventionManagerView, BiddingBox, BiddingAnalysisModal)', () => {
    it('toont actief JSON-profiel, validatiestatus en Fase 4 families in ConventionManagerView', () => {
      setActiefJsonSysteem('nbb-biedermeijer-blauw');
      expect(getActiefJsonSysteem().id).toBe('nbb-biedermeijer-blauw');

      const html = renderToStaticMarkup(<ConventionManagerView />);
      expect(html).toContain('data-testid="json-bibliotheek-sectie"');
      expect(html).toContain('data-testid="json-validatie-badge"');
      expect(html).toContain('NBB Biedermeijer Blauw');
      expect(html).toContain('data-testid="json-familie-volgbieden"');
      expect(html).toContain('data-testid="json-familie-herbiedingen"');
    });

    it('toont actief systeem en laatste JSON-biedregel in BiddingBox en BiddingAnalysisModal', () => {
      setActiefJsonSysteem('nbb-biedermeijer-groen');
      const hand1sa = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Schoppen, Rang.Tien],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Tien],
      ]);
      const { bod, analyse } = bepaalBieding(hand1sa, basisContext(), 'nbb-biedermeijer-groen');

      const boxHtml = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={[bod]}
          aanDeBeurt="Oost"
          onDoeBod={() => {}}
        />
      );
      // Conform Sessie 259 Deel B.2: geen systeem-badge in de Biedbox zelf (hoort in Voorkeuren/menu en Analyse-modal)
      expect(boxHtml).not.toContain('data-testid="actief-biedsysteem-badge"');
      // Conform Opdracht 188: geen regel-ID badge of uitlegtekst op de Biedbox bij een niet-gealerteerd bod
      expect(boxHtml).not.toContain('data-testid="laatste-bod-regel-badge"');
      expect(boxHtml).not.toContain('opening-1sa-15-17');

      const modalHtml = renderToStaticMarkup(
        <BiddingAnalysisModal
          analyse={analyse}
          bod={bod}
          onClose={() => {}}
        />
      );
      expect(modalHtml).toContain('data-testid="analyse-regel-id"');
      expect(modalHtml).toContain('opening-1sa-15-17');
      expect(modalHtml).toContain('data-testid="analyse-systeem-naam"');
      expect(modalHtml).toContain('NBB Biedermeijer Groen');
    });
  });
});
