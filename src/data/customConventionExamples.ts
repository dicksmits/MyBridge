/**
 * Sessie 380 — Voorbeeld-bibliotheek voor Modulaire Eigen Conventies via JSON (Fase 3).
 *
 * Kant-en-klare, goed gedocumenteerde JSON-sjablonen die stuk voor stuk voldoen aan
 * `validateConventionJson` en direct kunnen worden bekeken, gekopieerd of met één klik
 * (standaard veilig uitgeschakeld) aan de eigen conventielijst kunnen worden toegevoegd.
 */

import type { ConventionDefinition } from '../types/customConventions';
import type { OndersteundeTaal } from '../i18n';
import type { SandboxHandInput, SandboxVulnerability } from '../engine/customConventionSandbox';

export type CustomConventionExampleCategory =
  | 'nt_responses'
  | 'constructive'
  | 'club_agreement';

export interface CustomConventionExampleScenario {
  hand: SandboxHandInput;
  auctionText: string;
  auctionTextByLang?: Readonly<Record<OndersteundeTaal, string>>;
  vulnerability: SandboxVulnerability;
}

export interface LocalizedConventionRuleText {
  name?: string;
  explanation: string;
}

export interface LocalizedConventionDefinitionOverride {
  name: string;
  description: string;
  rules?: readonly LocalizedConventionRuleText[];
}

export interface CustomConventionExample {
  id: string;
  category: CustomConventionExampleCategory;
  title: Readonly<Record<OndersteundeTaal, string>>;
  summary: Readonly<Record<OndersteundeTaal, string>>;
  sampleScenario: CustomConventionExampleScenario;
  definition: ConventionDefinition;
  localizedDefinitions?: Readonly<Partial<Record<OndersteundeTaal, LocalizedConventionDefinitionOverride>>>;
}

export const CUSTOM_CONVENTION_EXAMPLES: readonly CustomConventionExample[] = [
  {
    id: 'example-stayman-1nt',
    category: 'nt_responses',
    title: {
      nl: 'Stayman na 1SA (2♣)',
      en: 'Stayman over 1NT (2♣)',
      fr: 'Stayman sur 1SA (2♣)',
    },
    summary: {
      nl: 'Vraagt met 2♣ naar een 4-kaart hoge kleur (♥ of ♠) na partners 1SA-opening met 8+ HCP.',
      en: 'Asks with 2♣ for a 4-card major (♥ or ♠) after partner’s 1NT opening with 8+ HCP.',
      fr: 'Demande avec 2♣ une majeure 4e (♥ ou ♠) après l’ouverture de 1SA du partenaire avec 8+ pts H.',
    },
    sampleScenario: {
      hand: { S: 'KJ84', H: 'Q95', D: 'A73', C: '842' },
      auctionText: '1SA - Pas',
      vulnerability: 'none',
    },
    definition: {
      id: 'example-stayman-1nt',
      name: 'Stayman na 1SA (2♣)',
      description:
        'Vraagt met 2♣ naar een 4-kaart harten of schoppen na een 1SA-opening (8+ HCP).',
      author: 'MyBridge',
      version: '1.0',
      enabled: false,
      priority: 100,
      rules: [
        {
          id: 'stayman-2c-over-1nt',
          name: 'Stayman 2♣ na 1SA',
          when: {
            auctionSequence: ['1NT', 'Pass'],
            seatRole: 'responder',
            hcpMin: 8,
            suitLength: {
              anyMajor: { min: 4, max: 4 },
            },
          },
          then: {
            bid: '2C',
            alert: true,
            explanation: 'Stayman: vraagt naar een 4-kaart hoge kleur (♥ of ♠), 8+ HCP.',
            forcing: 'one_round',
          },
        },
      ],
    },
  },
  {
    id: 'example-jacoby-transfers-1nt',
    category: 'nt_responses',
    title: {
      nl: 'Jacoby Transfers na 1SA (2♦ / 2♥)',
      en: 'Jacoby Transfers over 1NT (2♦ / 2♥)',
      fr: 'Texas / Transferts Jacoby sur 1SA (2♦ / 2♥)',
    },
    summary: {
      nl: '2♦ belooft 5+ ♥ en vraagt om 2♥; 2♥ belooft 5+ ♠ en vraagt om 2♠ zodat de 1SA-opener leider wordt.',
      en: '2♦ shows 5+ ♥ asking for 2♥; 2♥ shows 5+ ♠ asking for 2♠ so the 1NT opener plays the hand.',
      fr: '2♦ montre 5+ ♥ et demande 2♥ ; 2♥ montre 5+ ♠ et demande 2♠ pour que l’ouvreur de 1SA joue la donne.',
    },
    sampleScenario: {
      hand: { S: 'Q83', H: 'KJ964', D: 'A72', C: '64' },
      auctionText: '1SA - Pas',
      vulnerability: 'none',
    },
    definition: {
      id: 'example-jacoby-transfers-1nt',
      name: 'Jacoby Transfers na 1SA (2♦ / 2♥)',
      description:
        'Transfer naar 2♥ met 5+ harten (via 2♦) of naar 2♠ met 5+ schoppen (via 2♥) na 1SA.',
      author: 'MyBridge',
      version: '1.0',
      enabled: false,
      priority: 105,
      rules: [
        {
          id: 'jacoby-2d-hearts',
          name: 'Jacoby Transfer 2♦ (5+ ♥)',
          when: {
            auctionSequence: ['1NT', 'Pass'],
            seatRole: 'responder',
            suitLength: {
              H: { min: 5 },
            },
          },
          then: {
            bid: '2D',
            alert: true,
            explanation: 'Jacoby Transfer: belooft 5+ ♥, verzoekt opener 2♥ te bieden.',
            forcing: 'one_round',
          },
        },
        {
          id: 'jacoby-2h-spades',
          name: 'Jacoby Transfer 2♥ (5+ ♠)',
          when: {
            auctionSequence: ['1NT', 'Pass'],
            seatRole: 'responder',
            suitLength: {
              S: { min: 5 },
            },
          },
          then: {
            bid: '2H',
            alert: true,
            explanation: 'Jacoby Transfer: belooft 5+ ♠, verzoekt opener 2♠ te bieden.',
            forcing: 'one_round',
          },
        },
      ],
    },
  },
  {
    id: 'example-fourth-suit-forcing',
    category: 'constructive',
    title: {
      nl: 'Vierde Kleur Forcing (2♦ / 2♣)',
      en: 'Fourth Suit Forcing (2♦ / 2♣)',
      fr: 'Quatrième Couleur Forcing (2♦ / 2♣)',
    },
    summary: {
      nl: 'Kunstmatig mancheforcing bod in de vierde kleur na 1♣–1♥–1♠ (2♦) of 1♦–1♥–1♠ (2♣) met 11+ HCP.',
      en: 'Artificial game-forcing call in the fourth suit after 1♣–1♥–1♠ (2♦) or 1♦–1♥–1♠ (2♣) with 11+ HCP.',
      fr: 'Enchère artificielle forcing de manche dans la 4e couleur après 1♣–1♥–1♠ (2♦) ou 1♦–1♥–1♠ (2♣) avec 11+ pts H.',
    },
    sampleScenario: {
      hand: { S: 'Q5', H: 'AK84', D: 'K73', C: 'J952' },
      auctionText: '1♣ - Pas - 1♥ - Pas - 1♠ - Pas',
      vulnerability: 'none',
    },
    definition: {
      id: 'example-fourth-suit-forcing',
      name: 'Vierde Kleur Forcing (2♦ / 2♣)',
      description:
        'Kunstmatig mancheforcing bod in de ongeboden vierde kleur met 11+ HCP om verder te verkennen.',
      author: 'MyBridge',
      version: '1.0',
      enabled: false,
      priority: 110,
      rules: [
        {
          id: 'fsf-2d-after-1c-1h-1s',
          name: '4e kleur 2♦ na 1♣–1♥–1♠',
          when: {
            auctionSequence: ['1C', 'Pass', '1H', 'Pass', '1S', 'Pass'],
            seatRole: 'responder',
            hcpMin: 11,
            suitLength: {
              D: { max: 4 },
            },
          },
          then: {
            bid: '2D',
            alert: true,
            explanation:
              'Vierde Kleur Forcing (mancheforcing): kunstmatig, vraagt naar stop in ♦ of 3-kaart ♥.',
            forcing: 'game',
          },
        },
        {
          id: 'fsf-2c-after-1d-1h-1s',
          name: '4e kleur 2♣ na 1♦–1♥–1♠',
          when: {
            auctionSequence: ['1D', 'Pass', '1H', 'Pass', '1S', 'Pass'],
            seatRole: 'responder',
            hcpMin: 11,
            suitLength: {
              C: { max: 4 },
            },
          },
          then: {
            bid: '2C',
            alert: true,
            explanation:
              'Vierde Kleur Forcing (mancheforcing): kunstmatig, vraagt naar stop in ♣ of 3-kaart ♥.',
            forcing: 'game',
          },
        },
      ],
    },
  },
  {
    id: 'example-inverted-minor-1c',
    category: 'club_agreement',
    title: {
      nl: 'Clubafspraak: Inverted Minor na 1♣ (2♣ / 3♣)',
      en: 'Club Agreement: Inverted Minor over 1♣ (2♣ / 3♣)',
      fr: 'Accord de club : Mineure inversée sur 1♣ (2♣ / 3♣)',
    },
    summary: {
      nl: 'Eenvoudige clubafspraak: 2♣ op 1♣ is sterk (10+ HCP, 5+ ♣, geen 4-kaart hoog), 3♣ is zwak/preëmptief (5–9 HCP).',
      en: 'Simple club agreement: 2♣ over 1♣ is strong (10+ HCP, 5+ ♣, no 4-card major); 3♣ is weak/preemptive (5–9 HCP).',
      fr: 'Accord de club simple : 2♣ sur 1♣ est fort (10+ pts H, 5+ ♣, sans majeure 4e) ; 3♣ est faible/barrage (5–9 pts H).',
    },
    sampleScenario: {
      hand: { S: 'K84', H: 'Q72', D: '65', C: 'AQJ84' },
      auctionText: '1♣ - Pas',
      vulnerability: 'none',
    },
    definition: {
      id: 'example-inverted-minor-1c',
      name: 'Inverted Minor na 1♣ (2♣ sterk / 3♣ zwak)',
      description:
        'Omgekeerde klaverensteun na 1♣: 2♣ belooft 10+ HCP en 5+ ♣ (forcing), 3♣ is preëmptief met 5–9 HCP.',
      author: 'MyBridge Club',
      version: '1.0',
      enabled: false,
      priority: 95,
      rules: [
        {
          id: 'inverted-minor-2c-strong',
          name: 'Sterke 2♣-steun na 1♣',
          when: {
            auctionSequence: ['1C', 'Pass'],
            seatRole: 'responder',
            hcpMin: 10,
            suitLength: {
              C: { min: 5 },
              anyMajor: { max: 3 },
            },
          },
          then: {
            bid: '2C',
            alert: true,
            explanation: 'Inverted Minor: 10+ HCP, 5+ ♣, geen 4-kaart hoog, 1 ronde forcing.',
            forcing: 'one_round',
          },
        },
        {
          id: 'inverted-minor-3c-weak',
          name: 'Zwakke 3♣-steun na 1♣',
          when: {
            auctionSequence: ['1C', 'Pass'],
            seatRole: 'responder',
            hcpMin: 5,
            hcpMax: 9,
            suitLength: {
              C: { min: 5 },
              anyMajor: { max: 3 },
            },
          },
          then: {
            bid: '3C',
            alert: true,
            explanation: 'Inverted Minor: zwakke/preëmptieve steun (5–9 HCP, 5+ ♣, geen 4-kaart hoog).',
            forcing: 'none',
          },
        },
      ],
    },
  },
  {
    id: 'example-control-responses-2c',
    category: 'constructive',
    title: {
      nl: 'Control-antwoorden na sterke 2♣ (Aas = 2, Heer = 1)',
      en: 'Control-showing responses to strong 2♣ (Ace = 2, King = 1)',
      fr: 'Réponses aux contrôles après 2♣ fort (As = 2, Roi = 1)',
    },
    summary: {
      nl: 'Na een ongestoorde sterke 2♣-opening toont de antwoorder controlepunten (Aas = 2, Heer = 1): 2♦ = 0, 2♥ = 1, 2♠ = 2, 2SA = 3, 3♣ = 4, 3♦ = 5, 3♥ = 6+.',
      en: 'After an undisturbed strong 2♣ opening, responder shows control points (Ace = 2, King = 1): 2♦ = 0, 2♥ = 1, 2♠ = 2, 2NT = 3, 3♣ = 4, 3♦ = 5, 3♥ = 6+.',
      fr: 'Après une ouverture forte de 2♣ sans intervention, le répondant indique ses points de contrôle (As = 2, Roi = 1) : 2♦ = 0, 2♥ = 1, 2♠ = 2, 2SA = 3, 3♣ = 4, 3♦ = 5, 3♥ = 6+.',
    },
    sampleScenario: {
      hand: { S: 'A95', H: 'K84', D: '8732', C: '964' },
      auctionText: '2♣ - Pas',
      auctionTextByLang: {
        nl: '2♣ - Pas',
        en: '2♣ - Pass',
        fr: '2♣ - Passe',
      },
      vulnerability: 'none',
    },
    definition: {
      id: 'example-control-responses-2c',
      name: 'Control-antwoorden na sterke 2♣ (Aas = 2, Heer = 1)',
      description:
        'Italian Controls na ongestoorde sterke 2♣: toont exact aantal controlepunten (Aas = 2, Heer = 1) via 2♦ (0) t/m 3♥ (6+).',
      author: 'MyBridge',
      version: '1.0',
      enabled: false,
      priority: 115,
      rules: [
        {
          id: 'controls-2d-0',
          name: '2♦ = 0 controls',
          when: {
            auctionSequence: ['2C', 'Pass'],
            seatRole: 'responder',
            controlsMin: 0,
            controlsMax: 0,
          },
          then: {
            bid: '2D',
            alert: true,
            explanation: 'Control-antwoord: 0 controlepunten (geen Azen, geen Heren).',
            forcing: 'one_round',
          },
        },
        {
          id: 'controls-2h-1',
          name: '2♥ = 1 control',
          when: {
            auctionSequence: ['2C', 'Pass'],
            seatRole: 'responder',
            controlsMin: 1,
            controlsMax: 1,
          },
          then: {
            bid: '2H',
            alert: true,
            explanation: 'Control-antwoord: 1 controlepunt (precies 1 Heer).',
            forcing: 'one_round',
          },
        },
        {
          id: 'controls-2s-2',
          name: '2♠ = 2 controls',
          when: {
            auctionSequence: ['2C', 'Pass'],
            seatRole: 'responder',
            controlsMin: 2,
            controlsMax: 2,
          },
          then: {
            bid: '2S',
            alert: true,
            explanation: 'Control-antwoord: 2 controlepunten (1 Aas of 2 Heren).',
            forcing: 'game',
          },
        },
        {
          id: 'controls-2nt-3',
          name: '2SA = 3 controls',
          when: {
            auctionSequence: ['2C', 'Pass'],
            seatRole: 'responder',
            controlsMin: 3,
            controlsMax: 3,
          },
          then: {
            bid: '2NT',
            alert: true,
            explanation: 'Control-antwoord: 3 controlepunten (1 Aas + 1 Heer, of 3 Heren).',
            forcing: 'game',
          },
        },
        {
          id: 'controls-3c-4',
          name: '3♣ = 4 controls',
          when: {
            auctionSequence: ['2C', 'Pass'],
            seatRole: 'responder',
            controlsMin: 4,
            controlsMax: 4,
          },
          then: {
            bid: '3C',
            alert: true,
            explanation: 'Control-antwoord: 4 controlepunten (2 Azen, 1 Aas + 2 Heren, of 4 Heren).',
            forcing: 'game',
          },
        },
        {
          id: 'controls-3d-5',
          name: '3♦ = 5 controls',
          when: {
            auctionSequence: ['2C', 'Pass'],
            seatRole: 'responder',
            controlsMin: 5,
            controlsMax: 5,
          },
          then: {
            bid: '3D',
            alert: true,
            explanation: 'Control-antwoord: 5 controlepunten.',
            forcing: 'game',
          },
        },
        {
          id: 'controls-3h-6plus',
          name: '3♥ = 6+ controls',
          when: {
            auctionSequence: ['2C', 'Pass'],
            seatRole: 'responder',
            controlsMin: 6,
          },
          then: {
            bid: '3H',
            alert: true,
            explanation: 'Control-antwoord: 6 of meer controlepunten.',
            forcing: 'game',
          },
        },
      ],
    },
    localizedDefinitions: {
      en: {
        name: 'Control-showing responses to strong 2♣ (Ace = 2, King = 1)',
        description:
          'Italian Controls over an undisturbed strong 2♣ opening: shows exact control count (Ace = 2, King = 1) from 2♦ (0) up to 3♥ (6+).',
        rules: [
          {
            name: '2♦ = 0 controls',
            explanation: 'Control response: 0 controls (no Aces, no Kings).',
          },
          {
            name: '2♥ = 1 control',
            explanation: 'Control response: 1 control (exactly 1 King).',
          },
          {
            name: '2♠ = 2 controls',
            explanation: 'Control response: 2 controls (1 Ace or 2 Kings).',
          },
          {
            name: '2NT = 3 controls',
            explanation: 'Control response: 3 controls (1 Ace + 1 King, or 3 Kings).',
          },
          {
            name: '3♣ = 4 controls',
            explanation: 'Control response: 4 controls (2 Aces, 1 Ace + 2 Kings, or 4 Kings).',
          },
          {
            name: '3♦ = 5 controls',
            explanation: 'Control response: 5 controls.',
          },
          {
            name: '3♥ = 6+ controls',
            explanation: 'Control response: 6 or more controls.',
          },
        ],
      },
      fr: {
        name: 'Réponses aux contrôles après 2♣ fort (As = 2, Roi = 1)',
        description:
          'Contrôles italiens sur ouverture forte de 2♣ sans intervention : indique le nombre de points de contrôle (As = 2, Roi = 1) de 2♦ (0) à 3♥ (6+).',
        rules: [
          {
            name: '2♦ = 0 contrôle',
            explanation: 'Réponse aux contrôles : 0 point de contrôle (aucun As, aucun Roi).',
          },
          {
            name: '2♥ = 1 contrôle',
            explanation: 'Réponse aux contrôles : 1 point de contrôle (exactement 1 Roi).',
          },
          {
            name: '2♠ = 2 contrôles',
            explanation: 'Réponse aux contrôles : 2 points de contrôle (1 As ou 2 Rois).',
          },
          {
            name: '2SA = 3 contrôles',
            explanation: 'Réponse aux contrôles : 3 points de contrôle (1 As + 1 Roi, ou 3 Rois).',
          },
          {
            name: '3♣ = 4 contrôles',
            explanation: 'Réponse aux contrôles : 4 points de contrôle (2 As, 1 As + 2 Rois, ou 4 Rois).',
          },
          {
            name: '3♦ = 5 contrôles',
            explanation: 'Réponse aux contrôles : 5 points de contrôle.',
          },
          {
            name: '3♥ = 6+ contrôles',
            explanation: 'Réponse aux contrôles : 6 points de contrôle ou plus.',
          },
        ],
      },
    },
  },
];

/**
 * Retourneert de voorbeelddefinitie gelokaliseerd voor de actieve UI-taal (`nl`, `en` of `fr`),
 * met behoud van geldige `ConventionDefinition`-structuur.
 */
export function resolveVoorbeeldDefinitieVoorTaal(
  voorbeeld: CustomConventionExample,
  taal: OndersteundeTaal = 'nl'
): ConventionDefinition {
  const kloon = JSON.parse(JSON.stringify(voorbeeld.definition)) as ConventionDefinition;
  const vertaald = voorbeeld.localizedDefinitions?.[taal];
  if (!vertaald) return kloon;

  return {
    ...kloon,
    name: vertaald.name,
    description: vertaald.description,
    rules: kloon.rules.map((rule, idx) => {
      const ruleText = vertaald.rules?.[idx];
      if (!ruleText) return rule;
      return {
        ...rule,
        ...(ruleText.name ? { name: ruleText.name } : {}),
        then: {
          ...rule.then,
          explanation: ruleText.explanation,
        },
      };
    }),
  };
}

/**
 * Geeft het bijbehorende sandbox-testscenario terug met gelokaliseerd biedverloop voor de gekozen taal.
 */
export function getSandboxScenarioVoorTaal(
  voorbeeld: CustomConventionExample,
  taal: OndersteundeTaal = 'nl'
): CustomConventionExampleScenario {
  return {
    hand: { ...voorbeeld.sampleScenario.hand },
    auctionText: voorbeeld.sampleScenario.auctionTextByLang?.[taal] ?? voorbeeld.sampleScenario.auctionText,
    vulnerability: voorbeeld.sampleScenario.vulnerability,
  };
}

/**
 * Maakt een onafhankelijke kopie van een voorbeeld-definitie klaar om toe te voegen aan de eigen lijst.
 * Standaard `enabled: false` zodat het nieuwe sjabloon de live biedengine pas beïnvloedt na bewust inschakelen.
 */
export function maakKopieVoorToevoegen(
  voorbeeld: CustomConventionExample,
  enabled = false,
  taal: OndersteundeTaal = 'nl'
): ConventionDefinition {
  const kloon = resolveVoorbeeldDefinitieVoorTaal(voorbeeld, taal);
  return {
    ...kloon,
    enabled,
  };
}
