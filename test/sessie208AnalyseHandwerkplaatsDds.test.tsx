import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { DoubleDummyResultaat } from '../src/types/double-dummy';
import type { CompletedGame } from '../src/types/gameHistory';
import { bepaalOptimaalContract } from '../src/engine/ddsOptimalContract';
import { berekenParScoreVanMatrix } from '../src/engine/double-dummy';
import { stelActieveTaalIn } from '../src/i18n';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import { setReplayCursor, resetAnalyse } from '../src/store/analyseStore';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import { BoardTable } from '../src/ui/BoardTable';
import { HandComposer } from '../src/ui/components/HandComposer';
import { HandHistoryView } from '../src/ui/components/HandHistoryView';
import { HandView } from '../src/ui/HandView';
import { createHandHistoryRecordFromCompletedGame } from '../src/utils/handHistory';

function k(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakVolledigeDeal(): Deal {
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  return {
    north: rangen.map((r) => k(Kleur.Schoppen, r)),
    east: rangen.map((r) => k(Kleur.Harten, r)),
    south: rangen.map((r) => k(Kleur.Ruiten, r)),
    west: rangen.map((r) => k(Kleur.Klaveren, r)),
  };
}

function maakCompletedGame(): CompletedGame {
  const deal = maakVolledigeDeal();
  return {
    id: 'sessie208-game-1',
    timestamp: new Date('2026-11-21T10:00:00Z').getTime(),
    boardNumber: 5,
    contract: {
      bod: { bieder: 'south', niveau: 3, kleur: 'notrump' },
      level: 3,
      suit: 'notrump',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '3SA door Zuid',
    leider: 'Zuid',
    tricksMade: 9,
    score: 400,
    vulnerability: 'NS',
    isRondgepast: false,
    deal,
    biedverloop: [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    slagen: [
      {
        slagNummer: 1,
        leadKleur: Kleur.Harten,
        troefKleur: null,
        uitkomst: 'West',
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'West', kaart: k(Kleur.Harten, Rang.Vrouw) },
          { speler: 'Noord', kaart: k(Kleur.Harten, Rang.Twee) },
          { speler: 'Oost', kaart: k(Kleur.Harten, Rang.Heer) },
          { speler: 'Zuid', kaart: k(Kleur.Harten, Rang.Aas) },
        ],
      },
    ],
    gever: 'Zuid',
  };
}

// Matrix waarbij NZ kwetsbaar 4♠= (+620) maakt, maar OW niet-kwetsbaar 5♦X -3 (-500, dus +500 NZ) kan offeren
const sacrificeMatrixNsVul: DoubleDummyResultaat = {
  slagen: {
    north: {
      [Kleur.Schoppen]: 10,
      [Kleur.Harten]: 8,
      [Kleur.Ruiten]: 5,
      [Kleur.Klaveren]: 6,
      sans_atout: 7,
    },
    south: {
      [Kleur.Schoppen]: 10,
      [Kleur.Harten]: 8,
      [Kleur.Ruiten]: 5,
      [Kleur.Klaveren]: 6,
      sans_atout: 7,
    },
    east: {
      [Kleur.Schoppen]: 3,
      [Kleur.Harten]: 4,
      [Kleur.Ruiten]: 8,
      [Kleur.Klaveren]: 6,
      sans_atout: 4,
    },
    west: {
      [Kleur.Schoppen]: 3,
      [Kleur.Harten]: 4,
      [Kleur.Ruiten]: 8,
      [Kleur.Klaveren]: 6,
      sans_atout: 4,
    },
  },
};

describe('Sessie 208 — Analyse & Handwerkplaats, PBN-Editor en DDS Par-resultaat (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences(DEFAULT_PREFERENCES);
    userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
    clearGameHistory();
    resetAnalyse();
  });

  describe('1. DDS Par-berekening met offers (Minimax) & kwetsbaarheid', () => {
    it('herkent 5♦X -3 (+500 NZ) als echt Par-contract wanneer OW niet-kwetsbaar kan offeren tegen NZ kwetsbaar 4♠= (+620)', () => {
      const res = bepaalOptimaalContract(sacrificeMatrixNsVul, 'NS');

      // Hoogst maakbaar voor NZ blijft 4♠ (+620)
      expect(res.noordZuid.besteContract?.niveau).toBe(4);
      expect(res.noordZuid.besteContract?.score).toBe(620);

      // Echte Par-resultaat is het offer 5♦X -3 (+500 voor NZ)
      expect(res.algemeenOptimum.parScoreNs).toBe(500);
      expect(res.algemeenOptimum.isOffer).toBe(true);
      expect(res.algemeenOptimum.contractTekst).toContain('5♦X');
      expect(res.algemeenOptimum.score).toBe(500);
      expect(res.algemeenOptimum.parContracten.length).toBeGreaterThan(0);
      // Filtert irrelevante lage gedoubleerde contracten (zoals 1♦X) eruit
      expect(res.algemeenOptimum.parContracten.every((c) => c.niveau === 5)).toBe(true);

      const parMatrix = berekenParScoreVanMatrix(sacrificeMatrixNsVul, 'NS');
      expect(parMatrix.parScoreNs).toBe('+500');
      expect(parMatrix.parContracten.every((c) => c.contract.startsWith('5DX'))).toBe(true);
    });

    it('zonder winstgevend offer (bijv. Allen kwetsbaar: 5♦X -3 = -800 > 620) blijft 4♠= (+620) het Par-contract', () => {
      const resAllVul = bepaalOptimaalContract(sacrificeMatrixNsVul, 'All');
      expect(resAllVul.algemeenOptimum.parScoreNs).toBe(620);
      expect(resAllVul.algemeenOptimum.isOffer).toBe(false);
      expect(resAllVul.algemeenOptimum.contractTekst).toContain('4♠');
    });
  });

  describe('2. Bidding Inspector zichtbaarheid per modus & standaard tab Analysetafel', () => {
    it('verbergt Bidding Inspector in Speler- en Trainer-modus en opent standaard op Analysetafel', () => {
      // Speler-modus ('off')
      const spelerHtml = renderToStaticMarkup(
        <AnalyseAndComposerView actieveSubTab="inspector" />
      );
      expect(spelerHtml).not.toContain('data-testid="tab-bidding-inspector"');
      expect(spelerHtml).not.toContain('data-testid="bidding-inspector-container"');
      expect(spelerHtml).toContain('data-testid="kaartentafel-tab-container"');

      // Trainer-modus ('trainer')
      const trainerPrefs = { ...DEFAULT_PREFERENCES, inspectieModus: 'trainer' as const };
      savePreferences(trainerPrefs);
      userPreferencesStore.werkVoorkeurenBij(trainerPrefs);

      const trainerHtml = renderToStaticMarkup(
        <AnalyseAndComposerView actieveSubTab="inspector" />
      );
      expect(trainerHtml).not.toContain('data-testid="tab-bidding-inspector"');
      expect(trainerHtml).not.toContain('data-testid="bidding-inspector-container"');
      expect(trainerHtml).toContain('data-testid="kaartentafel-tab-container"');
    });

    it('toont verenigde Analysetafel met 3 subtabs en 4-koloms biedtabel met leidende — cellen in AnalyseSidebar (NL / EN / FR)', () => {
      const devPrefs = { ...DEFAULT_PREFERENCES, inspectieModus: 'developer' as const };
      savePreferences(devPrefs);
      userPreferencesStore.werkVoorkeurenBij(devPrefs);

      const game = maakCompletedGame();
      addCompletedGame(game);
      setActiveGameId(game.id);

      // NL: Noord Oost Zuid West + gever Zuid -> 2 leidende '—' cellen (Noord en Oost)
      stelActieveTaalIn('nl');
      const nlHtml = renderToStaticMarkup(
        <AnalyseAndComposerView actieveSubTab="inspector" />
      );
      expect(nlHtml).not.toContain('data-testid="tab-bidding-inspector"');
      expect(nlHtml).not.toContain('data-testid="bidding-inspector-container"');
      expect(nlHtml).toContain('data-testid="kaartentafel-tab-container"');
      expect(nlHtml).toContain('data-testid="analyse-sidebar"');
      expect(nlHtml).toContain('data-testid="bidding-history-table"');
      expect(nlHtml).toContain('>Noord<');
      expect(nlHtml).toContain('>Oost<');
      expect(nlHtml).toContain('>Zuid<');
      expect(nlHtml).toContain('>West<');
      expect(nlHtml).toContain('>—<');
      expect(nlHtml).toContain('1SA');
      expect(nlHtml).toContain('Pas');
      expect(nlHtml).toContain('data-testid="bod-analyse-trigger"');
      expect(nlHtml).toContain('Spelgeschiedenis');
      const nlGeschiedenisHtml = renderToStaticMarkup(
        <AnalyseAndComposerView actieveSubTab="geschiedenis" />
      );
      expect(nlGeschiedenisHtml).toContain('Analysetafel');
      expect(nlGeschiedenisHtml).toContain('Handwerkplaats');
      expect(nlGeschiedenisHtml).toContain('Spelgeschiedenis');

      // EN: North East South West, NT, Pass
      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(
        <AnalyseAndComposerView actieveSubTab="inspector" />
      );
      expect(enHtml).toContain('Hand History');
      const enGeschiedenisHtml = renderToStaticMarkup(
        <AnalyseAndComposerView actieveSubTab="geschiedenis" />
      );
      expect(enGeschiedenisHtml).toContain('Analysis Table');
      expect(enGeschiedenisHtml).toContain('Hand Workshop');
      expect(enGeschiedenisHtml).toContain('Hand History');
      expect(enHtml).toContain('>North<');
      expect(enHtml).toContain('>East<');
      expect(enHtml).toContain('>South<');
      expect(enHtml).toContain('>West<');
      expect(enHtml).toContain('1NT');
      expect(enHtml).toContain('Pass');

      // FR: Nord Est Sud Ouest, SA, Passe
      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(
        <AnalyseAndComposerView actieveSubTab="inspector" />
      );
      expect(frHtml).toContain('Historique des donnes');
      const frGeschiedenisHtml = renderToStaticMarkup(
        <AnalyseAndComposerView actieveSubTab="geschiedenis" />
      );
      expect(frGeschiedenisHtml).toContain('Table d&#x27;analyse');
      expect(frGeschiedenisHtml).toContain('Atelier de donnes');
      expect(frGeschiedenisHtml).toContain('Historique des donnes');
      expect(frHtml).toContain('>Nord<');
      expect(frHtml).toContain('>Est<');
      expect(frHtml).toContain('>Sud<');
      expect(frHtml).toContain('>Ouest<');
      expect(frHtml).toContain('1SA');
      expect(frHtml).toContain('Passe');
    });
  });

  describe('3. Analysetafel opschoning & NL/EN/FR lokalisatie', () => {
    it('verwijdert toggle-kaartkleuren-btn en zichtbare WBF Law teksten van BoardTable, en lokaliseert EN/FR + Par-offer', () => {
      const game = maakCompletedGame();
      addCompletedGame(game);
      setActiveGameId(game.id);
      setReplayCursor(4);

      stelActieveTaalIn('nl');
      const nlHtml = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);
      expect(nlHtml).not.toContain('data-testid="toggle-kaartkleuren-btn"');
      expect(nlHtml).not.toMatch(/WBF\s+Law/i);
      expect(nlHtml).toContain('Slag 1 van 13');
      expect(nlHtml).toContain('SA');

      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);
      expect(enHtml).not.toContain('data-testid="toggle-kaartkleuren-btn"');
      expect(enHtml).not.toMatch(/WBF\s+Law/i);
      expect(enHtml).toContain('Analysis');
      expect(enHtml).toContain('Declarer');
      expect(enHtml).toContain('Trick 1 of 13');
      expect(enHtml).toContain('>NT<');
      expect(enHtml).toContain('Par Contract');

      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);
      expect(frHtml).not.toContain('data-testid="toggle-kaartkleuren-btn"');
      expect(frHtml).not.toMatch(/WBF\s+Law/i);
      expect(frHtml).toContain('Analyse');
      expect(frHtml).toContain('Déclarant');
      expect(frHtml).toContain('Levée 1 sur 13');
      expect(frHtml).toContain('>SA<');
      expect(frHtml).toContain('Contrat Par');
    });
  });

  describe('4. Handen & PBN-editor, HandView en Spelgeschiedenis in NL / EN / FR', () => {
    it('vertaalt HandComposer, HandView en HandHistoryView volledig in EN en FR', () => {
      const deal = maakVolledigeDeal();
      const rec = createHandHistoryRecordFromCompletedGame(maakCompletedGame());

      stelActieveTaalIn('en');
      const composerEn = renderToStaticMarkup(<HandComposer initialDeal={deal} />);
      expect(composerEn).toContain('Hands &amp; PBN Editor');
      expect(composerEn).toContain('Generate Deal');
      expect(composerEn).toContain('Board number:');
      expect(composerEn).toContain('Dealer:');
      expect(composerEn).toContain('Vulnerability:');
      expect(composerEn).toContain('Export as PBN (.pbn)');
      expect(composerEn).toContain('Unbalanced');

      const handEn = renderToStaticMarkup(
        <HandView hand={deal.north} windrichting="Noord" rolLabel="Leider" opEenRij={true} />
      );
      expect(handEn).toContain('North');
      expect(handEn).toContain('Declarer');
      expect(handEn).toContain('data-testid="hand-beurt-indicator"');
      expect(handEn).not.toContain('(13 cards)');
      expect(handEn).toContain('Unbalanced hand');

      const historyEn = renderToStaticMarkup(
        <HandHistoryView
          recordsOverride={[rec]}
          onOpenInAnalysetafel={() => {}}
          onOpenInHandwerkplaats={() => {}}
        />
      );
      expect(historyEn).toContain('Open in Analysis Table');
      expect(historyEn).toContain('Open in Hands Editor');
      expect(historyEn).toContain('Clear History');

      stelActieveTaalIn('fr');
      const composerFr = renderToStaticMarkup(<HandComposer initialDeal={deal} />);
      expect(composerFr).toContain('Mains &amp; Éditeur PBN');
      expect(composerFr).toContain('Générer la donne');
      expect(composerFr).toContain('Donneur');
      expect(composerFr).toContain('Vulnérabilité');
      expect(composerFr).toContain('Exporter en PBN (.pbn)');
      expect(composerFr).toContain('Irrégulière');

      const handFr = renderToStaticMarkup(
        <HandView hand={deal.north} windrichting="Noord" rolLabel="Leider" opEenRij={true} />
      );
      expect(handFr).toContain('Nord');
      expect(handFr).toContain('Déclarant');
      expect(handFr).toContain('data-testid="hand-beurt-indicator"');
      expect(handFr).not.toContain('(13 cartes)');
      expect(handFr).toContain('Main irrégulière');

      const historyFr = renderToStaticMarkup(
        <HandHistoryView
          recordsOverride={[rec]}
          onOpenInAnalysetafel={() => {}}
          onOpenInHandwerkplaats={() => {}}
        />
      );
      expect(historyFr).toContain('Ouvrir en Table d&#x27;analyse');
      expect(historyFr).toContain('Ouvrir dans l&#x27;Éditeur');
      expect(historyFr).toContain('Effacer l&#x27;historique');
    });
  });
});
