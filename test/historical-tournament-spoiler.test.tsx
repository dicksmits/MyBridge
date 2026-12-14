import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { TournamentView } from '../src/ui/TournamentView';
import { createHistoricalTournamentFromRrs } from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';

describe('Sessie 85 — Spoiler-Vrije Toernooimodus & Afgeschermde Frequentiestaten', () => {
  const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');
  const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');
  const sampleTour = createHistoricalTournamentFromRrs(
    rrsContent,
    'simultaan-08',
    'Roy René Simultané 08'
  );

  describe('1) Status: Niet Gespeeld (Open Bord)', () => {
    it('a) schermt de frequentiestaat, het educatieve commentaar, de handverdeling en de toernooiuitslag strikt af', () => {
      const html = renderToStaticMarkup(
        <TournamentTraining tournament={sampleTour} initialBoardIndex={0} />
      );

      // Basiselementen moeten zichtbaar zijn
      expect(html).toContain('Bord #1');
      expect(html).toContain('Nog niet gespeeld');
      expect(html).toContain('data-testid="speel-aan-speeltafel-btn"');

      // Spoiler-vrije afscherming van handverdeling en toernooiuitslag op tab Spelen
      expect(html).toContain('data-testid="hand-verdeling-afgeschermd"');
      expect(html).toContain('Handverdeling afgeschermd vóór het spelen');
      expect(html).not.toContain('Toernooiuitslag:');
      expect(html).not.toContain('data-testid="open-vierhanden-arena"');

      // Spoiler-vrije afscherming van frequentiestaat en commentaar op tab Resultaten
      const htmlResultaten = renderToStaticMarkup(
        <TournamentTraining
          tournament={sampleTour}
          initialBoardIndex={0}
          initialBoardTab="resultaten"
        />
      );
      expect(htmlResultaten).toContain('data-testid="spoiler-afscherming-banner"');
      expect(htmlResultaten).toContain('Afgeschermd wegens trainingswaarde');
      expect(htmlResultaten).not.toContain('data-testid="frequentiestaat-sectie"');
      expect(htmlResultaten).not.toContain('data-testid="educatief-commentaar-sectie"');

      // Geen uitslag mag zichtbaar zijn in invoervelden of headers bij een te spelen bord
      // Het geheime toernooicontract (3NT) en score (-430) van Bord 1 mogen NIET ingevuld staan
      expect(html).not.toContain('value="-430"');
      expect(html).not.toContain('value="3NT"');
    });

    it('b) toont de actieknop "Speel aan Speeltafel" (i.p.v. Kaartentafel) om DDS-analyses en spoilers te voorkomen', () => {
      const html = renderToStaticMarkup(
        <TournamentTraining tournament={sampleTour} initialBoardIndex={0} />
      );
      expect(html).toContain('data-testid="speel-aan-speeltafel-btn"');
      expect(html).toContain('Speel aan Speeltafel');
      expect(html).not.toContain('Speel aan Kaartentafel');
    });
  });

  describe('2) Status: Gespeeld (Geregistreerd Resultaat)', () => {
    it('b) onthult de handverdeling, toernooiuitslag, frequentiestaat en het commentaar zodra het bord is gespeeld', () => {
      // Registreer een uitslag voor Bord 1
      const standingWithBoard1 = recordBoardResult(
        createInitialTournamentStanding(24),
        sampleTour.boards[0],
        -430,
        { contract: '3NT', declarer: 'E', tricks: 10 }
      );

      const html = renderToStaticMarkup(
        <TournamentTraining
          tournament={sampleTour}
          initialBoardIndex={0}
          initialStanding={standingWithBoard1}
        />
      );

      // Standaard tab na spelen: Frequentiestaat en commentaar direct zichtbaar
      expect(html).not.toContain('data-testid="spoiler-afscherming-banner"');
      expect(html).toContain('data-testid="frequentiestaat-sectie"');
      expect(html).toContain('data-testid="educatief-commentaar-sectie"');
      expect(html).toContain('48,1%');
      expect(html).toContain('♣');

      // Tab Spelen & Handverdeling toont status Gespeeld, 4 handen en toernooiuitslag
      const htmlHand = renderToStaticMarkup(
        <TournamentTraining
          tournament={sampleTour}
          initialBoardIndex={0}
          initialStanding={standingWithBoard1}
          initialBoardTab="spelen"
        />
      );
      expect(htmlHand).toContain('Gespeeld');
      expect(htmlHand).not.toContain('data-testid="hand-verdeling-afgeschermd"');
      expect(htmlHand).toContain('data-testid="open-vierhanden-arena"');
      expect(htmlHand).toContain('Toernooiuitslag:');
    });
  });

  describe('3) Instelbaar aantal borden (Standaard 24, configureerbaar tot 40)', () => {
    it('a) laadt standaard 24 borden uit een 40-borden bestand', () => {
      const html = renderToStaticMarkup(
        <TournamentTraining tournament={sampleTour} />
      );

      expect(html).toContain('data-testid="borden-aantal-selector"');
      expect(html).toContain('24 spellen');
      expect(html).toContain('Bord 24');
      expect(html).not.toContain('Bord 25');
    });

    it('b) staat de gebruiker toe een ander aantal borden te kiezen (bijv. 40 of 16 borden)', () => {
      const html40 = renderToStaticMarkup(
        <TournamentTraining tournament={sampleTour} initialBoardCount={40} />
      );
      expect(html40).toContain('Bord 40');

      const html16 = renderToStaticMarkup(
        <TournamentTraining tournament={sampleTour} initialBoardCount={16} />
      );
      expect(html16).toContain('Bord 16');
      expect(html16).not.toContain('Bord 17');
    });

    it('c) TournamentView laadt het historische toernooi met standaard 24 zichtbare borden', () => {
      const html = renderToStaticMarkup(<TournamentView tournament={sampleTour} />);
      expect(html).toContain('Bord 24');
      expect(html).toContain('24 spellen (standaard)');
      expect(html).not.toContain('Bord 25');
      // Geen uitslag van Bord 1 zichtbaar in de inputs
      expect(html).not.toContain('value="-430"');
      expect(html).not.toContain('value="3NT"');
    });
  });
});
