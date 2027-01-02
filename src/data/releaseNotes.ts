/**
 * Centrale, meertalige release-bron voor MyBridge (Sessie 526 — Alpha 2.0.0).
 * Bevat de Highlights (voor o.a. de eenmalige update-melding), de Changelog
 * en ingeklapte historie van eerdere versies (voor Over & Credits).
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

export interface ArchivedReleaseChangelog {
  version: string;
  categories: readonly ReleaseChangelogCategory[];
}

export interface LocalizedReleaseNotes {
  version: string;
  displayVersion: string;
  highlights: readonly ReleaseHighlight[];
  changelog: readonly ReleaseChangelogCategory[];
  previousVersions: readonly string[];
  archivedChangelogs: readonly ArchivedReleaseChangelog[];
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
  previousVersions: ['Alpha 1.2.0', 'Alpha 1.1.0'],
  locales: {
    nl: {
      highlights: [
        {
          id: 'online-tournaments-td',
          title: 'Online toernooien & TD-dashboard',
          description:
            'Plan en leid complete MP/IMP-toernooien in 7 begeleide stappen, met interactief TD-handboek, robotpaar bij stilzit, broadcast-berichten en lichte integriteitssignalen.',
        },
        {
          id: 'td-call-and-chat',
          title: 'TD-oproep & live tafelchat',
          description:
            'Roep vanuit tafel de wedstrijdleider op, chat direct samen (met gouden TD-label en auto-scroll) en handel oproepen met één klik af.',
        },
        {
          id: 'casual-live-tables',
          title: 'Vrijspelen aan live tafels',
          description:
            'Maak binnen seconden een open of privé 4-persoonstafel aan, zet robots op lege stoelen, chat met elkaar en speel clubzitting-PBN’s samen na.',
        },
        {
          id: 'competitions-and-addressbook',
          title: 'Competities & TD-adresboek',
          description:
            'Bundel meerdere zittingen in één competitie (met regels voor afwezigheid en driemanschappen) en beheer spelers, paren en groepen los van toernooien.',
        },
        {
          id: 'frequencies-and-pbn',
          title: 'Frequentietabellen & PBN-exports',
          description:
            'Bekijk na afloop de frequentietabellen (travellers) per spel — ook als speler — en download Zittings- en Paar-PBN’s inclusief [ScoreTable].',
        },
        {
          id: 'challenge-and-fullscreen',
          title: 'Daily Challenge & Fullscreen',
          description:
            'Uitgebreide Daily Challenge-ranglijst (datum, deelnemers, MP% en IMP) en fullscreen-weergave op alle netwerktafels.',
        },
      ],
      changelog: [
        {
          id: 'online-tournaments',
          title: 'Online toernooien (Spelers)',
          items: [
            'Eenvoudig inschrijven (open of met TD-goedkeuring, optioneel met toegangscode) en directe toegang tot je eigen stoel.',
            'Zelfstandig toegang herstellen via herstelcode.',
            'TD roepen vanuit tafel met live chat en automatische scroll naar het nieuwste bericht.',
            'Frequentietabellen (travellers) per spel direct zichtbaar na afloop van het toernooi.',
          ],
        },
        {
          id: 'td-dashboard',
          title: 'Wedstrijdleider (TD) & Arbitrage',
          items: [
            'Begeleide 7-stappen flowchart met duidelijke tellers voor echte paren, wachtende aanmeldingen en robotparen.',
            'Robotpaar inzetten bij stilzit (BYE), automatisch uitgesloten van eindstand en met 1 klik te verwijderen vóór de start.',
            'Live zaalbeheer (Stap 5): actieve tafels met echte paarlabels, Acties → Stoel vervangen (incl. driemanschap-reserve), pauzeren/hervatten, broadcast versturen & wissen en herstart met verplichte boodschap.',
            'Lichte, privacy-vriendelijke integriteitssignalen (TD-only): zelfde browser, vergelijkbaar apparaat en focusverlies tijdens beurt.',
            'Interactief TD-handboek (NL/EN/FR) met snelstart-checklist, uitleg per stap, praktijksituaties en printbaar naslagwerk.',
            'Zelfstandig lokaal TD-adresboek en Competities-paneel (regels voor opkomst, afwezigheid en driemanschappen).',
            'Verrijkte Zittings- en Paar-PBN-downloads met [ScoreTable]-frequentietabellen en eigen paarresultaten.',
          ],
        },
        {
          id: 'casual-and-other',
          title: 'Vrijspelen, Daily Challenge & Overig',
          items: [
            'Self-service 4-persoons netwerktafels met lobby, robots, alerts/uitleg, tafelchat, stoel vrijgeven en clubzitting-PBN’s.',
            'Daily Challenge-ranglijst uitgebreid met datum, aantal deelnemers, MP% en IMP.',
            'Fullscreen-knop op alle netwerktafels en volledige NL/EN/FR-ondersteuning.',
          ],
        },
      ],
      archivedChangelogs: [
        {
          version: 'Alpha 1.2.0',
          categories: [
            {
              id: 'ui-and-cards-120',
              title: 'Biedscherm, Speeltafel & Bediening',
              items: [
                'Biedscherm: veiling links / biedbox rechts in betere balans, compactere 7×5-biedbox, sterker contrast voor ♥ en ♦, en alert-uitleg on-demand via tooltip.',
                'Speeltafel & kaarten: grotere schaling via clamp(), schone hoekindices (H, V, B en ♠, ♥, ♦, ♣), rustiger slagvak en compacter chroom.',
                'Bediening: Fullscreen-knop in de actiebalk, eenmalige fullscreen-tip en speelkaart-hint zonder layout-shift.',
              ],
            },
            {
              id: 'tools-and-workshop-120',
              title: 'Systeemkaart, Handwerkplaats & Overig',
              items: [
                'Systeemkaart / PDF: rustigere actieknoppen en fix voor i18n-keys in de preview.',
                'Handwerkplaats: batch-generatie (1–100 spellen) met oplopende nummering, gever/kwetsbaarheid-cyclus en .pbn-export.',
              ],
            },
          ],
        },
      ],
    },
    en: {
      highlights: [
        {
          id: 'online-tournaments-td',
          title: 'Online tournaments & TD dashboard',
          description:
            'Plan and direct full MP/IMP tournaments in 7 guided steps, with an interactive TD handbook, robot pair for byes, broadcasts, and light integrity signals.',
        },
        {
          id: 'td-call-and-chat',
          title: 'TD calls & live table chat',
          description:
            'Call the director right from the table, chat live together (with a gold TD badge and auto-scroll), and resolve calls in one click.',
        },
        {
          id: 'casual-live-tables',
          title: 'Casual live multiplayer tables',
          description:
            'Create an open or private 4-player table in seconds, add robots to empty seats, chat, and replay club session PBNs together.',
        },
        {
          id: 'competitions-and-addressbook',
          title: 'Competitions & TD address book',
          description:
            'Combine multiple sessions into one competition (with absence and trio rules) and manage players, pairs, and groups separately from tournaments.',
        },
        {
          id: 'frequencies-and-pbn',
          title: 'Frequency tables & PBN exports',
          description:
            'Review board frequency tables (travellers) after finishing — for players too — and download Session and Pair PBNs with [ScoreTable].',
        },
        {
          id: 'challenge-and-fullscreen',
          title: 'Daily Challenge & Fullscreen',
          description:
            'Enhanced Daily Challenge leaderboard (date, field size, MP% and IMP) and fullscreen mode on all network tables.',
        },
      ],
      changelog: [
        {
          id: 'online-tournaments',
          title: 'Online tournaments (Players)',
          items: [
            'Easy registration (open or TD approval, optional join code) and direct seating at your assigned table.',
            'Self-service access recovery using a recovery code.',
            'TD call button with live chat and automatic scrolling to the newest message.',
            'Frequency tables (travellers) per board visible right after the tournament finishes.',
          ],
        },
        {
          id: 'td-dashboard',
          title: 'Tournament Director (TD) & Arbitrage',
          items: [
            'Guided 7-step flowchart with clear counters for human pairs, pending requests, and robot pairs.',
            'Robot pair for odd counts (BYE), automatically excluded from standings and removable with one click before start.',
            'Live room control (Step 5): active tables with real pair labels, Actions → Replace seat (with trio reserve), pause/resume, broadcast send & clear, and restart with message.',
            'Privacy-friendly integrity signals (TD-only): same browser, similar device, and focus loss during turn.',
            'Interactive TD Handbook (NL/EN/FR) with quick-start checklist, per-step help, practical scenarios, and printable reference.',
            'Standalone local TD address book and Competitions panel (attendance, missed-session score, and trio teams).',
            'Enriched Session and Pair PBN downloads with [ScoreTable] frequency tables and pair results.',
          ],
        },
        {
          id: 'casual-and-other',
          title: 'Casual Tables, Daily Challenge & Other',
          items: [
            'Self-service 4-player network tables with lobby, robots, alerts/explanations, table chat, seat release, and club PBN replay.',
            'Daily Challenge leaderboard with date, field size, MP% and IMP.',
            'Fullscreen button on all network tables and full NL/EN/FR support.',
          ],
        },
      ],
      archivedChangelogs: [
        {
          version: 'Alpha 1.2.0',
          categories: [
            {
              id: 'ui-and-cards-120',
              title: 'Bidding Screen, Table & Controls',
              items: [
                'Bidding screen: better auction/bidding box balance, tighter 7×5 box, stronger ♥/♦ contrast, and on-demand alert tooltips.',
                'Play table & cards: larger clamp() scaling, clean corner indices (K, Q, J and ♠, ♥, ♦, ♣), calmer trick area.',
                'Controls: Fullscreen button, one-time fullscreen tip, and zero-shift card-play hints.',
              ],
            },
            {
              id: 'tools-and-workshop-120',
              title: 'System Card, Hand Composer & Other',
              items: [
                'System card / PDF: calmer action buttons and fixed i18n keys in the preview.',
                'Hand composer: batch generation (1–100 deals) with sequential numbering, dealer/vulnerability rotation, and .pbn export.',
              ],
            },
          ],
        },
      ],
    },
    fr: {
      highlights: [
        {
          id: 'online-tournaments-td',
          title: 'Tournois en ligne & tableau de bord TD',
          description:
            'Planifiez et dirigez des tournois MP/IMP en 7 étapes guidées, avec manuel TD interactif, paire robot pour le bye, annonces et signaux d’intégrité.',
        },
        {
          id: 'td-call-and-chat',
          title: 'Appel TD & chat en direct',
          description:
            'Appelez l’arbitre depuis la table, discutez en direct (badge TD doré et défilement automatique) et clôturez l’appel en un clic.',
        },
        {
          id: 'casual-live-tables',
          title: 'Tables libres en direct',
          description:
            'Créez une table ouverte ou privée à 4 joueurs en quelques secondes, ajoutez des robots, discutez et rejouez vos PBN de club.',
        },
        {
          id: 'competitions-and-addressbook',
          title: 'Compétitions & carnet d’adresses TD',
          description:
            'Regroupez plusieurs séances dans une compétition (règles d’absence et trios) et gérez joueurs, paires et groupes séparément.',
        },
        {
          id: 'frequencies-and-pbn',
          title: 'Tables de fréquences & exports PBN',
          description:
            'Consultez les tables de fréquences par donne après la fin — aussi pour les joueurs — et téléchargez les PBN avec [ScoreTable].',
        },
        {
          id: 'challenge-and-fullscreen',
          title: 'Daily Challenge & Plein écran',
          description:
            'Classement Daily Challenge enrichi (date, participants, %MP et IMP) et plein écran sur toutes les tables réseau.',
        },
      ],
      changelog: [
        {
          id: 'online-tournaments',
          title: 'Tournois en ligne (Joueurs)',
          items: [
            'Inscription simple (ouverte ou avec approbation TD, code optionnel) et placement direct à votre table.',
            'Récupération autonome via code de récupération.',
            'Appel TD depuis la table avec chat en direct et défilement automatique.',
            'Tables de fréquences par donne visibles dès la clôture du tournoi.',
          ],
        },
        {
          id: 'td-dashboard',
          title: 'Directeur de tournoi (TD) & Arbitrage',
          items: [
            'Parcours guidé en 7 étapes avec compteurs clairs (paires humaines, en attente, paires robot).',
            'Paire robot pour le bye, exclue du classement et retirable en un clic avant le départ.',
            'Gestion en direct (Étape 5) : tables actives avec noms des paires, Actions → Remplacer le siège, pause/reprise, diffusion & effacement de message, redémarrage avec annonce.',
            'Signaux d’intégrité discrets réservés au TD : même navigateur, appareil similaire, perte de focus.',
            'Manuel TD interactif (NL/EN/FR) avec check-list, aide par étape, situations pratiques et référence imprimable.',
            'Carnet d’adresses TD autonome et panneau Compétitions.',
            'Exports PBN de session et de paire enrichis avec [ScoreTable] et résultats de la paire.',
          ],
        },
        {
          id: 'casual-and-other',
          title: 'Tables libres, Daily Challenge & Autres',
          items: [
            'Tables réseau 4 joueurs en libre-service avec robots, alertes/explications, chat et PBN de club.',
            'Classement Daily Challenge avec date, nombre de participants, %MP et IMP.',
            'Bouton plein écran sur toutes les tables réseau et support complet NL/EN/FR.',
          ],
        },
      ],
      archivedChangelogs: [
        {
          version: 'Alpha 1.2.0',
          categories: [
            {
              id: 'ui-and-cards-120',
              title: 'Enchères, Table & Commandes',
              items: [
                'Écran d’enchères : meilleur équilibre, boîte 7×5 plus compacte, contraste ♥/♦ renforcé et infobulles d’alerte à la demande.',
                'Table & cartes : mise à l’échelle clamp(), indices propres (R, D, V et ♠, ♥, ♦, ♣), pli plus calme.',
                'Commandes : bouton plein écran, astuce plein écran et indices sans décalage.',
              ],
            },
            {
              id: 'tools-and-workshop-120',
              title: 'Feuille de conventions, Atelier & Autres',
              items: [
                'Feuille de conventions / PDF : boutons plus sobres et correction des clés i18n.',
                'Atelier de donnes : génération par lots (1–100 donnes) avec numérotation et export .pbn.',
              ],
            },
          ],
        },
      ],
    },
  },
};

export function getReleaseNotes(taal: OndersteundeTaal): LocalizedReleaseNotes {
  const locale = RELEASE_NOTES.locales[taal] ?? RELEASE_NOTES.locales.nl;
  return {
    version: RELEASE_NOTES.version,
    displayVersion: RELEASE_NOTES.displayVersion,
    previousVersions: RELEASE_NOTES.previousVersions,
    highlights: locale.highlights,
    changelog: locale.changelog,
    archivedChangelogs: locale.archivedChangelogs,
  };
}

export const getLocalizedReleaseNotes = getReleaseNotes;
