/**
 * Centrale, meertalige release-bron voor MyBridge (Sessie 415 — Alpha 1.2.0).
 * Bevat de Highlights (voor o.a. de eenmalige update-melding), de compacte Changelog
 * en de korte historie van eerdere versies (voor Over & Credits).
 */

import { APP_RELEASE_NUMBER, APP_VERSION } from '../config/version';
import type { OndersteundeTaal } from '../i18n';

export interface ReleaseHighlight {
  id: string;
  title: string;
  description: string;
}

export interface ReleaseChangelogCategory {
  id: string;
  title: string;
  items: readonly string[];
}

export interface LocalizedReleaseNotes {
  version: string;
  displayVersion: string;
  highlights: readonly ReleaseHighlight[];
  changelog: readonly ReleaseChangelogCategory[];
  previousVersions: readonly string[];
}

export interface ReleaseNotesBundle {
  version: string;
  displayVersion: string;
  previousVersions: readonly string[];
  locales: Record<
    OndersteundeTaal,
    Omit<LocalizedReleaseNotes, 'version' | 'displayVersion' | 'previousVersions'>
  >;
}

export const RELEASE_NOTES: ReleaseNotesBundle = {
  version: APP_RELEASE_NUMBER,
  displayVersion: APP_VERSION,
  previousVersions: ['Alpha 1.1.0'],
  locales: {
    nl: {
      highlights: [
        {
          id: 'bidding-screen-balance',
          title: 'Biedscherm',
          description:
            'Veiling links / biedbox rechts in betere balans, compactere 7×5-biedbox, sterker contrast voor ♥ en ♦, en alert-uitleg alleen on-demand via tooltip (hover/tap).',
        },
        {
          id: 'table-and-cards',
          title: 'Speeltafel & kaarten',
          description:
            'Grotere schaling via clamp(), schone hoekindices (H, V, B en ♠, ♥, ♦, ♣), rustiger slagvak en compacter chroom op #spelen/tafel.',
        },
        {
          id: 'controls-and-fullscreen',
          title: 'Bediening',
          description:
            'Fullscreen-knop in de actiebalk, eenmalige fullscreen-tip op desktop ≤ 1920×1080 en speelkaart-hint als overlay zonder layout-shift.',
        },
        {
          id: 'system-card-pdf',
          title: 'Systeemkaart / PDF',
          description: 'Rustigere actieknoppen en fix voor i18n-keys in de preview.',
        },
        {
          id: 'hand-workshop-batch',
          title: 'Handwerkplaats',
          description:
            'Batch-generatie (1–100 spellen, standaard 1) met oplopende nummering, gever/kwetsbaarheid-cyclus en .pbn-export.',
        },
        {
          id: 'dev-network-gating',
          title: 'Overig',
          description:
            'Knop naar het netwerkscherm verborgen wanneer developer-modus uitstaat.',
        },
      ],
      changelog: [
        {
          id: 'ui-and-cards',
          title: 'Biedscherm, Speeltafel & Bediening',
          items: [
            'Biedscherm: veiling links / biedbox rechts in betere balans, compactere 7×5-biedbox, sterker contrast voor ♥ en ♦, en alert-uitleg alleen on-demand via tooltip (hover/tap).',
            'Speeltafel & kaarten: grotere schaling via clamp(), schone hoekindices (H, V, B en ♠, ♥, ♦, ♣), rustiger slagvak en compacter chroom op #spelen/tafel.',
            'Bediening: Fullscreen-knop in de actiebalk, eenmalige fullscreen-tip op desktop ≤ 1920×1080 en speelkaart-hint als overlay zonder layout-shift.',
          ],
        },
        {
          id: 'tools-and-workshop',
          title: 'Systeemkaart, Handwerkplaats & Overig',
          items: [
            'Systeemkaart / PDF: rustigere actieknoppen en fix voor i18n-keys in de preview.',
            'Handwerkplaats: batch-generatie (1–100 spellen, standaard 1) met oplopende nummering, gever/kwetsbaarheid-cyclus en .pbn-export.',
            'Overig: knop naar het netwerkscherm verborgen wanneer developer-modus uitstaat.',
          ],
        },
      ],
    },
    en: {
      highlights: [
        {
          id: 'bidding-screen-balance',
          title: 'Bidding screen',
          description:
            'Better balance between auction (left) and bidding box (right), tighter 7×5 bidding box, stronger contrast for ♥ and ♦, and on-demand alert tooltips (hover/tap).',
        },
        {
          id: 'table-and-cards',
          title: 'Play table & cards',
          description:
            'Larger scaling via clamp(), clean corner indices (K, Q, J and ♠, ♥, ♦, ♣), calmer trick area, and more compact chrome on #spelen/tafel.',
        },
        {
          id: 'controls-and-fullscreen',
          title: 'Controls',
          description:
            'Fullscreen button in the action bar, one-time fullscreen tip on desktop ≤ 1920×1080, and card-play hints as a zero-shift overlay.',
        },
        {
          id: 'system-card-pdf',
          title: 'System card / PDF',
          description: 'Calmer action buttons and fixed i18n keys in the preview.',
        },
        {
          id: 'hand-workshop-batch',
          title: 'Hand composer',
          description:
            'Batch generation (1–100 deals, default 1) with sequential board numbering, automatic dealer/vulnerability rotation, and .pbn export.',
        },
        {
          id: 'dev-network-gating',
          title: 'Other',
          description: 'Network test button hidden when developer mode is turned off.',
        },
      ],
      changelog: [
        {
          id: 'ui-and-cards',
          title: 'Bidding Screen, Table & Controls',
          items: [
            'Bidding screen: better balance between auction (left) and bidding box (right), tighter 7×5 bidding box, stronger contrast for ♥ and ♦, and on-demand alert tooltips (hover/tap).',
            'Play table & cards: larger scaling via clamp(), clean corner indices (K, Q, J and ♠, ♥, ♦, ♣), calmer trick area, and more compact chrome on #spelen/tafel.',
            'Controls: Fullscreen button in the action bar, one-time fullscreen tip on desktop ≤ 1920×1080, and card-play hints as a zero-shift overlay.',
          ],
        },
        {
          id: 'tools-and-workshop',
          title: 'System Card, Hand Composer & Other',
          items: [
            'System card / PDF: calmer action buttons and fixed i18n keys in the preview.',
            'Hand composer: batch generation (1–100 deals, default 1) with sequential board numbering, automatic dealer/vulnerability rotation, and .pbn export.',
            'Other: network test button hidden when developer mode is turned off.',
          ],
        },
      ],
    },
    fr: {
      highlights: [
        {
          id: 'bidding-screen-balance',
          title: 'Écran d’enchères',
          description:
            'Meilleur équilibre entre la séquence (gauche) et la boîte d’enchères (droite), grille 7×5 plus compacte, contraste renforcé pour ♥ et ♦, et alertes à la demande (survol/clic).',
        },
        {
          id: 'table-and-cards',
          title: 'Table de jeu & cartes',
          description:
            'Échelle agrandie via clamp(), index d’angle nets (R, D, V et ♠, ♥, ♦, ♣), tapis de levée apaisé et barre plus compacte sur #spelen/tafel.',
        },
        {
          id: 'controls-and-fullscreen',
          title: 'Commandes',
          description:
            'Bouton plein écran dans la barre d’actions, astuce unique sur ordinateur ≤ 1920×1080 et indice de jeu affiché en superposition sans décalage.',
        },
        {
          id: 'system-card-pdf',
          title: 'Carte de système / PDF',
          description: 'Boutons d’action plus sobres et correction des clés i18n dans l’aperçu.',
        },
        {
          id: 'hand-workshop-batch',
          title: 'Atelier de mains',
          description:
            'Génération par lots (1–100 donnes, défaut 1) avec numérotation continue, cycle donneur/vulnérabilité automatique et export .pbn.',
        },
        {
          id: 'dev-network-gating',
          title: 'Autres',
          description:
            'Bouton vers l’écran réseau masqué lorsque le mode développeur est désactivé.',
        },
      ],
      changelog: [
        {
          id: 'ui-and-cards',
          title: 'Écran d’enchères, Table & Commandes',
          items: [
            'Écran d’enchères : meilleur équilibre entre la séquence (gauche) et la boîte d’enchères (droite), grille 7×5 plus compacte, contraste renforcé pour ♥ et ♦, et alertes à la demande (survol/clic).',
            'Table de jeu & cartes : échelle agrandie via clamp(), index d’angle nets (R, D, V et ♠, ♥, ♦, ♣), tapis de levée apaisé et barre plus compacte sur #spelen/tafel.',
            'Commandes : bouton Fullscreen (plein écran) dans la barre d’actions, astuce unique sur ordinateur ≤ 1920×1080 et indice de jeu affiché en superposition sans décalage.',
          ],
        },
        {
          id: 'tools-and-workshop',
          title: 'Carte de système, Atelier & Autres',
          items: [
            'Carte de système / PDF : boutons d’action plus sobres et correction des clés i18n dans l’aperçu.',
            'Atelier de mains : génération par lots (1–100 donnes, défaut 1) avec numérotation continue, cycle donneur/vulnérabilité automatique et export .pbn.',
            'Autres : bouton vers l’écran réseau masqué lorsque le mode développeur est désactivé.',
          ],
        },
      ],
    },
  },
};

export function getReleaseNotes(taal: OndersteundeTaal = 'nl'): LocalizedReleaseNotes {
  const locale = RELEASE_NOTES.locales[taal] ?? RELEASE_NOTES.locales.nl;
  return {
    version: RELEASE_NOTES.version,
    displayVersion: RELEASE_NOTES.displayVersion,
    highlights: locale.highlights,
    changelog: locale.changelog,
    previousVersions: RELEASE_NOTES.previousVersions,
  };
}
