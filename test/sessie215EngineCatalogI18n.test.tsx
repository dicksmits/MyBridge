import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import {
  BIDDING_RULE_CATALOG,
  getBiddingRuleCatalog,
  getImplementedRules,
  getPlannedRules,
  resolveBiddingRuleAndFamilyInfo,
} from '../src/engine/bridge/biddingRuleCatalog';
import {
  CARD_PLAY_RULE_CATALOG,
  getCardPlayRuleCatalog,
  getCardPlayRuleById,
  getImplementedCardPlayRules,
  getPlannedCardPlayRules,
} from '../src/engine/play/cardPlayRuleCatalog';
import {
  evalueerClaim,
  formatClaimToelichting,
  type ClaimVerzoek,
} from '../src/engine/bridge/claimEngine';
import { genereerBiedAnalyse } from '../src/engine/biddingAnalysis';
import { BiddingInspector } from '../src/ui/components/BiddingInspector';
import { CardPlayInspector } from '../src/ui/components/CardPlayInspector';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
import type { CardPlayTrace } from '../src/types/cardPlayTracing';
import { BodType, Kleur as BiedKleur, type Bid, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Deal, type Hand } from '../src/types/cards';

const DUTCH_LEAK_WORDS_REGEX =
  /\b(lesbrief|tegenpartij|kleuren|punten|slagen|goedkoopste|voorgespeelde|bijspelen|signaleerconventies|tegenspel|uitkomsten|uitkomst|gepland|afgewezen|goedgekeurd|onvoldoende|concessie|resterende|verdediging|kaartje|antwoorder|openaar)\b/i;

const SHARED_ENGLISH_CONVENTION_NAMES = new Set([
  'CONV_RKCB_1430',
  'CONV_SUPPORT_DOUBLE',
  'CONV_MICHAELS_CUEBID',
  'CONV_BERGEN_RAISES',
]);

describe('Sessie 215 — Engine-regelcatalogi & Claim-uitleg meertalig (NL / EN / FR)', () => {
  describe('1. BiddingRuleCatalog meertaligheid (NL canoniek behouden, EN & FR volledig)', () => {
    it('behoudt canonieke Nederlandse catalogus bij standaardaanroep of taal="nl"', () => {
      const defaultCatalog = getBiddingRuleCatalog();
      const nlCatalog = getBiddingRuleCatalog(undefined, 'nl');

      expect(defaultCatalog).toEqual(BIDDING_RULE_CATALOG);
      expect(nlCatalog).toEqual(BIDDING_RULE_CATALOG);
      expect(nlCatalog.find((r) => r.id === 'EVAL_HCP')?.description).toContain(
        'Aas = 4, Heer = 3, Vrouw = 2, Boer = 1'
      );
    });

    it('vertaalt alle 24 biedregelcatalogus-items volledig naar idiomatisch Engels (NT, Ace/King/Queen/Jack)', () => {
      const enCatalog = getBiddingRuleCatalog(undefined, 'en');
      expect(enCatalog).toHaveLength(BIDDING_RULE_CATALOG.length);

      const evalHcp = enCatalog.find((r) => r.id === 'EVAL_HCP');
      expect(evalHcp?.categoryLabel).toBe('Evaluation Methods');
      expect(evalHcp?.description).toContain('Ace = 4');
      expect(evalHcp?.description).toContain('King = 3');
      expect(evalHcp?.description).toContain('Queen = 2');
      expect(evalHcp?.description).toContain('Jack = 1');

      const opening = enCatalog.find((r) => r.id === 'NBB_GROEN_1_OPENING');
      expect(opening?.name).toContain('1NT');
      expect(opening?.description).toContain('NT');
      expect(opening?.description).not.toContain('SA');

      for (const item of enCatalog) {
        const nlItem = BIDDING_RULE_CATALOG.find((r) => r.id === item.id)!;
        if (!SHARED_ENGLISH_CONVENTION_NAMES.has(item.id)) {
          expect(item.name).not.toBe(nlItem.name);
        }
        expect(item.description).not.toBe(nlItem.description);
        expect(item.categoryLabel).not.toBe(nlItem.categoryLabel);
        expect(item.name).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
        expect(item.description).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
      }

      expect(getImplementedRules(undefined, 'en').length).toBeGreaterThan(0);
      expect(getPlannedRules(undefined, 'en').length).toBeGreaterThan(0);
    });

    it('vertaalt alle 24 biedregelcatalogus-items volledig naar idiomatisch Frans (SA, As/Roi/Dame/Valet)', () => {
      const frCatalog = getBiddingRuleCatalog(undefined, 'fr');
      expect(frCatalog).toHaveLength(BIDDING_RULE_CATALOG.length);

      const evalHcp = frCatalog.find((r) => r.id === 'EVAL_HCP');
      expect(evalHcp?.categoryLabel).toContain('valuation');
      expect(evalHcp?.description).toContain('As = 4');
      expect(evalHcp?.description).toContain('Roi = 3');
      expect(evalHcp?.description).toContain('Dame = 2');
      expect(evalHcp?.description).toContain('Valet = 1');

      const opening = frCatalog.find((r) => r.id === 'NBB_GROEN_1_OPENING');
      expect(opening?.name).toContain('1SA');
      expect(opening?.description).toContain('SA');

      for (const item of frCatalog) {
        const nlItem = BIDDING_RULE_CATALOG.find((r) => r.id === item.id)!;
        expect(item.name).not.toBe(nlItem.name);
        expect(item.description).not.toBe(nlItem.description);
        expect(item.categoryLabel).not.toBe(nlItem.categoryLabel);
        expect(item.name).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
        expect(item.description).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
      }

      expect(getImplementedRules(undefined, 'fr').length).toBeGreaterThan(0);
      expect(getPlannedRules(undefined, 'fr').length).toBeGreaterThan(0);
    });

    it('resolveBiddingRuleAndFamilyInfo geeft gelokaliseerde regel- en familienaam terug in EN en FR', () => {
      const enInfo = resolveBiddingRuleAndFamilyInfo('NBB_GROEN_4_VOLG_NT', undefined, 'en');
      const frInfo = resolveBiddingRuleAndFamilyInfo('NBB_GROEN_4_VOLG_NT', undefined, 'fr');

      expect(enInfo?.ruleName).toContain('1NT');
      expect(enInfo?.description).toContain('1NT');
      expect(enInfo?.description).not.toMatch(DUTCH_LEAK_WORDS_REGEX);

      expect(frInfo?.ruleName).toContain('1SA');
      expect(frInfo?.description).toContain('1SA');
      expect(frInfo?.description).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
    });
  });

  describe('2. CardPlayRuleCatalog meertaligheid (NL canoniek behouden, EN & FR volledig)', () => {
    it('behoudt canonieke Nederlandse afspelcatalogus bij standaardaanroep of taal="nl"', () => {
      expect(getCardPlayRuleCatalog()).toEqual(CARD_PLAY_RULE_CATALOG);
      expect(getCardPlayRuleCatalog('nl')).toEqual(CARD_PLAY_RULE_CATALOG);
      expect(getCardPlayRuleById('DEC_FINESSE', 'nl')?.name).toContain('Snijden');
    });

    it('vertaalt alle 31 afspelcatalogus-items volledig naar idiomatisch Engels', () => {
      const enCatalog = getCardPlayRuleCatalog('en');
      expect(enCatalog).toHaveLength(CARD_PLAY_RULE_CATALOG.length);

      const finesse = getCardPlayRuleById('DEC_FINESSE', 'en');
      expect(finesse?.categoryLabel).toBe('Declarer & Dummy');
      expect(finesse?.name.toLowerCase()).toContain('finesse');
      expect(finesse?.description).toMatch(/A-Q|K-J/);

      const ruff = getCardPlayRuleById('DEC_RUFF_IN_SHORT_HAND', 'en');
      expect(ruff?.name.toLowerCase()).toContain('ruff');

      const seq = getCardPlayRuleById('LEAD_TOP_OF_SEQUENCE', 'en');
      expect(seq?.categoryLabel).toBe('Opening Leads');
      expect(seq?.description).toMatch(/K-Q-J|Q-J-10/);

      for (const item of enCatalog) {
        const nlItem = CARD_PLAY_RULE_CATALOG.find((r) => r.id === item.id)!;
        expect(item.name).not.toBe(nlItem.name);
        expect(item.description).not.toBe(nlItem.description);
        expect(item.categoryLabel).not.toBe(nlItem.categoryLabel);
        expect(item.name).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
        expect(item.description).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
      }

      expect(getImplementedCardPlayRules('en')).toHaveLength(
        getImplementedCardPlayRules('nl').length
      );
      expect(getPlannedCardPlayRules('en')).toHaveLength(
        getPlannedCardPlayRules('nl').length
      );
    });

    it('vertaalt alle 31 afspelcatalogus-items volledig naar idiomatisch Frans', () => {
      const frCatalog = getCardPlayRuleCatalog('fr');
      expect(frCatalog).toHaveLength(CARD_PLAY_RULE_CATALOG.length);

      const finesse = getCardPlayRuleById('DEC_FINESSE', 'fr');
      expect(finesse?.categoryLabel).toBe('Déclarant & Mort');
      expect(finesse?.name.toLowerCase()).toContain('impasse');
      expect(finesse?.description).toMatch(/A-D|R-V/);

      const ruff = getCardPlayRuleById('DEC_RUFF_IN_SHORT_HAND', 'fr');
      expect(ruff?.name.toLowerCase()).toContain('coup');

      const seq = getCardPlayRuleById('LEAD_TOP_OF_SEQUENCE', 'fr');
      expect(seq?.categoryLabel).toBe('Entames');
      expect(seq?.description).toMatch(/R-D-V|D-V-10/);

      for (const item of frCatalog) {
        const nlItem = CARD_PLAY_RULE_CATALOG.find((r) => r.id === item.id)!;
        expect(item.name).not.toBe(nlItem.name);
        expect(item.description).not.toBe(nlItem.description);
        expect(item.categoryLabel).not.toBe(nlItem.categoryLabel);
        expect(item.name).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
        expect(item.description).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
      }
    });
  });

  describe('3. ClaimEngine meertalige adjudicatie-uitleg (Law 68A, 69, 70)', () => {
    const waterdichteDeal: Deal = {
      north: [
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        { kleur: Kleur.Schoppen, rang: Rang.Heer },
      ],
      south: [
        { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
        { kleur: Kleur.Schoppen, rang: Rang.Boer },
      ],
      east: [
        { kleur: Kleur.Schoppen, rang: Rang.Acht },
        { kleur: Kleur.Schoppen, rang: Rang.Zeven },
      ],
      west: [
        { kleur: Kleur.Schoppen, rang: Rang.Vijf },
        { kleur: Kleur.Schoppen, rang: Rang.Vier },
      ],
    };

    const twijfelDeal: Deal = {
      north: [
        { kleur: Kleur.Schoppen, rang: Rang.Heer },
        { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
      ],
      south: [
        { kleur: Kleur.Schoppen, rang: Rang.Boer },
        { kleur: Kleur.Schoppen, rang: Rang.Tien },
      ],
      east: [
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        { kleur: Kleur.Schoppen, rang: Rang.Negen },
      ],
      west: [
        { kleur: Kleur.Schoppen, rang: Rang.Acht },
        { kleur: Kleur.Schoppen, rang: Rang.Zeven },
      ],
    };

    it('genereert Engelse en Franse uitleg voor goedgekeurde claims, concessies en afgewezen claims', () => {
      const basisWaterdicht: ClaimVerzoek = {
        claimendeSpeler: 'north',
        geclaimdeSlagen: 2,
        reedsBehaaldeSlagen: { ns: 8, ew: 3 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: waterdichteDeal,
      };

      const resEn = evalueerClaim({ ...basisWaterdicht, taal: 'en' });
      expect(resEn.toelichting).toContain('Claim approved (Law 68A/70)');
      expect(resEn.toelichting).toContain('NS');
      expect(resEn.toelichting).not.toMatch(DUTCH_LEAK_WORDS_REGEX);

      const resFr = evalueerClaim({ ...basisWaterdicht, taal: 'fr' });
      expect(resFr.toelichting).toContain('Tablée acceptée (Law 68A/70)');
      expect(resFr.toelichting).not.toMatch(DUTCH_LEAK_WORDS_REGEX);

      const concessieEn = evalueerClaim({
        ...basisWaterdicht,
        claimendeSpeler: 'east',
        geclaimdeSlagen: 0,
        taal: 'en',
      });
      expect(concessieEn.toelichting).toContain('Concession accepted (Law 69)');
      expect(concessieEn.toelichting).toContain('East');

      const concessieFr = evalueerClaim({
        ...basisWaterdicht,
        claimendeSpeler: 'west',
        geclaimdeSlagen: 0,
        taal: 'fr',
      });
      expect(concessieFr.toelichting).toContain('Concession acceptée (Law 69)');
      expect(concessieFr.toelichting).toContain('Ouest');

      const afgewezenEn = evalueerClaim({
        claimendeSpeler: 'north',
        geclaimdeSlagen: 2,
        reedsBehaaldeSlagen: { ns: 6, ew: 5 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: twijfelDeal,
        taal: 'en',
      });
      expect(afgewezenEn.toelichting).toContain('Claim rejected (Law 70)');
      expect(afgewezenEn.toelichting).not.toMatch(DUTCH_LEAK_WORDS_REGEX);

      const afgewezenFr = evalueerClaim({
        claimendeSpeler: 'north',
        geclaimdeSlagen: 2,
        reedsBehaaldeSlagen: { ns: 6, ew: 5 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: twijfelDeal,
        taal: 'fr',
      });
      expect(afgewezenFr.toelichting).toContain('Tablée refusée (Law 70)');
      expect(afgewezenFr.toelichting).not.toMatch(DUTCH_LEAK_WORDS_REGEX);

      // Reactive UI helper formatClaimToelichting werkt ook op opgeslagen resultaat
      const reactiefFr = formatClaimToelichting(afgewezenEn, 2, 'fr');
      expect(reactiefFr).toContain('Tablée refusée (Law 70)');
    });
  });

  describe('4. Biedanalyse & Inspector UI in EN en FR zonder NL-regressie', () => {
    const sampleHand: Hand = [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Schoppen, rang: Rang.Twee },
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Harten, rang: Rang.Drie },
      { kleur: Kleur.Ruiten, rang: Rang.Aas },
      { kleur: Kleur.Ruiten, rang: Rang.Vier },
      { kleur: Kleur.Ruiten, rang: Rang.Twee },
      { kleur: Kleur.Klaveren, rang: Rang.Boer },
      { kleur: Kleur.Klaveren, rang: Rang.Zes },
      { kleur: Kleur.Klaveren, rang: Rang.Vier },
      { kleur: Kleur.Klaveren, rang: Rang.Drie },
    ];

    it('genereerBiedAnalyse levert EN en FR herkomstteksten wanneer taal wordt meegegeven', () => {
      const ctx: BiedContext = {
        biedverloop: [],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        fase: 'opening',
      };
      const bod: Bid = { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout };

      const analyseEn = genereerBiedAnalyse(bod, sampleHand, ctx, 'Noord', undefined, 'en');
      expect(analyseEn.herkomst.beschrijving).toContain('1NT');
      expect(analyseEn.herkomst.beschrijving).not.toMatch(DUTCH_LEAK_WORDS_REGEX);

      const analyseFr = genereerBiedAnalyse(bod, sampleHand, ctx, 'Noord', undefined, 'fr');
      expect(analyseFr.herkomst.beschrijving).toContain('1SA');
      expect(analyseFr.herkomst.beschrijving).not.toMatch(DUTCH_LEAK_WORDS_REGEX);
    });

    it('BiddingInspector en CardPlayInspector renderen vertaalde catalogi in EN en FR', () => {
      const trace: BiddingTrace = {
        seat: 'East',
        auctionHistory: ['1♥'],
        handEvaluation: {
          hcp: 14,
          zarPoints: 29,
          distribution: [4, 1, 4, 4],
          longestSuitLength: 4,
          playTricks: 5,
          hasStopperInOpponentSuit: false,
        },
        consideredRules: [
          {
            ruleId: 'NBB_GROEN_4_INFODOUBLET',
            ruleName: 'NBB Biedermeijer Groen 4 — Informatiedoublet',
            category: 'NBB_LESSON',
            matched: true,
          },
        ],
        selectedBid: {
          bid: '1SA',
          triggeringRuleId: 'NBB_GROEN_4_VOLG_NT',
          humanExplanation:
            '1SA-volgbod: 15 HCP, evenwichtige verdeling mét een dekking in de vijandelijke kleur.',
        },
        rejectedAlternativeBids: [],
      };

      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <BiddingInspector
            trace={trace}
            bod={{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'east' }}
            initialTab="catalog"
            isOpen={true}
            onClose={() => {}}
            mode="trainer"
          />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Evaluation Methods');
      expect(htmlEn).toContain('Standard Conventions');
      expect(htmlEn).toContain('Ace = 4, King = 3, Queen = 2, Jack = 1');

      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <BiddingInspector
            trace={trace}
            bod={{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'east' }}
            initialTab="catalog"
            isOpen={true}
            onClose={() => {}}
            mode="trainer"
          />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Conventions standard');
      expect(htmlFr).toContain('As = 4, Roi = 3, Dame = 2, Valet = 1');

      const cpTrace: CardPlayTrace = {
        id: 'T1-P1-W',
        chosenCard: '♦9',
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEC_FINESSE',
        signalMeaning: 'NONE',
        context: {
          trickNumber: 1,
          playIndexInTrick: 1,
          seat: 'W',
          role: 'DECLARER',
          dutchRole: 'leider',
          contract: '3SA',
          trumpSuit: null,
          ledSuit: null,
          activeSignalSystem: 'STANDARD_HIGH_LOW',
        },
        candidates: [
          {
            card: '♦9',
            score: 100,
            ruleId: 'DEC_FINESSE',
            reason: 'Snijden op ontbrekende honneur',
          },
        ],
        trainerExplanation: 'West snijdt met ♦9 richting A-V.',
        developerSummary: 'Layer 2 RULE_BASED: DEC_FINESSE (♦9).',
      };

      const cpEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <CardPlayInspector
            traces={[cpTrace]}
            activeTrickNumber={1}
            activeTraceId="T1-P1-W"
            initialTab="explanation"
            isOpen={true}
            onClose={() => {}}
            mode="trainer"
          />
        </I18nProvider>
      );
      expect(cpEn).toContain('Declarer: Finesse');
      expect(cpEn).toContain('A-Q or K-J tenace');
      expect(cpEn).not.toContain('West snijdt met');

      const cpFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <CardPlayInspector
            traces={[cpTrace]}
            activeTrickNumber={1}
            activeTraceId="T1-P1-W"
            initialTab="explanation"
            isOpen={true}
            onClose={() => {}}
            mode="trainer"
          />
        </I18nProvider>
      );
      expect(cpFr).toContain('Déclarant : Impasse');
      expect(cpFr).toContain('A-D ou R-V');
      expect(cpFr).not.toContain('West snijdt met');
    });
  });
});
