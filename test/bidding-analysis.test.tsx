import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BodType,
  Kleur as BiedKleur,
  type Bid,
  type BiedContext,
} from '../src/types/bidding';
import { Kleur as CardsKleur, Rang, type Hand } from '../src/types/cards';
import {
  genereerBiedAnalyse,
  type BiedAnalyse,
} from '../src/engine/biddingAnalysis';
import { BiddingAnalysisModal } from '../src/ui/components/BiddingAnalysisModal';
import { BiddingHistory } from '../src/ui/components/BiddingHistory';

describe('Sessie 59 — Het Bied-Analyse Scherm (Bied-Analyse Data & Popup)', () => {
  // Test-hand: 16 HCP, gebalanceerd (4-3-3-3), geschikt voor 1SA
  const testHand1SA: Hand = [
    { kleur: CardsKleur.Schoppen, rang: Rang.Aas }, // 4
    { kleur: CardsKleur.Schoppen, rang: Rang.Heer }, // 3
    { kleur: CardsKleur.Schoppen, rang: Rang.Twee },
    { kleur: CardsKleur.Harten, rang: Rang.Heer }, // 3
    { kleur: CardsKleur.Harten, rang: Rang.Vrouw }, // 2
    { kleur: CardsKleur.Harten, rang: Rang.Drie },
    { kleur: CardsKleur.Ruiten, rang: Rang.Aas }, // 4
    { kleur: CardsKleur.Ruiten, rang: Rang.Vier },
    { kleur: CardsKleur.Ruiten, rang: Rang.Twee },
    { kleur: CardsKleur.Klaveren, rang: Rang.Boer },
    { kleur: CardsKleur.Klaveren, rang: Rang.Zes },
    { kleur: CardsKleur.Klaveren, rang: Rang.Vier },
    { kleur: CardsKleur.Klaveren, rang: Rang.Drie },
  ];

  // Test-hand: Stayman antwoordende hand (8 HCP, 4-4 in hoog)
  const testHandStayman: Hand = [
    { kleur: CardsKleur.Schoppen, rang: Rang.Heer }, // 3
    { kleur: CardsKleur.Schoppen, rang: Rang.Boer }, // 1
    { kleur: CardsKleur.Schoppen, rang: Rang.Acht },
    { kleur: CardsKleur.Schoppen, rang: Rang.Zes },
    { kleur: CardsKleur.Harten, rang: Rang.Heer }, // 3
    { kleur: CardsKleur.Harten, rang: Rang.Tien },
    { kleur: CardsKleur.Harten, rang: Rang.Zeven },
    { kleur: CardsKleur.Harten, rang: Rang.Vier },
    { kleur: CardsKleur.Ruiten, rang: Rang.Boer }, // 1
    { kleur: CardsKleur.Ruiten, rang: Rang.Twee },
    { kleur: CardsKleur.Klaveren, rang: Rang.Negen },
    { kleur: CardsKleur.Klaveren, rang: Rang.Zes },
    { kleur: CardsKleur.Klaveren, rang: Rang.Drie },
  ];

  describe('1. Bied-Analyse Data-koppeling (genereerBiedAnalyse)', () => {
    it('genereert een compleet analyse-object voor een natuurlijke 1SA opening', () => {
      const context: BiedContext = {
        biedverloop: [],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        fase: 'opening',
      };
      const bod: Bid = {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      };

      const analyse: BiedAnalyse = genereerBiedAnalyse(
        bod,
        testHand1SA,
        context,
        'Noord'
      );

      expect(analyse.speler).toBe('Noord');
      expect(analyse.hand).toHaveLength(13);
      expect(analyse.beoordeling.hcp).toBe(17);
      expect(analyse.beoordeling.controls).toBe(6);
      expect(analyse.beoordeling.zarPunten).toBeGreaterThanOrEqual(26);
      expect(analyse.beoordeling.evenwichtig).toBe(true);
      expect(analyse.herkomst.type).toBe('natuurlijk');
      expect(analyse.herkomst.beschrijving).toContain('1SA');
    });

    it('genereert een analyse-object met 3-laags herkomst voor Stayman 2♣', () => {
      const context: BiedContext = {
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        ],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        fase: 'eerste_antwoord',
        laatsteBiedingPartner: {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.SansAtout,
        },
      };
      const bod: Bid = {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
        uitleg: 'Stayman 2♣: vraagt 4-kaart hoog',
      };

      const analyse = genereerBiedAnalyse(bod, testHandStayman, context, 'Zuid');

      expect(analyse.speler).toBe('Zuid');
      expect(analyse.beoordeling.hcp).toBe(8);
      expect(analyse.alert).toBe(true);
      expect(analyse.uitleg).toContain('Stayman');
      expect(analyse.herkomst.type).toBe('conventie');
      expect(analyse.herkomst.familieNaam).toBe('1SA-Behandeling');
      expect(analyse.herkomst.regelNaam).toContain('Stayman');
    });

    it('genereert een analyse-object voor een pas wegens onvoldoende openingskracht', () => {
      const context: BiedContext = {
        biedverloop: [],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        fase: 'opening',
      };
      const bod: Bid = { type: BodType.Pas };

      const analyse = genereerBiedAnalyse(bod, testHandStayman, context, 'West');

      expect(analyse.speler).toBe('West');
      expect(analyse.herkomst.type).toBe('pas');
      expect(analyse.herkomst.beschrijving).toContain('Law 18A');
    });
  });

  describe('2. UI Component BiddingAnalysisModal', () => {
    it('rendert de modal met speler, hand, scorekaart en besluitvorming', () => {
      const context: BiedContext = {
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        ],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        fase: 'eerste_antwoord',
      };
      const bod: Bid = {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
        uitleg: 'Stayman 2♣: vraagt 4-kaart hoog',
      };
      const analyse = genereerBiedAnalyse(bod, testHandStayman, context, 'Zuid');
      const dummyOnClose = vi.fn();

      const html = renderToStaticMarkup(
        <BiddingAnalysisModal
          analyse={analyse}
          bod={bod}
          onClose={dummyOnClose}
        />
      );

      // Modal container
      expect(html).toContain('data-testid="bidding-analysis-modal"');
      // Speler en Bod
      expect(html).toContain('Zuid');
      expect(html).toContain('2♣');
      // Scorekaart velden
      expect(html).toContain('Milton Work HCP');
      expect(html).toContain('8');
      expect(html).toContain('Zar-score');
      expect(html).toContain('Controles');
      // 3-laags herkomst en alert-sectie (zonder WBF Law-tekst op de tafel)
      expect(html).toContain('1SA-Behandeling');
      expect(html).toContain('Stayman');
      expect(html).toContain('Alert &amp; Toelichting');
      // Sluitknop
      expect(html).toContain('data-testid="close-analysis-modal"');
    });
  });

  describe('3. Integratie in BiddingHistory (Aanklikbare Biedingen)', () => {
    it('biedingen in BiddingHistory hebben een interactieve trigger voor de analyse-modal', () => {
      const context: BiedContext = {
        biedverloop: [],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
      };
      const bod1SA: Bid = {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      };
      const analyse = genereerBiedAnalyse(bod1SA, testHand1SA, context, 'Noord');
      bod1SA.analyse = analyse;

      const html = renderToStaticMarkup(
        <BiddingHistory
          biedingen={[bod1SA]}
          gever="Noord"
          aanDeBeurt="Oost"
        />
      );

      // Moet een klikbare trigger hebben voor bied-analyse
      expect(html).toContain('data-testid="bod-analyse-trigger"');
      expect(html).toContain('1SA');
    });
  });
});
