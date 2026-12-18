import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { BoardTable } from '../src/ui/BoardTable';
import { HandView } from '../src/ui/HandView';
import { AnalyseSidebar } from '../src/ui/components/AnalyseSidebar';
import { AnalyseTrickTable } from '../src/ui/components/AnalyseTrickTable';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import { resetAnalyse, gaNaarSlag } from '../src/store/analyseStore';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';
import { maakStandaardDeck, createDealWithAudit } from '../src/engine/shuffle';
import { evalueerSpeelbareKaartenMetDds } from '../src/engine/ddsCardEvaluation';
import type { CompletedGame } from '../src/types/gameHistory';
import { Kleur } from '../src/types/cards';
import { BodType } from '../src/types/bidding';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function maakTestSpel(overrides: Partial<CompletedGame> = {}): CompletedGame {
  const { deal: kaarten52 } = createDealWithAudit(maakStandaardDeck());
  const deal = {
    north: kaarten52.slice(0, 13),
    east: kaarten52.slice(13, 26),
    south: kaarten52.slice(26, 39),
    west: kaarten52.slice(39, 52),
  };

  return {
    id: 'spel-375-1',
    timestamp: 1700000000000,
    boardNumber: 4,
    gever: 'Noord',
    vulnerability: 'NS',
    contract: {
      bod: { bieder: 'south', niveau: 4, kleur: 'hearts' },
      level: 4,
      suit: 'hearts',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '4♥ door Zuid',
    leider: 'Zuid',
    tricksMade: 10,
    score: 620,
    isRondgepast: false,
    deal,
    biedverloop: [
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 4, kleur: Kleur.Harten, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ],
    slagen: [
      {
        slagNummer: 1,
        leadKleur: deal.west[0].kleur,
        troefKleur: Kleur.Harten,
        uitkomst: 'West',
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'West', kaart: deal.west[0] },
          { speler: 'Noord', kaart: deal.north[0] },
          { speler: 'Oost', kaart: deal.east[0] },
          { speler: 'Zuid', kaart: deal.south[0] },
        ],
      },
      {
        slagNummer: 2,
        leadKleur: deal.south[1].kleur,
        troefKleur: Kleur.Harten,
        uitkomst: 'Zuid',
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'Zuid', kaart: deal.south[1] },
          { speler: 'West', kaart: deal.west[1] },
          { speler: 'Noord', kaart: deal.north[1] },
          { speler: 'Oost', kaart: deal.east[1] },
        ],
      },
    ],
    ...overrides,
  };
}

describe('Sessie 375 — Analysetafel Rustiger & Consistenter Maken (MyBridge Classic Light)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES, analyseModus: 'speler' });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      analyseModus: 'speler',
    });
    setDevBiddingTraceEnabled(false);
    clearGameHistory();
    resetAnalyse();
  });

  describe('A. Compacte, gebundelde kopstrook (analysetafel-kopstrook)', () => {
    it('bundelt navigatie + bord-/contractstatus links en acties rechts met compacte knoppen en #1E5631-accent in NL/EN/FR', () => {
      const spel1 = maakTestSpel({ id: 'spel-375-a', boardNumber: 1 });
      const spel2 = maakTestSpel({ id: 'spel-375-b', boardNumber: 2 });
      addCompletedGame(spel1);
      addCompletedGame(spel2);
      setActiveGameId(spel2.id);

      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" onOpenGeschiedenis={() => {}} />
        </I18nProvider>
      );

      const kopstrook = htmlNl.split('data-testid="analysetafel-kopstrook"')[1].split('data-testid="analyse-layout-grid"')[0];
      expect(kopstrook).toContain('data-testid="analysetafel-kopstrook-links"');
      expect(kopstrook).toContain('data-testid="analysetafel-kopstrook-acties"');
      expect(kopstrook).toContain('data-testid="analysetafel-zitting-navigatie"');
      expect(kopstrook).toContain('data-testid="analysetafel-spel-samenvatting"');
      expect(kopstrook).toContain('data-testid="analysetafel-contract-kiezer-btn"');
      expect(kopstrook).toContain('data-testid="analysetafel-pbn-actie-groep"');
      expect(kopstrook).toContain('min-h-[34px]');

      // Vrij bord toont primaire Deel Nieuwe Kaarten-knop in #1E5631
      clearGameHistory();
      const vrijHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" />
        </I18nProvider>
      );
      const vrijKop = vrijHtml.split('data-testid="analysetafel-kopstrook"')[1].split('data-testid="analyse-layout-grid"')[0];
      expect(vrijKop).toContain('bg-[#1E5631]');

      // EN / FR controle
      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );
      expect(enHtml).toContain('Deal New Hand');

      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );
      expect(frHtml).toContain('Nouvelle donne');
    });
  });

  describe('B. Rustigere DD-waarden onder de kaarten & samenvattingsregel', () => {
    it('toont in Trainer/Developer-modus standaard GEEN constante rij dds-kaart-badges over de hele hand, maar wel via interactie of schakelaar (en nooit in Speler-modus)', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);
      gaNaarSlag(1, 1);

      // Speler-modus: nooit DD-schakelaar en nooit DD-badges
      const spelerHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" />
        </I18nProvider>
      );
      expect(spelerHtml).not.toContain('data-testid="analysetafel-dd-kaartwaarden-toggle"');
      expect(spelerHtml).not.toContain('data-testid="dds-kaart-badge"');

      // Trainer-modus standaard: rustige handen zonder permanente badge-rij, wél de compacte schakelaar
      const trainerStandaardHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );
      expect(trainerStandaardHtml).toContain('data-testid="analysetafel-dd-kaartwaarden-toggle"');
      expect(trainerStandaardHtml).toContain('aria-pressed="false"');
      expect(trainerStandaardHtml).not.toContain('data-testid="dds-kaart-badge"');
      expect(trainerStandaardHtml).toContain('DD-waarden');

      // Trainer-modus met schakelaar actief: alle speelbare kaart-badges zichtbaar
      const trainerAanHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="trainer" initialToonDdsKaartBadges={true} />
        </I18nProvider>
      );
      expect(trainerAanHtml).toContain('aria-pressed="true"');
      expect(trainerAanHtml).toContain('data-testid="dds-kaart-badge"');

      // HandView met ddsAlleenBijInteractie=true toont badge alleen op gehoverde/geselecteerde kaart
      const evalRes = evalueerSpeelbareKaartenMetDds({
        deal: game.deal,
        troef: Kleur.Harten,
        spelerAanZet: 'west',
      });
      const kaartEvaluaties = Object.fromEntries(
        evalRes.evaluaties.map((e) => [`${e.kaart.kleur}-${e.kaart.rang}`, e])
      );
      const westKaart = game.deal.west[0];
      const handInteractieHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView
            hand={game.deal.west}
            windrichting="West"
            actief={true}
            kaartEvaluaties={kaartEvaluaties}
            toonDdsMarkering={true}
            ddsAlleenBijInteractie={true}
            hoveredKaart={westKaart}
          />
        </I18nProvider>
      );
      const badgeMatches = handInteractieHtml.match(/data-testid="dds-kaart-badge"/g) ?? [];
      expect(badgeMatches.length).toBe(1);

      // Meertalige schakelaar EN / FR
      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );
      expect(enHtml).toContain('DD values');

      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );
      expect(frHtml).toContain('Valeurs DD');
    });

    it('houdt de samenvattingsregel Behaald / Nog te gaan (DDS) / Par goed zichtbaar in Trainer-modus', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);
      gaNaarSlag(1, 1);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );

      const balk = html.split('data-testid="dds-slagentelling-balk"')[1].split('</div>\n        </div>')[0];
      expect(balk).toContain('Behaald:');
      expect(balk).toContain('Nog te gaan (DDS):');
      expect(balk).toContain('Par:');
    });
  });

  describe('C. Compacte stapbalk onder het vilt zonder dubbele beurtstatus', () => {
    it('toont "Aan de beurt:" uitsluitend in naspeel-navigatiebalk en niet dubbel in actieve-slag-arena', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);
      gaNaarSlag(1, 1);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" />
        </I18nProvider>
      );

      const arenaDeel = html
        .split('data-testid="actieve-slag-arena"')[1]
        .split('data-testid="kaartentafel-hand-east"')[0];
      expect(arenaDeel).not.toContain('Aan de beurt:');

      const navDeel = html
        .split('data-testid="naspeel-navigatiebalk"')[1]
        .split('data-testid="analyse-sidebar"')[0];
      expect(navDeel).toContain('Aan de beurt:');
      expect(navDeel).toContain('data-testid="replay-start-btn"');
      expect(navDeel).toContain('data-testid="replay-prev-card-btn"');
      expect(navDeel).toContain('data-testid="replay-play-pause-btn"');
      expect(navDeel).toContain('data-testid="replay-next-card-btn"');
      expect(navDeel).toContain('data-testid="replay-end-btn"');
      expect(navDeel).toContain('bg-[#1E5631]');
    });
  });

  describe('D. Rechter analysekolom, Classic Light, meertaligheid & opschoning', () => {
    it('maakt Slagenverloop compacter zonder dubbele kop in AnalyseSidebar (terwijl losse AnalyseTrickTable zijn kop behoudt)', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const sidebarHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseSidebar game={game} mode="speler" initialTab="play" />
        </I18nProvider>
      );
      expect(sidebarHtml).toContain('Slagenverloop (2 slagen)');
      expect(sidebarHtml).not.toContain('Slagenverloop (Slag 1 t/m 2)');
      expect(sidebarHtml).toContain('bg-[#1E5631]');
      expect(sidebarHtml).toContain('border-[#1E5631]');

      const standaloneTrickHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseTrickTable slagen={game.slagen} />
        </I18nProvider>
      );
      expect(standaloneTrickHtml).toContain('Slagenverloop (Slag 1 t/m 2)');
    });

    it('gebruikt MyBridge Classic Light zonder onbedoelde donkere strips (bg-[#0b3d26]/80 of bg-[#102b18]/80) in lichtemodus', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );

      expect(html).not.toContain('bg-[#0b3d26]/80');
      expect(html).not.toContain('bg-[#102b18]/80');
      expect(html).toContain('bg-white/95');
    });

    it('voorkomt NL-only rondgepast-controle in AnalyseSidebar voor EN en FR', () => {
      const passedOutEn = maakTestSpel({
        contract: null,
        contractString: 'Passed out',
        leider: null,
        score: 0,
        tricksMade: 0,
        isRondgepast: true,
        slagen: [],
      });
      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <AnalyseSidebar game={passedOutEn} mode="speler" />
        </I18nProvider>
      );
      expect(enHtml).toContain('Passed out');
      expect(enHtml).not.toContain('Passed out (Passed out)');

      const passedOutFr = maakTestSpel({
        contract: null,
        contractString: 'Passe général',
        leider: null,
        score: 0,
        tricksMade: 0,
        isRondgepast: true,
        slagen: [],
      });
      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <AnalyseSidebar game={passedOutFr} mode="speler" />
        </I18nProvider>
      );
      expect(frHtml).toContain('Passe général');
      expect(frHtml).not.toContain('Passe général (Passe général)');
    });

    it('houdt versie op Alpha 1.0.0 (Sessie 375+) en documenteert in S375.md en docs/ui-standaard.md', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(375);
      expect(APP_VERSION).toBe('Alpha 1.1.0');

      const s375Path = resolve(process.cwd(), 'docs/sessions/S375.md');
      expect(existsSync(s375Path)).toBe(true);
      const s375 = readFileSync(s375Path, 'utf-8');
      expect(s375).toContain('Sessie 375');

      const uiStandaard = readFileSync(
        resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Sessie 375');
    });
  });
});
