import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';
import {
  bepaalClubRotatieSchema,
  haalSpelerPositieVoorBord,
  kiesWillekeurigPaarNummer,
  formatSpelerLijnTekst,
  formatSpelerPaarTekst,
  bepaalTafelPosities,
} from '../src/engine/tournament/multiplexClubRotation';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import { berekenButlerToernooiStand } from '../src/engine/butlerScoring';
import { berekenTeamsMatchStanding } from '../src/engine/tournament/teamsImpTournament';
import { parseRrsTournament } from '../src/engine/rrsParser';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import { haalVoorbeeldToernooi } from '../src/data/examplesRegistry';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { PlayTable } from '../src/ui/components/PlayTable';
import { GameTable } from '../src/ui/components/GameTable';
import { Kleur, Rang, type Card } from '../src/types/cards';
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

function maakTestHand(kleur: Kleur): Card[] {
  return [
    { kleur, rang: Rang.Aas },
    { kleur, rang: Rang.Heer },
    { kleur, rang: Rang.Vrouw },
    { kleur, rang: Rang.Boer },
    { kleur, rang: Rang.Tien },
    { kleur, rang: Rang.Negen },
    { kleur, rang: Rang.Acht },
    { kleur, rang: Rang.Zeven },
    { kleur, rang: Rang.Zes },
    { kleur, rang: Rang.Vijf },
    { kleur, rang: Rang.Vier },
    { kleur, rang: Rang.Drie },
    { kleur, rang: Rang.Twee },
  ];
}

const vierHanden = {
  Noord: maakTestHand(Kleur.Schoppen),
  Oost: maakTestHand(Kleur.Harten),
  Zuid: maakTestHand(Kleur.Ruiten),
  West: maakTestHand(Kleur.Klaveren),
};

describe('Sessie 213 — Echte Clubavond-rotatie (NBB 12-paren Multiplex + Tafelrotatie NZ/OW)', () => {
  beforeEach(() => {
    localStorageMock.clear();
    stelActieveTaalIn('nl');
  });

  it('1. genereert voor elk paar (1..12) een oplopend gesorteerd 24-spellen NBB Multiplex-schema met blokken van 4 spellen en echte NZ/OW afwisseling', () => {
    expect(kiesWillekeurigPaarNummer(() => 0)).toBe(1);
    expect(kiesWillekeurigPaarNummer(() => 0.999)).toBe(12);

    for (let paar = 1; paar <= 12; paar++) {
      const schema24 = bepaalClubRotatieSchema(paar, 24);
      expect(schema24).toHaveLength(24);
      expect(schema24.map((s) => s.boardNumber)).toEqual(
        Array.from({ length: 24 }, (_, i) => i + 1)
      );

      // Elk paar speelt alle 6 series (A..F) en komt zowel NZ als OW uit
      const seriesGezien = new Set(schema24.map((s) => s.serieLetter));
      expect(seriesGezien).toEqual(new Set(['A', 'B', 'C', 'D', 'E', 'F']));
      const lijnenGezien = new Set(schema24.map((s) => s.lijn));
      expect(lijnenGezien).toEqual(new Set(['NS', 'EW']));

      // Elk blok van 4 spellen heeft één consistente lijn en ronde
      for (let blok = 0; blok < 6; blok++) {
        const slice = schema24.slice(blok * 4, (blok + 1) * 4);
        const lines = new Set(slice.map((s) => s.lijn));
        const rondes = new Set(slice.map((s) => s.rondeNummer));
        expect(lines.size).toBe(1);
        expect(rondes.size).toBe(1);
      }

      // Kortere zittingslengtes (8, 12, 16, 20) vormen exacte prefix van het 24-borden schema
      for (const lengte of [8, 12, 16, 20]) {
        const kort = bepaalClubRotatieSchema(paar, lengte);
        expect(kort).toHaveLength(lengte);
        expect(kort).toEqual(schema24.slice(0, lengte));
      }
    }

    // Langere zitting (>24) roteert netjes door
    const schema28 = bepaalClubRotatieSchema(2, 28);
    expect(schema28).toHaveLength(28);
    expect(schema28[24].boardNumber).toBe(25);
    expect(schema28[24].lijn).toBe(schema28[0].lijn);

    // Zonder paarnummer valt helper veilig terug op NZ / Zuid
    expect(haalSpelerPositieVoorBord(undefined, 17).lijn).toBe('NS');
    expect(haalSpelerPositieVoorBord(undefined, 17).spelerPositieNl).toBe('Zuid');
    // Paar 1 zit op spellen 17-20 (serie E, R6) op OW (West)
    expect(haalSpelerPositieVoorBord(1, 17).lijn).toBe('EW');
    expect(haalSpelerPositieVoorBord(1, 17).spelerPositieNl).toBe('West');
  });

  it('2. roteert PlayTable 90° met de klok mee wanneer speler OW (West) zit en geeft mens bediening over Oost & West', () => {
    expect(bepaalTafelPosities('Zuid')).toEqual({
      onder: 'Zuid',
      links: 'West',
      boven: 'Noord',
      rechts: 'Oost',
    });
    expect(bepaalTafelPosities('West')).toEqual({
      onder: 'West',
      links: 'Noord',
      boven: 'Oost',
      rechts: 'Zuid',
    });

    // West is mens, Oost is leider (partner bovenaan), aanDeBeurt = Oost -> Oost-kaarten moeten open én klikbaar zijn!
    const htmlOostLeider = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[]}
        handSpeler={vierHanden.West}
        aanDeBeurt="Oost"
        onSpeelKaart={() => {}}
        troef={Kleur.Harten}
        contract="4♥ door Oost"
        leider="Oost"
        dummy="West"
        mensPositie="West"
        alleHanden={vierHanden}
        boardNumber={17}
        vulnerability="EW"
      />
    );

    // Positievolgorde in DOM: Boven = Oost, Links = Noord, Rechts = Zuid, Onder = West
    const bovenIdx = htmlOostLeider.indexOf('data-seat-positie="boven"');
    const linksIdx = htmlOostLeider.indexOf('data-seat-positie="links"');
    const rechtsIdx = htmlOostLeider.indexOf('data-seat-positie="rechts"');
    const onderIdx = htmlOostLeider.indexOf('data-seat-positie="onder"');
    expect(bovenIdx).toBeGreaterThan(-1);
    expect(linksIdx).toBeGreaterThan(bovenIdx);
    expect(rechtsIdx).toBeGreaterThan(linksIdx);
    expect(onderIdx).toBeGreaterThan(rechtsIdx);

    expect(htmlOostLeider).toContain('data-seat-positie="boven" data-windrichting="Oost"');
    expect(htmlOostLeider).toContain('data-seat-positie="links" data-windrichting="Noord"');
    expect(htmlOostLeider).toContain('data-seat-positie="rechts" data-windrichting="Zuid"');
    expect(htmlOostLeider).toContain('data-seat-positie="onder" data-windrichting="West"');

    // Zichtbaarheid: Oost (partner-leider) en West (mens) open; Noord & Zuid gesloten!
    expect(htmlOostLeider).toContain('Aas van Harten'); // Oost open
    expect(htmlOostLeider).toContain('Aas van Klaveren'); // West open
    expect(htmlOostLeider).not.toContain('Aas van Schoppen'); // Noord gesloten
    expect(htmlOostLeider).not.toContain('Aas van Ruiten'); // Zuid gesloten

    // Windroos-slag moet geroteerd zijn: boven = Oost, links = Noord, rechts = Zuid, onder = West
    const windroosMatch = htmlOostLeider.match(/data-testid="windroos-slag"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/);
    const windroosBlok = htmlOostLeider.split('data-testid="windroos-slag"')[1].split('centrale-bekijk-resultaat-btn')[0];
    const wOost = windroosBlok.indexOf('data-windrichting="Oost"');
    const wNoord = windroosBlok.indexOf('data-windrichting="Noord"');
    const wZuid = windroosBlok.indexOf('data-windrichting="Zuid"');
    const wWest = windroosBlok.indexOf('data-windrichting="West"');
    expect(windroosMatch).toBeTruthy();
    expect(wOost).toBeLessThan(wNoord);
    expect(wNoord).toBeLessThan(wZuid);
    expect(wZuid).toBeLessThan(wWest);

    // GameTable tijdens veiling met mensPositie="West" in toernooimodus:
    // toont Hand van West, behoudt 4-koloms N O Z W biedtabel, en toont 'Jij speelt OW (West)'
    const htmlGameBidding = renderToStaticMarkup(
      <GameTable
        initialHanden={vierHanden}
        gever="Noord"
        mensPositie="West"
        isToernooiModus={true}
        autoStartVeiling={false}
        boardNumber={17}
      />
    );
    expect(htmlGameBidding).toContain('West');
    expect(htmlGameBidding).toContain('data-testid="hand-beurt-indicator"');
    expect(htmlGameBidding).toContain('Jij speelt OW (West)');
    expect(htmlGameBidding).toContain('data-testid="gametable-speler-lijn-badge"');
  });

  it('3. evalueert Paren (%), Butler (IMP) en Viertallen (IMP) vanuit OW-perspectief wanneer het bord OW gespeeld is', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-213-ew' });
    // Paar 2 speelt Bord 1 als EW!
    // Op Bord 1 in SAMPLE_RRS geeft scoreNs = -430: NS = 48.1%, EW = 51.9%
    let standingEw = createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id, {
      spelerPaarNummer: 2,
    });
    standingEw = recordBoardResult(standingEw, rrsTournament.boards[0], -430, {
      contract: '3NT',
      declarer: 'E',
      tricks: 10,
      playedLine: 'EW',
    });

    // Paren (%): EW krijgt matchpointPctEw (51.9%) i.p.v. NS (48.1%)
    expect(standingEw.results[1].playedLine).toBe('EW');
    expect(standingEw.results[1].matchpointPctEw).toBeCloseTo(51.9, 1);
    expect(standingEw.rollingPercentage).toBeCloseTo(51.9, 1);

    // Butler (IMP): zelfde bord als NS vs als EW moet exact tegengestelde IMP en datum hebben
    const standingNs = recordBoardResult(
      createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id),
      rrsTournament.boards[0],
      -430,
      { contract: '3NT', declarer: 'E', tricks: 10 }
    );
    const butlerNs = berekenButlerToernooiStand(rrsTournament, standingNs.results);
    const butlerEw = berekenButlerToernooiStand(rrsTournament, standingEw.results, {
      spelerPaarNummer: 2,
    });
    expect(butlerEw.boardResults[0].datumScore).toBe(-butlerNs.boardResults[0].datumScore);
    expect(butlerEw.boardResults[0].verschil).toBe(-butlerNs.boardResults[0].verschil);
    expect(butlerEw.boardResults[0].imps).toBe(-butlerNs.boardResults[0].imps);

    // Viertallen (IMP): vergelijk EW Open (-scoreNs) met EW Gesloten (-closedScoreNs)
    const teamsVoorbeeld = haalVoorbeeldToernooi('viertallen')!;
    const teamsTour = createHistoricalTournamentFromPbn(teamsVoorbeeld.pbnRaw, teamsVoorbeeld.id);
    const teamsStandingNs = recordBoardResult(
      createInitialTournamentStanding(teamsTour.numBoards, teamsTour.id),
      teamsTour.boards[0],
      400,
      { contract: '3NT', declarer: 'S', tricks: 9 }
    );
    const teamsStandingEw = recordBoardResult(
      createInitialTournamentStanding(teamsTour.numBoards, teamsTour.id, { spelerPaarNummer: 2 }),
      teamsTour.boards[0],
      400,
      { contract: '3NT', declarer: 'S', tricks: 9, playedLine: 'EW' }
    );

    const matchNs = berekenTeamsMatchStanding(teamsTour, teamsStandingNs.results);
    const matchEw = berekenTeamsMatchStanding(teamsTour, teamsStandingEw.results, {
      spelerPaarNummer: 2,
    });
    expect(matchNs.boardComparisons[0].imps).toBe(13);
    expect(matchEw.boardComparisons[0].puntenVerschil).toBe(-800);
    expect(matchEw.boardComparisons[0].imps).toBe(-13);
    expect(matchEw.saldoImps).toBe(-13);
  });

  it('4. toont actieve lijnindicator in NL/EN/FR, 8-spellen optie en OW-scoreweergave in TournamentTraining', () => {
    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-213-ui' });
    // Paar 2 zit op bord 1 (index 0) op EW (West), en op bord 9 (index 8) op NS (Zuid)!
    const standingEw = recordBoardResult(
      createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id, {
        spelerPaarNummer: 2,
      }),
      rrsTournament.boards[0],
      -430,
      { contract: '3NT', declarer: 'E', tricks: 10, playedLine: 'EW' }
    );

    expect(formatSpelerLijnTekst('NS', 'nl')).toBe('Jij speelt NZ (Zuid)');
    expect(formatSpelerLijnTekst('EW', 'nl')).toBe('Jij speelt OW (West)');
    expect(formatSpelerLijnTekst('NS', 'en')).toBe('You play NS (South)');
    expect(formatSpelerLijnTekst('EW', 'en')).toBe('You play EW (West)');
    expect(formatSpelerLijnTekst('NS', 'fr')).toBe('Vous jouez NS (Sud)');
    expect(formatSpelerLijnTekst('EW', 'fr')).toBe('Vous jouez EO (Ouest)');

    // NL - EW bord 1
    stelActieveTaalIn('nl');
    const htmlNlEw = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentTraining
          tournament={rrsTournament}
          initialBoardIndex={0}
          initialStanding={standingEw}
          initialScoringMethod="matchpoints"
        />
      </I18nProvider>
    );
    const htmlNlEwSpelen = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentTraining
          tournament={rrsTournament}
          initialBoardIndex={0}
          initialStanding={standingEw}
          initialScoringMethod="matchpoints"
          initialBoardTab="spelen"
        />
      </I18nProvider>
    );
    expect(htmlNlEw).toContain('data-testid="speler-lijn-badge"');
    expect(htmlNlEw).toContain('Jij speelt OW (West)');
    expect(htmlNlEw).toContain('8 spellen');
    expect(htmlNlEwSpelen).toContain('Behaalde OW-Score:');
    expect(htmlNlEw).toContain('data-active-kolom="pct-ew"');
    expect(htmlNlEw).toContain('51,9%');

    // EN - NS bord 9 (Paar 2 in serie C zit NS)
    stelActieveTaalIn('en');
    const htmlEnNs = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <TournamentTraining
          tournament={rrsTournament}
          initialBoardIndex={8}
          initialStanding={standingEw}
          initialScoringMethod="matchpoints"
        />
      </I18nProvider>
    );
    expect(htmlEnNs).toContain('You play NS (South)');
    expect(htmlEnNs).toContain('8 boards');

    // FR - EW bord 1
    stelActieveTaalIn('fr');
    const htmlFrEwSpelen = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <TournamentTraining
          tournament={rrsTournament}
          initialBoardIndex={0}
          initialStanding={standingEw}
          initialScoringMethod="matchpoints"
          initialBoardTab="spelen"
        />
      </I18nProvider>
    );
    expect(htmlFrEwSpelen).toContain('Vous jouez EO (Ouest)');
    expect(htmlFrEwSpelen).toContain('8 donnes');
    expect(htmlFrEwSpelen).toContain('Score EO obtenu :');
  });

  it('5. toont het toebedeelde paarnummer duidelijk in NL/EN/FR in de toernooibanner, bordstepper en op de speeltafel', () => {
    expect(formatSpelerPaarTekst(7, 'nl')).toBe('Paar 7');
    expect(formatSpelerPaarTekst(7, 'en')).toBe('Pair 7');
    expect(formatSpelerPaarTekst(7, 'fr')).toBe('Paire 7');

    const rrsTournament = parseRrsTournament(SAMPLE_RRS, { id: 'rrs-213-paar-badge' });
    const standingPaar5 = createInitialTournamentStanding(rrsTournament.numBoards, rrsTournament.id, {
      spelerPaarNummer: 5,
    });

    // Paren (NL)
    stelActieveTaalIn('nl');
    const htmlParenNl = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentTraining
          tournament={rrsTournament}
          initialBoardIndex={0}
          initialStanding={standingPaar5}
          initialScoringMethod="matchpoints"
        />
      </I18nProvider>
    );
    expect(htmlParenNl).toContain('data-testid="toernooi-paar-badge"');
    expect(htmlParenNl).toContain('Paar 5');
    expect(htmlParenNl).toContain('Paar 5 · Jij speelt');

    // Butler (EN)
    stelActieveTaalIn('en');
    const htmlButlerEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <TournamentTraining
          tournament={rrsTournament}
          initialBoardIndex={0}
          initialStanding={standingPaar5}
          initialScoringMethod="butler"
        />
      </I18nProvider>
    );
    expect(htmlButlerEn).toContain('data-testid="toernooi-paar-badge"');
    expect(htmlButlerEn).toContain('Pair 5');
    expect(htmlButlerEn).toContain('Pair 5 · You play');

    // Viertallen (FR)
    stelActieveTaalIn('fr');
    const htmlViertallenFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <TournamentTraining
          tournament={rrsTournament}
          initialBoardIndex={0}
          initialStanding={standingPaar5}
          initialScoringMethod="viertallen"
        />
      </I18nProvider>
    );
    expect(htmlViertallenFr).toContain('data-testid="toernooi-paar-badge"');
    expect(htmlViertallenFr).toContain('Paire 5');
    expect(htmlViertallenFr).toContain('Paire 5 · Vous jouez');

    // GameTable (speeltafel) toont paarnummer in badge
    stelActieveTaalIn('nl');
    const htmlGame = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={vierHanden}
          gever="Noord"
          mensPositie="West"
          isToernooiModus={true}
          spelerPaarNummer={5}
          autoStartVeiling={false}
          boardNumber={1}
        />
      </I18nProvider>
    );
    expect(htmlGame).toContain('data-testid="gametable-speler-lijn-badge"');
    expect(htmlGame).toContain('Paar 5 · Jij speelt OW (West)');
  });
});
