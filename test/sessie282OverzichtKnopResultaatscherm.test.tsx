import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import { GameTable } from '../src/ui/components/GameTable';
import { bepaalActieveToernooiTerugBestemming } from '../src/utils/navigationHistory';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import {
  extraheerClubavondOverzicht,
  maakClubavondSpeelContext,
} from '../src/engine/tournament/clubavondReplay';
import type { FinalContract } from '../src/types/bidding';

const CONTRACT_3SA_ZUID: FinalContract = {
  level: 3,
  suit: 'notrump',
  declarer: 'south',
  isDouble: false,
  isRedouble: false,
  bod: { bieder: 'south', niveau: 3, kleur: 'notrump' },
};

const MINI_CLUBZITTING_PBN = `
[Event "Clubzitting Test 282"]
[Site "MyBridge"]
[Date "2026.12.02"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.AK2.32.AKQ2 987.Q987.Q98.987 6543.6543.AKJ.65 JT.JT.T7654.JT43"]
[Scoring "MP"]
[ScoreTable "Section\\1L;PairId_NS\\2R;PairId_EW\\2R;Contract\\5L;Declarer\\1R;Result\\2R;Score_NS\\6R;Score_EW\\6R"]
A 1 2 3NT S 9 400 0
`;

describe('Sessie 282 — Gele knop "Overzicht" op gedeeld resultaatscherm & modus-afhankelijke terugkeer (NL / EN / FR)', () => {
  it('1. toont op ScoreScreen altijd het beknopte label "Overzicht" / "Overview" / "Aperçu" voor Historisch Toernooi, Clubzitting en Clubcompetitie', () => {
    const gevallen: Array<{
      taal: 'nl' | 'en' | 'fr';
      verwachtLabel: string;
      verbodenLabel: string;
      isClubzitting: boolean;
    }> = [
      {
        taal: 'nl',
        verwachtLabel: 'Overzicht',
        verbodenLabel: 'Terug naar Toernooioverzicht',
        isClubzitting: false,
      },
      {
        taal: 'nl',
        verwachtLabel: 'Overzicht',
        verbodenLabel: 'Terug naar de clubzitting',
        isClubzitting: true,
      },
      {
        taal: 'en',
        verwachtLabel: 'Overview',
        verbodenLabel: 'Back to Tournament Overview',
        isClubzitting: false,
      },
      {
        taal: 'en',
        verwachtLabel: 'Overview',
        verbodenLabel: 'Back to Club Session',
        isClubzitting: true,
      },
      {
        taal: 'fr',
        verwachtLabel: 'Aperçu',
        verbodenLabel: 'Retour au tournoi',
        isClubzitting: false,
      },
      {
        taal: 'fr',
        verwachtLabel: 'Aperçu',
        verbodenLabel: 'Retour à la séance club',
        isClubzitting: true,
      },
    ];

    for (const geval of gevallen) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={geval.taal}>
          <ScoreScreen
            contract={CONTRACT_3SA_ZUID}
            tricksMade={9}
            vulnerability="None"
            boardNumber={1}
            isToernooiModus={true}
            isClubzitting={geval.isClubzitting}
            onNieuwSpel={() => {}}
            onTerugNaarToernooi={() => {}}
            onBekijkAnalyse={() => {}}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="terug-naar-toernooi-btn"');
      expect(html).toContain(`<span>${geval.verwachtLabel}</span>`);
      expect(html).not.toContain(geval.verbodenLabel);
      expect(html).toContain('data-testid="bekijk-biedverloop-analyse-btn"');
    }
  });

  it('2. verbergt de gele Overzicht-knop in vrij spel (isToernooiModus=false)', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ScoreScreen
          contract={CONTRACT_3SA_ZUID}
          tricksMade={9}
          vulnerability="None"
          boardNumber={1}
          isToernooiModus={false}
          onNieuwSpel={() => {}}
          onTerugNaarToernooi={() => {}}
        />
      </I18nProvider>
    );

    expect(html).not.toContain('data-testid="terug-naar-toernooi-btn"');
  });

  it('3. bepaalt voor alle drie de modi exact dezelfde modus-afhankelijke bestemming (Clubcompetitie, Clubzitting, Historisch Toernooi)', () => {
    expect(
      bepaalActieveToernooiTerugBestemming({
        heeftClubCompetitieBord: true,
        heeftClubzittingContext: false,
        heeftHistorischToernooiBord: false,
      })
    ).toEqual({
      terugDoel: 'competitie',
      toernooiSubTab: 'clubcompetitie',
    });

    expect(
      bepaalActieveToernooiTerugBestemming({
        heeftClubCompetitieBord: false,
        heeftClubzittingContext: true,
        heeftHistorischToernooiBord: true,
      })
    ).toEqual({
      terugDoel: 'clubzitting',
      toernooiSubTab: 'clubavond',
    });

    expect(
      bepaalActieveToernooiTerugBestemming({
        heeftClubCompetitieBord: false,
        heeftClubzittingContext: false,
        heeftHistorischToernooiBord: true,
      })
    ).toEqual({
      terugDoel: 'toernooi',
      toernooiSubTab: 'training',
    });

    expect(
      bepaalActieveToernooiTerugBestemming({
        heeftClubCompetitieBord: false,
        heeftClubzittingContext: false,
        heeftHistorischToernooiBord: false,
      })
    ).toEqual({
      terugDoel: 'overzicht',
      toernooiSubTab: null,
    });
  });

  it('4. houdt linksboven de contextuele terugknop (Competitie / Clubzitting / Toernooi) én rechtsonder Analyse intact naast de gele knop Overzicht', () => {
    const tour = createHistoricalTournamentFromPbn(MINI_CLUBZITTING_PBN, 'zitting-282');
    const overzicht = extraheerClubavondOverzicht(tour);
    const paar = overzicht.paren[0];
    const bord = paar.borden[0];
    const clubzittingCtx = maakClubavondSpeelContext(tour, paar, bord);

    const handen = {
      Noord: bord.board.deal.north,
      Oost: bord.board.deal.east,
      Zuid: bord.board.deal.south,
      West: bord.board.deal.west,
    };

    const competitieHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={handen}
          gever="Noord"
          vulnerability="None"
          boardNumber={1}
          isToernooiModus={true}
          terugDoel="competitie"
          initialFinalContract={CONTRACT_3SA_ZUID}
          initialSlagenStand={{ nz: 9, ow: 4 }}
          initialResultaatGeopend={true}
          onTerugNaarToernooi={() => {}}
          onBekijkAnalyse={() => {}}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      </I18nProvider>
    );
    expect(competitieHtml).toContain('Terug naar Competitie');
    expect(competitieHtml).toContain('<span>Overzicht</span>');
    expect(competitieHtml).not.toContain('Terug naar Toernooioverzicht');
    expect(competitieHtml).toContain('data-testid="bekijk-biedverloop-analyse-btn"');

    const clubzittingHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={handen}
          gever="Noord"
          vulnerability="None"
          boardNumber={1}
          isToernooiModus={true}
          terugDoel="clubzitting"
          clubavondContext={clubzittingCtx}
          initialFinalContract={CONTRACT_3SA_ZUID}
          initialSlagenStand={{ nz: 9, ow: 4 }}
          initialResultaatGeopend={true}
          onTerugNaarToernooi={() => {}}
          onBekijkAnalyse={() => {}}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      </I18nProvider>
    );
    expect(clubzittingHtml).toContain('Terug naar de clubzitting');
    expect(clubzittingHtml).toContain('<span>Overzicht</span>');
    expect(clubzittingHtml).not.toContain('Terug naar Toernooioverzicht');
    expect(clubzittingHtml).toContain('data-testid="bekijk-biedverloop-analyse-btn"');

    const toernooiHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={handen}
          gever="Noord"
          vulnerability="None"
          boardNumber={1}
          isToernooiModus={true}
          terugDoel="toernooi"
          initialFinalContract={CONTRACT_3SA_ZUID}
          initialSlagenStand={{ nz: 9, ow: 4 }}
          initialResultaatGeopend={true}
          onTerugNaarToernooi={() => {}}
          onBekijkAnalyse={() => {}}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      </I18nProvider>
    );
    expect(toernooiHtml).toContain('Terug naar Toernooi');
    expect(toernooiHtml).toContain('<span>Overzicht</span>');
    expect(toernooiHtml).not.toContain('Terug naar Toernooioverzicht');
    expect(toernooiHtml).toContain('data-testid="bekijk-biedverloop-analyse-btn"');
  });
});
