/**
 * Engelse (EN) vertalingen voor MyBridge.
 * Ontbrekende sleutels vallen automatisch terug op `nlVertalingen`.
 */

import type { VertalingenSchema } from './nl';

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Record<string, unknown> ? DeepPartial<T[K]> : string;
};

export const enVertalingen: DeepPartial<VertalingenSchema> = {
  algemeen: {
    opslaan: 'Save',
    annuleren: 'Cancel',
    sluiten: 'Close',
    verwijderen: 'Delete',
    herstellen: 'Reset to default',
    importeren: 'Import (.json)',
    exporteren: 'Export (.json)',
    afdrukken: 'Print / PDF',
    laden: 'Loading...',
    bevestigen: 'Confirm',
    ja: 'Yes',
    nee: 'No',
  },
  navigatie: {
    speeltafel: 'Play Table',
    toernooi: 'Tournament',
    biedsystemen: 'Bidding Systems',
    kaartentafel: 'Analysis Table',
    training: 'Training',
    handComposer: 'Hand Composer',
    instellingen: 'Settings',
  },
  biedsysteem: {
    titel: 'Bidding System & Convention Card',
    standaardSystemen: 'Standard Systems (Templates)',
    eigenSystemen: 'Custom Systems',
    kopieerSysteem: 'Copy to new system',
    systeemkaart: 'WBF Convention Card',
    onsSysteemNZ: 'Our system (NS)',
    tegenpartijOW: 'Opponents (EW)',
    regelToevoegen: 'Add custom bidding rule',
    opening1SA: '1NT opening ({min}-{max} HCP)',
    staymanBeschrijving: 'Asks opener for a 4-card heart or spade suit after 1NT.',
    jacobyBeschrijving: 'Transfer to a 5+ card heart or spade suit after 1NT.',
  },
  foutmeldingen: {
    onbekendeFout: 'An unknown error occurred.',
    ongeldigBestand: 'The selected file has an invalid format.',
    importMislukt: 'Import failed: {reden}',
    validatieFout: 'Schema validation failed: {fout}',
    verplichtVeld: 'The field "{veld}" is required.',
  },
  speeltafel: {
    laatsteSlagGespeeld: 'Last trick played',
    klikLakenOfKnopResultaat: 'Click the table or button to view the result.',
    bekijkResultaat: 'View result',
    bekijkLaatsteSlag: 'View last trick',
  },
};
