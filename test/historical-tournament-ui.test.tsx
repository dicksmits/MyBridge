import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { createHistoricalTournamentFromRrs } from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';

describe('Sessie 85 — TournamentTraining UI (Spoiler-Vrij & Gespeelde Status)', () => {
  const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');
  const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');
  const sampleTour = createHistoricalTournamentFromRrs(
    rrsContent,
    'simultaan-08',
    'Roy René Simultané 08'
  );

  it('1) TournamentTraining toont toernooititel, borden-selector en status-samenvatting', () => {
    const html = renderToStaticMarkup(<TournamentTraining tournament={sampleTour} />);

    expect(html).toContain('Roy René Simultané 08');
    expect(html).toContain('data-testid="toernooi-trainingsmodus"');
    expect(html).toContain('data-testid="bord-selector-grid"');
    expect(html).toContain('Bord 1');
  });

  it('2) Status Open: TournamentTraining schermt frequentiestaat en educatief commentaar af', () => {
    const htmlSpelen = renderToStaticMarkup(
      <TournamentTraining tournament={sampleTour} initialBoardIndex={0} />
    );
    expect(htmlSpelen).toContain('data-testid="hand-verdeling-afgeschermd"');
    expect(htmlSpelen).not.toContain('data-testid="frequentiestaat-sectie"');
    expect(htmlSpelen).not.toContain('data-testid="educatief-commentaar-sectie"');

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
  });

  it('3) Status Gespeeld: TournamentTraining toont frequentiestaat en educatief commentaar na registratie', () => {
    const standingWithBoard1 = recordBoardResult(
      createInitialTournamentStanding(sampleTour.numBoards),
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

    expect(html).toContain('data-testid="frequentiestaat-sectie"');
    expect(html).toContain('48,1%');
    expect(html).toContain('Freq.');
    expect(html).toContain('Score NS');

    expect(html).toContain('data-testid="educatief-commentaar-sectie"');
    expect(html).toContain('3SA');
    expect(html).toContain('♣');
  });
});
