import { describe, it, expect } from 'vitest';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  formatLijn,
} from '../src/i18n/bridgeFormat';
import { getWeergaveSpelerNaam } from '../src/utils/playerPreferences';
import {
  bepaalOptimaalContract,
  formatPartijOptimumSamenvatting,
  formatParOptimumSamenvatting,
} from '../src/engine/ddsOptimalContract';
import {
  getForcingStatusLabel,
} from '../src/engine/learningModeHelper';
import {
  getCardPlayRuleCatalog,
  getCardPlayRuleById,
} from '../src/engine/play/cardPlayRuleCatalog';
import {
  getBiddingRuleCatalog,
  resolveBiddingRuleAndFamilyInfo,
} from '../src/engine/bridge/biddingRuleCatalog';
import {
  herstelVolledigProfielUitJson,
} from '../src/stores/userPreferencesStore';
import {
  importeerSysteemUitJson,
} from '../src/storage/userBiddingSystemStore';
import {
  valideerLoopschemaJson,
  importeerLoopschemaUitTekst,
} from '../src/utils/importers/loopschemaImporter';
import {
  APP_SESSION,
  APP_VERSION,
  APP_BUILD_DATE,
  getFormattedVersion,
} from '../src/config/version';
import type { DoubleDummyResultaat } from '../src/types/double-dummy';

describe('Sessie 251 (Alpha 0.251) — Volledige 3-taligheid (NL / EN / FR) voor UI, windrichtingen & gebruikersmeldingen', () => {

  // ---------------------------------------------------------------------------
  // A. Windrichtingen, lijnen & spelerlabels
  // ---------------------------------------------------------------------------
  describe('A. Windrichtingen, lijnen & spelerlabels', () => {
    it('formatteert lijnen in korte en volledige vorm voor NL, EN en FR', () => {
      // Korte notatie
      expect(formatLijn('NS', 'nl')).toBe('NZ');
      expect(formatLijn('NS', 'en')).toBe('NS');
      expect(formatLijn('NS', 'fr')).toBe('NS');

      expect(formatLijn('EW', 'nl')).toBe('OW');
      expect(formatLijn('EW', 'en')).toBe('EW');
      expect(formatLijn('EW', 'fr')).toBe('EO');

      // Volledige notatie
      expect(formatLijn('NS', 'nl', { volledig: true })).toBe('Noord-Zuid');
      expect(formatLijn('NS', 'en', { volledig: true })).toBe('North-South');
      expect(formatLijn('NS', 'fr', { volledig: true })).toBe('Nord-Sud');

      expect(formatLijn('EW', 'nl', { volledig: true })).toBe('Oost-West');
      expect(formatLijn('EW', 'en', { volledig: true })).toBe('East-West');
      expect(formatLijn('EW', 'fr', { volledig: true })).toBe('Est-Ouest');
    });

    it('geeft de standaard spelersnaam vertaald terug in NL, EN en FR', () => {
      expect(getWeergaveSpelerNaam(null, 'nl')).toBe('Speler (jij)');
      expect(getWeergaveSpelerNaam(null, 'en')).toBe('Player (you)');
      expect(getWeergaveSpelerNaam(null, 'fr')).toBe('Joueur (vous)');

      // Met custom naam behoudt de ingevulde naam ongeacht taal
      expect(getWeergaveSpelerNaam({ playerName: 'Alice' }, 'fr')).toBe('Alice');
    });

    it('formatteert DDS optimaal contract en par samenvatting in NL, EN en FR', () => {
      const mockMatrix: DoubleDummyResultaat = {
        slagen: {
          north: { schoppen: 10, harten: 9, ruiten: 8, klaveren: 7, sans_atout: 9 },
          south: { schoppen: 10, harten: 9, ruiten: 8, klaveren: 7, sans_atout: 9 },
          east: { schoppen: 3, harten: 4, ruiten: 5, klaveren: 6, sans_atout: 4 },
          west: { schoppen: 3, harten: 4, ruiten: 5, klaveren: 6, sans_atout: 4 },
        },
      };

      const resNl = bepaalOptimaalContract(mockMatrix, 'None', 'nl');
      const resEn = bepaalOptimaalContract(mockMatrix, 'None', 'en');
      const resFr = bepaalOptimaalContract(mockMatrix, 'None', 'fr');

      // Samenvattingen per taal
      expect(formatPartijOptimumSamenvatting(resNl.noordZuid, 'nl')).toContain('door Noord');
      expect(formatPartijOptimumSamenvatting(resNl.noordZuid, 'nl')).toContain('slagen');

      expect(formatPartijOptimumSamenvatting(resEn.noordZuid, 'en')).toContain('by North');
      expect(formatPartijOptimumSamenvatting(resEn.noordZuid, 'en')).toContain('tricks');

      expect(formatPartijOptimumSamenvatting(resFr.noordZuid, 'fr')).toContain('par Nord');
      expect(formatPartijOptimumSamenvatting(resFr.noordZuid, 'fr')).toContain('levées');

      // Par optimum samenvatting
      expect(formatParOptimumSamenvatting(resNl.algemeenOptimum, 'nl')).toContain('NZ');
      expect(formatParOptimumSamenvatting(resEn.algemeenOptimum, 'en')).toContain('NS');
      expect(formatParOptimumSamenvatting(resFr.algemeenOptimum, 'fr')).toContain('NS');
    });

    it('ondersteunt meertalige forcing status labels in learningModeHelper', () => {
      expect(getForcingStatusLabel('forcing-1-ronde', 'nl')).toBe('Ronde-forcing (1RF)');
      expect(getForcingStatusLabel('forcing-1-ronde', 'en')).toBe('One-round forcing (1RF)');
      expect(getForcingStatusLabel('forcing-1-ronde', 'fr')).toBe('Forcing 1 tour (1RF)');

      expect(getForcingStatusLabel('manche-forcing', 'nl')).toBe('Mancheforcing (GF)');
      expect(getForcingStatusLabel('manche-forcing', 'en')).toBe('Game forcing (GF)');
      expect(getForcingStatusLabel('manche-forcing', 'fr')).toBe('Forcing de manche (GF)');

      expect(getForcingStatusLabel('inviterend', 'nl')).toBe('Inviterend (INV)');
      expect(getForcingStatusLabel('inviterend', 'en')).toBe('Invitational (INV)');
      expect(getForcingStatusLabel('inviterend', 'fr')).toBe('Propositionnel (INV)');

      expect(getForcingStatusLabel('non-forcing', 'nl')).toBe('Non-forcing (NF)');
      expect(getForcingStatusLabel('non-forcing', 'en')).toBe('Non-forcing (NF)');
      expect(getForcingStatusLabel('non-forcing', 'fr')).toBe('Non forcing (NF)');
    });
  });

  // ---------------------------------------------------------------------------
  // B. UI & Locales sleuteldekking
  // ---------------------------------------------------------------------------
  describe('B. Resterende hardcoded UI-labels in locales', () => {
    it('bevat de vereiste sleutels in nlVertalingen, enVertalingen en frVertalingen', () => {
      // AppShell mobiele navigatie
      expect((nlVertalingen as Record<string, any>).nav?.mobieleNavigatie).toBe('Mobiele navigatie');
      expect((enVertalingen as Record<string, any>).nav?.mobieleNavigatie).toBe('Mobile navigation');
      expect((frVertalingen as Record<string, any>).nav?.mobieleNavigatie).toBe('Navigation mobile');

      // Algemeen min/max
      expect((nlVertalingen as Record<string, any>).algemeen?.min).toBe('Min:');
      expect((enVertalingen as Record<string, any>).algemeen?.max).toBe('Max:');
      expect((enVertalingen as Record<string, any>).algemeen?.min).toBe('Min:');
      expect((enVertalingen as Record<string, any>).algemeen?.max).toBe('Max:');
      expect((frVertalingen as Record<string, any>).algemeen?.min).toBe('Min :');
      expect((frVertalingen as Record<string, any>).algemeen?.max).toBe('Max :');

      // Speeltafel speler jij
      expect((nlVertalingen as Record<string, any>).speeltafel?.spelerJij).toBe('Speler (jij)');
      expect((enVertalingen as Record<string, any>).speeltafel?.spelerJij).toBe('Player (you)');
      expect((frVertalingen as Record<string, any>).speeltafel?.spelerJij).toBe('Joueur (vous)');
    });
  });

  // ---------------------------------------------------------------------------
  // C. Gebruikersgerichte foutmeldingen & import-validatie (NL / EN / FR)
  // ---------------------------------------------------------------------------
  describe('C. Gebruikersgerichte foutmeldingen & import-validatie', () => {
    it('geeft gelokaliseerde foutmeldingen bij ongeldig profielherstel (userPreferencesStore)', async () => {
      await expect(herstelVolledigProfielUitJson('geen json', 'samenvoegen', 'nl')).rejects.toThrow(
        /Ongeldig JSON-bestand/
      );
      await expect(herstelVolledigProfielUitJson('geen json', 'samenvoegen', 'en')).rejects.toThrow(
        /Invalid JSON file/
      );
      await expect(herstelVolledigProfielUitJson('geen json', 'samenvoegen', 'fr')).rejects.toThrow(
        /Fichier JSON non valide/
      );

      // Verkeerde profielversie
      const fouteVersie = JSON.stringify({ versie: 99, voorkeuren: {}, systemen: [] });
      await expect(herstelVolledigProfielUitJson(fouteVersie, 'samenvoegen', 'en')).rejects.toThrow(
        /unsupported profile version/i
      );
      await expect(herstelVolledigProfielUitJson(fouteVersie, 'samenvoegen', 'fr')).rejects.toThrow(
        /version de profil non prise en charge/i
      );
    });

    it('geeft gelokaliseerde foutmeldingen bij JSON-systeemimport (userBiddingSystemStore)', () => {
      expect(() => importeerSysteemUitJson('bad-json', { taal: 'nl' })).toThrow(
        /Ongeldige JSON-invoer/
      );
      expect(() => importeerSysteemUitJson('bad-json', { taal: 'en' })).toThrow(
        /Invalid JSON input/
      );
      expect(() => importeerSysteemUitJson('bad-json', { taal: 'fr' })).toThrow(
        /Entrée JSON non valide/
      );
    });

    it('geeft gelokaliseerde foutmeldingen bij loopschema importer', () => {
      expect(() => valideerLoopschemaJson('niet-json', 'nl')).toThrow(
        /Ongeldig JSON-loopschema/
      );
      expect(() => valideerLoopschemaJson('niet-json', 'en')).toThrow(
        /Invalid JSON movement schema/
      );
      expect(() => valideerLoopschemaJson('niet-json', 'fr')).toThrow(
        /Schéma de mouvement JSON non valide/
      );

      expect(() => importeerLoopschemaUitTekst('', 'en')).toThrow(
        /empty/i
      );
      expect(() => importeerLoopschemaUitTekst('', 'fr')).toThrow(
        /vide/i
      );
    });
  });

  // ---------------------------------------------------------------------------
  // D. Cardplay- & Biedcatalogus meertaligheid
  // ---------------------------------------------------------------------------
  describe('D. Cardplay- & Biedcatalogus meertaligheid', () => {
    it('bevat volledige vertalingen in getCardPlayRuleCatalog voor NL, EN en FR', () => {
      const catNl = getCardPlayRuleCatalog('nl');
      const catEn = getCardPlayRuleCatalog('en');
      const catFr = getCardPlayRuleCatalog('fr');

      expect(catNl.length).toBeGreaterThan(10);
      expect(catEn.length).toBe(catNl.length);
      expect(catFr.length).toBe(catNl.length);

      const leadEn = getCardPlayRuleById('LEAD_TOP_OF_SEQUENCE', 'en');
      expect(leadEn?.name).toContain('Top of a Sequence');

      const leadFr = getCardPlayRuleById('LEAD_TOP_OF_SEQUENCE', 'fr');
      expect(leadFr?.name).toContain('Entame : Tête de séquence');
    });

    it('bevat volledige vertalingen in getBiddingRuleCatalog voor NL, EN en FR', () => {
      const catNl = getBiddingRuleCatalog(undefined, 'nl');
      const catEn = getBiddingRuleCatalog(undefined, 'en');
      const catFr = getBiddingRuleCatalog(undefined, 'fr');

      expect(catNl.length).toBeGreaterThan(10);
      expect(catEn.length).toBe(catNl.length);
      expect(catFr.length).toBe(catNl.length);

      const revEn = resolveBiddingRuleAndFamilyInfo('NBB_BLAUW_1_REVERSE', undefined, 'en');
      expect(revEn?.ruleName).toContain('Reverse');
      expect(revEn?.description).toContain('A reverse requires');

      const revFr = resolveBiddingRuleAndFamilyInfo('NBB_BLAUW_1_REVERSE', undefined, 'fr');
      expect(revFr?.ruleName).toContain('Bicolore Cher');
      expect(revFr?.description).toContain('Un bicolore cher exige');
    });
  });

  // ---------------------------------------------------------------------------
  // E. Synchronisatie van locales (Grondregel B16)
  // ---------------------------------------------------------------------------
  describe('E. Volledige synchronisatie van de locale-bestanden (NL/EN/FR)', () => {
    function getKeysRecursively(obj: Record<string, any>, prefix = ''): string[] {
      let keys: string[] = [];
      for (const k of Object.keys(obj)) {
        const fullKey = prefix ? `${prefix}.${k}` : k;
        if (typeof obj[k] === 'object' && obj[k] !== null && !Array.isArray(obj[k])) {
          keys = keys.concat(getKeysRecursively(obj[k], fullKey));
        } else {
          keys.push(fullKey);
        }
      }
      return keys.sort();
    }

    it('heeft exact identieke sleutels in nlVertalingen, enVertalingen en frVertalingen', () => {
      const nlKeys = getKeysRecursively(nlVertalingen);
      const enKeys = getKeysRecursively(enVertalingen);
      const frKeys = getKeysRecursively(frVertalingen);

      expect(nlKeys.length).toBe(enKeys.length);
      expect(nlKeys.length).toBe(frKeys.length);

      const diffEn = nlKeys.filter((k) => !enKeys.includes(k));
      const diffFr = nlKeys.filter((k) => !frKeys.includes(k));

      expect(diffEn).toEqual([]);
      expect(diffFr).toEqual([]);
    });
  });

  // ---------------------------------------------------------------------------
  // F. Versiebeheer Alpha 0.251 (Grondregel B17)
  // ---------------------------------------------------------------------------
  describe('F. Versiebeheer Alpha 0.251 (Grondregel B17)', () => {
    it('is geüpdatet naar minimaal Sessie 251 en Alpha 0.251', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(251);
      expect(APP_VERSION).toBe('Alpha 1.0.0');
      expect(APP_BUILD_DATE).toBeDefined();

      expect(getFormattedVersion('nl')).toBe(
        `Versie: Alpha 1.0.0-dev.${APP_SESSION} (${APP_BUILD_DATE})`
      );
      expect(getFormattedVersion('en')).toBe(
        `Version: Alpha 1.0.0-dev.${APP_SESSION} (${APP_BUILD_DATE})`
      );
      expect(getFormattedVersion('fr')).toBe(
        `Version : Alpha 1.0.0-dev.${APP_SESSION} (${APP_BUILD_DATE})`
      );
    });
  });
});
