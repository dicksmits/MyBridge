import { useState, type ReactElement } from 'react';
import { BookOpen, CheckSquare, HelpCircle, Printer, Square, X } from 'lucide-react';
import { useTranslation } from '../i18n';

export type TdHandbookTab = 'snelstart' | 'stappen' | 'situaties' | 'naslagwerk';

export interface TdHandbookModalProps {
  open: boolean;
  initialTab?: TdHandbookTab;
  initialStep?: number;
  onClose: () => void;
}

const CHECKLIST_STORAGE_KEY = 'mybridge_td_handbook_checklist_v1';

interface HandbookCopy {
  modalTitle: string;
  closeLabel: string;
  printLabel: string;
  tabs: Record<TdHandbookTab, string>;
  roleTitle: string;
  roleBody: string;
  impossibleTitle: string;
  impossibleItems: string[];
  possibleItems: string[];
  superadminTitle: string;
  superadminItems: string[];
  checklistTitle: string;
  checklistReset: string;
  checklistItems: Array<{ id: string; text: string }>;
  steps: Array<{ step: number; title: string; bullets: string[] }>;
  situations: Array<{ title: string; body: string }>;
  printHint: string;
}

const HANDBOOK_COPY: Record<'nl' | 'en' | 'fr', HandbookCopy> = {
  nl: {
    modalTitle: 'TD-handboek — Online Toernooien',
    closeLabel: 'Sluiten',
    printLabel: 'Print / PDF',
    tabs: {
      snelstart: 'Snelstart & Checklist',
      stappen: 'Per stap (1–7)',
      situaties: 'Wat doe ik als…',
      naslagwerk: 'Naslagwerk',
    },
    roleTitle: 'De rol van de TD (wedstrijdleider)',
    roleBody:
      'TD staat voor wedstrijdleider (Tournament Director). Vanuit het 7-stappen TD-dashboard bereid je het toernooi voor (Stap 1–4), leid je de speelavond live (Stap 5) en deel je na afloop de uitslag, frequentietabellen en PBN-bestanden (Stap 6–7).',
    impossibleTitle: 'Wat online niet kan voorkomen vs. jouw rol',
    impossibleItems: [
      'Verzaken (revokes)',
      'Onvoldoende bod of bod buiten de beurt',
      'Aan de verkeerde kant uitkomen',
      'Kaart per ongeluk laten zien (strafkaarten)',
      'Rekenfouten in contract of score',
    ],
    possibleItems: [
      'Per ongeluk verkeerd geklikt bod of kaart (Undo)',
      'Tempo, pauze of toernooi herstarten met bericht',
      'Onenigheid over een claim of uitleg/alert',
      'Uitgevallen speler (Acties → Stoel vervangen)',
      'Lichte integriteitssignalen beoordelen',
    ],
    superadminTitle: 'Wanneer heb je de beheerder (superadmin) nodig?',
    superadminItems: [
      'Nieuw TD-account aanmaken (naam, e-mail, tijdelijk wachtwoord)',
      'Wachtwoord resetten als inloggen niet meer lukt',
      'TD-account tijdelijk blokkeren of verwijderen',
      'Toernooi overdragen aan een andere TD',
      'Toernooien definitief opruimen op serverniveau',
    ],
    checklistTitle: 'Klikbare clubavond-checklist',
    checklistReset: 'Alles uitvinken',
    checklistItems: [
      { id: 'login', text: 'Ingelogd in het TD-dashboard (herstelcode tdk_... genoteerd).' },
      { id: 'step1', text: 'Stap 1: Toernooi aangemaakt en echte paren goedgekeurd (let op X / Y paren).' },
      { id: 'step2', text: 'Stap 2: Loopschema gekozen en opgeslagen naar de server.' },
      { id: 'step3', text: 'Stap 3: Spellen gegenereerd of PBN geïmporteerd en opgeslagen (DD gaat automatisch).' },
      { id: 'step4', text: 'Stap 4: Paren ingedeeld (evtl. Robotpaar op stilzit), opgeslagen en gestart.' },
      { id: 'step5', text: 'Stap 5: Tijdens spelen let je op de amber TD-oproepbadge en live borduitslagen.' },
      { id: 'step6', text: 'Stap 6: Na de laatste ronde definitief afgerond (evtl. gekoppeld aan Competitie).' },
      { id: 'step7', text: 'Stap 7: Totaalstand en frequentietabellen gecontroleerd; links/PBN gedeeld.' },
    ],
    steps: [
      {
        step: 1,
        title: 'Stap 1 — Plannen & Inschrijven',
        bullets: [
          'Kies titel, datum/starttijd, telling (MP/IMP), aantal ronden, spellen per ronde en eventueel max. aantal paren.',
          'Kies Open inschrijving of Goedkeuring door TD vereist, en optioneel een toegangscode.',
          'Bovenaan zie je altijd het aantal echte paren (X / Y paren), eventuele +1 robot-badge en wachtende aanmeldingen.',
          'Zet de status op Gesloten zodra de inschrijving dicht mag.',
        ],
      },
      {
        step: 2,
        title: 'Stap 2 — Loopschema kiezen & opslaan',
        bullets: [
          'Kies Howell, Mitchell, Multiplex (NBB 93) of een eigen/NBB-schema.',
          'Sla het schema altijd op naar de server voordat je naar de indeling gaat.',
        ],
      },
      {
        step: 3,
        title: 'Stap 3 — Spellen klaarzetten',
        bullets: [
          'Genereer spellen automatisch of importeer een .pbn-bestand.',
          'Double-dummy (DD)-resultaten worden automatisch berekend en meegenomen voor analyse achteraf.',
          'Sla de spellen op naar de server.',
        ],
      },
      {
        step: 4,
        title: 'Stap 4 — Spelers indelen & starten',
        bullets: [
          'Stap 4 toont altijd alle goedgekeurde paren (max(schema, aantal paren) slots).',
          'Gebruik Opnieuw willekeurig indelen om de paren te husselen (ook beschikbaar na terugzetten van Lopend naar Gesloten).',
          'Bij stilzit (BYE): klik op Robotpaar inzetten op stilzit. Komt er toch een echt paar bij? Klik op Robot verwijderen.',
          'Klik op Indeling opslaan en daarna op Toernooi starten.',
        ],
      },
      {
        step: 5,
        title: 'Stap 5 — Spelen & Leiding',
        bullets: [
          'In Actieve tafels zie je elke tafel met beide paarlabels. Klik op Acties voor Pauzeer/Hervat tafel, Tafel resetten en Stoel vervangen.',
          'Gebruik Pauzeer zaal / Hervat zaal voor de hele zaal tegelijk.',
          'Met Bericht naar alle tafels stuur je een mededeling (en met Bericht wissen trek je hem weer in).',
          'Openstaande TD-oproepen los je op aan tafel (met live chat en Undo) of direct via Oplossen in Stap 5.',
          'Onder Integriteit / Let op (standaard dichtgeklapt) staan discrete TD-only meldingen (Zelfde browser, Vergelijkbaar apparaat, Focusverlies).',
        ],
      },
      {
        step: 6,
        title: 'Stap 6 — Uitslag & Afronden',
        bullets: [
          'Controleer de berekende eindstand en de frequentietabellen per spel.',
          'Klik op Toernooi definitief afronden (status FINISHED). Vanaf dat moment zien ook spelers de frequentietabellen.',
          'Download de Zittings-PBN (inclusief [ScoreTable]) of koppel de zitting aan een Competitie.',
        ],
      },
      {
        step: 7,
        title: 'Stap 7 — Totaalstand & Resultaten delen',
        bullets: [
          'Bovenaan staat de volledige totaalstand.',
          'Kopieer per paar de persoonlijke resultatenlink of download de Paar-PBN (inclusief eigen resultaten én [ScoreTable]).',
          'Bekijk ook hier het inklapbare paneel Frequentietabellen per spel.',
        ],
      },
    ],
    situations: [
      {
        title: 'Een speler roept de TD aan tafel',
        body: 'Klik op de amber badge Open oproepen → Ga naar tafel. De tafelchat opent automatisch (jouw berichten krijgen een gouden TD-label). Draai zo nodig een bod of kaart terug (Undo) en klik op Oproep afhandelen of Oplossen in Stap 5.',
      },
      {
        title: 'Oneven aantal paren (stilzit)',
        body: 'Klik in Stap 4 op Robotpaar inzetten op stilzit. De robots spelen automatisch mee en krijgen géén eindstand. Komt er vóór de start toch een echt paar bij, klik dan op Robot verwijderen.',
      },
      {
        title: 'Speler valt weg of driemanschap wisselt',
        body: 'Ga in Stap 5 naar Actieve tafels en klik naast de betreffende tafel op Acties. Kies Stoel vervangen, selecteer de stoel en vul de nieuwe naam in (bij een driemanschap staat de 3e speler direct als 1-klik knop klaar).',
      },
      {
        title: 'Hele zaal moet even stoppen',
        body: 'Klik in Stap 5 op Pauzeer zaal (bieden en spelen worden aan alle tafels geblokkeerd). Stuur eventueel een korte mededeling en klik later op Hervat zaal.',
      },
      {
        title: 'Integriteit-melding (Zelfde browser / Focusverlies)',
        body: 'Gebruik meldingen nooit als automatisch bewijs. Zelfde browser (high) betekent twee spelers in één browserprofiel; Vergelijkbaar apparaat en Focusverlies (low) zijn zachte seintjes om eventueel rustig mee te kijken.',
      },
      {
        title: 'Link of wachtwoord kwijt',
        body: 'Deelnemers herstellen zelf via Ik heb een herstelcode. TD’s met een tdk_...-herstelcode kunnen op een ander apparaat overnemen; voor wachtwoordreset of overdracht ga je naar de beheerder (superadmin).',
      },
    ],
    printHint: 'Gebruik Print / PDF om dit naslagwerk te printen of op te slaan als PDF voor andere wedstrijdleiders.',
  },
  en: {
    modalTitle: 'TD Handbook — Online Tournaments',
    closeLabel: 'Close',
    printLabel: 'Print / PDF',
    tabs: {
      snelstart: 'Quick start & Checklist',
      stappen: 'By step (1–7)',
      situaties: 'What do I do if…',
      naslagwerk: 'Reference',
    },
    roleTitle: 'The role of the TD (Tournament Director)',
    roleBody:
      'TD stands for Tournament Director. From the 7-step TD dashboard you prepare the event (Steps 1–4), run the session live (Step 5), and share standings, frequency tables, and PBN exports afterward (Steps 6–7).',
    impossibleTitle: 'What cannot happen online vs. your role',
    impossibleItems: [
      'Revokes',
      'Insufficient bids or bids out of turn',
      'Leading from the wrong hand',
      'Exposed cards / penalty cards',
      'Contract or scoring math errors',
    ],
    possibleItems: [
      'Misclick undo for a bid or card',
      'Pace, room pause, or restart with message',
      'Disagreement about a claim or alert/explanation',
      'Disconnected player (Actions → Replace seat)',
      'Reviewing soft integrity signals',
    ],
    superadminTitle: 'When do you need the administrator (superadmin)?',
    superadminItems: [
      'Creating a new TD account',
      'Resetting a forgotten password',
      'Disabling or deleting a TD account',
      'Transferring a tournament to another TD',
      'Permanently deleting tournaments server-side',
    ],
    checklistTitle: 'Club evening checklist',
    checklistReset: 'Uncheck all',
    checklistItems: [
      { id: 'login', text: 'Signed in to the TD dashboard (recovery token saved).' },
      { id: 'step1', text: 'Step 1: Tournament created and human pairs approved (check X / Y pairs).' },
      { id: 'step2', text: 'Step 2: Movement selected and saved to the server.' },
      { id: 'step3', text: 'Step 3: Boards generated or PBN imported and saved (DD computed automatically).' },
      { id: 'step4', text: 'Step 4: Pairs seated (optional robot pair for bye), saved and started.' },
      { id: 'step5', text: 'Step 5: During play, watch the amber TD-call badge and live board results.' },
      { id: 'step6', text: 'Step 6: Finalized after the last round (optionally linked to a Competition).' },
      { id: 'step7', text: 'Step 7: Standings and frequency tables checked; links/PBN shared.' },
    ],
    steps: [
      {
        step: 1,
        title: 'Step 1 — Plan & Register',
        bullets: [
          'Set title, date/time, scoring (MP/IMP), rounds, boards per round, and optional max pairs.',
          'Choose open registration or TD approval, and an optional join code.',
          'The top bar always shows human pairs (X / Y), any +1 robot badge, and pending requests.',
          'Set status to Closed once registration is complete.',
        ],
      },
      {
        step: 2,
        title: 'Step 2 — Movement',
        bullets: [
          'Choose Howell, Mitchell, Multiplex (NBB 93), or a custom/NBB movement.',
          'Always save the movement to the server before seating.',
        ],
      },
      {
        step: 3,
        title: 'Step 3 — Boards',
        bullets: [
          'Generate boards automatically or import a .pbn file.',
          'Double-dummy (DD) results are computed automatically and stored for post-game analysis.',
          'Save the boards to the server.',
        ],
      },
      {
        step: 4,
        title: 'Step 4 — Seating & Start',
        bullets: [
          'Shows all approved pairs (max(movement, approved pairs) slots).',
          'Use Shuffle randomly to reshuffle (also available after moving from Running back to Closed).',
          'Odd pair count (BYE)? Click Add robot pair for bye. Remove it with one click before start if a human pair arrives.',
          'Save seating and click Start tournament.',
        ],
      },
      {
        step: 5,
        title: 'Step 5 — Play & Directing',
        bullets: [
          'Active tables lists every table with both pair labels. Click Actions for pause/resume, reset, and replace seat.',
          'Use Pause room / Resume room to pause or resume all tables at once.',
          'Use Message to all tables to broadcast (and Clear message to retract it).',
          'Resolve TD calls at the table (with live chat & Undo) or directly via Resolve in Step 5.',
          'Integrity / Heads-up (collapsed by default) shows discreet TD-only alerts.',
        ],
      },
      {
        step: 6,
        title: 'Step 6 — Standings & Finalize',
        bullets: [
          'Check standings and frequency tables per board.',
          'Click Finalize tournament (FINISHED). Players can then also view frequency tables.',
          'Download the Session PBN (with [ScoreTable]) or attach the session to a Competition.',
        ],
      },
      {
        step: 7,
        title: 'Step 7 — Results & Sharing',
        bullets: [
          'Full total standings appear at the top.',
          'Copy each pair’s personal results link or download their Pair PBN (with own results and [ScoreTable]).',
          'Frequency tables per board are also available here.',
        ],
      },
    ],
    situations: [
      {
        title: 'A player calls the TD',
        body: 'Click the amber Open calls badge → Go to table. The chat opens automatically (your messages show a gold TD badge). Undo a bid/card if needed and click Resolve.',
      },
      {
        title: 'Odd number of pairs (bye)',
        body: 'Click Add robot pair for bye in Step 4. Robots play automatically and are excluded from standings. Click Remove robot before start if a real pair joins.',
      },
      {
        title: 'Substitute player or trio rotation',
        body: 'In Step 5, click Actions next to the table → Replace seat. If a trio is playing, the 3rd player appears as a one-click button.',
      },
      {
        title: 'Pause the whole room',
        body: 'Click Pause room in Step 5 to pause bidding and play across all tables, then Resume room when ready.',
      },
      {
        title: 'Integrity alert',
        body: 'Never treat an alert as automatic proof. Same browser (high) means two players share one browser profile; Similar device and Focus loss (low) are soft heads-ups.',
      },
      {
        title: 'Lost link or password',
        body: 'Players can self-recover using their recovery code. For TD password resets or tournament transfers, contact the superadmin.',
      },
    ],
    printHint: 'Use Print / PDF to print this reference or save it as PDF for other directors.',
  },
  fr: {
    modalTitle: 'Manuel du Directeur (TD) — Tournois en ligne',
    closeLabel: 'Fermer',
    printLabel: 'Imprimer / PDF',
    tabs: {
      snelstart: 'Démarrage & Check-list',
      stappen: 'Par étape (1–7)',
      situaties: 'Que faire si…',
      naslagwerk: 'Référence',
    },
    roleTitle: 'Le rôle du TD (directeur de tournoi)',
    roleBody:
      'TD désigne le directeur de tournoi (arbitre). Depuis le tableau de bord en 7 étapes, vous préparez le tournoi (Étapes 1–4), dirigez la séance en direct (Étape 5) et partagez les classements, tables de fréquences et PBN (Étapes 6–7).',
    impossibleTitle: 'Ce qui ne peut pas arriver en ligne vs. votre rôle',
    impossibleItems: [
      'Renonces',
      'Enchère insuffisante ou hors tour',
      'Entame du mauvais côté',
      'Carte exposée / carte de pénalité',
      'Erreurs de calcul de contrat ou de score',
    ],
    possibleItems: [
      'Annulation d’un clic erroné (Undo)',
      'Rythme, pause de la salle ou redémarrage avec message',
      'Désaccord sur une tablée ou une alerte/explication',
      'Remplacement d’un joueur (Actions → Remplacer le siège)',
      'Suivi des signaux discrets d’intégrité',
    ],
    superadminTitle: 'Quand faire appel à l’administrateur (superadmin) ?',
    superadminItems: [
      'Créer un nouveau compte TD',
      'Réinitialiser un mot de passe oublié',
      'Bloquer ou supprimer un compte TD',
      'Transférer un tournoi vers un autre TD',
      'Nettoyer définitivement un tournoi sur le serveur',
    ],
    checklistTitle: 'Check-list de soirée club',
    checklistReset: 'Tout décocher',
    checklistItems: [
      { id: 'login', text: 'Connecté au tableau de bord TD (code de récupération noté).' },
      { id: 'step1', text: 'Étape 1 : Tournoi créé et paires humaines approuvées (vérifier X / Y paires).' },
      { id: 'step2', text: 'Étape 2 : Mouvement choisi et enregistré sur le serveur.' },
      { id: 'step3', text: 'Étape 3 : Donnes générées ou PBN importé et enregistré (DD automatique).' },
      { id: 'step4', text: 'Étape 4 : Paires placées (paire robot possible pour le bye), enregistrées et lancées.' },
      { id: 'step5', text: 'Étape 5 : Surveiller le badge ambre d’appel TD et les résultats en direct.' },
      { id: 'step6', text: 'Étape 6 : Clôturer après la dernière ronde (liaison Compétition optionnelle).' },
      { id: 'step7', text: 'Étape 7 : Classement et tables de fréquences vérifiés ; liens/PBN partagés.' },
    ],
    steps: [
      {
        step: 1,
        title: 'Étape 1 — Planifier & Inscriptions',
        bullets: [
          'Définir titre, date/heure, scoring (MP/IMP), rondes, donnes par ronde et max paires.',
          'Choisir inscription ouverte ou approbation TD, et un code d’accès optionnel.',
          'Le bandeau affiche toujours les paires humaines (X / Y), le badge +1 robot et les demandes en attente.',
          'Passer le statut à Fermé une fois les inscriptions closes.',
        ],
      },
      {
        step: 2,
        title: 'Étape 2 — Mouvement',
        bullets: [
          'Choisir Howell, Mitchell, Multiplex (NBB 93) ou un mouvement personnalisé/NBB.',
          'Toujours enregistrer le mouvement sur le serveur avant le placement.',
        ],
      },
      {
        step: 3,
        title: 'Étape 3 — Donnes',
        bullets: [
          'Générer automatiquement ou importer un fichier .pbn.',
          'Les résultats double-dummy (DD) sont calculés automatiquement pour l’analyse ultérieure.',
          'Enregistrer les donnes sur le serveur.',
        ],
      },
      {
        step: 4,
        title: 'Étape 4 — Placement & Démarrage',
        bullets: [
          'Affiche toutes les paires approuvées (max(mouvement, paires approuvées)).',
          'Utiliser Tirer au sort (aussi disponible après retour de En cours vers Fermé).',
          'Nombre impair (BYE) ? Ajouter une paire robot ; retirer en un clic avant le départ si une vraie paire arrive.',
          'Enregistrer le placement puis cliquer sur Démarrer le tournoi.',
        ],
      },
      {
        step: 5,
        title: 'Étape 5 — Jeu & Direction',
        bullets: [
          'Tables actives affiche chaque table avec ses deux paires. Cliquez sur Actions pour pause/reprise, reset et remplacer un siège.',
          'Pause salle / Reprendre salle agit sur toutes les tables.',
          'Message à toutes les tables diffuse une annonce (Effacer le message la retire partout).',
          'Réglez les appels TD à la table (chat en direct & Undo) ou via Résoudre à l’Étape 5.',
          'Intégrité / Attention (replié par défaut) regroupe les signaux discrets réservés au TD.',
        ],
      },
      {
        step: 6,
        title: 'Étape 6 — Classement & Clôture',
        bullets: [
          'Vérifier le classement et les tables de fréquences par donne.',
          'Cliquer sur Clôturer définitivement (FINISHED) pour ouvrir les fréquences aux joueurs.',
          'Télécharger le PBN de session ([ScoreTable]) ou rattacher la séance à une Compétition.',
        ],
      },
      {
        step: 7,
        title: 'Étape 7 — Résultats & Partage',
        bullets: [
          'Le classement complet apparaît en haut.',
          'Copier le lien personnel ou télécharger le PBN de chaque paire (résultats + [ScoreTable]).',
          'Les tables de fréquences sont également consultables ici.',
        ],
      },
    ],
    situations: [
      {
        title: 'Un joueur appelle le TD',
        body: 'Cliquez sur le badge ambre → Aller à la table. Le chat s’ouvre automatiquement (label TD doré). Annulez une enchère/carte si besoin puis cliquez sur Résoudre.',
      },
      {
        title: 'Nombre impair de paires (bye)',
        body: 'À l’Étape 4, cliquez sur Ajouter une paire robot pour le bye. Elle est exclue du classement et peut être retirée avant le départ.',
      },
      {
        title: 'Remplacement ou trio',
        body: 'À l’Étape 5, cliquez sur Actions à côté de la table → Remplacer le siège. Pour un trio, le 3e joueur apparaît en bouton rapide.',
      },
      {
        title: 'Mettre toute la salle en pause',
        body: 'Cliquez sur Pause salle à l’Étape 5 pour suspendre enchères et jeu, puis Reprendre salle.',
      },
      {
        title: 'Alerte d’intégrité',
        body: 'Ne jamais considérer une alerte comme une preuve automatique. Même navigateur (high) signale deux joueurs sur un même profil ; les autres sont de simples indicateurs.',
      },
      {
        title: 'Lien ou mot de passe perdu',
        body: 'Les joueurs récupèrent via leur code. Pour réinitialiser un mot de passe TD ou transférer un tournoi, contactez le superadmin.',
      },
    ],
    printHint: 'Utilisez Imprimer / PDF pour imprimer ce manuel ou l’enregistrer en PDF.',
  },
};

function loadChecklist(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function TdHandbookModal({
  open,
  initialTab = 'snelstart',
  initialStep = 1,
  onClose,
}: TdHandbookModalProps): ReactElement | null {
  const { taal } = useTranslation();
  const copy = HANDBOOK_COPY[taal] ?? HANDBOOK_COPY.nl;

  const [activeTab, setActiveTab] = useState<TdHandbookTab>(initialTab);
  const [selectedStep, setSelectedStep] = useState<number>(
    initialStep >= 1 && initialStep <= 7 ? initialStep : 1
  );
  const [checked, setChecked] = useState<Record<string, boolean>>(() => loadChecklist());

  if (!open) return null;

  const toggleCheck = (id: string): void => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // opslag kan geblokkeerd zijn
        }
      }
      return next;
    });
  };

  const resetChecklist = (): void => {
    setChecked({});
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(CHECKLIST_STORAGE_KEY);
      } catch {
        // opslag kan geblokkeerd zijn
      }
    }
  };

  const activeStepData = copy.steps.find((s) => s.step === selectedStep) ?? copy.steps[0];

  return (
    <div
      data-testid="td-handbook-modal"
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <header className="px-4 py-3 bg-[#163E23] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <h2 className="text-sm sm:text-base font-bold truncate">{copy.modalTitle}</h2>
          </div>
          <button
            type="button"
            aria-label={copy.closeLabel}
            onClick={onClose}
            className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <nav className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap gap-1.5 shrink-0">
          {(['snelstart', 'stappen', 'situaties', 'naslagwerk'] as TdHandbookTab[]).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                data-testid={`td-handbook-tab-${tab}`}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {copy.tabs[tab]}
              </button>
            );
          })}
        </nav>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
          {activeTab === 'snelstart' && (
            <>
              <section className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-1">
                <h3 className="font-bold text-emerald-950 dark:text-emerald-100">{copy.roleTitle}</h3>
                <p>{copy.roleBody}</p>
              </section>

              <section className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                <h3 className="font-bold text-slate-900 dark:text-slate-100">{copy.impossibleTitle}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ul className="list-disc list-inside space-y-0.5 text-slate-600 dark:text-slate-300">
                    {copy.impossibleItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <ul className="list-disc list-inside space-y-0.5 text-emerald-900 dark:text-emerald-200">
                    {copy.possibleItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </section>

              <section className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-3 space-y-1">
                <h3 className="font-bold text-amber-950 dark:text-amber-100">{copy.superadminTitle}</h3>
                <ul className="list-disc list-inside space-y-0.5">
                  {copy.superadminItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              <section
                data-testid="td-handbook-checklist"
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100">{copy.checklistTitle}</h3>
                  <button
                    type="button"
                    onClick={resetChecklist}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
                  >
                    {copy.checklistReset}
                  </button>
                </div>
                <ul className="space-y-1.5">
                  {copy.checklistItems.map((item) => {
                    const isDone = Boolean(checked[item.id]);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggleCheck(item.id)}
                          className="w-full text-left flex items-start gap-2 cursor-pointer"
                        >
                          {isDone ? (
                            <CheckSquare className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                          )}
                          <span className={isDone ? 'line-through text-slate-400' : ''}>
                            {item.text}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </>
          )}

          {activeTab === 'stappen' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5 tabular-nums">
                {copy.steps.map((s) => (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setSelectedStep(s.step)}
                    className={`px-2.5 py-1 rounded border text-xs font-bold cursor-pointer ${
                      s.step === selectedStep
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {s.step}
                  </button>
                ))}
              </div>
              <section
                data-testid={`td-handbook-step-${activeStepData.step}`}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2"
              >
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {activeStepData.title}
                </h3>
                <ul className="list-disc list-inside space-y-1">
                  {activeStepData.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {activeTab === 'situaties' && (
            <div className="space-y-2.5">
              {copy.situations.map((sit) => (
                <section
                  key={sit.title}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                >
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>{sit.title}</span>
                  </h3>
                  <p>{sit.body}</p>
                </section>
              ))}
            </div>
          )}

          {activeTab === 'naslagwerk' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{copy.printHint}</p>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.printLabel}</span>
                </button>
              </div>
              <section className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                <h3 className="font-bold">{copy.roleTitle}</h3>
                <p>{copy.roleBody}</p>
              </section>
              {copy.steps.map((s) => (
                <section
                  key={s.step}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                >
                  <h3 className="font-bold">{s.title}</h3>
                  <ul className="list-disc list-inside space-y-0.5">
                    {s.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
