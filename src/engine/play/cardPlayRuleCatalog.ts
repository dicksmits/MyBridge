/**
 * CardPlayRuleCatalog — Centrale registratie van afspel-, tegenspel-, uitkomst-
 * en signaleerregels binnen de MyBridge afspelmotor conform CARDPLAY_TRACING_ARCHITECTURE.
 */

import type { PlayRuleCategory } from '../../types/cardPlayTracing';

export type CardPlayRuleStatus = 'implemented' | 'planned';

export interface CardPlayRuleCatalogItem {
  id: string;
  name: string;
  category: PlayRuleCategory;
  categoryLabel: string;
  status: CardPlayRuleStatus;
  description: string;
  source: string;
  implementedSession?: number;
}

export const CARD_PLAY_RULE_CATALOG: readonly CardPlayRuleCatalogItem[] = [
  // =========================================================================
  // 1. OPENING_LEAD — Uitkomsten
  // =========================================================================
  {
    id: 'LEAD_TOP_OF_SEQUENCE',
    name: 'Uitkomst: Hoogste van een serie (HHx / HVB / VB10)',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Start met de hoogste kaart uit een aaneengesloten serie van drie of meer honneurs (bijv. H-V-B, V-B-10, B-10-9) of een gebroken serie (bijv. H-V-10).',
    source: 'NBB Afspel & Uitkomstregels',
    implementedSession: 111,
  },
  {
    id: 'LEAD_FOURTH_FROM_LONGEST',
    name: 'Uitkomst: 4e van boven van de langste (en sterkste) kleur',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Start tegen een SA-contract (of kleurcontract zonder serie) met de 4e kaart van boven uit de langste en sterkste kleur om lengte vrij te spelen en partner het aantal aan te geven.',
    source: 'NBB Afspel & Uitkomstregels',
    implementedSession: 111,
  },
  {
    id: 'LEAD_ACE_FROM_AK',
    name: 'Uitkomst: Aas van Aas-Heer (of directe winstkaart)',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Kom uit met het Aas uit Aas-Heer tegen een troefcontract of incasseer een zekere directe winstkaart om controle over de slag te houden.',
    source: 'NBB Afspel & Uitkomstregels',
    implementedSession: 111,
  },
  {
    id: 'LEAD_PARTNERS_SUIT',
    name: 'Uitkomst: Partners geboden kleur starten',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Kom uit in de kleur die partner tijdens het bieden heeft aangegeven (hoog van twee kleintjes of kleinste van drie met plaatje).',
    source: 'NBB Afspel & Uitkomstregels',
    implementedSession: 111,
  },
  {
    id: 'LEAD_SINGLETON',
    name: 'Uitkomst: Singleton tegen troefcontract',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Start met een singleton in een nevenkleur tegen een troefcontract om later in de hand een slag te kunnen introeven.',
    source: 'NBB Afspel & Uitkomstregels',
    implementedSession: 111,
  },
  {
    id: 'LEAD_TOP_OF_DOUBLETON',
    name: 'Uitkomst: Hoogste van een doubleton',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Speel de hoogste kaart van een doubleton (hoog-laag) tegen een troefcontract om kortheid aan te geven.',
    source: 'NBB Afspel & Uitkomstregels',
    implementedSession: 111,
  },
  {
    id: 'LEAD_TRUMP',
    name: 'Uitkomst: Troefuitkomst',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Kom troef uit wanneer het biedverloop of de handstructuur vraagt om het beperken van introevers van de leider.',
    source: 'NBB Afspel & Uitkomstregels',
    implementedSession: 111,
  },
  {
    id: 'LEAD_KING_FROM_AK',
    name: 'Uitkomst: Heer van Aas-Heer',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Kom uit met de Heer uit Aas-Heer volgens systeemafspraak (altijd Heer bij Acol, of uitsluitend uit exact 2-kaart A-H sec).',
    source: 'NBB / Bridge TV / Acol Systeemkaart',
    implementedSession: 163,
  },
  {
    id: 'LEAD_135',
    name: 'Uitkomst: 1e / 3e / 5e van boven',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Kom tegen een troefcontract uit met de 3e kaart van 3/4-kaart en de 5e kaart van 5+ kaart volgens het 1e/3e/5e-uitkomstsysteem.',
    source: 'NBB / Bridge TV Uitkomstafspraken',
    implementedSession: 163,
  },
  {
    id: 'LEAD_INTERNAL_SEQUENCE',
    name: 'Uitkomst: Hoogste van interne serie (HB10 / V109 / AB10)',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Start met het hoogste plaatje van een interne serie (Boer uit H-B-10 of A-B-10 tegen SA, 10 uit V-10-9).',
    source: 'NBB / Bridge TV Uitkomstafspraken',
    implementedSession: 163,
  },
  {
    id: 'LEAD_SMALL_FROM_HONOR',
    name: 'Uitkomst: Kleintje van plaatje',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Speel de laagste kaart uit een kleur met een niet-aaneengesloten plaatje om partner in te laten komen en de honneur te beschermen.',
    source: 'NBB Biedermeijer Blauw / Kleintje Plaatje',
    implementedSession: 163,
  },
  {
    id: 'LEAD_SECOND_FROM_BAD_SUIT',
    name: 'Uitkomst: 2e van boven uit slechte kleur',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Speel tegen SA of troef de 2e kaart van boven uit een kleur zonder honneurs om aan te geven dat er geen plaatje in de kleur zit.',
    source: 'NBB / Bridge TV Kleintje Plaatje & 2e van Slecht',
    implementedSession: 163,
  },
  {
    id: 'LEAD_MUD',
    name: 'Uitkomst: MUD (Middle-Up-Down) van kleintjes',
    category: 'OPENING_LEAD',
    categoryLabel: 'Uitkomsten',
    status: 'implemented',
    description:
      'Speel bij een slechte kleur zonder honneurs tegen SA de middelste / 2e kaart (MUD) om het bezit van kleintjes aan te geven.',
    source: 'Acol / Internationaal SA-uitkomstsysteem',
    implementedSession: 163,
  },

  // =========================================================================
  // 2. DEFENSIVE_PLAY — Bijspelen & Signaleerconventies
  // =========================================================================
  {
    id: 'DEF_SECOND_HAND_LOW',
    name: 'Tegenspel: Tweede man laag',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel in 2e hand zo laag mogelijk op een kleine voorgespeelde kaart om hoge honneurs voor latere slagen te sparen.',
    source: 'NBB Tegenspel / Sessie 40',
    implementedSession: 40,
  },
  {
    id: 'DEF_COVER_HONOR_WITH_HONOR',
    name: 'Tegenspel: Honneur dekken met honneur',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Dek een voorgespeelde honneur (H, V, B) in 2e hand met de goedkoopste hogere honneur om kaarten bij partner te promoveren.',
    source: 'NBB Tegenspel',
    implementedSession: 111,
  },
  {
    id: 'DEF_THIRD_HAND_HIGH',
    name: 'Tegenspel: Derde man hoog ("Derde man doet wat hij kan")',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel in 3e hand de hoogste kaart wanneer partner een lage kaart voorspeelt en de slag nog betwist wordt.',
    source: 'NBB Tegenspel / Sessie 40',
    implementedSession: 40,
  },
  {
    id: 'DEF_THIRD_HAND_LOWEST_OF_EQUALS',
    name: 'Tegenspel: Derde man laagste van gelijke plaatjes',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel in 3e hand de laagste van aaneengesloten gelijke honneurs (bijv. Vrouw uit H-V of Boer uit V-B) zodat partner het bezit van de hogere honneur kan afleiden.',
    source: 'NBB Tegenspel',
    implementedSession: 111,
  },
  {
    id: 'DEF_THIRD_HAND_ECONOMICAL',
    name: 'Tegenspel: Derde man zuinig onder veilige winnaar of Aas',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Verspil geen hoge honneurs wanneer partner al zeker wint (bijv. Aas, of Heer terwijl 3e hand Aas bezit) of als 2e hand een onverslaanbare kaart speelde.',
    source: 'Sessie 64 Afspel-AI',
    implementedSession: 64,
  },
  {
    id: 'DEF_FOURTH_HAND_CHEAPEST_WIN',
    name: 'Tegenspel: Vierde man wint slag zo goedkoop mogelijk',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Win de slag in 4e hand met de laagste kaart die de huidige slagwinnaar nog net verslaat.',
    source: 'Sessie 40 Afspel-AI',
    implementedSession: 40,
  },
  {
    id: 'DEF_FOURTH_HAND_DUCK',
    name: 'Tegenspel: Vierde man duikt met laagste kaart',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel de laagste kaart in de voorgespeelde kleur wanneer de slag in 4e hand niet meer gewonnen kan worden.',
    source: 'Sessie 40 Afspel-AI',
    implementedSession: 40,
  },
  {
    id: 'DEF_PARTNER_PROTECTION',
    name: 'Tegenspel: Partner beschermen (winnende slag niet overnemen)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel zuinig bij en neem een reeds door partner gewonnen slag nooit onnodig over.',
    source: 'Sessie 64 Afspel-AI',
    implementedSession: 64,
  },
  {
    id: 'DEF_RUFF_OR_OVERRUFF',
    name: 'Tegenspel: Introeven / overtroeven bij renonce',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Gebruik bij renonce de laagste troef die een ongewonnen slag winnend overneemt of overtroeft.',
    source: 'Sessie 67 Afspel-AI',
    implementedSession: 67,
  },
  {
    id: 'DEF_AVOID_UNDERRUFF_DISCARD',
    name: 'Tegenspel: Vuiltje wegduwen (nooit onderovertroeven)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Gooi bij renonce een waardeloos nevenkleurkaartje weg wanneer troeven niets oplevert of de tegenstander al hoger getroefd heeft.',
    source: 'Sessie 67 Afspel-AI',
    implementedSession: 67,
  },
  {
    id: 'SIG_STD_ATTITUDE_ENCOURAGE',
    name: 'Signaal (Standaard Hoog-Laag): Aan-signaal (hoog = aan)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Standaard Nederlands seinen: leg een hoge kleine kaart bij om partner aan te moedigen in deze kleur door te spelen.',
    source: 'Standaard Nederlands Tegenspel',
    implementedSession: 111,
  },
  {
    id: 'SIG_STD_ATTITUDE_DISCOURAGE',
    name: 'Signaal (Standaard Hoog-Laag): Af-signaal (laag = af)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Standaard Nederlands seinen: leg een zo laag mogelijke kaart bij om voortzetting in deze kleur af te wijzen.',
    source: 'Standaard Nederlands Tegenspel',
    implementedSession: 111,
  },
  {
    id: 'SIG_STD_COUNT_EVEN',
    name: 'Signaal (Standaard Hoog-Laag): Even aantal (hoog-laag)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Distributiesignaal in Standaard Hoog-Laag: begin met een hogere kaart bij een even kleurlengte (2 of 4).',
    source: 'Standaard Nederlands Tegenspel',
    implementedSession: 111,
  },
  {
    id: 'SIG_STD_COUNT_ODD',
    name: 'Signaal (Standaard Hoog-Laag): Oneven aantal (laag-hoog)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Distributiesignaal in Standaard Hoog-Laag: begin met de laagste kaart bij een oneven kleurlengte (1, 3 of 5).',
    source: 'Standaard Nederlands Tegenspel',
    implementedSession: 111,
  },
  {
    id: 'SIG_SCHIEDAMS_ENCOURAGE_LOW',
    name: 'Signaal (Schiedams): Omgekeerd aan-signaal (laag = aan)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Omgekeerd signaleren in Schiedamse stijl bij bekennen: speel een lage kaart bij om voortzetting aan te moedigen.',
    source: 'Schiedams Seinen',
    implementedSession: 111,
  },
  {
    id: 'SIG_SCHIEDAMS_DISCOURAGE_HIGH',
    name: 'Signaal (Schiedams): Omgekeerd af-signaal (hoog = af)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Omgekeerd signaleren in Schiedamse stijl bij bekennen: speel een hoge kleine kaart bij om de kleur af te seinen.',
    source: 'Schiedams Seinen',
    implementedSession: 111,
  },
  {
    id: 'SIG_SCHIEDAMS_SUIT_PREFERENCE',
    name: 'Signaal (Schiedams): Kleurvoorkeur bij renonceren',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Schiedams afwerpsignaal ("zwart vraagt rood, rood vraagt zwart"): 2–5 zwart vraagt ♦, 7–10 zwart vraagt ♥, 2–5 rood vraagt ♣, 7–10 rood vraagt ♠.',
    source: 'CARDPLAY_TRACING_ARCHITECTURE §4.2',
    implementedSession: 111,
  },
  {
    id: 'SIG_SCHIEDAMS_NEUTRAL_6',
    name: 'Signaal (Schiedams): Neutrale 6 bij renonceren',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Schiedams afwerpsignaal zonder specifieke kleurvoorkeur: de kaart 6 is neutraal.',
    source: 'CARDPLAY_TRACING_ARCHITECTURE §4.2',
    implementedSession: 111,
  },
  {
    id: 'SIG_ODD_EVEN_ENCOURAGE',
    name: 'Signaal (Oneven=Aan): Oneven kaart moedigt aan',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel of werp een oneven spotkaart (3, 5, 7, 9) bij om partner aan te moedigen in die kleur.',
    source: 'Oneven=Aan / Italiaans Seinen',
    implementedSession: 163,
  },
  {
    id: 'SIG_ODD_EVEN_DISCOURAGE',
    name: 'Signaal (Oneven=Aan): Even kaart wijst af',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel of werp een even spotkaart (2, 4, 6, 8, 10) bij om de kleur af te seinen.',
    source: 'Oneven=Aan / Italiaans Seinen',
    implementedSession: 163,
  },
  {
    id: 'SIG_REV_COUNT_EVEN',
    name: 'Signaal (Omgekeerd Tellen): Even aantal (laag-hoog)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Omgekeerd tellen (laag = even): speel de laagste kaart bij een even kleurlengte (2 of 4).',
    source: 'Bridge TV / Omgekeerd Tellen',
    implementedSession: 163,
  },
  {
    id: 'SIG_REV_COUNT_ODD',
    name: 'Signaal (Omgekeerd Tellen): Oneven aantal (hoog-laag)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Omgekeerd tellen (laag = even): speel een hoge kleine kaart bij een oneven kleurlengte (3 of 5).',
    source: 'Bridge TV / Omgekeerd Tellen',
    implementedSession: 163,
  },
  {
    id: 'SIG_LAVINTHAL_SUIT_PREFERENCE',
    name: 'Signaal (Lavinthal): Kleurpreferentie bij afwerpen / aftroever',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel een hoge kaart voor de hoogste resterende nevenkleur of een lage kaart voor de laagste resterende nevenkleur (bij aftroever of Lavinthal-afwerp).',
    source: 'Lavinthal / Bridge TV Tegenspel',
    implementedSession: 163,
  },
  {
    id: 'DEF_FOLLOW_PARTNER_SIGNAL',
    name: 'Tegenspel: Partners signaal uit vorige slag volgen',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Lees partners aan-, af- of kleurpreferentiesignaal uit een eerdere slag uit volgens de actieve systeemkaart en speel de gewenste kleur door.',
    source: 'Modulaire Tegenspel-AI (Sessie 163)',
    implementedSession: 163,
  },
  {
    id: 'DEF_LEAD_THROUGH_STRENGTH',
    name: 'Tegenspel: Door dummy’s sterkte heen spelen',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel als tegenspeler links van dummy door een kwetsbare honneur of vork (A-V, H-x, V-x-x) in dummy heen zodat partner erachter kan snijden of incasseren.',
    source: 'NBB Tegenspel / Sessie 168',
    implementedSession: 168,
  },
  {
    id: 'DEF_LEAD_TO_WEAKNESS',
    name: 'Tegenspel: Naar dummy’s zwakte toe spelen',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Kies als tegenspeler rechts van dummy een kleur waarin dummy zwak is (geen honneurs) en vermijd het voorspelen in dummy’s vorken (A-V, H-B).',
    source: 'NBB Tegenspel / Sessie 168',
    implementedSession: 168,
  },
  {
    id: 'DEF_DEFENSIVE_HOLD_UP',
    name: 'Tegenspel: Verdedigend ophouden (Aas vasthouden)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Houd als verdediger het Aas op wanneer dummy een lange nevenkleur zonder zij-entrees heeft, totdat de leider geen verbindingskaart meer heeft.',
    source: 'NBB Tegenspel / Sessie 168',
    implementedSession: 168,
  },
  {
    id: 'SIG_SMITH_ECHO',
    name: 'Signaal (Smith-echo): Attitude op leider’s werkkleur tegen SA',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Geef tegen SA bij het voor het eerst aanspelen van leider’s werkkleur met een hoge spotkaart (7–10) aan dat de uitkomstkleur uit slag 1 aantrekkelijk is, of met een lage spotkaart (2–5) dat een switch gewenst is.',
    source: 'Smith-Echo Conventie / Sessie 168',
    implementedSession: 168,
  },

  // =========================================================================
  // 3. DECLARER_PLAY — Leider & Dummy Technieken
  // =========================================================================
  {
    id: 'DEC_DRAW_TRUMPS',
    name: 'Leider: Troef trekken conform Plan van Aanpak',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Speel troef uit volgens het Plan van Aanpak om de troeven van de tegenpartij te neutraliseren voordat zij nevenkleuren kunnen introeven.',
    source: 'Sessie 66 Plan van Aanpak',
    implementedSession: 66,
  },
  {
    id: 'DEC_CASH_WINNING_HONORS',
    name: 'Leider: Hoge kaarten / directe winstslagen incasseren',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Incasseer directe tophonneurs (Aas of meesterkaarten) om zekere slagen veilig te stellen.',
    source: 'Sessie 40 & 66 Afspel-AI',
    implementedSession: 40,
  },
  {
    id: 'DEC_FINESSE',
    name: 'Leider: Snijden (snit op ontbrekende honneur)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Speel richting een A-V of H-B tenace (of leid een ondersteunende kaart in snitpositie) om een ontbrekende honneur bij de tegenstander te verschalken.',
    source: 'NBB Afspel & Plan van Aanpak',
    implementedSession: 111,
  },
  {
    id: 'DEC_RUFF_IN_SHORT_HAND',
    name: 'Leider: Introeven in de korte hand',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Speel een nevenkleur waarin de korte troefhand (meestal dummy) renonce is, om extra troefslagen te maken vóór het troeftrekken.',
    source: 'NBB Afspel & Plan van Aanpak',
    implementedSession: 111,
  },
  {
    id: 'DEC_DEVELOP_LONG_SUIT',
    name: 'Leider: Lengte vrijspelen in lange nevenkleur',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Speel een lange kleur in hand of dummy aan om lage kaarten tot winnende slagen vrij te spelen.',
    source: 'NBB Afspel & Plan van Aanpak',
    implementedSession: 111,
  },
  {
    id: 'DEC_UNBLOCK_ENTRIES',
    name: 'Leider: Deblokkeren en entreebeheer',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Speel blokkerende hoge kaarten in de korte hand eerst weg om entrees naar een lange vrijgespeelde kleur te bewaren.',
    source: 'CARDPLAY_TRACING_ARCHITECTURE §3 / Sessie 167',
    implementedSession: 167,
  },
  {
    id: 'DEC_HOLD_UP',
    name: 'Leider: Duiken / communicatie verbreken (Hold-up)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Houd het Aas in een aangevallen kleur op in SA (NBB Groen 9) om de verbinding tussen de tegenspelers te verbreken of de gevaarlijke hand buiten slag te houden.',
    source: 'NBB Biedermeijer Groen Lesbrief 9 / Sessie 120',
    implementedSession: 120,
  },
  {
    id: 'DEC_SA_PLAN',
    name: 'Leider: 7-Stappen SA-Speelplan (NBB Groen 9)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Tel vaste slagen, bereken tekort, spoor werkkleur(en) op, ontwikkel de werkkleur voor het incasseren van vaste slagen en beheer entrees.',
    source: 'NBB Biedermeijer Groen Lesbrief 9 / Sessie 120',
    implementedSession: 120,
  },

  // =========================================================================
  // 4. SOLVER_HEURISTIC — Gedwongen zetten & DDS/Monte Carlo
  // =========================================================================
  {
    id: 'SYS_FORCED_SINGLE_CARD',
    name: 'Systeem: Gedwongen enkele kaart (WBF Law 44)',
    category: 'SOLVER_HEURISTIC',
    categoryLabel: 'Solver & Wettelijke Regels',
    status: 'implemented',
    description:
      'Er is slechts één legale kaart beschikbaar (bijv. laatste kaart of verplicht bekennen van een singleton); keuze staat vast zonder verdere heuristiek.',
    source: 'WBF Laws of Duplicate Bridge 2017 — Law 44',
    implementedSession: 40,
  },
  {
    id: 'SOLVER_DDS_OPTIMAL',
    name: 'Solver: Double Dummy Solver / Monte Carlo slagoptimalisatie',
    category: 'SOLVER_HEURISTIC',
    categoryLabel: 'Solver & Wettelijke Regels',
    status: 'implemented',
    description:
      'Analytische kaartkeuze bepaald door een Double Dummy Solver (WASM/DDS) of Monte Carlo slag-evaluatie.',
    source: 'Sessie 40 & 66 DDS Integratie',
    implementedSession: 40,
  },
];

export function getCardPlayRuleCatalog(): readonly CardPlayRuleCatalogItem[] {
  return CARD_PLAY_RULE_CATALOG;
}

export function getCardPlayRuleById(id: string): CardPlayRuleCatalogItem | undefined {
  return CARD_PLAY_RULE_CATALOG.find((item) => item.id === id);
}

export function getImplementedCardPlayRules(): CardPlayRuleCatalogItem[] {
  return CARD_PLAY_RULE_CATALOG.filter((item) => item.status === 'implemented');
}

export function getPlannedCardPlayRules(): CardPlayRuleCatalogItem[] {
  return CARD_PLAY_RULE_CATALOG.filter((item) => item.status === 'planned');
}

export interface CardPlayRuleCatalogStats {
  total: number;
  implemented: number;
  planned: number;
  implementedPercentage: number;
}

export function getCardPlayRuleCatalogStats(): CardPlayRuleCatalogStats {
  const total = CARD_PLAY_RULE_CATALOG.length;
  const implemented = getImplementedCardPlayRules().length;
  const planned = getPlannedCardPlayRules().length;
  const implementedPercentage = total > 0 ? Math.round((implemented / total) * 100) : 0;

  return {
    total,
    implemented,
    planned,
    implementedPercentage,
  };
}
