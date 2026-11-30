import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameTable, moetResultaatSchermTonen } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import { Kleur, Rang } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid, type FinalContract } from '../src/types/bidding';
import { t } from '../src/i18n';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';

const slag13 = [
  { speler: 'West', kaart: { kleur: Kleur.Schoppen, rang: Rang.Twee } },
  { speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
  { speler: 'Oost', kaart: { kleur: Kleur.Schoppen, rang: Rang.Vier } },
  { speler: 'Zuid', kaart: { kleur: Kleur.Schoppen, rang: Rang.Drie } },
];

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

const biedingen4S: Bid[] = [
  { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
];

describe('Bugfix UX Speeltafel — Laatste slag (slag 13) zichtbaar houden tot klik op Bekijk resultaat', () => {
  it('1. moetResultaatSchermTonen pauzeert op PlayTable zodra slag 13 (4 kaarten) op tafel ligt en opent ScoreScreen pas na klik', () => {
    // Direct na de 4e kaart van slag 13 (isResultaatGeopend = false): blijf op PlayTable
    expect(
      moetResultaatSchermTonen({
        isSpelVoltooid: true,
        isRondgepast: false,
        heeftContract: true,
        isClaimVoltooid: false,
        huidigeSlagLengte: 4,
        laatsteSlagLengte: 4,
        isResultaatGeopend: false,
      })
    ).toBe(false);

    // Na klik op "Bekijk resultaat" (isResultaatGeopend = true): toon ScoreScreen
    expect(
      moetResultaatSchermTonen({
        isSpelVoltooid: true,
        isRondgepast: false,
        heeftContract: true,
        isClaimVoltooid: false,
        huidigeSlagLengte: 4,
        laatsteSlagLengte: 4,
        isResultaatGeopend: true,
      })
    ).toBe(true);

    // Na klik op "Bekijk laatste slag" op ScoreScreen (isResultaatGeopend = false): terug naar PlayTable
    expect(
      moetResultaatSchermTonen({
        isSpelVoltooid: true,
        isRondgepast: false,
        heeftContract: true,
        isClaimVoltooid: false,
        huidigeSlagLengte: 4,
        laatsteSlagLengte: 4,
        isResultaatGeopend: false,
      })
    ).toBe(false);

    // Bij een geaccepteerde claim opent ScoreScreen wél direct
    expect(
      moetResultaatSchermTonen({
        isSpelVoltooid: true,
        isRondgepast: false,
        heeftContract: true,
        isClaimVoltooid: true,
        huidigeSlagLengte: 0,
        laatsteSlagLengte: 0,
        isResultaatGeopend: false,
      })
    ).toBe(true);
  });

  it('2. GameTable schiet na 4e kaart van slag 13 NIET direct door naar ScoreScreen, maar houdt PlayTable met 4 kaarten + Bekijk resultaat zichtbaar', () => {
    const html = renderToStaticMarkup(
      <GameTable
        initialHanden={{
          Noord: [],
          Oost: [],
          Zuid: [],
          West: [],
        }}
        initialBiedingen={biedingen4S}
        gever="Zuid"
        autoStartVeiling={false}
        initialSlagenStand={{ nz: 10, ow: 3 }}
        initialFinalContract={contract4S}
        initialHuidigeSlag={slag13}
      />
    );

    // Resultaatscherm mag nog NIET getoond worden
    expect(html).not.toContain('data-testid="scorescreen-container"');

    // PlayTable met alle 4 kaarten van slag 13 én de winnaarsmarkering moet nog zichtbaar zijn
    expect(html).toContain('data-testid="windroos-slag"');
    expect(html).toContain('Aas van Schoppen');
    expect(html).toContain('Twee van Schoppen');
    expect(html).toContain('Drie van Schoppen');
    expect(html).toContain('Vier van Schoppen');
    expect(html).toContain('Noord wint de slag');
    expect(html).toContain('data-slag-winnaar="true"');

    // Duidelijke, niet-blokkerende actieknop voor het resultaat in de werkbalk en centrale slag-box (zonder verspringende gele banner, Sessie 240)
    expect(html).toContain('data-testid="bekijk-resultaat-btn"');
    expect(html).toContain('data-testid="centrale-bekijk-resultaat-btn"');
    expect(html).toContain(t('speeltafel.bekijkResultaat'));
    expect(html).not.toContain('data-testid="volgende-slag-btn"');
  });

  it('3. PlayTable toont na slag 13 de actieknop "Bekijk resultaat" i.p.v. "Volgende Slag" en maakt het laken klikbaar', () => {
    const html = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={slag13}
        handSpeler={[]}
        aanDeBeurt="Noord"
        onSpeelKaart={() => {}}
        troef={Kleur.Schoppen}
        contract="4♠ door Zuid"
        leider="Zuid"
        dummy="Noord"
        slagenStand={{ nz: 10, ow: 3 }}
        onVolgendeSlag={() => {}}
        isLaatsteSlagVoltooid={true}
        onBekijkResultaat={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="centrale-bekijk-resultaat-btn"');
    expect(html).toContain('data-testid="speeltafel-laken"');
    expect(html).toContain(t('speeltafel.bekijkResultaat'));
    expect(html).toContain('data-slag-winnaar="true"');
    expect(html).not.toContain('data-testid="volgende-slag-btn"');
  });

  it('4. ScoreScreen en GameTable (Trainer-profiel, na klikken op Bekijk resultaat) tonen de knop "Bekijk laatste slag"', () => {
    const scoreHtml = renderToStaticMarkup(
      <ScoreScreen
        contract={contract4S}
        tricksMade={10}
        vulnerability="None"
        onNieuwSpel={() => {}}
        onBekijkLaatsteSlag={() => {}}
      />
    );

    expect(scoreHtml).toContain('data-testid="bekijk-laatste-slag-btn"');
    expect(scoreHtml).toContain(t('speeltafel.bekijkLaatsteSlag'));

    const trainerPrefs = { ...DEFAULT_PREFERENCES, inspectieModus: 'trainer' as const };
    savePreferences(trainerPrefs);
    userPreferencesStore.werkVoorkeurenBij(trainerPrefs);

    try {
      const gameResultaatHtml = renderToStaticMarkup(
        <GameTable
          initialHanden={{
            Noord: [],
            Oost: [],
            Zuid: [],
            West: [],
          }}
          initialBiedingen={biedingen4S}
          gever="Zuid"
          autoStartVeiling={false}
          initialSlagenStand={{ nz: 10, ow: 3 }}
          initialFinalContract={contract4S}
          initialHuidigeSlag={slag13}
          initialResultaatGeopend={true}
        />
      );

      expect(gameResultaatHtml).toContain('data-testid="scorescreen-container"');
      expect(gameResultaatHtml).toContain('data-testid="bekijk-laatste-slag-btn"');
      expect(gameResultaatHtml).toContain(t('speeltafel.bekijkLaatsteSlag'));
    } finally {
      savePreferences(DEFAULT_PREFERENCES);
      userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
    }
  });

  it('5. i18n vertaalsleutels voor speeltafel-eindfase zijn beschikbaar in nl, en en fr', () => {
    expect(t('speeltafel.bekijkResultaat', undefined, 'nl')).toBe('Bekijk resultaat');
    expect(t('speeltafel.bekijkLaatsteSlag', undefined, 'nl')).toBe('Bekijk laatste slag');
    expect(t('speeltafel.bekijkResultaat', undefined, 'en')).not.toBe('speeltafel.bekijkResultaat');
    expect(t('speeltafel.bekijkLaatsteSlag', undefined, 'en')).not.toBe('speeltafel.bekijkLaatsteSlag');
    expect(t('speeltafel.bekijkResultaat', undefined, 'fr')).not.toBe('speeltafel.bekijkResultaat');
    expect(t('speeltafel.bekijkLaatsteSlag', undefined, 'fr')).not.toBe('speeltafel.bekijkLaatsteSlag');
  });
});
