import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { TopTerugBalk } from '../src/App';
import { parseRrsTournament } from '../src/engine/rrsParser';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import { haalVoorbeeldToernooi } from '../src/data/examplesRegistry';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';

const storageMap = new Map<string, string>();
const localStorageMock: Storage = {
  get length() {
    return storageMap.size;
  },
  clear() {
    storageMap.clear();
  },
  getItem(key: string) {
    return storageMap.has(key) ? (storageMap.get(key) ?? null) : null;
  },
  key(index: number) {
    return Array.from(storageMap.keys())[index] ?? null;
  },
  removeItem(key: string) {
    storageMap.delete(key);
  },
  setItem(key: string, value: string) {
    storageMap.set(key, String(value));
  },
};

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  configurable: true,
});

const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');
const SAMPLE_RRS = fs.readFileSync(rrsFixturePath, 'utf-8');

describe('Sessie 212 — Uniforme Toernooi-lay-out over alle Telmethodes + NL / EN / FR', () => {
  beforeEach(() => {
    localStorageMock.clear();
    stelActieveTaalIn('nl');
  });

  it('1. toont direct onder de bord-stepper één uniform 1-regelig Bord-resultaat & Vergelijking blok voor Paren, Butler en Viertallen met identieke blokvolgorde', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-212-layout' });
    const standing = recordBoardResult(
      createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id),
      rrsTournament.boards[0],
      -430,
      { contract: '3NT', declarer: 'E', tricks: 10 }
    );

    // 1a. Paren (%)
    const htmlParen = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="matchpoints"
      />
    );
    expect(htmlParen).toContain('data-testid="bord-resultaat-balk"');
    expect(htmlParen).toContain('Jouw resultaat');
    expect(htmlParen).toContain('Zaalreferentie / Gemiddelde');
    expect(htmlParen).toContain('Score:');
    expect(htmlParen).toContain('48,1%');

    // Blokvolgorde: stepper -> bord-resultaat-balk -> actief-bord-arena
    expect(htmlParen.indexOf('data-testid="bord-stepper-balk"')).toBeLessThan(
      htmlParen.indexOf('data-testid="bord-resultaat-balk"')
    );
    expect(htmlParen.indexOf('data-testid="bord-resultaat-balk"')).toBeLessThan(
      htmlParen.indexOf('data-testid="actief-bord-arena"')
    );

    // 1b. Butler (IMP)
    const htmlButler = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="butler"
      />
    );
    expect(htmlButler).toContain('data-testid="bord-resultaat-balk"');
    expect(htmlButler).toContain('Jouw resultaat');
    expect(htmlButler).toContain('Datumscore');
    expect(htmlButler).toContain('Puntverschil');
    expect(htmlButler).toContain('Butler:');

    // Identieke blokvolgorde in Butler (grote spellenlijst staat niet boven de arena)
    expect(htmlButler.indexOf('data-testid="bord-stepper-balk"')).toBeLessThan(
      htmlButler.indexOf('data-testid="bord-resultaat-balk"')
    );
    expect(htmlButler.indexOf('data-testid="bord-resultaat-balk"')).toBeLessThan(
      htmlButler.indexOf('data-testid="actief-bord-arena"')
    );
    expect(htmlButler.indexOf('data-testid="actief-bord-arena"')).toBeLessThan(
      htmlButler.indexOf('data-testid="butler-spellenlijst-tabel"')
    );

    // 1c. Viertallen (IMP)
    const teamsVoorbeeld = haalVoorbeeldToernooi('viertallen')!;
    const teamsTour = createHistoricalTournamentFromPbn(teamsVoorbeeld.pbnRaw, teamsVoorbeeld.id);
    const teamsStanding = recordBoardResult(
      createInitialTournamentStanding(teamsTour.numBoards, teamsTour.id),
      teamsTour.boards[0],
      400,
      { contract: '3NT', declarer: 'S', tricks: 9 }
    );
    const htmlViertallen = renderToStaticMarkup(
      <TournamentTraining
        tournament={teamsTour}
        initialBoardIndex={0}
        initialStanding={teamsStanding}
        initialScoringMethod="viertallen"
      />
    );
    expect(htmlViertallen).toContain('data-testid="bord-resultaat-balk"');
    expect(htmlViertallen).toContain('Open Kamer (jij)');
    expect(htmlViertallen).toContain('Gesloten Kamer');
    expect(htmlViertallen).toContain('Puntverschil');
    expect(htmlViertallen).toContain('Resultaat:');
    expect(htmlViertallen).toContain('+13 IMP');

    // Identieke blokvolgorde in Viertallen (kamervergelijkingstabel staat niet boven de arena)
    expect(htmlViertallen.indexOf('data-testid="bord-stepper-balk"')).toBeLessThan(
      htmlViertallen.indexOf('data-testid="bord-resultaat-balk"')
    );
    expect(htmlViertallen.indexOf('data-testid="bord-resultaat-balk"')).toBeLessThan(
      htmlViertallen.indexOf('data-testid="actief-bord-arena"')
    );
    expect(htmlViertallen.indexOf('data-testid="actief-bord-arena"')).toBeLessThan(
      htmlViertallen.indexOf('data-testid="viertallen-vergelijking-tabel"')
    );
  });

  it('2. toont in de groene statusbadge en bord-dropdown altijd de eenheid van de actieve telmethode (% bij Paren, IMP bij Butler en Viertallen)', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-212-badge' });
    const standing = recordBoardResult(
      createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id),
      rrsTournament.boards[0],
      -430,
      { contract: '3NT', declarer: 'E', tricks: 10 }
    );

    const extractStatusBadge = (html: string): string => {
      const m = html.match(/data-testid="bord-status-badge"[^>]*>([\s\S]*?)<\/span>\s*<\/span>/);
      return m ? m[0] : '';
    };
    const extractFirstOption = (html: string): string => {
      const m = html.match(/<option value="0"[^>]*>(.*?)<\/option>/);
      return m ? m[1] : '';
    };

    // Paren -> %
    const htmlParen = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="matchpoints"
        initialBoardTab="spelen"
      />
    );
    const parenBadge = extractStatusBadge(htmlParen);
    const parenOption = extractFirstOption(htmlParen);
    expect(parenBadge).toContain('48,1%');
    expect(parenBadge).not.toContain('IMP');
    expect(parenOption).toContain('48,1%');
    expect(parenOption).not.toContain('IMP');

    // Butler -> IMP (geen %)
    const htmlButler = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="butler"
        initialBoardTab="spelen"
      />
    );
    const butlerBadge = extractStatusBadge(htmlButler);
    const butlerOption = extractFirstOption(htmlButler);
    expect(butlerBadge).toContain('IMP');
    expect(butlerBadge).not.toContain('%');
    expect(butlerOption).toContain('IMP');
    expect(butlerOption).not.toContain('%');

    // Viertallen -> IMP (geen %)
    const htmlViertallen = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="viertallen"
        initialBoardTab="spelen"
      />
    );
    const teamBadge = extractStatusBadge(htmlViertallen);
    const teamOption = extractFirstOption(htmlViertallen);
    expect(teamBadge).toContain('IMP');
    expect(teamBadge).not.toContain('%');
    expect(teamOption).toContain('IMP');
    expect(teamOption).not.toContain('%');
  });

  it('3. markeert in de frequentiestaat rechts subtiel de actieve telmethode (% NS bij Paren, IMP bij Butler/Viertallen)', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-212-freq' });
    const standing = recordBoardResult(
      createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id),
      rrsTournament.boards[0],
      -430,
      { contract: '3NT', declarer: 'E', tricks: 10 }
    );

    const htmlParen = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="matchpoints"
      />
    );
    expect(htmlParen).toContain('data-active-kolom="pct-ns"');
    expect(htmlParen).not.toContain('data-active-kolom="imp"');

    const htmlButler = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="butler"
      />
    );
    expect(htmlButler).toContain('data-active-kolom="imp"');
    expect(htmlButler).not.toContain('data-active-kolom="pct-ns"');

    const htmlViertallen = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="viertallen"
      />
    );
    expect(htmlViertallen).toContain('data-active-kolom="imp"');
  });

  it('4. toont de toernooinaam slechts één keer in de donkere headerkaart (geen dubbele weergave via event-veld) over alle drie telmethodes', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-212-header' });
    const countOccurrences = (haystack: string, needle: string): number =>
      haystack.split(needle).length - 1;

    for (const method of ['matchpoints', 'butler', 'viertallen'] as const) {
      const html = renderToStaticMarkup(
        <TournamentTraining
          tournament={rrsTournament}
          initialBoardIndex={0}
          initialScoringMethod={method}
        />
      );
      const stepperIdx = html.indexOf('data-testid="bord-stepper-balk"');
      const headerHtml = html.slice(0, stepperIdx);
      expect(countOccurrences(headerHtml, rrsTournament.title)).toBe(1);
    }
  });

  it('5. vertaalt het nieuwe Bord-resultaat & Vergelijking blok naar NL, EN en FR', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-212-i18n' });
    const standing = recordBoardResult(
      createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id),
      rrsTournament.boards[0],
      -430,
      { contract: '3NT', declarer: 'E', tricks: 10 }
    );

    stelActieveTaalIn('nl');
    const htmlNl = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="matchpoints"
      />
    );
    expect(htmlNl).toContain('data-testid="bord-resultaat-balk"');
    expect(htmlNl).toContain('Zaalreferentie / Gemiddelde');

    stelActieveTaalIn('en');
    const htmlEn = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="butler"
      />
    );
    expect(htmlEn).toContain('data-testid="bord-resultaat-balk"');
    expect(htmlEn).toContain('Your result');
    expect(htmlEn).toContain('Datum score');
    expect(htmlEn).toContain('Point diff');
    expect(htmlEn).not.toContain('Jouw resultaat');
    expect(htmlEn).not.toContain('Puntverschil');

    stelActieveTaalIn('fr');
    const htmlFr = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standing}
        initialScoringMethod="viertallen"
      />
    );
    expect(htmlFr).toContain('data-testid="bord-resultaat-balk"');
    expect(htmlFr).toContain('Salle ouverte (vous)');
    expect(htmlFr).toContain('Salle fermée');
    expect(htmlFr).toContain('Différence');
    expect(htmlFr).not.toContain('Open Kamer (jij)');
    expect(htmlFr).not.toContain('Puntverschil');
  });

  it('6. vertaalt de bovenste navigatiebalk (TopTerugBalk) naar NL, EN en FR voor Toernooimodus en Speeltafel', () => {
    const noop = () => {};

    // NL
    const nlToernooi = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TopTerugBalk modus="toernooi" onTerug={noop} />
      </I18nProvider>
    );
    expect(nlToernooi).toContain('Terug naar Startscherm');
    expect(nlToernooi).toContain('Toernooimodus');
    expect(nlToernooi).not.toContain('Start-Hub');

    const nlTafel = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TopTerugBalk modus="tafel" onTerug={noop} />
      </I18nProvider>
    );
    expect(nlTafel).toContain('Terug naar Startscherm');
    expect(nlTafel).toContain('Speeltafel Actief');

    // EN
    const enToernooi = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <TopTerugBalk modus="toernooi" onTerug={noop} />
      </I18nProvider>
    );
    expect(enToernooi).toContain('Back to Home');
    expect(enToernooi).toContain('Tournament Mode');
    expect(enToernooi).not.toContain('Toernooimodus');

    const enTafel = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <TopTerugBalk modus="tafel" onTerug={noop} />
      </I18nProvider>
    );
    expect(enTafel).toContain('Back to Home');
    expect(enTafel).toContain('Play Table Active');

    // FR
    const frToernooi = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <TopTerugBalk modus="toernooi" onTerug={noop} />
      </I18nProvider>
    );
    expect(frToernooi).toContain("Retour à l&#x27;accueil");
    expect(frToernooi).toContain('Mode Tournoi');
    expect(frToernooi).not.toContain('Toernooimodus');

    const frTafel = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <TopTerugBalk modus="tafel" onTerug={noop} />
      </I18nProvider>
    );
    expect(frTafel).toContain("Retour à l&#x27;accueil");
    expect(frTafel).toContain('Table de jeu active');
  });
});
