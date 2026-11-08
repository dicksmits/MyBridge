import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { createHistoricalTournamentFromRrs } from '../src/engine/tournament/historicalTournament';

describe('Sessie 83 — TournamentTraining UI & Educatieve Hints', () => {
  const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');
  const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');
  const sampleTour = createHistoricalTournamentFromRrs(rrsContent, 'simultaan-08', 'Roy René Simultané 08');

  it('1) TournamentTraining toont toernooititel, borden-selector en status-samenvatting', () => {
    const html = renderToStaticMarkup(<TournamentTraining tournament={sampleTour} />);

    expect(html).toContain('Roy René Simultané 08');
    expect(html).toContain('data-testid="toernooi-trainingsmodus"');
    expect(html).toContain('data-testid="bord-selector-grid"');
    expect(html).toContain('Bord 1');
  });

  it('2) TournamentTraining toont de frequentiestaat-sectie met de officiële uitslagen', () => {
    const html = renderToStaticMarkup(<TournamentTraining tournament={sampleTour} initialBoardIndex={0} />);

    expect(html).toContain('data-testid="frequentiestaat-sectie"');
    expect(html).toContain('48,1%');
    expect(html).toContain('Freq.');
    expect(html).toContain('Score NS');
  });

  it('3) TournamentTraining toont de educatieve commentaren met geformatteerde bridge-symbolen', () => {
    const html = renderToStaticMarkup(<TournamentTraining tournament={sampleTour} initialBoardIndex={0} />);

    expect(html).toContain('data-testid="educatief-commentaar-sectie"');
    expect(html).toContain('3SA');
    expect(html).toContain('♣');
  });
});
