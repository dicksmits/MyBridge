import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  PlayerPreferencesModal,
  verwerkDevTraceToggleKlik,
} from '../src/ui/components/PlayerPreferencesModal';
import { DEFAULT_PREFERENCES } from '../src/utils/playerPreferences';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';

function maakMemoryStorage(): Storage {
  let opslag: Record<string, string> = {};
  return {
    getItem: (k: string) => opslag[k] ?? null,
    setItem: (k: string, v: string) => {
      opslag[k] = v;
    },
    removeItem: (k: string) => {
      delete opslag[k];
    },
    clear: () => {
      opslag = {};
    },
    key: (i: number) => Object.keys(opslag)[i] ?? null,
    get length() {
      return Object.keys(opslag).length;
    },
  } as Storage;
}

describe('Sessie 205 — Herontwerp Voorkeuren-scherm met 4 Tabbladen & Verbeterde Kaartvoorbeelden', () => {
  beforeEach(() => {
    const storageMock = maakMemoryStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: storageMock,
      writable: true,
      configurable: true,
    });
    setDevBiddingTraceEnabled(false, storageMock);
  });

  it('1. rendert 4 pill-tabs in vaste volgorde en toont op Tab 1 (Presentatie & Kaarten) FR/NL/EN, thema, 4-kaarten waaier en grotere kaartruggen', () => {
    const html = renderToStaticMarkup(
      <PlayerPreferencesModal
        preferences={DEFAULT_PREFERENCES}
        onSave={() => {}}
        onClose={() => {}}
      />
    );

    const posPres = html.indexOf('data-testid="voorkeuren-tab-presentatie"');
    const posSort = html.indexOf('data-testid="voorkeuren-tab-sortering"');
    const posNiv = html.indexOf('data-testid="voorkeuren-tab-niveau"');
    const posBack = html.indexOf('data-testid="voorkeuren-tab-backup"');

    expect(posPres).toBeGreaterThan(-1);
    expect(posSort).toBeGreaterThan(posPres);
    expect(posNiv).toBeGreaterThan(posSort);
    expect(posBack).toBeGreaterThan(posNiv);

    // Tab 1 actief: 3 talen (NL, EN, FR)
    expect(html).toContain('data-testid="taal-option-nl"');
    expect(html).toContain('data-testid="taal-option-en"');
    expect(html).toContain('data-testid="taal-option-fr"');
    expect(html).toContain('Français');

    // Thema-keuzes aanwezig
    expect(html).toContain('data-testid="theme-option-light"');
    expect(html).toContain('data-testid="theme-option-dark"');
    expect(html).toContain('data-testid="theme-option-system"');

    // 4-kaarten mini-waaier per kaartset (alle 4 kleuren: S, H, D, C)
    expect(html).toContain('data-testid="kaartset-waaier-set1-2color"');
    expect(html).toContain('data-testid="kaartset-waaier-set2-4color"');
    expect(html).toContain('data-testid="kaartset-waaier-set3-2color"');
    expect(html).toContain('data-testid="kaartset-waaier-set4-4color"');
    expect(html).toContain('/cards/set2-4color/nl/S_H.svg');
    expect(html).toContain('/cards/set2-4color/nl/H_V.svg');
    expect(html).toContain('/cards/set2-4color/nl/D_B.svg');
    expect(html).toContain('/cards/set2-4color/nl/C_A.svg');
    expect(html).toContain('/cards/set4-4color/nl/spades_king.svg');
    expect(html).toContain('/cards/set4-4color/nl/hearts_queen.svg');
    expect(html).toContain('/cards/set4-4color/nl/diamonds_jack.svg');
    expect(html).toContain('/cards/set4-4color/nl/clubs_ace.svg');

    // Vergrote kaartrug-previews met realistische speelkaartverhoudingen en witte rand
    expect(html).toContain('data-testid="kaartrug-preview-blauw_grijs"');
    expect(html).toContain('aspect-[5/7]');

    // Andere tabs zijn op Tab 1 niet gerenderd
    expect(html).not.toContain('data-testid="slagdelay-option-automatisch"');
    expect(html).not.toContain('data-testid="inspectiemodus-option-off"');
    expect(html).not.toContain('data-testid="sectie-profiel-backup"');
  });

  it('2. rendert Tab 2 (Sortering & Spelverloop) zonder Op HCP-waarde en met compacte ? tooltips bij Slag-afhandeling en Wedstrijdregels', () => {
    const html = renderToStaticMarkup(
      <PlayerPreferencesModal
        preferences={DEFAULT_PREFERENCES}
        onSave={() => {}}
        onClose={() => {}}
        initieleTab="sortering"
      />
    );

    expect(html).toContain('Standaard (♠ ♥ ♦ ♣)');
    expect(html).toContain('Op Kleurlengte');
    expect(html).not.toContain('Op HCP-waarde');

    expect(html).toContain('♠ ♥ ♣ ♦');
    expect(html).toContain('♣ ♥ ♠ ♦');
    expect(html).toContain('Hoog naar Laag');
    expect(html).toContain('Laag naar Hoog');
    expect(html).toContain('data-testid="slagdelay-option-automatisch"');
    expect(html).toContain('data-testid="slagdelay-option-handmatig"');
    expect(html).toContain('data-testid="wedstrijdregels-option-off"');
    expect(html).toContain('data-testid="wedstrijdregels-option-on"');
    expect(html).toContain('data-testid="info-tooltip-slagdelay"');
    expect(html).toContain('data-testid="info-tooltip-wedstrijdregels"');
  });

  it('3. rendert Tab 3 (Niveau & Analyse) met Speler i.p.v. Uitgeschakeld en tweestaps-bevestiging voor Developer Trace', () => {
    // 3a. In Speler-modus is Developer Trace uitgeschakeld/vergrendeld en heet de eerste optie "Speler"
    const htmlSpeler = renderToStaticMarkup(
      <PlayerPreferencesModal
        preferences={{ ...DEFAULT_PREFERENCES, inspectieModus: 'off' }}
        onSave={() => {}}
        onClose={() => {}}
        initieleTab="niveau"
      />
    );

    expect(htmlSpeler).toContain('Speler');
    expect(htmlSpeler).toContain('Trainer');
    expect(htmlSpeler).toContain('Developer');
    expect(htmlSpeler).not.toContain('Uitgeschakeld');
    expect(htmlSpeler).toContain('data-testid="info-tooltip-niveau"');
    expect(htmlSpeler).toContain('data-testid="dev-bidding-trace-toggle"');
    expect(htmlSpeler).not.toContain('data-testid="dev-trace-bevestig-dialoog"');

    // 3b. In Developer-modus met geopende tweestaps-bevestigingsdialoog
    const htmlBevestiging = renderToStaticMarkup(
      <PlayerPreferencesModal
        preferences={{ ...DEFAULT_PREFERENCES, inspectieModus: 'developer' }}
        onSave={() => {}}
        onClose={() => {}}
        initieleTab="niveau"
        initieelDevTraceBevestigingOpen={true}
      />
    );
    expect(htmlBevestiging).toContain('data-testid="dev-trace-bevestig-dialoog"');
    expect(htmlBevestiging).toContain(
      'Weet u zeker dat u de gedetailleerde Biedmotor- &amp; Speelplan-trace wilt inschakelen?'
    );
    expect(htmlBevestiging).toContain('data-testid="btn-bevestig-dev-trace"');
    expect(htmlBevestiging).toContain('Ja, schakel trace in');
    expect(htmlBevestiging).toContain('data-testid="btn-annuleer-dev-trace"');

    // 3c. Pure state-machine verificatie van de tweestaps-bevestiging
    expect(verwerkDevTraceToggleKlik(false, 'off')).toEqual({
      volgendeAan: false,
      bevestigingOpen: false,
    });
    expect(verwerkDevTraceToggleKlik(false, 'trainer')).toEqual({
      volgendeAan: false,
      bevestigingOpen: false,
    });
    expect(verwerkDevTraceToggleKlik(false, 'developer')).toEqual({
      volgendeAan: false,
      bevestigingOpen: true,
    });
    // Uitzetten mag in één klik
    expect(verwerkDevTraceToggleKlik(true, 'developer')).toEqual({
      volgendeAan: false,
      bevestigingOpen: false,
    });
  });

  it('4. rendert Tab 4 (Backup & Profiel) met ? tooltip en verwijdert Signaleersysteem & Uitkomsten volledig uit de modal', () => {
    const htmlBackup = renderToStaticMarkup(
      <PlayerPreferencesModal
        preferences={DEFAULT_PREFERENCES}
        onSave={() => {}}
        onClose={() => {}}
        initieleTab="backup"
      />
    );

    expect(htmlBackup).toContain('data-testid="sectie-profiel-backup"');
    expect(htmlBackup).toContain('data-testid="info-tooltip-backup"');
    expect(htmlBackup).toContain('data-testid="btn-exporteer-volledig-profiel"');
    expect(htmlBackup).toContain('data-testid="btn-herstel-volledig-profiel"');

    // Signaleersysteem & Uitkomsten is op alle 4 tabs volledig verwijderd
    for (const tab of ['presentatie', 'sortering', 'niveau', 'backup'] as const) {
      const tabHtml = renderToStaticMarkup(
        <PlayerPreferencesModal
          preferences={DEFAULT_PREFERENCES}
          onSave={() => {}}
          onClose={() => {}}
          initieleTab={tab}
        />
      );
      expect(tabHtml).not.toContain('Signaleersysteem');
      expect(tabHtml).not.toContain('signalsystem-option-STANDARD_HIGH_LOW');
      expect(tabHtml).not.toContain('signalsystem-option-SCHIEDAMS_DISCARD');
    }
  });
});
