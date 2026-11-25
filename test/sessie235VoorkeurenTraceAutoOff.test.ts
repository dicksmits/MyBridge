import { describe, it, expect, beforeEach } from 'vitest';
import {
  isDevBiddingTraceEnabled,
  setDevBiddingTraceEnabled,
  DEV_BIDDING_TRACE_STORAGE_KEY,
} from '../src/utils/devMode';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
} from '../src/utils/playerPreferences';
import {
  UserPreferencesStore,
  userPreferencesStore,
} from '../src/stores/userPreferencesStore';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';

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

describe('Sessie 235 — Voorkeuren: Trace-modus automatisch uitschakelen bij wissel naar rol Speler of Trainer', () => {
  let memoryStorage: Storage;

  beforeEach(() => {
    memoryStorage = maakMemoryStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: memoryStorage,
      writable: true,
      configurable: true,
    });
    setDevBiddingTraceEnabled(false, memoryStorage);
  });

  it('1. Schakelt trace direct uit in userPreferencesStore wanneer de rol van developer naar speler of trainer wisselt', () => {
    // Start in developer modus met trace actief
    userPreferencesStore.werkVoorkeurenBij({
      inspectieModus: 'developer',
      analyseModus: 'developer',
    });
    setDevBiddingTraceEnabled(true, memoryStorage);
    expect(isDevBiddingTraceEnabled(memoryStorage)).toBe(true);

    // Wissel naar rol Trainer
    userPreferencesStore.werkVoorkeurenBij({ inspectieModus: 'trainer', analyseModus: 'trainer' });
    expect(isDevBiddingTraceEnabled(memoryStorage)).toBe(false);

    // Zet trace opnieuw aan in developer en wissel naar rol Speler
    userPreferencesStore.werkVoorkeurenBij({ inspectieModus: 'developer', analyseModus: 'developer' });
    setDevBiddingTraceEnabled(true, memoryStorage);
    expect(isDevBiddingTraceEnabled(memoryStorage)).toBe(true);

    userPreferencesStore.werkVoorkeurenBij({ inspectieModus: 'off', analyseModus: 'speler' });
    expect(isDevBiddingTraceEnabled(memoryStorage)).toBe(false);

    // Direct aanroepen van savePreferences voor niet-developer schakelt trace eveneens uit
    setDevBiddingTraceEnabled(true, memoryStorage);
    savePreferences({ ...DEFAULT_PREFERENCES, inspectieModus: 'trainer' });
    expect(isDevBiddingTraceEnabled(memoryStorage)).toBe(false);
  });

  it('2. Schakelt achtergebleven trace-flag uit bij het laden/hydrateren van voorkeuren als de actieve rol speler of trainer is', async () => {
    // Simuleer een situatie waarin in localStorage de rol op 'off' staat maar de trace-vlag nog op 'true'
    memoryStorage.setItem(
      'mybridge_player_preferences',
      JSON.stringify({ ...DEFAULT_PREFERENCES, inspectieModus: 'off', analyseModus: 'speler' })
    );
    memoryStorage.setItem(DEV_BIDDING_TRACE_STORAGE_KEY, 'true');
    setDevBiddingTraceEnabled(true, memoryStorage);
    expect(isDevBiddingTraceEnabled(memoryStorage)).toBe(true);

    // Laden via getStoredPreferences
    getStoredPreferences();
    expect(isDevBiddingTraceEnabled(memoryStorage)).toBe(false);

    // Ook bij initialiseer van een nieuwe UserPreferencesStore
    setDevBiddingTraceEnabled(true, memoryStorage);
    const store = new UserPreferencesStore();
    await store.initialiseer();
    expect(isDevBiddingTraceEnabled(memoryStorage)).toBe(false);
  });

  it('3. In PlayerPreferencesModal: bij rol speler of trainer is de dev-trace toggle vergrendeld en toont status uit', () => {
    setDevBiddingTraceEnabled(true, memoryStorage);

    // Modal geopend voor rol Speler (inspectieModus: 'off')
    const htmlSpeler = renderToStaticMarkup(
      React.createElement(PlayerPreferencesModal, {
        preferences: { ...DEFAULT_PREFERENCES, inspectieModus: 'off' },
        onSave: () => {},
        onClose: () => {},
        initieleTab: 'niveau',
      })
    );

    // In rol speler mag de toggle niet bedienbaar zijn (disabled) en moet de status UIT zijn
    expect(htmlSpeler).toContain('aria-checked="false"');
    expect(htmlSpeler).toContain('disabled=""');
  });
});
