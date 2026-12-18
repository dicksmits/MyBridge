/**
 * Centrale, meertalige release-bron voor MyBridge (Sessie 405 — Alpha 1.1.0).
 * Bevat de Highlights (voor o.a. de eenmalige update-melding) en de volledige Changelog (voor Over & Credits).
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
}

export interface ReleaseNotesBundle {
  version: string;
  displayVersion: string;
  locales: Record<OndersteundeTaal, Omit<LocalizedReleaseNotes, 'version' | 'displayVersion'>>;
}

export const RELEASE_NOTES: ReleaseNotesBundle = {
  version: APP_RELEASE_NUMBER,
  displayVersion: APP_VERSION,
  locales: {
    nl: {
      highlights: [
        {
          id: 'custom-json-conventions',
          title: 'Eigen conventies via JSON',
          description: 'Modulaire ondersteuning voor eigen conventies in drie stappen opgebouwd.',
        },
        {
          id: 'le-sef-system',
          title: 'Le SEF (Système d’Enseignement Français)',
          description:
            'Nieuw standaard Frans biedsysteem en Franse bridgetermen toegevoegd naast de bestaande systemen.',
        },
        {
          id: 'robot-sliders-budget',
          title: 'Robot-sliders & variabel denkniveau',
          description:
            'Drie overzichtelijke 3-staps sliders voor Denkniveau, Biedagressiviteit en Speelpauze met variabel Monte-Carlo/DDS-tijdbudget.',
        },
        {
          id: 'example-conventions-bidding',
          title: 'Nieuwe voorbeeldconventies & biedtheorie',
          description:
            'Control-antwoorden na sterke 2♣ (Aas = 2, Heer = 1), Sterke 2♦ (8/9 slagen, relay 2♥) plus balancen en uitnemen.',
        },
        {
          id: 'biedermeijer-rood-play',
          title: 'Sterker af- en tegenspel',
          description:
            'Uitkomstplan tegen troef, naspel naar introevers (Biedermeijer Rood 09 & 10) en gerichte verbeteringen op slem- en randgevallen.',
        },
        {
          id: 'responsive-ui',
          title: 'Responsieve speeltafel & rustige schermen',
          description:
            'Gebalanceerde verhoudingen voor desktop (1920×1080 en 2560×1440), tablet en smartphone, plus rustigere toernooi- en analyseschermen.',
        },
      ],
      changelog: [
        {
          id: 'bidding-conventions',
          title: 'Bieden & Conventies',
          items: [
            'Eigen conventies via JSON: modulaire ondersteuning voor eigen conventieregels in drie fasen (schema, beheer en speeltafelintegratie).',
            'Nieuw standaard biedsysteem: Le SEF (Système d’Enseignement Français).',
            'Laadbare voorbeeldconventies: Control-antwoorden na sterke 2♣ (Aas = 2, Heer = 1) en Sterke 2♦ (8/9 slagen, relay 2♥).',
            'Biedtheorie & competitief bieden uitgebreid met balancen en uitnemen, plus Zar-schatting als grensgeval-criterium voor biedagressiviteit.',
            'Bridge TV (v1.12) naamgeving, inhoudelijke controle en voorbeeldsystemen-tooltip opgeschoond.',
            'Bugfix: opener past niet langer ten onrechte op een nieuwe kleur van antwoorder na een tussenbod.',
          ],
        },
        {
          id: 'ai-dds-play',
          title: 'Speelsterkte & Robots (AI / DDS)',
          items: [
            'Variabel reken-/tijdbudget voor robots (Monte-Carlo / DDS) en 3-staps sliders voor Denkniveau, Biedagressiviteit en Speelpauze robots.',
            'Spelverbeteringen uit Biedermeijer Rood 09 & 10: uitkomstplan tegen troef, naspel naar introevers en verdelings-tie-breakers.',
            'Gerichte aanscherpingen voor slem-, manche- en randgevallen op basis van 500-spellen benchmarkanalyses.',
            'Bieduitleg van je robotpartner direct zichtbaar bij aanklikken in de oefenmodus (wanneer wedstrijdmodus uit staat).',
          ],
        },
        {
          id: 'ui-responsiveness',
          title: 'Gebruikersinterface & Responsiviteit',
          items: [
            'Responsieve layout voor desktop (1920×1080 & 2560×1440), tablet en smartphone (portrait & landscape) binnen één gedeeld tafelpad.',
            'Compactere biedbox op schermen kleiner dan 2560×1440, begrensde veilinghoogte, stabiele eindcontract-breedte en strakkere uitlijning van dummy en zijhanden.',
            'Rustigere en consistentere indeling op de schermen voor Toernooien, Analysetafel en Voorkeuren.',
            'Correcte leidervermelding in claimmeldingen van robots en altijd volledig zichtbare navigatie- en actieknoppen.',
          ],
        },
        {
          id: 'i18n-release',
          title: 'Meertaligheid & Release',
          items: [
            'Volledige pre-release audit en aanscherping van drietaligheid (Nederlands, Engels en Frans) inclusief bridgetermen.',
            'CLI-ondersteuning toegevoegd voor --aggressiveness en --thinking in het benchmark-instrument.',
            'Schone release-versieweergave (Alpha 1.1.0), overzicht van vernieuwingen, installatie-informatie en eenmalige update-melding.',
          ],
        },
      ],
    },
    en: {
      highlights: [
        {
          id: 'custom-json-conventions',
          title: 'Custom conventions via JSON',
          description: 'Modular support for custom conventions built in three structured steps.',
        },
        {
          id: 'le-sef-system',
          title: 'Le SEF (Système d’Enseignement Français)',
          description:
            'Added the standard French bidding system and French bridge terminology alongside existing systems.',
        },
        {
          id: 'robot-sliders-budget',
          title: 'Robot sliders & variable thinking budget',
          description:
            'Clear 3-step sliders for Thinking Level, Bidding Aggressiveness, and Robot Play Pace with variable Monte-Carlo/DDS time budgets.',
        },
        {
          id: 'example-conventions-bidding',
          title: 'New sample conventions & bidding theory',
          description:
            'Control responses after strong 2♣ (Ace = 2, King = 1), Strong 2♦ (8/9 tricks, 2♥ relay), plus balancing and takeout bidding.',
        },
        {
          id: 'biedermeijer-rood-play',
          title: 'Stronger declarer play & defense',
          description:
            'Trump opening-lead plans, ruff-oriented continuations (Biedermeijer Rood 09 & 10), and targeted slam and edge-case improvements.',
        },
        {
          id: 'responsive-ui',
          title: 'Responsive table & calmer screens',
          description:
            'Balanced proportions on desktop (1920×1080 and 2560×1440), tablet, and smartphone, plus cleaner Tournament and Analysis screens.',
        },
      ],
      changelog: [
        {
          id: 'bidding-conventions',
          title: 'Bidding & Conventions',
          items: [
            'Custom conventions via JSON: modular support for custom convention rules built across three phases (schema, manager, and table integration).',
            'New standard bidding system: Le SEF (Système d’Enseignement Français).',
            'Loadable sample conventions: Control responses after strong 2♣ (Ace = 2, King = 1) and Strong 2♦ (8/9 tricks, 2♥ relay).',
            'Expanded competitive bidding theory with balancing and takeout bids, plus Zar evaluation as a borderline criterion for bidding aggressiveness.',
            'Cleaned up Bridge TV (v1.12) naming, rule audit, and example systems tooltips.',
            'Bugfix: opener no longer mistakenly passes responder’s new suit after an opponent overcall.',
          ],
        },
        {
          id: 'ai-dds-play',
          title: 'Playing Strength & Robots (AI / DDS)',
          items: [
            'Variable computation/time budget for robots (Monte-Carlo / DDS) and 3-step sliders for Thinking Level, Bidding Aggressiveness, and Robot Play Pace.',
            'Card-play improvements from Biedermeijer Rood 09 & 10: trump opening leads, playing for partner ruffs, and distribution tie-breakers.',
            'Targeted refinements for slam, game, and edge-case hands based on 500-board benchmark analyses.',
            'Partner bid explanations visible on click in practice mode (when tournament rules are turned off).',
          ],
        },
        {
          id: 'ui-responsiveness',
          title: 'User Interface & Responsiveness',
          items: [
            'Responsive layout for desktop (1920×1080 & 2560×1440), tablet, and smartphone (portrait & landscape) using one shared table pipeline.',
            'Compact bidding box on screens below 2560×1440, bounded auction height, stable final-contract width, and tighter alignment of dummy and side hands.',
            'Calmer and more consistent layouts across the Tournament, Analysis Table, and Preferences screens.',
            'Accurate declarer attribution in robot claim notices and unclipped navigation and action buttons.',
          ],
        },
        {
          id: 'i18n-release',
          title: 'Multilingual Support & Release',
          items: [
            'Full pre-release audit and refinement of trilingual support (Dutch, English, and French) including bridge terminology.',
            'Added CLI support for --aggressiveness and --thinking in the benchmark runner.',
            'Clean release version display (Alpha 1.1.0), What’s New overview, installation guide, and one-time update notice.',
          ],
        },
      ],
    },
    fr: {
      highlights: [
        {
          id: 'custom-json-conventions',
          title: 'Conventions personnalisées via JSON',
          description:
            'Prise en charge modulaire des conventions personnalisées construite en trois étapes.',
        },
        {
          id: 'le-sef-system',
          title: 'Le SEF (Système d’Enseignement Français)',
          description:
            'Nouveau système d’enchères français standard et terminologie française du bridge ajoutés.',
        },
        {
          id: 'robot-sliders-budget',
          title: 'Curseurs des robots & budget de calcul variable',
          description:
            'Curseurs clairs à 3 paliers pour le Niveau de réflexion, l’Agressivité aux enchères et le Rythme de jeu avec budget Monte-Carlo/DDS variable.',
        },
        {
          id: 'example-conventions-bidding',
          title: 'Nouvelles conventions d’exemple & théorie d’enchères',
          description:
            'Réponses en contrôles après 2♣ fort (As = 2, Roi = 1), 2♦ fort (8/9 levées, relais 2♥), ainsi que réveil et contre d’appel.',
        },
        {
          id: 'biedermeijer-rood-play',
          title: 'Jeu du déclarant et défense renforcés',
          description:
            'Plan d’entame à l’atout, retours orientés vers la coupe (Biedermeijer Rood 09 & 10) et améliorations ciblées sur les chelems et cas limites.',
        },
        {
          id: 'responsive-ui',
          title: 'Table réactive & écrans apaisés',
          description:
            'Proportions équilibrées sur ordinateur (1920×1080 et 2560×1440), tablette et smartphone, et écrans Tournoi et Analyse plus clairs.',
        },
      ],
      changelog: [
        {
          id: 'bidding-conventions',
          title: 'Enchères & Conventions',
          items: [
            'Conventions personnalisées via JSON : prise en charge modulaire en trois phases (schéma, éditeur et intégration à la table).',
            'Nouveau système d’enchères standard : Le SEF (Système d’Enseignement Français).',
            'Conventions d’exemple intégrées : réponses en contrôles après 2♣ fort (As = 2, Roi = 1) et 2♦ fort (8/9 levées, relais 2♥).',
            'Enchères compétitives enrichies avec réveil et contre d’appel, ainsi que l’évaluation ZAR comme critère limite pour l’agressivité.',
            'Nettoyage de la dénomination Bridge TV (v1.12), vérification du contenu et info-bulle des systèmes d’exemple.',
            'Correction : l’ouvreur ne passe plus à tort sur une nouvelle couleur du répondant après une intervention.',
          ],
        },
        {
          id: 'ai-dds-play',
          title: 'Niveau de jeu & Robots (IA / DDS)',
          items: [
            'Budget de calcul/temps variable pour les robots (Monte-Carlo / DDS) et curseurs à 3 paliers pour le Niveau de réflexion, l’Agressivité et le Rythme de jeu.',
            'Améliorations issues de Biedermeijer Rood 09 & 10 : entame contre contrat à l’atout, retours pour faire couper le partenaire et départage de distribution.',
            'Ajustements ciblés pour les chelems, manches et cas limites sur la base de benchmarks de 500 donnes.',
            'Explication de l’enchère du partenaire robot visible au clic en mode entraînement (lorsque le mode tournoi est désactivé).',
          ],
        },
        {
          id: 'ui-responsiveness',
          title: 'Interface & Réactivité',
          items: [
            'Mise en page réactive pour ordinateur (1920×1080 & 2560×1440), tablette et smartphone (portrait & paysage) via un parcours unique partagé.',
            'Boîte d’enchères compacte sous 2560×1440, hauteur de séquence maîtrisée, largeur stable pour le contrat final et alignement net du mort et des mains latérales.',
            'Présentation plus calme et cohérente pour les écrans Tournois, Table d’analyse et Préférences.',
            'Mention exacte du déclarant dans les annonces de revendication des robots et boutons de navigation entièrement visibles.',
          ],
        },
        {
          id: 'i18n-release',
          title: 'Multilinguisme & Publication',
          items: [
            'Audit complet pré-publication et affinage du trilinguisme (néerlandais, anglais et français) incluant la terminologie du bridge.',
            'Ajout de la prise en charge CLI pour --aggressiveness et --thinking dans l’outil de benchmark.',
            'Affichage propre de la version (Alpha 1.1.0), aperçu des nouveautés, guide d’installation et notification unique de mise à jour.',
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
  };
}
