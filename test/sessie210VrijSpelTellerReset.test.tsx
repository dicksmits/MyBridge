import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { GameTable } from '../src/ui/components/GameTable';
import { SpelKwetsbaarheidBadge } from '../src/ui/components/PlayTable';
import {
  FREE_PLAY_BOARD_NUMBER_KEY,
  getFreePlayBoardNumber,
  incrementFreePlayBoardNumber,
  resetFreePlayBoardNumber,
  bepaalVrijSpelBordConfiguratie,
} from '../src/utils/playerPreferences';
import { Kleur, Rang, type Card } from '../src/types/cards';

const storeMap = new Map<string, string>();
const localStorageMock: Storage = {
  get length() {
    return storeMap.size;
  },
  clear() {
    storeMap.clear();
  },
  getItem(key: string) {
    return storeMap.get(key) ?? null;
  },
  key(index: number) {
    return Array.from(storeMap.keys())[index] ?? null;
  },
  removeItem(key: string) {
    storeMap.delete(key);
  },
  setItem(key: string, value: string) {
    storeMap.set(key, String(value));
  },
};

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  configurable: true,
  writable: true,
});

const VOORBEELD_HAND: Card[] = [
  { kleur: Kleur.Schoppen, rang: Rang.Aas },
  { kleur: Kleur.Schoppen, rang: Rang.Heer },
  { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
  { kleur: Kleur.Harten, rang: Rang.Aas },
  { kleur: Kleur.Harten, rang: Rang.Heer },
  { kleur: Kleur.Harten, rang: Rang.Vrouw },
  { kleur: Kleur.Ruiten, rang: Rang.Aas },
  { kleur: Kleur.Ruiten, rang: Rang.Heer },
  { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
  { kleur: Kleur.Klaveren, rang: Rang.Aas },
  { kleur: Kleur.Klaveren, rang: Rang.Heer },
  { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
  { kleur: Kleur.Klaveren, rang: Rang.Boer },
];

const VOORBEELD_HANDEN = {
  Noord: [...VOORBEELD_HAND],
  Oost: [...VOORBEELD_HAND],
  Zuid: [...VOORBEELD_HAND],
  West: [...VOORBEELD_HAND],
};

describe('Sessie 210 — Doorlopende spelteller bij Vrij Spel + subtiele Reset & BUGS.md (NL / EN / FR)', () => {
  beforeEach(() => {
    localStorageMock.clear();
    stelActieveTaalIn('nl');
  });

  it('1. Houdt voor Vrij Spel een doorlopende teller bij in localStorage (start op 1) en verhoogt met +1 inclusief 16-spellen gever/kwetsbaarheid-cyclus', () => {
    expect(getFreePlayBoardNumber()).toBe(1);
    const b1 = bepaalVrijSpelBordConfiguratie(getFreePlayBoardNumber());
    expect(b1).toEqual({
      boardNumber: 1,
      dealer: 'N',
      geverNl: 'Noord',
      vulnerability: 'None',
    });

    const html1 = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable initialHanden={VOORBEELD_HANDEN} autoStartVeiling={false} />
      </I18nProvider>
    );
    expect(html1).toContain('Spel 1');
    expect(html1).toContain('Niemand kwetsbaar');
    expect(html1).toContain('Noord');
    expect(html1).not.toContain('data-testid="reset-spelnummer-btn"');

    // Klik 1 -> Spel 2 (Oost gever, NZ kwetsbaar)
    const n2 = incrementFreePlayBoardNumber();
    expect(n2).toBe(2);
    expect(localStorageMock.getItem(FREE_PLAY_BOARD_NUMBER_KEY)).toBe('2');
    expect(bepaalVrijSpelBordConfiguratie(n2)).toEqual({
      boardNumber: 2,
      dealer: 'E',
      geverNl: 'Oost',
      vulnerability: 'NS',
    });

    const html2 = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable initialHanden={VOORBEELD_HANDEN} autoStartVeiling={false} />
      </I18nProvider>
    );
    expect(html2).toContain('Spel 2');
    expect(html2).toContain('NZ kwetsbaar');
    expect(html2).toContain('data-testid="reset-spelnummer-btn"');

    // Klik 2 -> Spel 3 (Zuid gever, OW kwetsbaar)
    const n3 = incrementFreePlayBoardNumber();
    expect(n3).toBe(3);
    expect(bepaalVrijSpelBordConfiguratie(n3)).toEqual({
      boardNumber: 3,
      dealer: 'S',
      geverNl: 'Zuid',
      vulnerability: 'EW',
    });

    // Klik 3 -> Spel 4 (West gever, Allen kwetsbaar)
    const n4 = incrementFreePlayBoardNumber();
    expect(n4).toBe(4);
    expect(bepaalVrijSpelBordConfiguratie(n4)).toEqual({
      boardNumber: 4,
      dealer: 'W',
      geverNl: 'West',
      vulnerability: 'All',
    });

    // Klik 4 -> Spel 5 (Noord gever, NZ kwetsbaar volgens 16-bords cyclus)
    const n5 = incrementFreePlayBoardNumber();
    expect(n5).toBe(5);
    expect(bepaalVrijSpelBordConfiguratie(n5)).toEqual({
      boardNumber: 5,
      dealer: 'N',
      geverNl: 'Noord',
      vulnerability: 'NS',
    });
  });

  it('2. Toont de subtiele resetknop alleen bij spelnummer > 1 met gelokaliseerde tooltip (NL/EN/FR) en zet bij reset terug naar Spel 1', () => {
    // Op Spel 1 is de resetknop verborgen
    const htmlSpel1 = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <SpelKwetsbaarheidBadge
          boardNumber={1}
          vulnerability="None"
          onResetSpelNummer={() => {}}
        />
      </I18nProvider>
    );
    expect(htmlSpel1).not.toContain('data-testid="reset-spelnummer-btn"');

    // Op Spel 2+ is de resetknop zichtbaar met de juiste NL / EN / FR tooltips
    const htmlNl = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <SpelKwetsbaarheidBadge
          boardNumber={2}
          vulnerability="NS"
          onResetSpelNummer={() => {}}
        />
      </I18nProvider>
    );
    expect(htmlNl).toContain('data-testid="reset-spelnummer-btn"');
    expect(htmlNl).toContain('title="Terug naar Spel 1"');

    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <SpelKwetsbaarheidBadge
          boardNumber={3}
          vulnerability="EW"
          onResetSpelNummer={() => {}}
        />
      </I18nProvider>
    );
    expect(htmlEn).toContain('data-testid="reset-spelnummer-btn"');
    expect(htmlEn).toContain('title="Reset to Board 1"');

    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <SpelKwetsbaarheidBadge
          boardNumber={4}
          vulnerability="All"
          onResetSpelNummer={() => {}}
        />
      </I18nProvider>
    );
    expect(htmlFr).toContain('data-testid="reset-spelnummer-btn"');
    expect(htmlFr).toContain('title="Réinitialiser à la donne 1"');

    // Resetten zet de teller terug naar Spel 1 in localStorage
    incrementFreePlayBoardNumber(4);
    expect(getFreePlayBoardNumber()).toBe(5);
    expect(resetFreePlayBoardNumber()).toBe(1);
    expect(getFreePlayBoardNumber()).toBe(1);
    expect(localStorageMock.getItem(FREE_PLAY_BOARD_NUMBER_KEY)).toBe('1');
  });

  it('3. Markering in docs/backlog/BUGS.md bevat de vereiste Opgelost (Sessie 210) status zonder de regel te verwijderen', () => {
    const bugsMd = readFileSync(resolve(process.cwd(), 'docs/backlog/BUGS.md'), 'utf-8');
    expect(bugsMd).toContain('De speeltafel begint bij vrij spelen elk spel als spel 1');
    expect(bugsMd).toContain(
      '**Status:** Opgelost (Sessie 210) — Vrij spelen gebruikt nu een doorlopende spelteller (met 16-spellen gever/kwetsbaarheid-cyclus) en een subtiele resetknop naar Spel 1.'
    );
  });
});
