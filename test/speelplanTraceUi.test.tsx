import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameTable } from '../src/ui/components/GameTable';
import { BoardTable } from '../src/ui/BoardTable';
import { Kleur, Rang, type Deal, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import type { CompletedGame } from '../src/types/gameHistory';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import { gaNaarSlag, setReplayCursor, resetAnalyse } from '../src/store/analyseStore';
import { stelActieveTaalIn, t } from '../src/i18n';

const k = (kleur: Kleur, rang: Rang) => ({ kleur, rang });

function maakHanden(): Record<'Noord' | 'Oost' | 'Zuid' | 'West', Hand> {
  // Noord (dummy) & Zuid (leider) spelen 3SA door Zuid.
  // Na slag 1 & 2 (♣A en ♣H gevallen) wordt ♣V-B-10 (3) vrijgespeeld!
  const north: Hand = [
    k(Kleur.Schoppen, Rang.Vier),
    k(Kleur.Schoppen, Rang.Drie),
    k(Kleur.Schoppen, Rang.Twee),
    k(Kleur.Harten, Rang.Heer),
    k(Kleur.Harten, Rang.Vijf),
    k(Kleur.Harten, Rang.Vier),
    k(Kleur.Ruiten, Rang.Heer),
    k(Kleur.Ruiten, Rang.Vrouw),
    k(Kleur.Ruiten, Rang.Drie),
    k(Kleur.Klaveren, Rang.Boer),
    k(Kleur.Klaveren, Rang.Tien),
    k(Kleur.Klaveren, Rang.Vijf),
    k(Kleur.Klaveren, Rang.Twee),
  ];
  const south: Hand = [
    k(Kleur.Schoppen, Rang.Aas),
    k(Kleur.Schoppen, Rang.Heer),
    k(Kleur.Schoppen, Rang.Vrouw),
    k(Kleur.Harten, Rang.Aas),
    k(Kleur.Harten, Rang.Drie),
    k(Kleur.Harten, Rang.Twee),
    k(Kleur.Ruiten, Rang.Aas),
    k(Kleur.Ruiten, Rang.Boer),
    k(Kleur.Ruiten, Rang.Twee),
    k(Kleur.Klaveren, Rang.Vrouw),
    k(Kleur.Klaveren, Rang.Negen),
    k(Kleur.Klaveren, Rang.Vier),
    k(Kleur.Klaveren, Rang.Drie),
  ];
  const east: Hand = [
    k(Kleur.Schoppen, Rang.Boer),
    k(Kleur.Schoppen, Rang.Tien),
    k(Kleur.Schoppen, Rang.Negen),
    k(Kleur.Harten, Rang.Vrouw),
    k(Kleur.Harten, Rang.Boer),
    k(Kleur.Harten, Rang.Tien),
    k(Kleur.Ruiten, Rang.Tien),
    k(Kleur.Ruiten, Rang.Negen),
    k(Kleur.Ruiten, Rang.Acht),
    k(Kleur.Klaveren, Rang.Aas),
    k(Kleur.Klaveren, Rang.Acht),
    k(Kleur.Klaveren, Rang.Zeven),
    k(Kleur.Klaveren, Rang.Zes),
  ];
  const west: Hand = [
    k(Kleur.Schoppen, Rang.Acht),
    k(Kleur.Schoppen, Rang.Zeven),
    k(Kleur.Schoppen, Rang.Zes),
    k(Kleur.Schoppen, Rang.Vijf),
    k(Kleur.Harten, Rang.Negen),
    k(Kleur.Harten, Rang.Acht),
    k(Kleur.Harten, Rang.Zeven),
    k(Kleur.Harten, Rang.Zes),
    k(Kleur.Ruiten, Rang.Zeven),
    k(Kleur.Ruiten, Rang.Zes),
    k(Kleur.Ruiten, Rang.Vijf),
    k(Kleur.Ruiten, Rang.Vier),
    k(Kleur.Klaveren, Rang.Heer),
  ];

  return { Noord: north, Oost: east, Zuid: south, West: west };
}

function maakCompleted3SAGame(): CompletedGame {
  const handen = maakHanden();
  const deal: Deal = {
    north: handen.Noord,
    east: handen.Oost,
    south: handen.Zuid,
    west: handen.West,
  };
  return {
    id: 'speelplan-ui-195',
    timestamp: 1700000195000,
    boardNumber: 5,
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
    tricksMade: 11,
    score: 460,
    vulnerability: 'None',
    isRondgepast: false,
    deal,
    biedverloop: [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    slagen: [
      {
        slagNummer: 1,
        uitkomst: 'West',
        leadKleur: Kleur.Klaveren,
        troefKleur: null,
        winnaar: 'Oost',
        kaarten: [
          { speler: 'West', kaart: k(Kleur.Klaveren, Rang.Heer) },
          { speler: 'Noord', kaart: k(Kleur.Klaveren, Rang.Twee) },
          { speler: 'Oost', kaart: k(Kleur.Klaveren, Rang.Aas) },
          { speler: 'Zuid', kaart: k(Kleur.Klaveren, Rang.Drie) },
        ],
      },
      {
        slagNummer: 2,
        uitkomst: 'Oost',
        leadKleur: Kleur.Schoppen,
        troefKleur: null,
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'Oost', kaart: k(Kleur.Schoppen, Rang.Boer) },
          { speler: 'Zuid', kaart: k(Kleur.Schoppen, Rang.Aas) },
          { speler: 'West', kaart: k(Kleur.Schoppen, Rang.Vijf) },
          { speler: 'Noord', kaart: k(Kleur.Schoppen, Rang.Twee) },
        ],
      },
    ],
    gever: 'Zuid',
  };
}

describe('Opdracht 195 — Speelplan-Inspectie in Developer-Modus & Trace-Knop', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    clearGameHistory();
    resetAnalyse();
    const prefs = {
      ...DEFAULT_PREFERENCES,
      inspectieModus: 'off' as const,
      analyseModus: 'speler' as const,
      wedstrijdregels: true,
    };
    savePreferences(prefs);
    userPreferencesStore.werkVoorkeurenBij(prefs);
    setDevBiddingTraceEnabled(false);
  });

  it('1. verbergt de trace-knop en het speelplan-overzicht volledig wanneer developer-modus uit staat (en ook als slechts één van de twee schakelaars aan staat)', () => {
    const game = maakCompleted3SAGame();
    addCompletedGame(game);
    setActiveGameId(game.id);
    setReplayCursor(0);

    const handen = maakHanden();
    const biedingen: Bid[] = game.biedverloop;

    // 1a. Alles uit
    const speeltafelUit = renderToStaticMarkup(
      <GameTable
        initialHanden={handen}
        initialBiedingen={biedingen}
        initialFinalContract={game.contract!}
        gever="Zuid"
        mensPositie="Zuid"
        autoStartVeiling={false}
      />
    );
    expect(speeltafelUit).not.toContain('data-testid="bidding-and-playplan-trace-btn"');
    expect(speeltafelUit).not.toContain('data-testid="speelplan-trace-overzicht"');
    expect(speeltafelUit).not.toContain('Bied- &amp; Speelplan Trace');

    const kaartentafelUit = renderToStaticMarkup(
      <BoardTable initialAnalyseModus="speler" />
    );
    expect(kaartentafelUit).not.toContain('data-testid="bidding-and-playplan-trace-btn"');
    expect(kaartentafelUit).not.toContain('data-testid="speelplan-trace-overzicht"');

    // 1b. Alleen devBiddingTraceEnabled aan, inspectie-/analysemodus uit -> nog steeds verborgen
    setDevBiddingTraceEnabled(true);
    const speeltafelAlleenSwitch = renderToStaticMarkup(
      <GameTable
        initialHanden={handen}
        initialBiedingen={biedingen}
        initialFinalContract={game.contract!}
        gever="Zuid"
        mensPositie="Zuid"
        autoStartVeiling={false}
      />
    );
    expect(speeltafelAlleenSwitch).not.toContain('data-testid="bidding-and-playplan-trace-btn"');
    expect(speeltafelAlleenSwitch).not.toContain('data-testid="speelplan-trace-overzicht"');
  });

  it('2. toont knop met label "Bied- & Speelplan Trace" en dynamisch bijgewerkt speelplan (vaste slagen, behaald, tekort, doel, actiepunten) op Speeltafel en Kaartentafel in developer-modus', () => {
    const devPrefs = {
      ...DEFAULT_PREFERENCES,
      inspectieModus: 'developer' as const,
      analyseModus: 'developer' as const,
      wedstrijdregels: true,
    };
    savePreferences(devPrefs);
    userPreferencesStore.werkVoorkeurenBij(devPrefs);
    setDevBiddingTraceEnabled(true);

    const game = maakCompleted3SAGame();
    addCompletedGame(game);
    setActiveGameId(game.id);

    // 2a. Kaartentafel bij start (stap 0): ♠AHV (3), ♥AH (2), ♦AHV (3), ♣ = 0 (♣A en ♣H missen) -> 8 vaste slagen, 0 behaald, tekort 1
    setReplayCursor(0);
    const kaartentafelStart = renderToStaticMarkup(
      <BoardTable initialAnalyseModus="developer" />
    );
    expect(kaartentafelStart).toContain('data-testid="bidding-and-playplan-trace-btn"');
    expect(kaartentafelStart).toContain('Bied- &amp; Speelplan Trace');
    expect(kaartentafelStart).toContain('data-testid="speelplan-trace-overzicht"');
    expect(kaartentafelStart).toContain('data-testid="speelplan-vaste-slagen"');
    expect(kaartentafelStart).toContain('data-testid="speelplan-tekort"');

    // 2b. Kaartentafel na slag 1 & 2 (♣H en ♣A zijn gespeeld in slag 1; ♠A gespeeld in slag 2):
    // Resterend: ♠HV (2) + ♥AH (2) + ♦AHV (3) + ♣VB109 (3 vrijgespeeld) = 10 vaste slagen, 1 reeds behaald -> tekort 0!
    gaNaarSlag(2, 4);
    const kaartentafelNaSlag2 = renderToStaticMarkup(
      <BoardTable initialAnalyseModus="developer" />
    );
    expect(kaartentafelNaSlag2).toContain('data-testid="speelplan-trace-overzicht"');
    // Vaste slagen = 10 en Behaald = 1 en Tekort = 0
    expect(kaartentafelNaSlag2).toMatch(/data-testid="speelplan-vaste-slagen"[^>]*>10</);
    expect(kaartentafelNaSlag2).toMatch(/data-testid="speelplan-behaalde-slagen"[^>]*>1</);
    expect(kaartentafelNaSlag2).toMatch(/data-testid="speelplan-tekort"[^>]*>0</);

    // 2c. Speeltafel in afspeelfase toont eveneens knop + actueel speelplan
    const handen = maakHanden();
    const speeltafelDev = renderToStaticMarkup(
      <GameTable
        initialHanden={handen}
        initialBiedingen={game.biedverloop}
        initialFinalContract={game.contract!}
        gever="Zuid"
        mensPositie="Zuid"
        autoStartVeiling={false}
      />
    );
    expect(speeltafelDev).toContain('data-testid="bidding-and-playplan-trace-btn"');
    expect(speeltafelDev).toContain('Bied- &amp; Speelplan Trace');
    expect(speeltafelDev).toContain('data-testid="speelplan-trace-overzicht"');
  });

  it('3. biedt volledige meertalige vertalingen (nl, en, fr) voor trace-knop en speelplan-labels', () => {
    stelActieveTaalIn('nl');
    const nlKnop = t('biddingTrace.biedEnSpeelplanKnop');
    const nlTitel = t('speelplanTrace.titel');

    stelActieveTaalIn('en');
    const enKnop = t('biddingTrace.biedEnSpeelplanKnop');
    const enTitel = t('speelplanTrace.titel');

    stelActieveTaalIn('fr');
    const frKnop = t('biddingTrace.biedEnSpeelplanKnop');
    const frTitel = t('speelplanTrace.titel');

    expect(nlKnop).toBe('Bied- & Speelplan Trace');
    expect(enKnop).not.toBe('biddingTrace.biedEnSpeelplanKnop');
    expect(enKnop).not.toBe(nlKnop);
    expect(frKnop).not.toBe('biddingTrace.biedEnSpeelplanKnop');
    expect(frKnop).not.toBe(nlKnop);

    expect(nlTitel).not.toBe('speelplanTrace.titel');
    expect(enTitel).not.toBe('speelplanTrace.titel');
    expect(enTitel).not.toBe(nlTitel);
    expect(frTitel).not.toBe('speelplanTrace.titel');
    expect(frTitel).not.toBe(nlTitel);
  });
});
