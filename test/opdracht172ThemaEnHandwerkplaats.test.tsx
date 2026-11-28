import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  UserPreferencesStore,
  DEFAULT_USER_PREFERENCES,
  userPreferencesStore,
} from '../src/stores/userPreferencesStore';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
} from '../src/utils/playerPreferences';
import {
  maakInMemoryIndexedDB,
  PersistentStorageService,
} from '../src/services/persistentStorage';
import {
  bepaalEffectiefThema,
  pasThemaToeOpRoot,
  abonneerOpSysteemThema,
  type ThemeRootElementLike,
} from '../src/utils/themeManager';
import {
  exportNaarPbn,
  exportMeerdereNaarPbn,
  importeerAlleVanPbn,
  parsePBN,
} from '../src/engine/pbn';
import {
  importeerPbnVoorWerkplaats,
  exporteerWerkplaatsSpellenNaarPbn,
  valideerWerkplaatsDeal,
  wijsKaartToeInDeal,
  verdeelResterendeKaartenInDeal,
  parsePbnBiedreeksNaarBids,
  maakLeegWerkplaatsSpel,
} from '../src/engine/composer/pbnWorkshop';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { HandComposer } from '../src/ui/components/HandComposer';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Deal } from '../src/types/cards';
import { BodType } from '../src/types/bidding';

function maakMemoryLocalStorage(): Storage {
  let opslag: Record<string, string> = {};
  return {
    getItem: (sleutel: string) => opslag[sleutel] ?? null,
    setItem: (sleutel: string, waarde: string) => {
      opslag[sleutel] = waarde;
    },
    removeItem: (sleutel: string) => {
      delete opslag[sleutel];
    },
    clear: () => {
      opslag = {};
    },
    key: (index: number) => Object.keys(opslag)[index] ?? null,
    get length() {
      return Object.keys(opslag).length;
    },
  } as Storage;
}

function maakFakeRootElement(): ThemeRootElementLike & {
  classes: Set<string>;
  styles: Record<string, string>;
  attrs: Record<string, string>;
} {
  const classes = new Set<string>();
  const styles: Record<string, string> = {};
  const attrs: Record<string, string> = {};
  return {
    classes,
    styles,
    attrs,
    classList: {
      add: (...tokens: string[]) => tokens.forEach((t) => classes.add(t)),
      remove: (...tokens: string[]) => tokens.forEach((t) => classes.delete(t)),
      toggle: (token: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(token)) {
            classes.delete(token);
            return false;
          }
          classes.add(token);
          return true;
        }
        if (force) {
          classes.add(token);
        } else {
          classes.delete(token);
        }
        return force;
      },
      contains: (token: string) => classes.has(token),
    },
    style: {
      setProperty: (prop: string, value: string) => {
        styles[prop] = value;
      },
      colorScheme: '',
    },
    setAttribute: (name: string, value: string) => {
      attrs[name] = value;
    },
  };
}

const VOORBEELD_MULTI_PBN = `
[Event "Clubavond Workshop"]
[Site "Utrecht"]
[Date "2026.11.18"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.T98.765.432 T98.AKQ.J98.AKQ 7654.J76.AKQ.J98 32.5432.T432.T765"]
[Auction "N"]
1S Pass 2S Pass
4S Pass Pass Pass
*
{ Standaard verhoging naar de 4-kaart fit }

[Event "Clubavond Workshop"]
[Site "Utrecht"]
[Date "2026.11.18"]
[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:7654.J76.AKQ.J98 AKQJ.T98.765.432 32.5432.T432.T765 T98.AKQ.J98.AKQ"]
[Auction "E"]
1NT Pass 3NT Pass
Pass Pass
*
{ Sterke 1SA opening van Oost }
`.trim();

describe('Opdracht 172 — Licht/Donker/Systeem Thema & Handwerkplaats / PBN-Editor', () => {
  let localStorageMock: Storage;

  beforeEach(() => {
    localStorageMock = maakMemoryLocalStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    localStorageMock.clear();
  });

  describe('1. Licht / Donker / Systeem Thema\'s', () => {
    it('heeft standaard theme = "system", ondersteunt opslag en neemt theme mee in profiel-backup/herstel', async () => {
      expect(DEFAULT_PREFERENCES.theme).toBe('system');
      expect(DEFAULT_USER_PREFERENCES.theme).toBe('system');

      const idb = maakInMemoryIndexedDB();
      const storage = new PersistentStorageService({ indexedDB: idb });
      const prefStore = new UserPreferencesStore(storage, 10);
      await prefStore.initialiseer();

      expect(prefStore.haalVoorkeurenOp().theme).toBe('system');

      prefStore.werkVoorkeurenBij({ theme: 'dark' });
      expect(prefStore.haalVoorkeurenOp().theme).toBe('dark');
      expect(getStoredPreferences().theme).toBe('dark');

      const backupJson = prefStore.exporteerVolledigProfielNaarJson(
        new Date('2026-11-18T12:00:00.000Z')
      );
      expect(JSON.parse(backupJson).voorkeuren.theme).toBe('dark');

      // Herstel naar een verse store met 'light' in backup
      const store2 = new UserPreferencesStore(
        new PersistentStorageService({ indexedDB: maakInMemoryIndexedDB() }),
        10
      );
      await store2.initialiseer();
      const lightBackup = JSON.stringify({
        ...JSON.parse(backupJson),
        voorkeuren: { ...JSON.parse(backupJson).voorkeuren, theme: 'light' },
      });
      await store2.herstelVolledigProfielUitJson(lightBackup, 'overschrijven');
      expect(store2.haalVoorkeurenOp().theme).toBe('light');
    });

    it('lost "system" via matchMedia op, zet dark/light klassen & CSS-vars op root-element en luistert naar OS-wijzigingen', () => {
      expect(bepaalEffectiefThema('light', true)).toBe('light');
      expect(bepaalEffectiefThema('dark', false)).toBe('dark');
      expect(bepaalEffectiefThema('system', true)).toBe('dark');
      expect(bepaalEffectiefThema('system', false)).toBe('light');

      const root = maakFakeRootElement();
      const res1 = pasThemaToeOpRoot('system', { rootElement: root, prefersDark: true });
      expect(res1).toBe('dark');
      expect(root.classes.has('dark')).toBe(true);
      expect(root.classes.has('light')).toBe(false);
      expect(root.attrs['data-theme']).toBe('dark');
      expect(root.styles['--mybridge-theme']).toBe('dark');

      const res2 = pasThemaToeOpRoot('light', { rootElement: root, prefersDark: true });
      expect(res2).toBe('light');
      expect(root.classes.has('light')).toBe(true);
      expect(root.classes.has('dark')).toBe(false);
      expect(root.attrs['data-theme']).toBe('light');
      expect(root.styles['--mybridge-theme']).toBe('light');

      // matchMedia listener voor OS dark-mode toggle
      let mediaChangeCb: ((ev: { matches: boolean }) => void) | null = null;
      const removeEventListener = vi.fn();
      const fakeWindow = {
        matchMedia: () => ({
          matches: false,
          addEventListener: (_event: string, cb: (ev: { matches: boolean }) => void) => {
            mediaChangeCb = cb;
          },
          removeEventListener,
        }),
      };

      const onThemeChange = vi.fn();
      const unsubscribe = abonneerOpSysteemThema(onThemeChange, fakeWindow);
      expect(mediaChangeCb).not.toBeNull();
      mediaChangeCb!({ matches: true });
      expect(onThemeChange).toHaveBeenCalledWith(true);
      unsubscribe();
      expect(removeEventListener).toHaveBeenCalledTimes(1);
    });

    it('rendert de 3-standen themakiezer (Licht, Donker, Volg systeem) in Voorkeuren en behoudt groen kaartlaken op Speeltafel', () => {
      const modalHtml = renderToStaticMarkup(
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, theme: 'dark' }}
          onSave={() => {}}
          onClose={() => {}}
        />
      );

      expect(modalHtml).toContain('data-testid="theme-option-light"');
      expect(modalHtml).toContain('data-testid="theme-option-dark"');
      expect(modalHtml).toContain('data-testid="theme-option-system"');
      expect(modalHtml).toContain('Licht');
      expect(modalHtml).toContain('Donker');
      expect(modalHtml).toContain('Volg systeem');

      const tableHtml = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[{ kleur: Kleur.Schoppen, rang: Rang.Aas }]}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
        />
      );
      expect(tableHtml).toContain('bg-[#246637]');
    });
  });

  describe('2. Handwerkplaats & PBN-Editor (Multi-game PBN import, bewerken, validatie & export)', () => {
    it('parset en exporteert meerdere PBN-spellen inclusief biedverloop en spelcommentaar', () => {
      const parsedDeals = parsePBN(VOORBEELD_MULTI_PBN);
      expect(parsedDeals).toHaveLength(2);
      expect(parsedDeals[0].bids).toEqual(['1S', 'Pass', '2S', 'Pass', '4S', 'Pass', 'Pass', 'Pass']);
      expect(parsedDeals[0].comment).toContain('Standaard verhoging naar de 4-kaart fit');
      expect(parsedDeals[1].comment).toContain('Sterke 1SA opening van Oost');

      const states = importeerAlleVanPbn(VOORBEELD_MULTI_PBN);
      expect(states).toHaveLength(2);
      expect(states[0].comment).toContain('Standaard verhoging naar de 4-kaart fit');
      expect(states[1].board).toBe(2);

      const singleExport = exportNaarPbn(states[0]);
      expect(singleExport).toContain('Standaard verhoging naar de 4-kaart fit');

      const multiExport = exportMeerdereNaarPbn(states);
      const reimported = importeerAlleVanPbn(multiExport);
      expect(reimported).toHaveLength(2);
      expect(reimported[0].bids).toEqual(states[0].bids);
      expect(reimported[0].comment).toContain('Standaard verhoging naar de 4-kaart fit');
      expect(reimported[1].board).toBe(2);
      expect(reimported[1].comment).toContain('Sterke 1SA opening van Oost');
    });

    it('laadt meerdere spellen in de werkplaats, bewerkt handen/biedverloop/commentaar, verdeelt resterende kaarten en exporteert geldig multi-game PBN', () => {
      const spellen = importeerPbnVoorWerkplaats(VOORBEELD_MULTI_PBN);
      expect(spellen).toHaveLength(2);
      expect(spellen[0].boardNumber).toBe(1);
      expect(spellen[1].boardNumber).toBe(2);

      // Verwijder alle kaarten voor een schone handopbouw-test & wijs enkele kaarten toe
      const leegSpel = maakLeegWerkplaatsSpel('spel-nieuw', 3);
      let bewerkteDeal: Deal = leegSpel.deal;
      bewerkteDeal = wijsKaartToeInDeal(
        bewerkteDeal,
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        'south'
      );
      bewerkteDeal = wijsKaartToeInDeal(
        bewerkteDeal,
        { kleur: Kleur.Harten, rang: Rang.Heer },
        'north'
      );

      const tussenValidatie = valideerWerkplaatsDeal(bewerkteDeal);
      expect(tussenValidatie.isValid).toBe(false);
      expect(tussenValidatie.totalAssigned).toBe(2);
      expect(tussenValidatie.missingCount).toBe(50);

      // Verdeel resterende 50 kaarten automatisch
      const voltooideDeal = verdeelResterendeKaartenInDeal(bewerkteDeal, () => 0.42);
      const eindValidatie = valideerWerkplaatsDeal(voltooideDeal);
      expect(eindValidatie.isValid).toBe(true);
      expect(eindValidatie.totalAssigned).toBe(52);
      expect(eindValidatie.duplicates).toEqual([]);
      expect(eindValidatie.handCounts).toEqual({
        north: 13,
        east: 13,
        south: 13,
        west: 13,
      });
      expect(
        voltooideDeal.south.some((k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Aas)
      ).toBe(true);
      expect(
        voltooideDeal.north.some((k) => k.kleur === Kleur.Harten && k.rang === Rang.Heer)
      ).toBe(true);

      // Bewerk bord 2: nieuw biedverloop + nieuw commentaar
      const aangepastSpel2 = {
        ...spellen[1],
        dealer: 'S' as const,
        vulnerable: 'All' as const,
        bids: ['1NT', 'Pass', '2C', 'Pass', '2H', 'Pass', '4H', 'Pass', 'Pass', 'Pass'],
        comment: 'Stayman gevonden 4-4 hartenfit',
      };

      const pbnUit = exporteerWerkplaatsSpellenNaarPbn([
        { ...spellen[0], deal: voltooideDeal },
        aangepastSpel2,
      ]);
      const herladen = importeerPbnVoorWerkplaats(pbnUit);
      expect(herladen).toHaveLength(2);
      expect(herladen[1].dealer).toBe('S');
      expect(herladen[1].vulnerable).toBe('All');
      expect(herladen[1].bids).toEqual(aangepastSpel2.bids);
      expect(herladen[1].comment).toContain('Stayman gevonden 4-4 hartenfit');

      const omgezetteBids = parsePbnBiedreeksNaarBids(aangepastSpel2.bids, 'S');
      expect(omgezetteBids).toHaveLength(10);
      expect(omgezetteBids[0].type).toBe(BodType.Bod);
      expect(omgezetteBids[0].niveau).toBe(1);
      expect(omgezetteBids[0].speler).toBe('south');
    });

    it('rendert Handwerkplaats & PBN-Editor besturingselementen in HandComposer en toont bewerkte veiling in AnalyseAndComposerView', () => {
      const spellen = importeerPbnVoorWerkplaats(VOORBEELD_MULTI_PBN);
      const html = renderToStaticMarkup(
        <HandComposer
          initialWerkplaatsSpellen={spellen}
          onSpeelAanTafel={() => {}}
          onTestBiedverloopInInspector={() => {}}
        />
      );

      expect(html).toContain('data-testid="werkplaats-pbn-toolbar"');
      expect(html).toContain('data-testid="werkplaats-pbn-file-input"');
      expect(html).toContain('data-testid="werkplaats-spellen-lijst"');
      expect(html).toContain('data-testid="werkplaats-add-game-btn"');
      expect(html).toContain('data-testid="werkplaats-export-pbn-btn"');
      expect(html).toContain('data-testid="werkplaats-distribute-btn"');
      expect(html).toContain('data-testid="werkplaats-auction-editor"');
      expect(html).toContain('data-testid="werkplaats-comment-input"');
      expect(html).toContain('Exporteer als PBN (.pbn)');
      expect(html).toContain('Speel dit spel aan tafel');
      expect(html).toContain('Analyseer biedverloop');
      expect(html).toContain('Standaard verhoging naar de 4-kaart fit');

      savePreferences({ ...DEFAULT_PREFERENCES, inspectieModus: 'developer' });
      userPreferencesStore.werkVoorkeurenBij({ inspectieModus: 'developer' });

      const inspectHtml = renderToStaticMarkup(
        <AnalyseAndComposerView
          actieveSubTab="inspector"
          initialComposedInspectie={{
            deal: spellen[0].deal,
            boardNumber: spellen[0].boardNumber,
            dealer: spellen[0].dealer,
            vulnerable: spellen[0].vulnerable,
            bids: parsePbnBiedreeksNaarBids(spellen[0].bids, spellen[0].dealer),
            comment: spellen[0].comment,
          }}
        />
      );

      expect(inspectHtml).toContain('Handwerkplaats');
      expect(inspectHtml).toContain('data-testid="analyse-sidebar"');
      expect(inspectHtml).toContain('data-testid="bidding-history-table"');
      expect(inspectHtml).toContain('1♠');
      expect(inspectHtml).toContain('4♠');
      expect(inspectHtml).toContain('Standaard verhoging naar de 4-kaart fit');
    });
  });
});
