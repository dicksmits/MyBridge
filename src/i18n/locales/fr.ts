/**
 * Franse (FR) vertalingen voor MyBridge.
 * Ontbrekende sleutels vallen automatisch terug op `nlVertalingen`.
 */

import type { VertalingenSchema } from './nl';

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Record<string, unknown> ? DeepPartial<T[K]> : string;
};

export const frVertalingen: DeepPartial<VertalingenSchema> = {
  algemeen: {
    opslaan: 'Enregistrer',
    annuleren: 'Annuler',
    sluiten: 'Fermer',
    verwijderen: 'Supprimer',
    herstellen: 'Rétablir par défaut',
    importeren: 'Importer (.json)',
    exporteren: 'Exporter (.json)',
    afdrukken: 'Imprimer / PDF',
    laden: 'Chargement...',
    bevestigen: 'Confirmer',
    ja: 'Oui',
    nee: 'Non',
  },
  navigatie: {
    speeltafel: 'Table de jeu',
    toernooi: 'Tournoi',
    biedsystemen: 'Systèmes d\'enchères',
    kaartentafel: 'Table d\'analyse',
    training: 'Entraînement',
    handComposer: 'Compositeur de donnes',
    instellingen: 'Paramètres',
  },
  biedsysteem: {
    titel: 'Système d\'enchères & Feuille de conventions',
    standaardSystemen: 'Systèmes standards (Modèles)',
    eigenSystemen: 'Systèmes personnalisés',
    kopieerSysteem: 'Copier vers un nouveau système',
    systeemkaart: 'Feuille de conventions WBF',
    onsSysteemNZ: 'Notre système (NS)',
    tegenpartijOW: 'Adversaires (EO)',
    regelToevoegen: 'Ajouter une règle d\'enchère',
    opening1SA: 'Ouverture d\'1SA ({min}-{max} PH)',
    staymanBeschrijving: 'Demande à l\'ouvreur une majeure quatrième après 1SA.',
  },
  foutmeldingen: {
    onbekendeFout: 'Une erreur inconnue est survenue.',
    ongeldigBestand: 'Le fichier sélectionné a un format invalide.',
    importMislukt: 'Échec de l\'importation : {reden}',
  },
  speeltafel: {
    laatsteSlagGespeeld: 'Dernière levée jouée',
    klikLakenOfKnopResultaat: 'Cliquez sur le tapis ou le bouton pour voir le résultat.',
    bekijkResultaat: 'Voir le résultat',
    bekijkLaatsteSlag: 'Voir la dernière levée',
  },
};
