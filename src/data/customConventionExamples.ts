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
  vulnerability: SandboxVulnerability;
}

export interface CustomConventionExample {
  id: string;
  category: CustomConventionExampleCategory;
  title: Readonly<Record<OndersteundeTaal, string>>;
  summary: Readonly<Record<OndersteundeTaal, string>>;
  sampleScenario: CustomConventionExampleScenario;
  definition: ConventionDefinition;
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
];

/**
 * Maakt een onafhankelijke kopie van een voorbeeld-definitie klaar om toe te voegen aan de eigen lijst.
 * Standaard `enabled: false` zodat het nieuwe sjabloon de live biedengine pas beïnvloedt na bewust inschakelen.
 */
export function maakKopieVoorToevoegen(
  voorbeeld: CustomConventionExample,
  enabled = false
): ConventionDefinition {
  const kloon = JSON.parse(JSON.stringify(voorbeeld.definition)) as ConventionDefinition;
  return {
    ...kloon,
    enabled,
  };
}
