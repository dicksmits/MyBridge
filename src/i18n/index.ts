/**
 * Sessie 133: Centrale, lichtgewicht en type-veilige i18n-laag voor MyBridge.
 * Ondersteunt Nederlands ('nl', standaard/fallback), Engels ('en') en Frans ('fr').
 */

import React, { createContext, useContext, useState, useMemo, type ReactNode } from 'react';
import { nlVertalingen, type VertalingenSchema } from './locales/nl';
import { enVertalingen } from './locales/en';
import { frVertalingen } from './locales/fr';

export type OndersteundeTaal = 'nl' | 'en' | 'fr';

export const STANDAARD_TAAL: OndersteundeTaal = 'nl';

export const ONDERSTEUNDE_TALEN: readonly OndersteundeTaal[] = ['nl', 'en', 'fr'] as const;

type PadenVanObject<T> = T extends Record<string, unknown>
  ? {
      [K in keyof T & string]: T[K] extends Record<string, unknown>
        ? `${K}.${PadenVanObject<T[K]>}`
        : K;
    }[keyof T & string]
  : never;

export type BekendeVertaalSleutel = PadenVanObject<VertalingenSchema>;
export type VertaalSleutel = BekendeVertaalSleutel | (string & {});

export type VertaalParameters = Record<string, string | number>;

const VERTAAL_CATALOGUS: Record<OndersteundeTaal, Record<string, unknown>> = {
  nl: nlVertalingen as unknown as Record<string, unknown>,
  en: enVertalingen as unknown as Record<string, unknown>,
  fr: frVertalingen as unknown as Record<string, unknown>,
};

let actieveTaalState: OndersteundeTaal = STANDAARD_TAAL;

/**
 * Stelt de globale actieve taal in voor niet-React aanroepen van `t(...)`.
 */
export function stelActieveTaalIn(taal: OndersteundeTaal): void {
  actieveTaalState = ONDERSTEUNDE_TALEN.includes(taal) ? taal : STANDAARD_TAAL;
}

/**
 * Geeft de huidige globale actieve taal terug (standaard `'nl'`).
 */
export function haalActieveTaalOp(): OndersteundeTaal {
  return actieveTaalState;
}

/**
 * Zoekt een geneste sleutel (bijv. `'algemeen.opslaan'`) op in een vertaalboom.
 */
function zoekSleutelInBoom(boom: Record<string, unknown> | undefined, pad: string): string | undefined {
  if (!boom || !pad) return undefined;

  if (typeof boom[pad] === 'string') {
    return boom[pad] as string;
  }

  const delen = pad.split('.');
  let huidig: unknown = boom;
  for (const deel of delen) {
    if (huidig && typeof huidig === 'object' && deel in (huidig as Record<string, unknown>)) {
      huidig = (huidig as Record<string, unknown>)[deel];
    } else {
      return undefined;
    }
  }

  return typeof huidig === 'string' ? huidig : undefined;
}

/**
 * Controleert of een sleutel in de Nederlandse broncatalogus (of een andere taal) bestaat.
 */
export function heeftVertaalSleutel(sleutel: string, taal: OndersteundeTaal = 'nl'): boolean {
  return (
    zoekSleutelInBoom(VERTAAL_CATALOGUS[taal], sleutel) !== undefined ||
    zoekSleutelInBoom(VERTAAL_CATALOGUS.nl, sleutel) !== undefined
  );
}

/**
 * Vervangt `{param}` en `{{param}}` placeholders in een vertaaltekst.
 */
export function interpoleerParameters(tekst: string, params?: VertaalParameters): string {
  if (!params) return tekst;
  return tekst.replace(/\{\{?\s*([a-zA-Z0-9_]+)\s*\}?\}/g, (match, sleutel: string) => {
    if ( Object.prototype.hasOwnProperty.call(params, sleutel)) {
      return String(params[sleutel]);
    }
    return match;
  });
}

/**
 * Centrale vertaalfunctie met automatische fallback naar `'nl'` wanneer een sleutel
 * in `'en'` of `'fr'` nog ontbreekt.
 */
export function t(
  key: VertaalSleutel,
  params?: VertaalParameters,
  taal: OndersteundeTaal = actieveTaalState
): string {
  const doelTaal: OndersteundeTaal = ONDERSTEUNDE_TALEN.includes(taal) ? taal : STANDAARD_TAAL;
  const gevondenInDoel = zoekSleutelInBoom(VERTAAL_CATALOGUS[doelTaal], key);
  const gevondenInFallback =
    gevondenInDoel !== undefined
      ? gevondenInDoel
      : zoekSleutelInBoom(VERTAAL_CATALOGUS[STANDAARD_TAAL], key);

  const ruweTekst = gevondenInFallback ?? key;
  return interpoleerParameters(ruweTekst, params);
}

export interface I18nContextWaarde {
  taal: OndersteundeTaal;
  setTaal: (nieuweTaal: OndersteundeTaal) => void;
  t: (key: VertaalSleutel, params?: VertaalParameters) => string;
}

const I18nContext = createContext<I18nContextWaarde | null>(null);

export interface I18nProviderProps {
  initieleTaal?: OndersteundeTaal;
  children?: ReactNode;
}

export function I18nProvider({
  initieleTaal,
  children,
}: I18nProviderProps): React.ReactElement {
  const [taal, setTaalState] = useState<OndersteundeTaal>(initieleTaal ?? haalActieveTaalOp());

  const setTaal = (nieuweTaal: OndersteundeTaal) => {
    const gevalideerd = ONDERSTEUNDE_TALEN.includes(nieuweTaal) ? nieuweTaal : STANDAARD_TAAL;
    stelActieveTaalIn(gevalideerd);
    setTaalState(gevalideerd);
  };

  const contextWaarde = useMemo<I18nContextWaarde>(
    () => ({
      taal,
      setTaal,
      t: (key: VertaalSleutel, params?: VertaalParameters) => t(key, params, taal),
    }),
    [taal]
  );

  return React.createElement(I18nContext.Provider, { value: contextWaarde }, children);
}

/**
 * React-hook voor toegang tot de actieve taal, taalwissel en `t(key, params)` vertaalfunctie.
 * Werkt ook veilig buiten `I18nProvider` met fallback op de globale `actieveTaalState`.
 */
export function useTranslation(overrideTaal?: OndersteundeTaal): I18nContextWaarde {
  const ctx = useContext(I18nContext);
  const effectieveTaal = overrideTaal ?? ctx?.taal ?? actieveTaalState;

  return useMemo<I18nContextWaarde>(
    () => ({
      taal: effectieveTaal,
      setTaal: ctx?.setTaal ?? stelActieveTaalIn,
      t: (key: VertaalSleutel, params?: VertaalParameters) => t(key, params, effectieveTaal),
    }),
    [ctx, effectieveTaal]
  );
}
