import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { TournamentView } from '../src/ui/TournamentView';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { ClubCompetitieView } from '../src/ui/components/ClubCompetitieView';
import { SampleTournamentsList } from '../src/ui/components/SampleTournamentsList';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import {
  maakNieuwClubSeizoen,
  registreerClubSpelResultaat,
} from '../src/engine/tournament/clubChampionship';
import { validateSampleTournamentsManifest } from '../src/engine/competition/sampleTournamentsLoader';
import { APP_VERSION } from '../src/config/version';

const TEST_HIST_PBN = `% PBN 2.1
[Event "Sessie 374 Test Toernooi"]
[Site "MyBridge"]
[Date "2026.12.14"]
[Scoring "MP"]

[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.AKQ2.AK2.A2 JT98.JT98.QJ3.K3 7654.7654.T94.Q4 3.3.8765.JT98765"]
[Contract "3NT"]
[Declarer "N"]
[Result "10"]
{Toelichting bord 1.}
[ScoreTable "PairId_NS;PairId_EW;Contract;Declarer;Result;Score_NS;Percentage_NS;Percentage_EW"]
1 2 3NT N 10 430 100.0 0.0
3 4 3NT N 9 400 50.0 50.0
`;

const TEST_TOUR = createHistoricalTournamentFromPbn(TEST_HIST_PBN, 's374-tour');
const manifestRaw = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/data/tournaments/manifest.json'), 'utf-8')
);
const manifest = validateSampleTournamentsManifest(manifestRaw);

describe('Sessie 374 — Toernooischermen Opschonen & Overzichtelijker Maken (Alpha 1.0.0)', () => {
  afterEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. TournamentView verplaatst info-knop (?) naar compacte bovenbalk, verwijdert uitlegbalk en rrs-import-bevestiging (NL/EN/FR)', () => {
    const viewBron = readFileSync(resolve(process.cwd(), 'src/ui/TournamentView.tsx'), 'utf-8');
    expect(viewBron).not.toContain('data-testid="toernooi-modus-uitleg-balk"');
    expect(viewBron).not.toContain('data-testid="rrs-import-bevestiging"');

    for (const [taal, verwachtTooltip] of [
      ['nl', 'NBB Multiplex'],
      ['en', 'NBB Multiplex'],
      ['fr', 'NBB Multiplex'],
    ] as const) {
      stelActieveTaalIn(taal);
      for (const subTab of ['training', 'clubavond', 'clubcompetitie'] as const) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <TournamentView initialSubTab={subTab} sampleManifestSets={manifest.sets} />
          </I18nProvider>
        );
        expect(html).not.toContain('data-testid="toernooi-modus-uitleg-balk"');

        // Info-knop zit nu in toernooi-compacte-bovenbalk
        const bovenbalkMatch = html.match(
          new RegExp(
            `data-testid="toernooi-compacte-bovenbalk"[\\s\\S]*?data-testid="toernooi-uitgebreide-tooltip-tekst-${subTab}"`
          )
        );
        const bovenbalkHtml = bovenbalkMatch?.[0] ?? '';
        expect(bovenbalkHtml).toContain(`data-testid="toernooi-info-tooltip-btn-${subTab}"`);
        expect(html).toContain(`data-testid="toernooi-uitgebreide-tooltip-tekst-${subTab}"`);
        expect(html).toContain(verwachtTooltip);
      }
    }
  });

  it('2. Startweergave van Historische Toernooien en Clubzitting gebruikt een compacte bovenstrook en compacte SampleTournamentsList-kaarten', () => {
    const htmlHist = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentView initialSubTab="training" sampleManifestSets={manifest.sets} />
      </I18nProvider>
    );
    const legeStaat = htmlHist.split('data-testid="toernooi-lege-staat"')[1] ?? '';
    expect(legeStaat).toContain('data-testid="btn-laad-toernooibestand"');
    expect(legeStaat).toContain('data-testid="toernooi-alleen-zuid-toggle"');
    expect(legeStaat).toContain('data-testid="sample-tournaments-list"');
    // Geen grote gecentreerde w-14 h-14 icoondoos meer
    expect(legeStaat).not.toContain('w-14 h-14 mx-auto');

    const htmlSample = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <SampleTournamentsList entries={manifest.sets} onSelectEntry={() => {}} />
      </I18nProvider>
    );
    expect(htmlSample).toContain('lg:grid-cols-3');
    expect(htmlSample).not.toContain('min-h-[104px]');
    expect(htmlSample).toContain('line-clamp-2');

    const htmlClub = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentView initialSubTab="clubavond" sampleManifestSets={manifest.sets} />
      </I18nProvider>
    );
    const clubLegeStaat = htmlClub.split('data-testid="clubavond-lege-staat"')[1] ?? '';
    expect(clubLegeStaat).toContain('data-testid="btn-laad-clubavondbestand"');
    expect(clubLegeStaat).not.toContain('w-14 h-14 mx-auto');
  });

  it('3. TournamentTraining heeft 2 rustige bord-tabs (NL/EN/FR): geen dubbele slot-blokken bij ongespeeld bord, resultaten direct zichtbaar na spelen', () => {
    // Ongespeeld bord: standaard op tab 'spelen' -> 1 lock-blok, geen gestapelde spoiler-afscherming-banner
    stelActieveTaalIn('nl');
    const htmlOpen = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentTraining tournament={TEST_TOUR} initialBoardIndex={0} />
      </I18nProvider>
    );
    expect(htmlOpen).toContain('data-testid="historisch-bord-tabs"');
    expect(htmlOpen).toContain('data-testid="historisch-tab-spelen"');
    expect(htmlOpen).toContain('data-testid="historisch-tab-resultaten"');
    expect(htmlOpen).toContain('Spelen &amp; Handverdeling');
    expect(htmlOpen).toContain('Frequentiestaat &amp; Uitleg');
    expect(htmlOpen).toContain('data-testid="hand-verdeling-afgeschermd"');
    expect(htmlOpen).not.toContain('data-testid="spoiler-afscherming-banner"');

    // Tab resultaten bij ongespeeld bord toont de spoiler-afscherming
    const htmlOpenResultaten = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentTraining
          tournament={TEST_TOUR}
          initialBoardIndex={0}
          initialBoardTab="resultaten"
        />
      </I18nProvider>
    );
    expect(htmlOpenResultaten).toContain('data-testid="spoiler-afscherming-banner"');
    expect(htmlOpenResultaten).not.toContain('data-testid="hand-verdeling-afgeschermd"');

    // Gespeeld bord: standaard op tab 'resultaten' -> frequentiestaat & uitleg zichtbaar; tab 'spelen' toont 4 handen
    const standing = recordBoardResult(
      createInitialTournamentStanding(TEST_TOUR.numBoards, TEST_TOUR.id),
      TEST_TOUR.boards[0],
      430,
      { contract: '3NT', declarer: 'N', tricks: 10 }
    );
    const htmlPlayedResult = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentTraining
          tournament={TEST_TOUR}
          initialBoardIndex={0}
          initialStanding={standing}
        />
      </I18nProvider>
    );
    expect(htmlPlayedResult).toContain('data-testid="frequentiestaat-sectie"');
    expect(htmlPlayedResult).toContain('data-testid="educatief-commentaar-sectie"');
    expect(htmlPlayedResult).not.toContain('data-testid="open-vierhanden-arena"');

    const htmlPlayedHand = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentTraining
          tournament={TEST_TOUR}
          initialBoardIndex={0}
          initialStanding={standing}
          initialBoardTab="spelen"
        />
      </I18nProvider>
    );
    expect(htmlPlayedHand).toContain('data-testid="open-vierhanden-arena"');
    expect(htmlPlayedHand).toContain('data-testid="historisch-handmatige-invoer-uitklap"');

    // EN & FR labels (B16)
    stelActieveTaalIn('en');
    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <TournamentTraining tournament={TEST_TOUR} />
      </I18nProvider>
    );
    expect(htmlEn).toContain('Play &amp; Deal');
    expect(htmlEn).toContain('Frequency &amp; Notes');

    stelActieveTaalIn('fr');
    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <TournamentTraining tournament={TEST_TOUR} />
      </I18nProvider>
    );
    expect(htmlFr).toContain('Jeu &amp; Donne');
    expect(htmlFr).toContain('Fréquences &amp; Notes');
  });

  it('4. ClubCompetitieView verplaatst systeemkaarten naar tooltips, versmalt tabellen en volgt Classic Light', () => {
    let state = maakNieuwClubSeizoen();
    state = registreerClubSpelResultaat(state, {
      boardNumber: state.huidigeZitting.borden[0].boardNumber,
      contract: '3NT',
      declarer: 'S',
      tricksMade: 9,
      scoreNs: 400,
    });

    // 4a. Bordbalk en 6-tafelfrequentiestaat: geen "& Systeem" kolomkop, systeemkaart in title-attribuut
    stelActieveTaalIn('nl');
    const bordHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ClubCompetitieView clubState={state} initialBordIndex={0} initialDetailTab="bord" />
      </I18nProvider>
    );
    expect(bordHtml).not.toContain('NZ-Paar &amp; Systeem');
    expect(bordHtml).not.toContain('OW-Paar &amp; Systeem');
    // Systeemkaart blijft wel als tooltip (title=...) aanwezig
    expect(bordHtml).toContain('title="');
    expect(bordHtml).toContain('px-1.5');
    // Geen lichte tekst op lichte dropdown-achtergrond bij importknop
    expect(bordHtml).not.toContain('text-slate-100 hover:bg-slate-800');

    // 4b. Standenoverzicht: geen aparte kolom Systeemkaart; naam zit in title-tooltip van het paar
    const standenHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ClubCompetitieView clubState={state} initialBordIndex={0} initialDetailTab="standen" />
      </I18nProvider>
    );
    const spelerPaar = state.paren.find((p) => p.isSpeler)!;
    expect(standenHtml).not.toContain('>Systeemkaart<');
    expect(standenHtml).toContain(`title="${spelerPaar.systeemKaart}"`);

    // 4c. Promotie-/degradatie-overzicht gebruikt MyBridge Classic Light i.p.v. donkere gradient
    const compBron = readFileSync(
      resolve(process.cwd(), 'src/ui/components/ClubCompetitieView.tsx'),
      'utf-8'
    );
    expect(compBron).not.toContain('from-emerald-950 via-slate-900 to-indigo-950');
    expect(compBron).not.toContain('text-rose-200 truncate');
  });

  it('5. Versie blijft behouden op Alpha 1.0.0', () => {
    expect(APP_VERSION).toBe('Alpha 1.0.0');
  });

  it('6. ClubCompetitieView toont directe en zichtbare systeemkaart-tooltips bij alle paarnamen op bord, frequentiestaat en standen (NL/EN/FR)', () => {
    let state = maakNieuwClubSeizoen();
    state = registreerClubSpelResultaat(state, {
      boardNumber: state.huidigeZitting.borden[0].boardNumber,
      contract: '3NT',
      declarer: 'S',
      tricksMade: 9,
      scoreNs: 400,
    });

    for (const [taal, verwachtePrefix] of [
      ['nl', 'Systeemkaart:'],
      ['en', 'System card:'],
      ['fr', 'Feuille de conventions :'],
    ] as const) {
      stelActieveTaalIn(taal);
      const bordHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <ClubCompetitieView clubState={state} initialBordIndex={0} initialDetailTab="bord" />
        </I18nProvider>
      );
      // Bordbalk: speler én tegenstander hebben directe tooltip + visuele hint
      expect(bordHtml).toContain('data-testid="club-bord-speler-systeem-tooltip"');
      expect(bordHtml).toContain('data-testid="club-bord-tegenstander-systeem-tooltip"');
      // Frequentiestaat van de 6 tafels: beide paarnamen per tafel hebben een directe tooltip
      expect(bordHtml).toContain('data-testid="club-freq-1-ns-systeem-tooltip"');
      expect(bordHtml).toContain('data-testid="club-freq-1-ew-systeem-tooltip"');
      expect(bordHtml).toContain('underline decoration-dotted');
      expect(bordHtml).toContain(verwachtePrefix);

      // Standenoverzicht: paarnamen hebben eveneens directe systeemkaart-tooltip
      const standenHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <ClubCompetitieView clubState={state} initialBordIndex={0} initialDetailTab="standen" />
        </I18nProvider>
      );
      expect(standenHtml).toContain('data-testid="club-stand-speler-paar-systeem-tooltip"');
      expect(standenHtml).toContain(verwachtePrefix);
    }
  });
});
