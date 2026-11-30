import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { maakStandaardDeck } from '../src/engine/shuffle';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import {
  bepaalDummyKleurVolgorde,
  sorteerDummyKaarten,
} from '../src/ui/bridgeConstants';
import { PlayTable } from '../src/ui/components/PlayTable';
import { GameTable } from '../src/ui/components/GameTable';
import { TournamentView, bepaalActiefToernooi } from '../src/ui/TournamentView';
import {
  TournamentTraining,
  vereistVoortijdigAfsluitBevestiging,
} from '../src/ui/components/TournamentTraining';
import { savePreferences, DEFAULT_PREFERENCES } from '../src/utils/playerPreferences';

function maakTestHanden(): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
  const deck = maakStandaardDeck();
  return {
    Noord: deck.slice(0, 13),
    Oost: deck.slice(13, 26),
    Zuid: deck.slice(26, 39),
    West: deck.slice(39, 52),
  };
}

function extraheerDummyKaartAriaLabels(htmlBlok: string): string[] {
  const matches = [...htmlBlok.matchAll(/aria-label="([^"]*van [^"]+)"/g)];
  return matches.map((m) => m[1]);
}

function extraheerKleurVolgordeUitLabels(labels: string[]): string[] {
  const volgorde: string[] = [];
  for (const label of labels) {
    const kleurMatch = label.match(/van (Schoppen|Harten|Ruiten|Klaveren)$/);
    if (kleurMatch && volgorde[volgorde.length - 1] !== kleurMatch[1]) {
      volgorde.push(kleurMatch[1]);
    }
  }
  return volgorde;
}

describe('Opdracht 171 — Dummy Troefpositie (WBF Law 41D), Grotere Kaarten Zuid bij Bieden & Compact Toernooischerm', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  describe('1. Dummy Troefpositie conform WBF Law 41D', () => {
    const gemengdeDummyHand: Card[] = [
      { kleur: Kleur.Klaveren, rang: Rang.Aas },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Schoppen, rang: Rang.Boer },
    ];

    it('bepaalt de dummy-kleurvolgorde volgens WBF Law 41D voor alle vier windrichtingen en SA', () => {
      // SA: altijd standaard volgorde ♠ ♥ ♦ ♣
      expect(bepaalDummyKleurVolgorde('Noord', null)).toEqual([
        Kleur.Schoppen,
        Kleur.Harten,
        Kleur.Ruiten,
        Kleur.Klaveren,
      ]);
      expect(bepaalDummyKleurVolgorde('Zuid', null)).toEqual([
        Kleur.Schoppen,
        Kleur.Harten,
        Kleur.Ruiten,
        Kleur.Klaveren,
      ]);

      // Noord als dummy (rechts = links op scherm): troef ♥ uiterst links
      expect(bepaalDummyKleurVolgorde('Noord', Kleur.Harten)).toEqual([
        Kleur.Harten,
        Kleur.Schoppen,
        Kleur.Ruiten,
        Kleur.Klaveren,
      ]);

      // Zuid als dummy (rechts = rechts op scherm): troef ♥ uiterst rechts
      expect(bepaalDummyKleurVolgorde('Zuid', Kleur.Harten)).toEqual([
        Kleur.Schoppen,
        Kleur.Ruiten,
        Kleur.Klaveren,
        Kleur.Harten,
      ]);

      // Oost als dummy (rechts = bovenste rij in verticale weergave): troef ♥ bovenaan
      expect(bepaalDummyKleurVolgorde('Oost', Kleur.Harten)).toEqual([
        Kleur.Harten,
        Kleur.Schoppen,
        Kleur.Ruiten,
        Kleur.Klaveren,
      ]);

      // West als dummy (rechts = onderste rij in verticale weergave): troef ♥ onderaan
      expect(bepaalDummyKleurVolgorde('West', Kleur.Harten)).toEqual([
        Kleur.Schoppen,
        Kleur.Ruiten,
        Kleur.Klaveren,
        Kleur.Harten,
      ]);

      const gesorteerdNoord = sorteerDummyKaarten(gemengdeDummyHand, 'Noord', Kleur.Klaveren);
      expect(gesorteerdNoord[0].kleur).toBe(Kleur.Klaveren);

      const gesorteerdZuid = sorteerDummyKaarten(gemengdeDummyHand, 'Zuid', Kleur.Schoppen);
      expect(gesorteerdZuid[gesorteerdZuid.length - 1].kleur).toBe(Kleur.Schoppen);
    });

    it('rendert in PlayTable bij troef Noord uiterst links, Zuid uiterst rechts, Oost bovenaan en West onderaan', () => {
      const dummyHand: Card[] = [
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        { kleur: Kleur.Harten, rang: Rang.Heer },
        { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
        { kleur: Kleur.Klaveren, rang: Rang.Boer },
      ];

      // 1) Noord als dummy met troef ♥ -> Harten uiterst links
      const htmlNoordTroef = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[]}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Harten}
          leider="Zuid"
          dummy="Noord"
          isDummyOpen={true}
          alleHanden={{
            Noord: dummyHand,
            Oost: [{ kleur: Kleur.Schoppen, rang: Rang.Twee }],
            Zuid: [{ kleur: Kleur.Schoppen, rang: Rang.Drie }],
            West: [{ kleur: Kleur.Schoppen, rang: Rang.Vier }],
          }}
        />
      );
      const noordBlok = htmlNoordTroef.match(
        /data-testid="noord-seat-hand"[\s\S]*?(?=Midden:|data-testid="centrale-slag-box")/
      )?.[0];
      expect(noordBlok).toBeTruthy();
      expect(extraheerKleurVolgordeUitLabels(extraheerDummyKaartAriaLabels(noordBlok!))).toEqual([
        'Harten',
        'Schoppen',
        'Ruiten',
        'Klaveren',
      ]);

      // 2) Noord als dummy bij SA -> standaardvolgorde ♠ ♥ ♦ ♣
      const htmlNoordSa = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[]}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={null}
          leider="Zuid"
          dummy="Noord"
          isDummyOpen={true}
          alleHanden={{
            Noord: dummyHand,
            Oost: [{ kleur: Kleur.Schoppen, rang: Rang.Twee }],
            Zuid: [{ kleur: Kleur.Schoppen, rang: Rang.Drie }],
            West: [{ kleur: Kleur.Schoppen, rang: Rang.Vier }],
          }}
        />
      );
      const noordSaBlok = htmlNoordSa.match(
        /data-testid="noord-seat-hand"[\s\S]*?(?=data-testid="centrale-slag-box")/
      )?.[0];
      expect(extraheerKleurVolgordeUitLabels(extraheerDummyKaartAriaLabels(noordSaBlok!))).toEqual([
        'Schoppen',
        'Harten',
        'Ruiten',
        'Klaveren',
      ]);

      // 3) Zuid als dummy met troef ♦ -> Ruiten uiterst rechts
      const htmlZuidTroef = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={dummyHand}
          aanDeBeurt="Noord"
          onSpeelKaart={() => {}}
          troef={Kleur.Ruiten}
          leider="Noord"
          dummy="Zuid"
          isDummyOpen={true}
          alleHanden={{
            Noord: [{ kleur: Kleur.Schoppen, rang: Rang.Drie }],
            Oost: [{ kleur: Kleur.Schoppen, rang: Rang.Twee }],
            Zuid: dummyHand,
            West: [{ kleur: Kleur.Schoppen, rang: Rang.Vier }],
          }}
        />
      );
      const zuidBlok = htmlZuidTroef.split('data-testid="zuid-seat-hand"')[1];
      expect(zuidBlok).toBeTruthy();
      expect(extraheerKleurVolgordeUitLabels(extraheerDummyKaartAriaLabels(zuidBlok))).toEqual([
        'Schoppen',
        'Harten',
        'Klaveren',
        'Ruiten',
      ]);

      // 4) Oost als dummy met troef ♣ -> Klaveren als bovenste rij
      const htmlOostTroef = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[]}
          aanDeBeurt="West"
          onSpeelKaart={() => {}}
          troef={Kleur.Klaveren}
          leider="West"
          dummy="Oost"
          isDummyOpen={true}
          alleHanden={{
            Noord: [{ kleur: Kleur.Schoppen, rang: Rang.Twee }],
            Oost: dummyHand,
            Zuid: [{ kleur: Kleur.Schoppen, rang: Rang.Drie }],
            West: [{ kleur: Kleur.Schoppen, rang: Rang.Vier }],
          }}
        />
      );
      const oostRijen = [...htmlOostTroef.matchAll(/data-testid="ow-dummy-rij-([^"]+)"/g)].map(
        (m) => m[1]
      );
      expect(oostRijen).toEqual(['Klaveren', 'Schoppen', 'Harten', 'Ruiten']);

      // 5) West als dummy met troef ♥ -> Harten als onderste rij
      const htmlWestTroef = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[]}
          aanDeBeurt="Oost"
          onSpeelKaart={() => {}}
          troef={Kleur.Harten}
          leider="Oost"
          dummy="West"
          isDummyOpen={true}
          alleHanden={{
            Noord: [{ kleur: Kleur.Schoppen, rang: Rang.Twee }],
            Oost: [{ kleur: Kleur.Schoppen, rang: Rang.Vier }],
            Zuid: [{ kleur: Kleur.Schoppen, rang: Rang.Drie }],
            West: dummyHand,
          }}
        />
      );
      const westRijen = [...htmlWestTroef.matchAll(/data-testid="ow-dummy-rij-([^"]+)"/g)].map(
        (m) => m[1]
      );
      expect(westRijen).toEqual(['Schoppen', 'Ruiten', 'Klaveren', 'Harten']);
    });
  });

  describe('2. Kaarten van Zuid groter tijdens het bieden', () => {
    it('toont grotere kaarten (80x114) voor Zuid tijdens de biedfase en schaalt tijdens het afspelen naar speeltafelformaat (64x92)', () => {
      savePreferences({ ...DEFAULT_PREFERENCES, inspectieModus: 'off' });
      const handen = maakTestHanden();

      const htmlBieden = renderToStaticMarkup(
        <GameTable
          initialHanden={handen}
          initialBiedingen={[]}
          gever="Zuid"
          autoStartVeiling={false}
        />
      );
      expect(htmlBieden).toContain('data-testid="zuid-biedhand-vergroot"');
      const biedBlok = htmlBieden.split('data-testid="zuid-biedhand-vergroot"')[1];
      expect(biedBlok).toContain('width:80px;height:114px');

      const voltooideBiedingen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const htmlSpelen = renderToStaticMarkup(
        <GameTable
          initialHanden={handen}
          initialBiedingen={voltooideBiedingen}
          gever="Zuid"
          autoStartVeiling={false}
          initialBiedingBevestigd={true}
        />
      );
      expect(htmlSpelen).not.toContain('data-testid="zuid-biedhand-vergroot"');
      const zuidSpeelBlok = htmlSpelen.split('data-testid="zuid-seat-hand"')[1];
      expect(zuidSpeelBlok).toBeTruthy();
      expect(zuidSpeelBlok).toContain('width:84px;height:120px');
      expect(zuidSpeelBlok).not.toContain('width:80px;height:114px');
    });
  });

  describe('3. Toernooischerm schoon starten, voorbeeldtoernooien in examples/tournaments/ & compact handenoverzicht', () => {
    it('opent het toernooischerm leeg zonder vooringevuld toernooi en biedt knop Voorbeeldtoernooi laden + bestand uploaden', () => {
      const html = renderToStaticMarkup(<TournamentView />);

      expect(html).toContain('data-testid="toernooi-lege-staat"');
      expect(html).toContain('data-testid="btn-laad-voorbeeldtoernooi"');
      expect(html).toContain('Voorbeeldtoernooi laden');
      expect(html).toContain('data-testid="btn-laad-toernooibestand"');
      expect(html).not.toContain('Roy René Simultané 08');
      expect(html).not.toContain('data-testid="toernooi-trainingsmodus"');
    });

    it('bevat geldige voorbeeldtoernooien (paren & viertallen) en README in examples/tournaments/', () => {
      const dir = path.resolve(process.cwd(), 'examples/tournaments');
      expect(fs.existsSync(path.join(dir, 'README.md'))).toBe(true);

      const parenPad = path.join(dir, 'voorbeeld-paren-clubavond.pbn');
      const viertallenPad = path.join(dir, 'voorbeeld-viertallen-imp.pbn');
      expect(fs.existsSync(parenPad)).toBe(true);
      expect(fs.existsSync(viertallenPad)).toBe(true);

      const parenTour = createHistoricalTournamentFromPbn(
        fs.readFileSync(parenPad, 'utf-8'),
        'voorbeeld-paren'
      );
      const viertallenTour = createHistoricalTournamentFromPbn(
        fs.readFileSync(viertallenPad, 'utf-8'),
        'voorbeeld-viertallen'
      );

      expect(parenTour.boards.length).toBeGreaterThanOrEqual(4);
      expect(viertallenTour.boards.length).toBeGreaterThanOrEqual(4);

      for (const tour of [parenTour, viertallenTour]) {
        for (const board of tour.boards) {
          const alleKaarten = [
            ...board.deal.north,
            ...board.deal.east,
            ...board.deal.south,
            ...board.deal.west,
          ];
          expect(alleKaarten).toHaveLength(52);
          const unieke = new Set(alleKaarten.map((k) => `${k.kleur}-${k.rang}`));
          expect(unieke.size).toBe(52);
        }
      }
    });

    it('toont in TournamentTraining een compact handenoverzicht met kleursymbolen (♠ ♥ ♦ ♣) zonder kaartafbeeldingen', () => {
      const parenPad = path.resolve(
        process.cwd(),
        'examples/tournaments/voorbeeld-paren-clubavond.pbn'
      );
      const tour = createHistoricalTournamentFromPbn(
        fs.readFileSync(parenPad, 'utf-8'),
        'voorbeeld-paren'
      );
      const standing = recordBoardResult(
        createInitialTournamentStanding(tour.boards.length, tour.id),
        tour.boards[0],
        420,
        { contract: '4H', declarer: 'S', tricks: 10 }
      );

      const html = renderToStaticMarkup(
        <TournamentTraining
          tournament={tour}
          initialBoardIndex={0}
          initialStanding={standing}
        />
      );

      expect(html).toContain('data-testid="open-vierhanden-arena"');
      expect(html).toContain('data-testid="compact-hand-noord"');
      expect(html).toContain('data-testid="compact-hand-oost"');
      expect(html).toContain('data-testid="compact-hand-zuid"');
      expect(html).toContain('data-testid="compact-hand-west"');

      const arenaBlok = html.match(
        /data-testid="open-vierhanden-arena"[\s\S]*?(?=data-testid="sla-resultaat-op-btn")/
      )?.[0];
      expect(arenaBlok).toBeTruthy();
      expect(arenaBlok).toContain('♠');
      expect(arenaBlok).toContain('♥');
      expect(arenaBlok).toContain('♦');
      expect(arenaBlok).toContain('♣');
      // Compacte weergave gebruikt geen grote SVG kaartafbeeldingen (<img> / kaart-knop)
      expect(arenaBlok).not.toContain('<img');
      expect(arenaBlok).not.toContain('data-testid="kaart-knop-');
    });
  });

  describe('4. Toernooi (voortijdig) afsluiten en daarna opnieuw een toernooi of voorbeeld laden', () => {
    it('toont in TournamentView en TournamentTraining een knop Toernooi afsluiten zodra een toernooi actief is', () => {
      const parenPad = path.resolve(
        process.cwd(),
        'examples/tournaments/voorbeeld-paren-clubavond.pbn'
      );
      const tour = createHistoricalTournamentFromPbn(
        fs.readFileSync(parenPad, 'utf-8'),
        'voorbeeld-paren'
      );

      const viewHtml = renderToStaticMarkup(<TournamentView tournament={tour} />);
      expect(viewHtml).toContain('data-testid="sluit-toernooi-btn"');
      expect(viewHtml).toContain('Toernooi afsluiten');

      const trainingHtml = renderToStaticMarkup(
        <TournamentTraining tournament={tour} onCloseTournament={() => {}} />
      );
      expect(trainingHtml).toContain('data-testid="sluit-toernooi-btn"');
      expect(trainingHtml).toContain('Toernooi afsluiten');
    });

    it('vraagt om bevestiging bij voortijdig afsluiten (deels gespeeld) en sluit direct bij 0 of alle borden gespeeld', () => {
      expect(
        vereistVoortijdigAfsluitBevestiging({ playedBoardsCount: 0, totalBoards: 5 })
      ).toBe(false);
      expect(
        vereistVoortijdigAfsluitBevestiging({ playedBoardsCount: 2, totalBoards: 5 })
      ).toBe(true);
      expect(
        vereistVoortijdigAfsluitBevestiging({ playedBoardsCount: 5, totalBoards: 5 })
      ).toBe(false);
    });

    it('keert na afsluiten terug naar de lege staat en staat direct laden van een nieuw of voorbeeldtoernooi toe', () => {
      const parenTour = createHistoricalTournamentFromPbn(
        fs.readFileSync(
          path.resolve(process.cwd(), 'examples/tournaments/voorbeeld-paren-clubavond.pbn'),
          'utf-8'
        ),
        'voorbeeld-paren-clubavond'
      );
      const viertallenTour = createHistoricalTournamentFromPbn(
        fs.readFileSync(
          path.resolve(process.cwd(), 'examples/tournaments/voorbeeld-viertallen-imp.pbn'),
          'utf-8'
        ),
        'voorbeeld-viertallen-imp'
      );

      // 1. Actief prop-toernooi is zichtbaar
      expect(
        bepaalActiefToernooi({
          propTournament: parenTour,
          loadedTournament: null,
          closedPropTournamentId: null,
        })?.id
      ).toBe('voorbeeld-paren-clubavond');

      // 2. Na voortijdig afsluiten verdwijnt het actieve toernooi (lege staat -> nieuw laden mogelijk)
      expect(
        bepaalActiefToernooi({
          propTournament: parenTour,
          loadedTournament: null,
          closedPropTournamentId: parenTour.id,
        })
      ).toBeNull();

      // 3. Daarna kan direct een ander toernooi of voorbeeldtoernooi worden geladen
      expect(
        bepaalActiefToernooi({
          propTournament: parenTour,
          loadedTournament: viertallenTour,
          closedPropTournamentId: parenTour.id,
        })?.id
      ).toBe('voorbeeld-viertallen-imp');
    });
  });
});

