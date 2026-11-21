import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlayTable } from '../src/ui/components/PlayTable';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import { GameTable as UiGameTable } from '../src/ui/components/GameTable';
import { Kleur, Rang } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type FinalContract } from '../src/types/bidding';
import { calculateScore } from '../src/engine/scoring';

describe('Sessie 47 — Configureerbare Slag-pauze (WBF Art. 65) & Eindscherm Scoretelling', () => {
  describe('1. Configureerbare Slag-pauze & WBF Art. 65 Slagen-weergave in PlayTable', () => {
    const vierKaartenSlag = [
      { speler: 'West', kaart: { kleur: Kleur.Schoppen, rang: Rang.Twee } },
      { speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
      { speler: 'Oost', kaart: { kleur: Kleur.Schoppen, rang: Rang.Vier } },
      { speler: 'Zuid', kaart: { kleur: Kleur.Schoppen, rang: Rang.Drie } },
    ];

    it('toont duidelijke winnaarsnotificatie en WBF Art. 65 aanduiding bij 4 gespeelde kaarten', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={vierKaartenSlag}
          handSpeler={[]}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Zuid"
          leider="Zuid"
          dummy="Noord"
          slagenStand={{ nz: 1, ow: 0 }}
          onVolgendeSlag={() => {}}
          trickDelayMs={2000}
        />
      );

      // Winnaarsnotificatie
      expect(html).toContain('Noord wint de slag');
      // Knop Volgende Slag is aanwezig voor handmatige doorgang
      expect(html).toContain('Volgende Slag');
    });

    it('bevat een WBF Art. 65 component met visuele slagenregistratie voor NZ en OW', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[]}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Harten}
          contract="4♥ door Zuid"
          slagenStand={{ nz: 6, ow: 2 }}
        />
      );

      expect(html).toContain('data-testid="wbf-art-65-slagen"');
      expect(html).toContain('Slagentelling');
      expect(html).toContain('NZ: 6');
      expect(html).toContain('OW: 2');
    });
  });

  describe('2. ScoreScreen — Law 77/78 Duplicate Bridge Scoretelling & Eindscherm', () => {
    const contract4H: FinalContract = {
      level: 4,
      suit: 'hearts',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
      bod: {
        bieder: 'south',
        niveau: 4,
        kleur: 'hearts',
      },
    };

    it('toont gemaakt manche-contract met Law 77 score, bonuspunten en overzicht', () => {
      const scoreResultaat = calculateScore(contract4H, 10, false); // 4♥ C = 420 niet-kwetsbaar
      const html = renderToStaticMarkup(
        <ScoreScreen
          contract={contract4H}
          tricksMade={10}
          vulnerability="None"
          scoreResultaat={scoreResultaat}
          onNieuwSpel={() => {}}
        />
      );

      expect(html).toContain('Contract Gemaakt');
      expect(html).toContain('4♥');
      expect(html).toContain('+420');
      expect(html).toContain('10 / 10 slagen');
      expect(html).toContain('Manchebonus');
      expect(html).toContain('300');
      expect(html).toContain('Nieuw Spel');
    });

    it('toont downslagen met strafpunten conform Law 77 bij contract niet gehaald', () => {
      const scoreResultaat = calculateScore(contract4H, 8, true); // 4♥ -2 down kwetsbaar = -200 voor leider
      const html = renderToStaticMarkup(
        <ScoreScreen
          contract={contract4H}
          tricksMade={8}
          vulnerability="NS"
          scoreResultaat={scoreResultaat}
          onNieuwSpel={() => {}}
        />
      );

      expect(html).toContain('Contract Down');
      expect(html).toContain('-200');
      expect(html).toContain('2 down');
      expect(html).toContain('Strafpunten');
    });

    it('toont slembonus en partscore conform Law 77', () => {
      const contract6S: FinalContract = {
        level: 6,
        suit: 'spades',
        declarer: 'south',
        isDouble: false,
        isRedouble: false,
        bod: {
          bieder: 'south',
          niveau: 6,
          kleur: 'spades',
        },
      };
      const scoreSlem = calculateScore(contract6S, 12, true); // Klein slem kwetsbaar: 120 + 500 + 750 = 1430
      const html = renderToStaticMarkup(
        <ScoreScreen
          contract={contract6S}
          tricksMade={12}
          vulnerability="All"
          scoreResultaat={scoreSlem}
          onNieuwSpel={() => {}}
        />
      );

      expect(html).toContain('6♠');
      expect(html).toContain('+1430');
      expect(html).toContain('Slembonus');
      expect(html).toContain('750');
    });
  });

  describe('3. Integratie in GameTable bij 13 voltooide slagen', () => {
    it('toont het ScoreScreen zodra alle 13 slagen gespeeld zijn', () => {
      const contract4S: FinalContract = {
        level: 4,
        suit: 'spades',
        declarer: 'south',
        isDouble: false,
        isRedouble: false,
        bod: {
          bieder: 'south',
          niveau: 4,
          kleur: 'spades',
        },
      };

      const html = renderToStaticMarkup(
        <UiGameTable
          initialHanden={{
            Noord: [],
            Oost: [],
            Zuid: [],
            West: [],
          }}
          initialBiedingen={[
            { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen },
            { type: BodType.Pas },
            { type: BodType.Pas },
            { type: BodType.Pas },
          ]}
          gever="Zuid"
          autoStartVeiling={false}
          initialSlagenStand={{ nz: 10, ow: 3 }}
          initialFinalContract={contract4S}
        />
      );

      // ScoreScreen moet gerenderd worden bij 13 slagen
      expect(html).toContain('Einduitslag');
      expect(html).toContain('Scoretelling');
      expect(html).toContain('Specificatie Scoretelling');
    });
  });
});
