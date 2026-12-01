import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { Header } from '../src/ui/Header';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { I18nProvider, stelActieveTaalIn, type OndersteundeTaal } from '../src/i18n';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
  getStoredPreferences,
} from '../src/utils/playerPreferences';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';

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

describe('Sessie 206 — Meertalige UI (NL / EN / FR) voor algemene header en Voorkeuren-scherm', () => {
  beforeEach(() => {
    const storageMock = maakMemoryStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: storageMock,
      writable: true,
      configurable: true,
    });
    stelActieveTaalIn('nl');
    setDevBiddingTraceEnabled(false, storageMock);
    savePreferences({ ...DEFAULT_PREFERENCES, taal: 'nl', wedstrijdregels: false });
  });

  it('1. vertaalt alle navigatie-tabs, statusbadges, actieknoppen en tooltips in de Header naar NL, EN en FR', () => {
    const verwachtingen: Record<
      OndersteundeTaal,
      {
        spelen: string;
        analyse: string;
        biedsysteem: string;
        voorkeuren: string;
        systeemPrefix: string;
        regelsUit: string;
        regelsAan: string;
        over: string;
        importeer: string;
        nieuweDeal: string;
      }
    > = {
      nl: {
        spelen: 'Spelen',
        analyse: 'Analyse',
        biedsysteem: 'Biedsysteem',
        voorkeuren: 'Voorkeuren',
        systeemPrefix: 'Systeem:',
        regelsUit: 'Wedstrijdregels: Uit',
        regelsAan: 'Wedstrijdregels: Aan',
        over: 'Over MyBridge &amp; Credits',
        importeer: 'Importeer Spel',
        nieuweDeal: 'Nieuwe Deal',
      },
      en: {
        spelen: 'Play',
        analyse: 'Analysis',
        biedsysteem: 'Bidding System',
        voorkeuren: 'Preferences',
        systeemPrefix: 'System:',
        regelsUit: 'Tournament Rules: Off',
        regelsAan: 'Tournament Rules: On',
        over: 'About MyBridge &amp; Credits',
        importeer: 'Import Deal',
        nieuweDeal: 'New Deal',
      },
      fr: {
        spelen: 'Jouer',
        analyse: 'Analyse',
        biedsysteem: 'Système d&#x27;enchères',
        voorkeuren: 'Préférences',
        systeemPrefix: 'Système:',
        regelsUit: 'Règles de tournoi : Désactivées',
        regelsAan: 'Règles de tournoi : Activées',
        over: 'À propos de MyBridge &amp; Crédits',
        importeer: 'Importer une donne',
        nieuweDeal: 'Nouvelle donne',
      },
    };

    for (const taal of ['nl', 'en', 'fr'] as const) {
      const v = verwachtingen[taal];

      const htmlUit = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <Header
            actieveTab="spelen"
            onTabWissel={() => {}}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
            actiefSysteemNaam="Biedermeijer Groen"
            wedstrijdregels={false}
          />
        </I18nProvider>
      );

      expect(htmlUit).toContain(v.spelen);
      expect(htmlUit).toContain(v.analyse);
      expect(htmlUit).toContain(v.biedsysteem);
      expect(htmlUit).toContain(v.voorkeuren);
      expect(htmlUit).toContain(v.systeemPrefix);
      expect(htmlUit).toContain(v.regelsUit);
      expect(htmlUit).toContain(v.over);
      expect(htmlUit).toContain(v.importeer);
      expect(htmlUit).toContain(v.nieuweDeal);

      if (taal === 'en') {
        expect(htmlUit).toContain('Click to change bidding system or conventions');
        expect(htmlUit).toContain('About MyBridge, example systems &amp; credits');
      } else if (taal === 'fr') {
        expect(htmlUit).toContain('Cliquez pour changer de système d&#x27;enchères ou de conventions');
        expect(htmlUit).toContain('À propos de MyBridge, systèmes d&#x27;exemple &amp; crédits');
      }

      const htmlAan = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <Header
            actieveTab="spelen"
            onTabWissel={() => {}}
            wedstrijdregels={true}
          />
        </I18nProvider>
      );
      expect(htmlAan).toContain(v.regelsAan);
    }
  });

  it('2. toont op Tab 1 van Voorkeuren de drie taalknoppen altijd als endoniemen (Nederlands, English, Français) en vertaalt titel, thema, kaartsets en knoppen', () => {
    for (const taal of ['nl', 'en', 'fr'] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <PlayerPreferencesModal
            preferences={{ ...DEFAULT_PREFERENCES, taal }}
            onSave={() => {}}
            onClose={() => {}}
            initieleTab="presentatie"
          />
        </I18nProvider>
      );

      // Endoniemen moeten altijd identiek blijven ongeacht UI-taal
      expect(html).toContain('🇳🇱 Nederlands');
      expect(html).toContain('🇬🇧 English');
      expect(html).toContain('🇫🇷 Français');

      if (taal === 'nl') {
        expect(html).toContain('Speler Voorkeuren &amp; Kaartsets');
        expect(html).toContain('Presentatie &amp; Kaarten');
        expect(html).toContain('Sortering &amp; Spelverloop');
        expect(html).toContain('Niveau &amp; Analyse');
        expect(html).toContain('Backup &amp; Profiel');
        expect(html).toContain('Weergave-thema');
        expect(html).toContain('Licht');
        expect(html).toContain('Donker');
        expect(html).toContain('Volg systeem');
        expect(html).toContain('♠H');
        expect(html).toContain('Annuleren');
        expect(html).toContain('Voorkeuren Opslaan');
      } else if (taal === 'en') {
        expect(html).toContain('Player Preferences &amp; Card Sets');
        expect(html).toContain('Presentation &amp; Cards');
        expect(html).toContain('Sorting &amp; Gameplay');
        expect(html).toContain('Level &amp; Analysis');
        expect(html).toContain('Backup &amp; Profile');
        expect(html).toContain('Display Theme');
        expect(html).toContain('Light');
        expect(html).toContain('Dark');
        expect(html).toContain('Follow system');
        expect(html).toContain('Card Set');
        expect(html).toContain('Card Back');
        expect(html).toContain('♠K');
        expect(html).toContain('♥Q');
        expect(html).toContain('♦J');
        expect(html).toContain('Cancel');
        expect(html).toContain('Save Preferences');
      } else {
        expect(html).toContain('Préférences du joueur &amp; Jeux de cartes');
        expect(html).toContain('Présentation &amp; Cartes');
        expect(html).toContain('Tri &amp; Déroulement du jeu');
        expect(html).toContain('Niveau &amp; Analyse');
        expect(html).toContain('Sauvegarde &amp; Profil');
        expect(html).toContain('Thème d&#x27;affichage');
        expect(html).toContain('Clair');
        expect(html).toContain('Sombre');
        expect(html).toContain('Suivre le système');
        expect(html).toContain('Jeu de cartes');
        expect(html).toContain('Dos de carte');
        expect(html).toContain('♠R');
        expect(html).toContain('♥D');
        expect(html).toContain('♦V');
        expect(html).toContain('Annuler');
        expect(html).toContain('Enregistrer les préférences');
      }
    }
  });

  it('3. vertaalt Tab 2 (Sortering & Spelverloop), Tab 3 (Niveau & Analyse incl. bevestigingsdialoog) en Tab 4 (Backup & Profiel) naar EN en FR met correct bridge-jargon', () => {
    // Tab 2 EN
    const tab2En = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, taal: 'en' }}
          onSave={() => {}}
          onClose={() => {}}
          initieleTab="sortering"
        />
      </I18nProvider>
    );
    expect(tab2En).toContain('Hand Sorting Order');
    expect(tab2En).toContain('By Suit Length');
    expect(tab2En).toContain('Clubs first');
    expect(tab2En).toContain('High to Low (Ace ➔ 2)');
    expect(tab2En).toContain('Low to High (2 ➔ Ace)');
    expect(tab2En).toContain('Automatic (Timer)');
    expect(tab2En).toContain('Manual (Click button)');
    expect(tab2En).toContain('Tournament Rules: Off (Practice mode)');
    expect(tab2En).toContain('Tournament Rules: On (Official play)');
    expect(tab2En).toContain('aria-label="Explanation: Trick Handling"');
    expect(tab2En).toContain('aria-label="Explanation: Tournament Rules"');

    // Tab 2 FR
    const tab2Fr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, taal: 'fr' }}
          onSave={() => {}}
          onClose={() => {}}
          initieleTab="sortering"
        />
      </I18nProvider>
    );
    expect(tab2Fr).toContain('Ordre de tri de votre main');
    expect(tab2Fr).toContain('Par longueur de couleur');
    expect(tab2Fr).toContain('Trèfle d&#x27;abord');
    expect(tab2Fr).toContain('Du plus fort au plus faible (As ➔ 2)');
    expect(tab2Fr).toContain('Du plus faible au plus fort (2 ➔ As)');
    expect(tab2Fr).toContain('Automatique (Minuteur)');
    expect(tab2Fr).toContain('Manuel (Clic sur bouton)');
    expect(tab2Fr).toContain('Règles de tournoi : Désactivées');
    expect(tab2Fr).toContain('Règles de tournoi : Activées');
    expect(tab2Fr).toContain('aria-label="Explication : Gestion des levées"');
    expect(tab2Fr).toContain('aria-label="Explication : Règles de tournoi"');

    // Tab 3 EN (incl. bevestigingsdialoog)
    const tab3En = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, taal: 'en', inspectieModus: 'developer' }}
          onSave={() => {}}
          onClose={() => {}}
          initieleTab="niveau"
          initieelDevTraceBevestigingOpen={true}
        />
      </I18nProvider>
    );
    expect(tab3En).toContain('Bidding &amp; Play Level');
    expect(tab3En).toContain('Player');
    expect(tab3En).toContain('Trainer');
    expect(tab3En).toContain('Developer');
    expect(tab3En).toContain('aria-label="Explanation: Bidding &amp; Play Level"');
    expect(tab3En).toContain('Are you sure you want to enable the detailed Bidding Engine');
    expect(tab3En).toContain('Yes, enable trace');

    // Tab 3 FR (incl. bevestigingsdialoog)
    const tab3Fr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, taal: 'fr', inspectieModus: 'developer' }}
          onSave={() => {}}
          onClose={() => {}}
          initieleTab="niveau"
          initieelDevTraceBevestigingOpen={true}
        />
      </I18nProvider>
    );
    expect(tab3Fr).toContain('Niveau d&#x27;enchères &amp; de jeu');
    expect(tab3Fr).toContain('Joueur');
    expect(tab3Fr).toContain('Entraîneur');
    expect(tab3Fr).toContain('Développeur');
    expect(tab3Fr).toContain('aria-label="Explication : Niveau d&#x27;enchères &amp; de jeu"');
    expect(tab3Fr).toContain('Voulez-vous vraiment activer la trace détaillée');
    expect(tab3Fr).toContain('Oui, activer la trace');

    // Tab 4 EN & FR
    const tab4En = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, taal: 'en' }}
          onSave={() => {}}
          onClose={() => {}}
          initieleTab="backup"
        />
      </I18nProvider>
    );
    expect(tab4En).toContain('Save backup (.json)');
    expect(tab4En).toContain('Restore backup (.json)');

    const tab4Fr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, taal: 'fr' }}
          onSave={() => {}}
          onClose={() => {}}
          initieleTab="backup"
        />
      </I18nProvider>
    );
    expect(tab4Fr).toContain('Enregistrer la sauvegarde (.json)');
    expect(tab4Fr).toContain('Restaurer une sauvegarde (.json)');
  });

  it('4. leest de opgeslagen taalvoorkeur uit localStorage bij opstarten van App (Header + Voorkeuren-tab)', () => {
    savePreferences({ ...DEFAULT_PREFERENCES, taal: 'fr' });
    expect(getStoredPreferences().taal).toBe('fr');

    const appHtml = renderToStaticMarkup(<App initieleTab="voorkeuren" />);
    expect(appHtml).toContain('Jouer');
    expect(appHtml).toContain('Analyse');
    expect(appHtml).not.toContain('Analyse &amp; Atelier');
    expect(appHtml).toContain('Préférences');
    expect(appHtml).toContain('Préférences du joueur &amp; Jeux de cartes');
    expect(appHtml).toContain('🇳🇱 Nederlands');
    expect(appHtml).toContain('🇬🇧 English');
    expect(appHtml).toContain('🇫🇷 Français');

    // Ook via store-update blijft localStorage synchroon
    userPreferencesStore.werkVoorkeurenBij({ taal: 'en' });
    expect(getStoredPreferences().taal).toBe('en');
  });
});
