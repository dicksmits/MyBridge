import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';
import { TournamentView } from '../src/ui/TournamentView';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { parseRrsTournament } from '../src/engine/rrsParser';
import {
  createHistoricalTournamentFromPbn,
} from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import { stelActieveTaalIn } from '../src/i18n';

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

const SAMPLE_PBN = `
[Event "Clubavond PBN Toernooi"]
[Date "2026.03.16"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.AKQ2.AK2.A2 JT98.JT98.QJ3.K3 7654.7654.T94.Q4 3.3.8765.JT98765"]
[Contract "3NT"]
[Declarer "N"]
[Result "10"]
[Lead "SJ"]
{PBN-commentaar: Noord speelt 3SA.}
[ScoreTable "PairId_NS;PairId_EW;Contract;Declarer;Result;Score_NS"]
1 2 3NT N 10 430
3 4 3NT N 9 400
`;

describe('Sessie 211 — Rustig Toernooidashboard, Compacte Bord-navigatie & Strak RRS-blok (NL / EN / FR)', () => {
  beforeEach(() => {
    localStorageMock.clear();
    stelActieveTaalIn('nl');
  });

  it('1. toont Modus & Telmethode samen op één slanke horizontale bovenbalk in NL, EN en FR', () => {
    stelActieveTaalIn('nl');
    const htmlNl = renderToStaticMarkup(<TournamentView />);
    expect(htmlNl).toContain('data-testid="toernooi-compacte-bovenbalk"');
    expect(htmlNl).toContain('Historische Toernooien');
    expect(htmlNl).toContain('Clubzitting');
    expect(htmlNl).toContain('Competitie');
    expect(htmlNl).toContain('Paren (%)');
    expect(htmlNl).toContain('Butler (IMP)');
    expect(htmlNl).toContain('Viertallen (IMP)');
    expect(renderToStaticMarkup(<TournamentView isDeveloper={true} />)).not.toContain(
      'Competitie Simulator'
    );

    stelActieveTaalIn('en');
    const htmlEn = renderToStaticMarkup(<TournamentView />);
    expect(htmlEn).toContain('data-testid="toernooi-compacte-bovenbalk"');
    expect(htmlEn).toContain('Historical Tournaments');
    expect(htmlEn).toContain('Club Session');
    expect(htmlEn).toContain('Competition');
    expect(htmlEn).toContain('Pairs (%)');
    expect(htmlEn).toContain('Butler (IMP)');
    expect(htmlEn).toContain('Teams (IMP)');
    expect(renderToStaticMarkup(<TournamentView isDeveloper={true} />)).not.toContain(
      'Competition Simulator'
    );

    stelActieveTaalIn('fr');
    const htmlFr = renderToStaticMarkup(<TournamentView />);
    expect(htmlFr).toContain('data-testid="toernooi-compacte-bovenbalk"');
    expect(htmlFr).toContain('Tournois historiques');
    expect(htmlFr).toContain('Séance de club');
    expect(htmlFr).toContain('Compétition');
    expect(htmlFr).toContain('Paires (%)');
    expect(htmlFr).toContain('Butler (IMP)');
    expect(htmlFr).toContain('Quatre (IMP)');
    expect(renderToStaticMarkup(<TournamentView isDeveloper={true} />)).not.toContain(
      'Simulateur de compétition'
    );
  });

  it('2. vervangt het 24-knops bordraster door een elegante Bord-stepper op één regel met ◀, select-kiezer, ▶ en Speel aan Speeltafel', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-211' });

    stelActieveTaalIn('nl');
    const htmlNl = renderToStaticMarkup(
      <TournamentTraining tournament={rrsTournament} />
    );
    expect(htmlNl).toContain('data-testid="bord-stepper-balk"');
    expect(htmlNl).toContain('data-testid="bord-stepper-prev-btn"');
    expect(htmlNl).toContain('data-testid="bord-stepper-select"');
    expect(htmlNl).toContain('data-testid="bord-stepper-next-btn"');
    expect(htmlNl).toContain('data-testid="speel-aan-speeltafel-btn"');
    expect(htmlNl).toContain('Bord 1 / 24');
    expect(htmlNl).toContain('Speel aan Speeltafel');
    // Geen losse 24-knops bordknoppen meer
    expect(htmlNl).not.toContain('data-testid="bord-knop-');

    stelActieveTaalIn('en');
    const htmlEn = renderToStaticMarkup(
      <TournamentTraining tournament={rrsTournament} />
    );
    expect(htmlEn).toContain('Board 1 / 24');
    expect(htmlEn).toContain('Play at Table');

    stelActieveTaalIn('fr');
    const htmlFr = renderToStaticMarkup(
      <TournamentTraining tournament={rrsTournament} />
    );
    expect(htmlFr).toContain('Donne 1 / 24');
    expect(htmlFr).toContain('Jouer à la table');
  });

  it('3. toont het RRS-infoblok alleen bij .rrs na spelen van het bord (zonder dubbele toelichting) met 4-koloms biedverloop, en nooit bij .pbn', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-211' });

    // Ongespeeld .rrs-bord: RRS-infoblok nog verborgen (geen spoilers)
    const htmlUnplayed = renderToStaticMarkup(
      <TournamentTraining tournament={rrsTournament} />
    );
    expect(htmlUnplayed).not.toContain('data-testid="rrs-advies-paneel"');
    expect(htmlUnplayed).not.toContain('data-testid="rrs-4koloms-biedtabel"');

    // Gespeeld .rrs-bord 2 (Gever Oost): RRS-infoblok zichtbaar met 4-koloms biedverloop (N / O / Z / W)
    const standingB2 = recordBoardResult(
      createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id),
      rrsTournament.boards[1],
      -450,
      { contract: '4S', declarer: 'W', tricks: 11 }
    );

    stelActieveTaalIn('nl');
    const htmlPlayedNl = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={1}
        initialStanding={standingB2}
      />
    );
    expect(htmlPlayedNl).toContain('data-testid="rrs-advies-paneel"');
    expect(htmlPlayedNl).toContain('data-testid="rrs-4koloms-biedtabel"');
    // Bord 2 heeft Gever Oost ('E'), dus Noord in rij 1 krijgt '—'
    expect(htmlPlayedNl).toContain('data-testid="rrs-biedcel-0-0"');
    expect(htmlPlayedNl).toContain('>—</td>');
    expect(htmlPlayedNl).toContain('4♠');
    expect(htmlPlayedNl).toContain('♥A');
    // Toelichting komt slechts één keer voor op de pagina (geen herhaling)
    const commentMatches = htmlPlayedNl.split('Truscott, 11 S et plus').length - 1;
    expect(commentMatches).toBe(1);

    // Gespeeld .rrs-bord 1 (uitkomst CQ -> ♣V in NL, ♣Q in EN, ♣D in FR)
    const standingB1 = recordBoardResult(
      createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id),
      rrsTournament.boards[0],
      -430,
      { contract: '3NT', declarer: 'E', tricks: 10 }
    );
    stelActieveTaalIn('fr');
    const htmlPlayedFr = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialStanding={standingB1}
      />
    );
    expect(htmlPlayedFr).toContain('data-testid="rrs-4koloms-biedtabel"');
    expect(htmlPlayedFr).toContain('♣D');

    // Bij .pbn-toernooi (zelfs als gespeeld): GEEN RRS-infoblok
    stelActieveTaalIn('nl');
    const pbnTournament = createHistoricalTournamentFromPbn(SAMPLE_PBN);
    const standingPbn = recordBoardResult(
      createInitialTournamentStanding(pbnTournament.numBoards, pbnTournament.id),
      pbnTournament.boards[0],
      430,
      { contract: '3NT', declarer: 'N', tricks: 10 }
    );
    const htmlPlayedPbn = renderToStaticMarkup(
      <TournamentTraining
        tournament={pbnTournament}
        initialBoardIndex={0}
        initialStanding={standingPbn}
      />
    );
    expect(htmlPlayedPbn).not.toContain('data-testid="rrs-advies-paneel"');
    expect(htmlPlayedPbn).not.toContain('data-testid="rrs-4koloms-biedtabel"');
  });

  it('4. vertaalt alle termen op de toernooioverzichtspagina volledig naar NL, EN en FR', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-211-i18n' });

    // 1) Nederlands
    stelActieveTaalIn('nl');
    const htmlNl = renderToStaticMarkup(
      <TournamentTraining tournament={rrsTournament} initialBoardIndex={0} />
    );
    const htmlNlRes = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialBoardTab="resultaten"
      />
    );
    expect(htmlNl).toContain('Gemiddelde');
    expect(htmlNl).toContain('Nog geen spellen gespeeld');
    expect(htmlNl).toContain('Handverdeling afgeschermd vóór het spelen');
    expect(htmlNl).toContain('Hand voor Hand Resultaat Registratie (Zuid)');
    expect(htmlNl).toContain('Sla Resultaat Op');
    expect(htmlNlRes).toContain('Frequentiestaat &amp; Toelichting Afgeschermd');

    // 2) Engels
    stelActieveTaalIn('en');
    const htmlEn = renderToStaticMarkup(
      <TournamentTraining tournament={rrsTournament} initialBoardIndex={0} />
    );
    const htmlEnRes = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialBoardTab="resultaten"
      />
    );
    expect(htmlEn).toContain('Average');
    expect(htmlEn).not.toContain('Gemiddelde');
    expect(htmlEn).toContain('No boards played yet');
    expect(htmlEn).not.toContain('Nog geen spellen gespeeld');
    expect(htmlEn).toContain('Deal hidden before playing');
    expect(htmlEn).not.toContain('Handverdeling afgeschermd vóór het spelen');
    expect(htmlEn).toContain('Board-by-Board Result Entry (South)');
    expect(htmlEn).not.toContain('Hand voor Hand Resultaat Registratie');
    expect(htmlEn).toContain('Save Result');
    expect(htmlEn).not.toContain('Sla Resultaat Op');
    expect(htmlEnRes).toContain('Frequency Table &amp; Notes Hidden');
    expect(htmlEnRes).not.toContain('Frequentiestaat &amp; Toelichting Afgeschermd');

    // 3) Frans
    stelActieveTaalIn('fr');
    const htmlFr = renderToStaticMarkup(
      <TournamentTraining tournament={rrsTournament} initialBoardIndex={0} />
    );
    const htmlFrRes = renderToStaticMarkup(
      <TournamentTraining
        tournament={rrsTournament}
        initialBoardIndex={0}
        initialBoardTab="resultaten"
      />
    );
    expect(htmlFr).toContain('Moyenne');
    expect(htmlFr).not.toContain('Gemiddelde');
    expect(htmlFr).toContain('Aucune donne');
    expect(htmlFr).not.toContain('Nog geen spellen gespeeld');
    expect(htmlFr).toContain('Donne masquée avant le jeu');
    expect(htmlFr).not.toContain('Handverdeling afgeschermd vóór het spelen');
    expect(htmlFr).toContain('Enregistrement résultat donne par donne (Sud)');
    expect(htmlFr).not.toContain('Hand voor Hand Resultaat Registratie');
    expect(htmlFr).toContain('Enregistrer le résultat');
    expect(htmlFr).not.toContain('Sla Resultaat Op');
    expect(htmlFrRes).toContain('Feuille de fréquences &amp; explications masquées');
    expect(htmlFrRes).not.toContain('Frequentiestaat &amp; Toelichting Afgeschermd');
  });
});
