import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import { HandHistoryView } from '../src/ui/components/HandHistoryView';
import {
  createHandHistoryRecordFromCompletedGame,
  handHistoryRecordToSpelState,
  type HandHistoryRecord,
} from '../src/utils/handHistory';
import {
  bepaalAnalyseToernooiTerugBestemming,
  formatAnalyseToernooiTerugLabel,
  maakNavigatieSnapshot,
  type AnalyseToernooiBronContext,
} from '../src/utils/navigationHistory';
import { Kleur as CardsKleur, Rang } from '../src/types/cards';
import { BodType } from '../src/types/bidding';
import type { CompletedGame } from '../src/types/gameHistory';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { TournamentView } from '../src/ui/TournamentView';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import {
  bepaalEducatiefCommentaarVoorTaal,
  createHistoricalTournamentFromPbn,
  createHistoricalTournamentFromRrs,
} from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import { haalSpelerPositieVoorBord } from '../src/engine/tournament/multiplexClubRotation';

const TEST_HIST_TOERNOOI_PBN = `
[Event "Test Historisch Toernooi"]
[Site "MyBridge"]
[Date "2024.04.01"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.AKQ.AKQ.AKQ T987.JT9.JT9.JT9 6543.876.876.876 2.5432.5432.5432"]
[Contract "3NT"]
[Declarer "S"]
[Score "NS 400"]

[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:AKQJ.AKQ.AKQ.AKQ T987.JT9.JT9.JT9 6543.876.876.876 2.5432.5432.5432"]
[Contract "4H"]
[Declarer "N"]
[Score "NS 620"]
`;

const TEST_HIST_TOERNOOI = createHistoricalTournamentFromPbn(
  TEST_HIST_TOERNOOI_PBN,
  'test-hist-alleen-zuid'
);

function maakTestSpel(id = 's362-spel-1'): CompletedGame {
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
    id,
    timestamp: Date.UTC(2026, 11, 12, 10, 30, 0),
    boardNumber: 9,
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
    vulnerability: 'EW',
    isRondgepast: false,
    gever: 'Oost',
    modus: 'Paren',
    toernooiNaam: 'Clubavond Test',
    deal: {
      north: rangen.map((rang) => ({ kleur: CardsKleur.Schoppen, rang })),
      east: rangen.map((rang) => ({ kleur: CardsKleur.Harten, rang })),
      south: rangen.map((rang) => ({ kleur: CardsKleur.Ruiten, rang })),
      west: rangen.map((rang) => ({ kleur: CardsKleur.Klaveren, rang })),
    },
    biedverloop: [
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 3, isSansAtout: true, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    slagen: [
      {
        slagNummer: 1,
        uitkomst: 'West',
        leadKleur: CardsKleur.Klaveren,
        troefKleur: null,
        kaarten: [
          { speler: 'West', kaart: { kleur: CardsKleur.Klaveren, rang: Rang.Aas } },
          { speler: 'Noord', kaart: { kleur: CardsKleur.Schoppen, rang: Rang.Twee } },
          { speler: 'Oost', kaart: { kleur: CardsKleur.Harten, rang: Rang.Twee } },
          { speler: 'Zuid', kaart: { kleur: CardsKleur.Ruiten, rang: Rang.Twee } },
        ],
        winnaar: 'West',
      },
    ],
  };
}

describe('Sessie 362 — Opnieuw spelen vanuit Geschiedenis & Terugweg vanuit Analysetafel (NL / EN / FR)', () => {
  afterEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Opnieuw spelen vanuit Spelgeschiedenis op de speeltafel', () => {
    it('converteert een HandHistoryRecord via handHistoryRecordToSpelState naar een schone SpelState voor de speeltafel', () => {
      const record: HandHistoryRecord = createHandHistoryRecordFromCompletedGame(
        maakTestSpel('s362-hist-conv')
      );

      const spelState = handHistoryRecordToSpelState(record);

      expect(spelState.board).toBe(9);
      expect(spelState.dealer).toBe('E');
      expect(spelState.vulnerable).toBe('EW');
      expect(spelState.event).toBe('Clubavond Test');
      expect(spelState.deal.north).toHaveLength(13);
      expect(spelState.deal.east).toHaveLength(13);
      expect(spelState.deal.south).toHaveLength(13);
      expect(spelState.deal.west).toHaveLength(13);
      // Nieuw spel vanaf het begin op de speeltafel: geen vooringevulde biedingen, contract of slagen
      expect(spelState.bids).toBeUndefined();
      expect(spelState.contract).toBeUndefined();
      expect(spelState.play).toBeUndefined();
      // Originele deal in het geschiedenisrecord wordt niet gemuteerd
      expect(spelState.deal.north).not.toBe(record.deal.north);
    });

    it.each([
      { taal: 'nl' as const, label: 'Speel opnieuw' },
      { taal: 'en' as const, label: 'Play again' },
      { taal: 'fr' as const, label: 'Rejouer' },
    ])(
      'toont een rustige directe Speel opnieuw-knop in HandHistoryView voor taal $taal (B16)',
      ({ taal, label }) => {
        stelActieveTaalIn(taal);
        const rec = createHandHistoryRecordFromCompletedGame(maakTestSpel(`s362-btn-${taal}`));

        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <HandHistoryView
              recordsOverride={[rec]}
              onOpenInAnalysetafel={() => {}}
              onOpenInHandwerkplaats={() => {}}
              onSpeelOpnieuwAanTafel={() => {}}
            />
          </I18nProvider>
        );

        expect(html).toContain(`data-testid="history-speel-opnieuw-${rec.id}"`);
        expect(html).toContain(label);
        expect(html).not.toContain('spelgeschiedenis.speelOpnieuw');
      }
    );

    it('koppelt onSpeelOpnieuwAanTafel in App.tsx door naar AnalyseAndComposerView en laadt het spel op de speeltafel', () => {
      const appBron = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
      expect(appBron).toContain('handHistoryRecordToSpelState');
      expect(appBron).toContain('onSpeelOpnieuwAanTafel=');
      expect(nlVertalingen.spelgeschiedenis.speelOpnieuw).toBe('Speel opnieuw');
      expect(enVertalingen.spelgeschiedenis?.speelOpnieuw).toBe('Play again');
      expect(frVertalingen.spelgeschiedenis?.speelOpnieuw).toBe('Rejouer');
    });
  });

  describe('2. Contextuele terugweg vanuit Analysetafel naar Toernooi / Competitie / Clubzitting (NL / EN / FR)', () => {
    it('bepaalt voor Competitie, Clubzitting en Historisch Toernooi de juiste terugbestemming en vertaalde labels', () => {
      const bronCompetitie: AnalyseToernooiBronContext = {
        modus: 'clubcompetitie',
        bordNummer: 4,
        boardIndex: 3,
      };
      const bronClubzitting: AnalyseToernooiBronContext = {
        modus: 'clubavond',
        bordNummer: 7,
        boardIndex: 6,
      };
      const bronHistorisch: AnalyseToernooiBronContext = {
        modus: 'training',
        bordNummer: 2,
        boardIndex: 1,
      };

      expect(bepaalAnalyseToernooiTerugBestemming(bronCompetitie)).toEqual({
        terugDoel: 'competitie',
        toernooiSubTab: 'clubcompetitie',
      });
      expect(bepaalAnalyseToernooiTerugBestemming(bronClubzitting)).toEqual({
        terugDoel: 'clubzitting',
        toernooiSubTab: 'clubavond',
      });
      expect(bepaalAnalyseToernooiTerugBestemming(bronHistorisch)).toEqual({
        terugDoel: 'historischToernooi',
        toernooiSubTab: 'training',
      });
      expect(bepaalAnalyseToernooiTerugBestemming(null)).toEqual({
        terugDoel: null,
        toernooiSubTab: null,
      });

      expect(formatAnalyseToernooiTerugLabel(bronCompetitie, 'nl')).toBe('Terug naar Competitie');
      expect(formatAnalyseToernooiTerugLabel(bronCompetitie, 'en')).toBe('Back to Competition');
      expect(formatAnalyseToernooiTerugLabel(bronCompetitie, 'fr')).toBe('Retour à la compétition');

      expect(formatAnalyseToernooiTerugLabel(bronClubzitting, 'nl')).toBe('Terug naar Clubzitting');
      expect(formatAnalyseToernooiTerugLabel(bronClubzitting, 'en')).toBe('Back to Club Session');
      expect(formatAnalyseToernooiTerugLabel(bronClubzitting, 'fr')).toBe(
        'Retour à la séance de club'
      );

      expect(formatAnalyseToernooiTerugLabel(bronHistorisch, 'nl')).toBe(
        'Terug naar Historisch Toernooi'
      );
      expect(formatAnalyseToernooiTerugLabel(bronHistorisch, 'en')).toBe(
        'Back to Historical Tournament'
      );
      expect(formatAnalyseToernooiTerugLabel(bronHistorisch, 'fr')).toBe(
        'Retour au tournoi historique'
      );
    });

    it.each([
      {
        modus: 'clubcompetitie' as const,
        taal: 'nl' as const,
        label: 'Terug naar Competitie',
      },
      {
        modus: 'clubcompetitie' as const,
        taal: 'en' as const,
        label: 'Back to Competition',
      },
      {
        modus: 'clubcompetitie' as const,
        taal: 'fr' as const,
        label: 'Retour à la compétition',
      },
      {
        modus: 'clubavond' as const,
        taal: 'nl' as const,
        label: 'Terug naar Clubzitting',
      },
      {
        modus: 'clubavond' as const,
        taal: 'en' as const,
        label: 'Back to Club Session',
      },
      {
        modus: 'clubavond' as const,
        taal: 'fr' as const,
        label: 'Retour à la séance de club',
      },
      {
        modus: 'training' as const,
        taal: 'nl' as const,
        label: 'Terug naar Historisch Toernooi',
      },
      {
        modus: 'training' as const,
        taal: 'en' as const,
        label: 'Back to Historical Tournament',
      },
      {
        modus: 'training' as const,
        taal: 'fr' as const,
        label: 'Retour au tournoi historique',
      },
    ])(
      'AnalyseAndComposerView toont voor bron $modus in $taal de directe terugknop "$label" (ook als vorigeSnapshot de speeltafel was)',
      ({ modus, taal, label }) => {
        stelActieveTaalIn(taal);
        const vorigeSpeeltafelSnapshot = maakNavigatieSnapshot({
          actieveTab: 'spelen',
          speelModus: 'tafel',
          analyseSubTab: 'kaartentafel',
          toernooiSubTab: modus,
          bordActief: modus === 'clubcompetitie' ? 'club' : 'toernooi',
        });

        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <AnalyseAndComposerView
              actieveSubTab="kaartentafel"
              toernooiBronContext={{ modus, bordNummer: 4, boardIndex: 3 }}
              onTerugNaarToernooiBron={() => {}}
              onTerug={() => {}}
              vorigeSnapshot={vorigeSpeeltafelSnapshot}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="analyse-terug-btn"');
        expect(html).toContain(label);
        expect(html).not.toContain('analysetafel.terugNaar');
      }
    );

    it('bewaart broncontext in App.tsx en TournamentView voor Competitie, Clubzitting en Historisch Toernooi', () => {
      const appBron = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
      const tournamentViewBron = readFileSync(
        resolve(process.cwd(), 'src/ui/TournamentView.tsx'),
        'utf-8'
      );

      expect(appBron).toContain('analyseToernooiBronContext');
      expect(appBron).toContain('handleReplayClubBordInAnalysetafel');
      expect(appBron).toContain('handleTerugNaarToernooiBron');
      expect(tournamentViewBron).toContain('onReplayClubBordInAnalysetafel');
    });
  });

  describe('3. Regressie: "Alleen Zuid spelen" onderdrukt willekeurig paarnummer en houdt speler altijd op Zuid (NL / EN / FR)', () => {
    it('toont geen paarnummer-badge en blijft Zuid/NS in TournamentTraining zelfs als standing een EW-paarnummer bevat', () => {
      const ewPaarOpBord1 =
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find(
          (p) => haalSpelerPositieVoorBord(p, 1).lijn === 'EW'
        ) ?? 2;
      const standingMetPaar = createInitialTournamentStanding(2, TEST_HIST_TOERNOOI.id, {
        spelerPaarNummer: ewPaarOpBord1,
      });

      const gevallen = [
        { taal: 'nl' as const, verwachtLijn: 'Jij speelt NZ (Zuid)', verbodenPaar: `Paar ${ewPaarOpBord1}` },
        { taal: 'en' as const, verwachtLijn: 'You play NS (South)', verbodenPaar: `Pair ${ewPaarOpBord1}` },
        { taal: 'fr' as const, verwachtLijn: 'Vous jouez NS (Sud)', verbodenPaar: `Paire ${ewPaarOpBord1}` },
      ];

      for (const { taal, verwachtLijn, verbodenPaar } of gevallen) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <TournamentTraining
              tournament={TEST_HIST_TOERNOOI}
              standing={standingMetPaar}
              spelerPaarNummer={ewPaarOpBord1}
              alleenZuid={true}
            />
          </I18nProvider>
        );

        expect(html).not.toContain('data-testid="toernooi-paar-badge"');
        expect(html).not.toContain(verbodenPaar);
        const badgeMatch = html.match(/data-testid="speler-lijn-badge"[^>]*>(.*?)<\/span>/);
        expect(badgeMatch?.[1]).toBe(verwachtLijn);
      }
    });

    it('accepteert gecontroleerde alleenZuid-props in TournamentView en geeft geen paarnummer door wanneer Alleen Zuid actief is', () => {
      const ewPaarOpBord1 =
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find(
          (p) => haalSpelerPositieVoorBord(p, 1).lijn === 'EW'
        ) ?? 2;
      const standingMetPaar = createInitialTournamentStanding(2, TEST_HIST_TOERNOOI.id, {
        spelerPaarNummer: ewPaarOpBord1,
      });

      stelActieveTaalIn('nl');
      const htmlMetToernooi = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView
            initialSubTab="training"
            tournament={TEST_HIST_TOERNOOI}
            standing={standingMetPaar}
            alleenZuid={true}
            onAlleenZuidChange={() => {}}
          />
        </I18nProvider>
      );

      expect(htmlMetToernooi).toContain('data-testid="toernooi-alleen-zuid-toggle"');
      expect(htmlMetToernooi).toMatch(/data-testid="toernooi-alleen-zuid-toggle"[^>]*checked=""/);
      expect(htmlMetToernooi).not.toContain('data-testid="toernooi-paar-badge"');
      expect(htmlMetToernooi).not.toContain(`Paar ${ewPaarOpBord1}`);
      const badgeMatch = htmlMetToernooi.match(/data-testid="speler-lijn-badge"[^>]*>(.*?)<\/span>/);
      expect(badgeMatch?.[1]).toBe('Jij speelt NZ (Zuid)');
    });

    it('bewaart historischAlleenZuid in App.tsx over speeltafelbezoek heen en slaat geen paarnummer op bij Alleen Zuid', () => {
      const appBron = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
      const tournamentViewBron = readFileSync(
        resolve(process.cwd(), 'src/ui/TournamentView.tsx'),
        'utf-8'
      );

      expect(appBron).toContain('historischAlleenZuid');
      expect(appBron).toContain('handleHistorischAlleenZuidChange');
      expect(appBron).toContain('alleenZuid={historischAlleenZuid}');
      expect(appBron).toContain('onAlleenZuidChange={handleHistorischAlleenZuidChange}');
      expect(appBron).toContain('historischAlleenZuid ? undefined : kiesWillekeurigPaarNummer()');
      expect(appBron).toContain("playerSeat: historischAlleenZuid ? 'S' : undefined");
      expect(appBron).toContain("playedLine: historischAlleenZuid ? 'NS' : undefined");
      expect(appBron).toMatch(/historischAlleenZuid\s*\?\s*'Zuid'/);
      expect(tournamentViewBron).toContain('effectiveAlleenZuid ? undefined : kiesWillekeurigPaarNummer()');
    });
  });

  describe('4. Historisch Toernooischerm — geen Zaalresultaten per Tafel, vaste commentaarplek & taalspecifiek commentaar uitsluitend voor .rrs (NL/EN/FR)', () => {
    const PBN_MET_SCORETABLE_EN_BRACE_COMMENTAAR = `
[Event "Historisch Simultané Test"]
[Site "BridgePlus"]
[Date "2015.01.08"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.AKQ.AKQ.AKQ T987.JT9.JT9.JT9 6543.876.876.876 2.5432.5432.5432"]
[Contract "3NT"]
[Declarer "S"]
[Score "NS 400"]
[ScoreTable "Multiplicity\\4R;Score_NS\\6R;Percentage_NS\\6R;Percentage_EW\\6R;IMP_NS\\5R"]
  12    430  85.00  15.00   +1
  20    400  50.00  50.00    0
{Standaard PBN brace-commentaar voor bord 1 met ♠A.}
`;

    const RRS_MET_MEERTALIG_COMMENTAAR = `
[Tour]
Event=Historisch RRS Test
Date=2015.01.08
Pairs=100
Num Board=1
[Board 1]
deal=N:AKQJ.AKQ.AKQ.AKQ T987.JT9.JT9.JT9 6543.876.876.876 2.5432.5432.5432
Dealer=N
vulnab=None
Bidding=^^3NT
Contract=3NT
Declarer=S
NrTricks=9
ParScNS=400
comment=Commentaire français pour la donne 1 avec $A.
comment_NL=Nederlandse toelichting voor bord 1 met ♠A.
comment_EN=English commentary for board 1 with ♠A.
comment_FR=Commentaire français pour la donne 1 avec ♠A.
fnr=1
fr1= 20 ^ 400 ^ 0 ^ 50,0 ^ 50,0 ^ 0 ^ 0 ^ 0 ^ 0
`;

    it('toont nooit het blok Zaalresultaten per Tafel op het Historisch Toernooischerm, ook niet bij PBN met ScoreTable (NL/EN/FR)', () => {
      const tour = createHistoricalTournamentFromPbn(
        PBN_MET_SCORETABLE_EN_BRACE_COMMENTAAR,
        'hist-geen-zaalresultaten'
      );
      expect(tour.boards[0].tableResults?.length).toBeGreaterThan(0);

      const standing = recordBoardResult(
        createInitialTournamentStanding(1, tour.id),
        tour.boards[0],
        400,
        { contract: '3NT', declarer: 'S', tricks: 9, playerSeat: 'S', playedLine: 'NS' }
      );

      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <TournamentTraining tournament={tour} initialStanding={standing} hideTopScoringBar={true} />
          </I18nProvider>
        );

        expect(html).not.toContain('data-testid="historisch-zaalresultaten-uitklap"');
        expect(html).not.toContain('data-testid="zaalresultaten-tabel"');
        expect(html).not.toContain('Zaalresultaten per Tafel');
        expect(html).not.toContain('Table Results');
        expect(html).not.toContain('Résultats par table');
      }
    });

    it('plaatst het educatief commentaar bij PBN en RRS op dezelfde vaste plek boven actief-bord-arena en toont voor .rrs de doeltaal in NL/EN/FR', () => {
      // 1) PBN: standaard brace-commentaar boven actief-bord-arena (zonder ingeklapte uitklap)
      const pbnTour = createHistoricalTournamentFromPbn(
        PBN_MET_SCORETABLE_EN_BRACE_COMMENTAAR,
        'hist-pbn-commentaar-plek'
      );
      const pbnStanding = recordBoardResult(
        createInitialTournamentStanding(1, pbnTour.id),
        pbnTour.boards[0],
        400,
        { contract: '3NT', declarer: 'S', tricks: 9, playerSeat: 'S', playedLine: 'NS' }
      );
      stelActieveTaalIn('nl');
      const pbnHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentTraining tournament={pbnTour} initialStanding={pbnStanding} hideTopScoringBar={true} />
        </I18nProvider>
      );
      expect(pbnHtml).not.toContain('data-testid="historisch-commentaar-uitklap"');
      expect(pbnHtml).toContain('data-testid="educatief-commentaar-sectie"');
      expect(pbnHtml).toContain('Standaard PBN brace-commentaar voor bord 1 met ♠A.');
      expect(pbnHtml.indexOf('data-testid="actief-bord-arena"')).toBeLessThan(
        pbnHtml.indexOf('data-testid="educatief-commentaar-sectie"')
      );
      expect(pbnHtml.indexOf('data-testid="educatief-commentaar-sectie"')).toBeLessThan(
        pbnHtml.indexOf('data-testid="frequentiestaat-sectie"')
      );

      // 2) RRS: taalspecifieke comment_NL / comment_EN / comment_FR in doeltaal op vaste plek
      const rrsTour = createHistoricalTournamentFromRrs(
        RRS_MET_MEERTALIG_COMMENTAAR,
        'hist-rrs-commentaar-plek'
      );
      const rrsStanding = recordBoardResult(
        createInitialTournamentStanding(1, rrsTour.id),
        rrsTour.boards[0],
        400,
        { contract: '3NT', declarer: 'S', tricks: 9, playerSeat: 'S', playedLine: 'NS' }
      );

      const verwachtPerTaal: Array<{
        taal: 'nl' | 'en' | 'fr';
        verwacht: string;
        verboden: string[];
      }> = [
        {
          taal: 'nl',
          verwacht: 'Nederlandse toelichting voor bord 1 met ♠A.',
          verboden: ['English commentary for board 1', 'Commentaire français pour la donne 1'],
        },
        {
          taal: 'en',
          verwacht: 'English commentary for board 1 with ♠A.',
          verboden: ['Nederlandse toelichting voor bord 1', 'Commentaire français pour la donne 1'],
        },
        {
          taal: 'fr',
          verwacht: 'Commentaire français pour la donne 1 avec ♠A.',
          verboden: ['Nederlandse toelichting voor bord 1', 'English commentary for board 1'],
        },
      ];

      for (const { taal, verwacht, verboden } of verwachtPerTaal) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <TournamentTraining tournament={rrsTour} initialStanding={rrsStanding} hideTopScoringBar={true} />
          </I18nProvider>
        );

        expect(html).not.toContain('data-testid="historisch-commentaar-uitklap"');
        expect(html).toContain('data-testid="educatief-commentaar-sectie"');
        expect(html).toContain(verwacht);
        for (const andereTaalTekst of verboden) {
          expect(html).not.toContain(andereTaalTekst);
        }

        const idxCommentaar = html.indexOf('data-testid="educatief-commentaar-sectie"');
        const idxArena = html.indexOf('data-testid="actief-bord-arena"');
        const idxFreq = html.indexOf('data-testid="frequentiestaat-sectie"');
        expect(idxCommentaar).toBeGreaterThan(-1);
        expect(idxArena).toBeGreaterThan(-1);
        expect(idxFreq).toBeGreaterThan(-1);
        expect(idxArena).toBeLessThan(idxCommentaar);
        expect(idxCommentaar).toBeLessThan(idxFreq);
      }
    });

    it('geeft een gelokaliseerde fallback in NL/EN/FR wanneer een bord geen commentaar heeft', () => {
      expect(bepaalEducatiefCommentaarVoorTaal({}, 'nl')).toBe(
        'Geen educatief commentaar beschikbaar voor dit bord.'
      );
      expect(bepaalEducatiefCommentaarVoorTaal({}, 'en')).toBe(
        'No educational commentary available for this board.'
      );
      expect(bepaalEducatiefCommentaarVoorTaal({}, 'fr')).toBe(
        'Aucun commentaire pédagogique disponible pour cette donne.'
      );
    });

    it('bevat geen niet-standaard Comment_NL/EN/FR-tags in PBN-voorbeeldtoernooien en negeert deze in PBN-parser, terwijl .rrs-voorbeeldtoernooien wel meertalig (NL/EN/FR) commentaar bevatten', () => {
      for (const pbnBestand of [
        'public/data/tournaments/150108R_1531.pbn',
        'public/data/tournaments/150109R_1532.pbn',
        'public/data/tournaments/voorbeeld-viertallen-imp.pbn',
        'examples/tournaments/voorbeeld-viertallen-imp.pbn',
      ]) {
        const tekst = readFileSync(resolve(process.cwd(), pbnBestand), 'utf-8');
        expect(tekst).not.toMatch(/\[Comment_(NL|EN|FR)\s+"/i);
        const tour = createHistoricalTournamentFromPbn(tekst, pbnBestand);
        expect(tour.boards.length).toBeGreaterThan(0);
        expect(tour.boards[0].commentNl).toBeUndefined();
        expect(tour.boards[0].commentEn).toBeUndefined();
      }

      // PBN-parser negeert eventuele niet-standaard [Comment_NL/EN/FR]-tags
      const pbnMetNietStandaardTag = `
[Event "Niet-standaard tag test"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.AKQ.AKQ.AKQ T987.JT9.JT9.JT9 6543.876.876.876 2.5432.5432.5432"]
[Comment_NL "Mag niet geparsed worden"]
[Comment_EN "Should be ignored"]
[Comment_FR "Doit être ignoré"]
`;
      const tourZonderBrace = createHistoricalTournamentFromPbn(pbnMetNietStandaardTag, 'ignore-nonstandard');
      expect(tourZonderBrace.boards[0].comment).toBeUndefined();
      expect(tourZonderBrace.boards[0].commentNl).toBeUndefined();
      expect(tourZonderBrace.boards[0].commentEn).toBeUndefined();
      expect(tourZonderBrace.boards[0].commentFr).toBeUndefined();

      // Alleen .rrs-bestanden leveren taalspecifiek NL/EN/FR commentaar
      for (const rrsBestand of [
        'public/data/tournaments/150108R_1531.rrs',
        'public/data/tournaments/150109R_1532.rrs',
      ]) {
        const tekst = readFileSync(resolve(process.cwd(), rrsBestand), 'utf-8');
        const tour = createHistoricalTournamentFromRrs(tekst, rrsBestand);
        const bord1 = tour.boards[0];

        const nl = bepaalEducatiefCommentaarVoorTaal(bord1, 'nl');
        const en = bepaalEducatiefCommentaarVoorTaal(bord1, 'en');
        const fr = bepaalEducatiefCommentaarVoorTaal(bord1, 'fr');

        expect(nl.length).toBeGreaterThan(20);
        expect(en.length).toBeGreaterThan(20);
        expect(fr.length).toBeGreaterThan(20);
        expect(nl).not.toBe(fr);
        expect(en).not.toBe(fr);
        expect(nl).not.toBe(en);
      }
    });
  });
});
