/**
 * CardPlayRuleCatalog — Centrale registratie van afspel-, tegenspel-, uitkomst-
 * en signaleerregels binnen de MyBridge afspelmotor conform CARDPLAY_TRACING_ARCHITECTURE.
 */

import type { PlayRuleCategory } from '../../types/cardPlayTracing';
import type { OndersteundeTaal } from '../../i18n';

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
      'Start met een singleton in een nevenkleur tegen een troefcontract om later in de hand een slag te kunnen introeven, behalve bij 4+ troeven (forcing-plan met langste kleur, Rood 10) of een singleton in een door tegenstanders geboden kleur.',
    source: 'NBB Afspel & Uitkomstregels / Rood 10 / Sessie 357',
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
      'Kom troef uit wanneer het biedverloop of sterke tegenzit in een door tegenstanders geboden bijkleur vraagt om het beperken van introevers van de leider (Rood 10), en incasseer op vervolgslagen direct een meestertroef die het contract down legt.',
    source: 'NBB Afspel & Uitkomstregels / Rood 10 / Sessie 349 & 357',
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
      'Speel in 3e hand de laagste van aaneengesloten gelijke honneurs (bijv. Vrouw uit H-V of Boer uit V-B, inclusief overbrugde gelijkwaardige kaarten via reeds gespeelde en zichtbare dummy-kaarten) zodat partner het bezit van de hogere honneur kan afleiden.',
    source: 'NBB Tegenspel / Sessie 349',
    implementedSession: 111,
  },
  {
    id: 'DEF_THIRD_HAND_ECONOMICAL',
    name: 'Tegenspel: Derde man zuinig onder veilige winnaar of Aas',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Verspil geen hoge honneurs wanneer partner al zeker wint (ook tegenover een zichtbare 4e-hand-dummy zonder hogere kaart of troef), win zo goedkoop mogelijk boven dummy in 4e hand, snijd niet bij bekende 2e-hand-renonce en neem partners laatste troef niet over.',
    source: 'Sessie 64, 347 & 349 Afspel-AI',
    implementedSession: 64,
  },
  {
    id: 'DEF_FOURTH_HAND_CHEAPEST_WIN',
    name: 'Tegenspel: Vierde man wint slag zo goedkoop mogelijk',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Win de slag in 4e hand met de laagste kaart die de huidige slagwinnaar nog net verslaat, leg in 2e hand tegen SA de Vrouw (NBB Rood 04) of pak in 2e hand in een troefcontract direct met de meesterkaart wanneer dat de downslag binnensleept of dummy uitgespeeld is.',
    source: 'Sessie 40, 343 & 349 Afspel-AI',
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
      'Gebruik bij renonce de laagste troef die een ongewonnen slag winnend overneemt of overtroeft, een veilige kaart uit een onverslaanbare topserie bij overtroefgevaar, of troef in 2e hand hoog genoeg vóór een zichtbaar renonce dummy om een hoge dummy-troef te forceren.',
    source: 'Sessie 67, 347 & 349 Afspel-AI',
    implementedSession: 67,
  },
  {
    id: 'DEF_TRUMP_PROMOTION',
    name: 'Tegenspel: Troefpromotie & uppercut',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel een kleur in dubbelrenonce door of troef in 3e hand hoog in (uppercut) met een promoveerbare troefhonneur (V/B/10) om de leider tot overtroeven te dwingen en een extra troefslag voor de verdediging te promoveren (Rood 10).',
    source: 'NBB Biedermeijer Rood 10 / Sessie 357',
    implementedSession: 357,
  },
  {
    id: 'DEF_AVOID_UNDERRUFF_DISCARD',
    name: 'Tegenspel: Vuiltje wegduwen (nooit onderovertroeven)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Gooi bij renonce een veilige verliezer weg (met behoud van vrije winnaars, entrees, introef-aanvoer en eventuele creatie van een singleton-renonce in troefcontracten) wanneer troeven niets oplevert.',
    source: 'Sessie 67 & 347 Afspel-AI',
    implementedSession: 67,
  },
  {
    id: 'SIG_STD_ATTITUDE_ENCOURAGE',
    name: 'Signaal (Standaard Hoog-Laag): Aan-signaal (hoog = aan)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Standaard Nederlands seinen: leg een hoge kleine kaart bij om partner aan te moedigen in deze kleur door te spelen (ook in 3e hand onder het Aas na een vermoedelijke dubbeltonstart voor een introever zonder eigen entree, NBB Rood 04).',
    source: 'Standaard Nederlands Tegenspel & NBB Rood 04 / Sessie 343',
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
      'Speel een hoge kaart voor de hoogste resterende nevenkleur of een lage kaart voor de laagste resterende nevenkleur (bij aftroever of Lavinthal-afwerp) en volg partners kleurpreferentie direct na het winnen van de aftroever (Rood 10).',
    source: 'Lavinthal / Bridge TV Tegenspel & Rood 10 / Sessie 163 & 357',
    implementedSession: 163,
  },
  {
    id: 'DEF_FOLLOW_PARTNER_SIGNAL',
    name: 'Tegenspel: Partners signaal uit vorige slag volgen',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Lees partners aan-, af-, kleurpreferentie- (inclusief Lavinthal na aftroever) of bewezen hoog-laag doubletonsignaal uit eerdere slagen uit om partners kleur of aftroever aan te spelen (met deblokkade van een tophonneur waar nodig), mits dummy niet zichtbaar renonce is met troeven terwijl een veilige uitweg bestaat.',
    source: 'Modulaire Tegenspel-AI (Sessie 163, 347, 349 & 357)',
    implementedSession: 163,
  },
  {
    id: 'DEF_LEAD_THROUGH_STRENGTH',
    name: 'Tegenspel: Door dummy’s sterkte heen spelen',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Speel als tegenspeler links van dummy door een kwetsbare honneur of vork (A-V, H-x, V-x-x) in dummy heen zodat partner erachter kan snijden of incasseren, maar vermijd kleuren met bekend introefgevaar of een zichtbare dummy-meesterkleur.',
    source: 'NBB Tegenspel / Sessie 168 & 349',
    implementedSession: 168,
  },
  {
    id: 'DEF_LEAD_TO_WEAKNESS',
    name: 'Tegenspel: Naar dummy’s zwakte toe spelen',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Kies als tegenspeler rechts van dummy een kleur waarin dummy zwak is (ook actief tegen SA bij ongemoeide dummy-dreiging, Rood 09), onderspeel geen Aas tegen troef richting een dummy-singleton en vermijd dummy’s vorken (A-V, H-B), introefrisico’s of een zichtbare dummy-meesterkleur.',
    source: 'NBB Tegenspel & Rood 09 / Sessie 168, 349 & 357',
    implementedSession: 168,
  },
  {
    id: 'DEF_DEFENSIVE_HOLD_UP',
    name: 'Tegenspel: Verdedigend ophouden (Aas vasthouden)',
    category: 'DEFENSIVE_PLAY',
    categoryLabel: 'Tegenspel & Signalen',
    status: 'implemented',
    description:
      'Houd als verdediger het Aas op wanneer dummy een lange nevenkleur zonder zij-entrees heeft, of in de 2e ronde van een eigen lange kleur tegen SA zonder zij-entree om de verbinding met partner intact te houden (NBB Rood 04).',
    source: 'NBB Tegenspel & NBB Rood 04 / Sessie 168 & 343',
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
      'Speel troef uit volgens het Plan van Aanpak om de troeven van de tegenpartij te neutraliseren, met behoud van benodigde troef-entrees, dummy-introeven en oversteek naar dummy voor een gemarkeerde troefsnit na bekende LHO-renonce (NBB Rood 04).',
    source: 'Sessie 66 Plan van Aanpak & NBB Rood 04 / Sessie 342 & 350',
    implementedSession: 66,
  },
  {
    id: 'DEC_CASH_WINNING_HONORS',
    name: 'Leider: Hoge kaarten / directe winstslagen incasseren',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Incasseer directe tophonneurs (Aas of meesterkaarten) om zekere slagen veilig te stellen, inclusief geïsoleerde zijwinnaars vóór een definitieve troefoversteek, 2e-hand aaneengesloten honneurs (H-V-B / H-V-10 / V-B-10) tegenover lage overkant, 2e-hand A-x tegenover lage kaarten in een aangevallen kleur van een troefcontract/slem, of in 2e hand tegenover een lage singleton zonder een eigen A-V vork op te breken.',
    source: 'Sessie 40, 66, 348, 350 & 356 Afspel-AI',
    implementedSession: 40,
  },
  {
    id: 'DEC_FINESSE',
    name: 'Leider: Snijden (snit op ontbrekende honneur)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Speel richting een A-V, H-B of twee-richtingen Vrouw-vork (A-B-x vs H-10-x) om een ontbrekende honneur te verschalken; richt de snit weg van de (verspringende) gevaarlijke hand (Blauw 07), benut exacte 40-HCP-telling, open plaatsen na preempts en passieve uitkomsten uit het bieden/start (Rood 09), en neem in 3e hand partners honneur over met A-H zodra de enige ontbrekende honneur sec is.',
    source: 'NBB Afspel (Blauw 07 & Rood 09) / Sessie 111, 348, 350 & 356',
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
      'Speel blokkerende hoge kaarten in de korte hand tijdig weg (ook onder partner in 3e/4e hand), neem partner over of steek na het troeftrekken via een troefoversteek (introever) over naar vrijgespeelde meesterkaarten aan de overkant.',
    source: 'CARDPLAY_TRACING_ARCHITECTURE §3 & NBB Rood 04 / Sessie 167, 342 & 356',
    implementedSession: 167,
  },
  {
    id: 'DEC_HOLD_UP',
    name: 'Leider: Duiken / communicatie verbreken (Hold-up)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Houd het Aas of de vrijgekomen meesterstopper op in SA en relevante kleurcontracten (NBB Groen 9 & Rood 04, Regel van Zeven & slotprobleem met dummy-troever) om verbindingen met de gevaarlijke hand te verbreken, mits geen gevaarlijke switch dreigt.',
    source: 'NBB Biedermeijer Groen 9 & Rood 04 / Sessie 120, 341 & 342',
    implementedSession: 120,
  },
  {
    id: 'DEC_SA_PLAN',
    name: 'Leider: 7-Stappen SA-Speelplan (NBB Groen 9)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Tel vaste slagen, bereken tekort, spoor werkkleur(en) en zekere lengteslagen op, ontwikkel de werkkleur naar de veilige hand zonder de laatste stopper in een aangevallen kleur in eigen hand of overkant op te blazen, en beheer entrees (Blauw 07 & Groen 9).',
    source: 'NBB Biedermeijer Groen 9 & Blauw 07 / Sessie 120, 350 & 356',
    implementedSession: 120,
  },
  {
    id: 'DEC_ELIMINATION_ENDPLAY',
    name: 'Leider: Eliminatie en ingooi (strippen & placen)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Elimineer eerst veilige zijkleuren en bewaar de exit-kaart en entree om een tegenspeler in te gooien, zodat deze een kwetsbare vork (zoals A-V of H-x) moet aanspelen of in een dubbele renonce moet kaarten (NBB Rood 05 & Visuele Flitsen Flits 4).',
    source: 'NBB Rood 05 & Visuele Flitsen Flits 4 / Sessie 344',
    implementedSession: 344,
  },
  {
    id: 'DEC_CROSS_RUFF',
    name: 'Leider: Cross-ruff (wederzijds introeven na zijwinnaars)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Incasseer bij een wederzijds introefplan eerst veilige zijkleurwinnaars en maak daarna troeven apart in beide handen zonder voortijdig troef te trekken (Visuele Flitsen Flits 3).',
    source: 'Visuele Flitsen Flits 3 / Sessie 345',
    implementedSession: 345,
  },
  {
    id: 'DEC_DUMMY_REVERSAL',
    name: 'Leider: Dummy reversal (omgekeerde dummy)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Troef in de lange troefhand in op een korte nevenkleur terwijl de hoge troeven van de dummy bewaard blijven om daarna de vijandelijke troeven te trekken (Visuele Flitsen Flits 5).',
    source: 'Visuele Flitsen Flits 5 / Sessie 345',
    implementedSession: 345,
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
  {
    id: 'TAC_BIJSPEL_HONNEUR_REDDEN',
    name: 'Tactiek: Kaart bijspelen — honneurs redden',
    category: 'SOLVER_HEURISTIC',
    categoryLabel: 'Solver & Wettelijke Regels',
    status: 'implemented',
    description:
      'Tie-breaker bij gelijke slagverwachting: bescherm kwetsbare honneurs (zoals H-x of V-x-x) door een veilig vuiltje uit een dode kleur af te werpen in plaats van de honneur te ontbloten.',
    source: 'Tactische leertekst Kaart bijspelen / Sessie 371',
    implementedSession: 371,
  },
  {
    id: 'TAC_BIJSPEL_TEMPO_ENTREE',
    name: 'Tactiek: Kaart bijspelen — tempo & entrees bewaken',
    category: 'SOLVER_HEURISTIC',
    categoryLabel: 'Solver & Wettelijke Regels',
    status: 'implemented',
    description:
      'Tie-breaker bij gelijke slagverwachting: behoud kritieke entrees en communicatie naar dummy of partner en vermijd onnodig spelen onder kwetsbare vorken.',
    source: 'Tactische leertekst Kaart bijspelen / Sessie 371',
    implementedSession: 371,
  },
  {
    id: 'TAC_BIJSPEL_DOWN_SCENARIO',
    name: 'Tactiek: Kaart bijspelen — spelen op het down-scenario',
    category: 'SOLVER_HEURISTIC',
    categoryLabel: 'Solver & Wettelijke Regels',
    status: 'implemented',
    description:
      'Tie-breaker voor verdedigers bij gelijke slagverwachting: incasseer direct de beslissende meesterkaart wanneer nog één slag genoeg is voor down, of bewaar aanvalsentrees bij een groter tekort.',
    source: 'Tactische leertekst Kaart bijspelen / Sessie 371',
    implementedSession: 371,
  },
  {
    id: 'TAC_UITTELLEN_VERDELING',
    name: 'Tactiek: Uittellen van verdeling & open plaatsen',
    category: 'SOLVER_HEURISTIC',
    categoryLabel: 'Solver & Wettelijke Regels',
    status: 'implemented',
    description:
      'Sluitende 13-kaarts verdelingsdeductie uit bieden, uitkomst (Regel van 11), gespeelde slagen en renonces om snitkeuzes en renonce-risico bij gelijke slagverwachting te verfijnen.',
    source: 'Tactische leertekst Uittellen van verdeling / Sessie 371',
    implementedSession: 371,
  },
  {
    id: 'TAC_FALSE_CARD',
    name: 'Tactiek: Kosteloze false card (misleiding met vangrails)',
    category: 'SOLVER_HEURISTIC',
    categoryLabel: 'Solver & Wettelijke Regels',
    status: 'implemented',
    description:
      'Speelt onder strikte vangrails een onverwachte maar strategisch gelijkwaardige kaart (zoals de hoogste van gelijke honneurs in 4e hand) zonder eigen slagverlies of schade aan partnersignalen.',
    source: 'Tactische leertekst False cards / Sessie 371',
    implementedSession: 371,
  },
  {
    id: 'SLAM_TRUMP_SAFETY',
    name: 'Slem-afspel: Troefveiligheid & troefcontrole (6-/7-niveau)',
    category: 'DECLARER_PLAY',
    categoryLabel: 'Leider & Dummy',
    status: 'implemented',
    description:
      'Voorkomt in 6- en 7-contracten vroegtijdige zijkleursnits of incasseren vóórdat een meestertroef of laatste vijandelijke troef veilig is weggetrokken.',
    source: 'Slem-afspel heuristiek / Sessie 372',
    implementedSession: 372,
  },
  {
    id: 'SLAM_PIMC_PLAN_OPTIMAL',
    name: 'Slem-afspel: Adaptieve PIMC-speelplantoets (6-/7-niveau)',
    category: 'SOLVER_HEURISTIC',
    categoryLabel: 'Solver & Wettelijke Regels',
    status: 'implemented',
    description:
      'Toetst voor leider en dummy in klein en groot slem (6-/7-niveau) de optimale slagvolgorde, entrees en afworpen via publieke PIMC-simulaties met ruisluwe overrule-drempels.',
    source: 'Slem-afspel PIMC / Sessie 372',
    implementedSession: 372,
  },
];

interface CardPlayRuleLocaleFields {
  name: string;
  categoryLabel: string;
  description: string;
  source: string;
}

const CARD_PLAY_CATEGORY_LABELS: Readonly<
  Record<'en' | 'fr', Readonly<Record<PlayRuleCategory, string>>>
> = {
  en: {
    OPENING_LEAD: 'Opening Leads',
    DEFENSIVE_PLAY: 'Defense & Signals',
    DECLARER_PLAY: 'Declarer & Dummy',
    SOLVER_HEURISTIC: 'Solver & Bridge Laws',
  },
  fr: {
    OPENING_LEAD: 'Entames',
    DEFENSIVE_PLAY: 'Défense & Signalisation',
    DECLARER_PLAY: 'Déclarant & Mort',
    SOLVER_HEURISTIC: 'Solveur & Lois du Bridge',
  },
};

const CARD_PLAY_RULE_TRANSLATIONS: Readonly<
  Record<'en' | 'fr', Readonly<Record<string, CardPlayRuleLocaleFields>>>
> = {
  en: {
    LEAD_TOP_OF_SEQUENCE: {
      name: 'Opening Lead: Top of a Sequence (KKx / KQJ / QJ10)',
      categoryLabel: 'Opening Leads',
      description:
        'Lead the top card from an unbroken three-card honor sequence (e.g., K-Q-J, Q-J-10, J-10-9) or a broken sequence (e.g., K-Q-10).',
      source: 'NBB Card Play & Lead Rules',
    },
    LEAD_FOURTH_FROM_LONGEST: {
      name: 'Opening Lead: 4th Highest from Longest (and Strongest) Suit',
      categoryLabel: 'Opening Leads',
      description:
        'Lead 4th best from your longest and strongest suit against NT (or a suit contract without a sequence) to establish length and show count to partner.',
      source: 'NBB Card Play & Lead Rules',
    },
    LEAD_ACE_FROM_AK: {
      name: 'Opening Lead: Ace from Ace-King (or Cash Winner)',
      categoryLabel: 'Opening Leads',
      description:
        'Lead the Ace from Ace-King against a trump contract or cash a sure winner to retain control of the trick.',
      source: 'NBB Card Play & Lead Rules',
    },
    LEAD_PARTNERS_SUIT: {
      name: "Opening Lead: Partner's Bid Suit",
      categoryLabel: 'Opening Leads',
      description:
        'Lead the suit partner bid during the auction (top of two small cards or lowest of three with an honor).',
      source: 'NBB Card Play & Lead Rules',
    },
    LEAD_SINGLETON: {
      name: 'Opening Lead: Singleton against a Trump Contract',
      categoryLabel: 'Opening Leads',
      description:
        'Lead a singleton side suit against a trump contract to ruff a later trick in hand, except with 4+ trumps (forcing plan from your longest suit, Red 10) or a singleton in an opponent-bid suit.',
      source: 'NBB Card Play & Lead Rules / Red 10 / Session 357',
    },
    LEAD_TOP_OF_DOUBLETON: {
      name: 'Opening Lead: Top of a Doubleton',
      categoryLabel: 'Opening Leads',
      description:
        'Lead the higher card of a doubleton (high-low) against a trump contract to signal shortness.',
      source: 'NBB Card Play & Lead Rules',
    },
    LEAD_TRUMP: {
      name: 'Opening Lead: Trump Lead',
      categoryLabel: 'Opening Leads',
      description:
        'Lead a trump when the auction or holding length and strength in an opponent-bid side suit calls for cutting down declarer’s ruffs (Red 10), and cash a master trump immediately on follow-up tricks when it sets the contract.',
      source: 'NBB Card Play & Lead Rules / Red 10 / Session 349 & 357',
    },
    LEAD_KING_FROM_AK: {
      name: 'Opening Lead: King from Ace-King',
      categoryLabel: 'Opening Leads',
      description:
        'Lead the King from Ace-King by system agreement (always King in Acol, or exclusively from an exact doubleton A-K).',
      source: 'NBB / Bridge TV / Acol System Card',
    },
    LEAD_135: {
      name: 'Opening Lead: 1st / 3rd / 5th Best',
      categoryLabel: 'Opening Leads',
      description:
        'Lead the 3rd card from 3/4-card suits and the 5th card from 5+ card suits against a trump contract in the 1st/3rd/5th lead style.',
      source: 'NBB / Bridge TV Lead Agreements',
    },
    LEAD_INTERNAL_SEQUENCE: {
      name: 'Opening Lead: Top of Internal Sequence (KJ10 / Q109 / AJ10)',
      categoryLabel: 'Opening Leads',
      description:
        'Lead the top card of an interior sequence (Jack from K-J-10 or A-J-10 against NT, 10 from Q-10-9).',
      source: 'NBB / Bridge TV Lead Agreements',
    },
    LEAD_SMALL_FROM_HONOR: {
      name: 'Opening Lead: Low from an Honor',
      categoryLabel: 'Opening Leads',
      description:
        'Lead the lowest card from a suit with an isolated honor to put partner in and protect the honor.',
      source: 'NBB Biedermeijer Blue / Low from Honor',
    },
    LEAD_SECOND_FROM_BAD_SUIT: {
      name: 'Opening Lead: 2nd Highest from a Weak Suit',
      categoryLabel: 'Opening Leads',
      description:
        'Lead the 2nd highest card against NT or trump from a suit without honors to deny holding a picture card.',
      source: 'NBB / Bridge TV Low from Honor & 2nd from Bad',
    },
    LEAD_MUD: {
      name: 'Opening Lead: MUD (Middle-Up-Down) from Small Cards',
      categoryLabel: 'Opening Leads',
      description:
        'Lead the middle (2nd) card from three small cards without honors against NT (MUD) to show length without strength.',
      source: 'Acol / International NT Lead System',
    },
    DEF_SECOND_HAND_LOW: {
      name: 'Defense: Second Hand Low',
      categoryLabel: 'Defense & Signals',
      description:
        'Play as low as possible in second seat when a small card is led to preserve high honors for later tricks.',
      source: 'NBB Defense / Session 40',
    },
    DEF_COVER_HONOR_WITH_HONOR: {
      name: 'Defense: Cover an Honor with an Honor',
      categoryLabel: 'Defense & Signals',
      description:
        'Cover a led honor (K, Q, J) in second seat with the cheapest higher honor to promote cards in partner’s hand.',
      source: 'NBB Defense',
    },
    DEF_THIRD_HAND_HIGH: {
      name: 'Defense: Third Hand High',
      categoryLabel: 'Defense & Signals',
      description:
        'Play your highest card in third seat when partner leads a low card and the trick is still contested.',
      source: 'NBB Defense / Session 40',
    },
    DEF_THIRD_HAND_LOWEST_OF_EQUALS: {
      name: 'Defense: Third Hand Lowest of Equals',
      categoryLabel: 'Defense & Signals',
      description:
        'Play the lowest of touching equal honors in third seat (e.g., Queen from K-Q or Jack from Q-J, including equals bridged by played or visible dummy cards) so partner can read the higher card.',
      source: 'NBB Defense / Session 349',
    },
    DEF_THIRD_HAND_ECONOMICAL: {
      name: 'Defense: Third Hand Economical under Safe Winner or Ace',
      categoryLabel: 'Defense & Signals',
      description:
        'Do not waste high honors when partner already wins safely (including opposite a visible fourth-seat dummy unable to beat or ruff), win as cheaply as possible above dummy in fourth seat, do not finesse against a known second-seat void, and do not overtake partner’s last trump.',
      source: 'Session 64, 347 & 349 Card Play AI',
    },
    DEF_FOURTH_HAND_CHEAPEST_WIN: {
      name: 'Defense: Fourth Hand Wins as Cheaply as Possible',
      categoryLabel: 'Defense & Signals',
      description:
        'Win the trick in fourth seat with the lowest card that barely beats the current winning card, insert the Queen in second seat against NT (NBB Red 04), or rise with a master card in second seat against a trump contract when it sets the contract or dummy is out of the suit.',
      source: 'Session 40, 343 & 349 Card Play AI',
    },
    DEF_FOURTH_HAND_DUCK: {
      name: 'Defense: Fourth Hand Ducks with Lowest Card',
      categoryLabel: 'Defense & Signals',
      description:
        'Follow with the lowest card in the led suit when the trick can no longer be won in fourth seat.',
      source: 'Session 40 Card Play AI',
    },
    DEF_PARTNER_PROTECTION: {
      name: 'Defense: Protect Partner (Do Not Overtake Winner)',
      categoryLabel: 'Defense & Signals',
      description:
        'Play economically and never unnecessarily overtake a trick already won by partner.',
      source: 'Session 64 Card Play AI',
    },
    DEF_RUFF_OR_OVERRUFF: {
      name: 'Defense: Ruff or Overruff When Void',
      categoryLabel: 'Defense & Signals',
      description:
        'When void in the led suit, use the lowest trump that wins or overruffs an uncollected trick, the bottom of an unbeatable top sequence under overruff danger, or ruff high enough in second seat ahead of a void dummy to force out a high dummy trump.',
      source: 'Session 67, 347 & 349 Card Play AI',
    },
    DEF_TRUMP_PROMOTION: {
      name: 'Defense: Trump Promotion & Uppercut',
      categoryLabel: 'Defense & Signals',
      description:
        'Continue a suit into a double void or ruff high in third seat (uppercut) with a promotable trump honor (Q/J/10) to force declarer to overruff and promote an extra trump trick for the defense (Red 10).',
      source: 'NBB Biedermeijer Red 10 / Session 357',
    },
    DEF_AVOID_UNDERRUFF_DISCARD: {
      name: 'Defense: Discard a Loser (Never Underruff)',
      categoryLabel: 'Defense & Signals',
      description:
        'Discard a safe loser when void (preserving masters, entries, ruff-feeds, and creating a ruffing void on a singleton loser in trump contracts) when ruffing achieves nothing.',
      source: 'Session 67 & 347 Card Play AI',
    },
    SIG_STD_ATTITUDE_ENCOURAGE: {
      name: 'Signal (Standard High-Low): Attitude Encourage (High = Encourage)',
      categoryLabel: 'Defense & Signals',
      description:
        'Standard attitude signaling: play a high spot card to encourage partner to continue this suit (including ducking the Ace in third seat to encourage a ruff after a plausible doubleton lead without an outside entry, NBB Red 04).',
      source: 'Standard Dutch Defense & NBB Red 04 / Session 343',
    },
    SIG_STD_ATTITUDE_DISCOURAGE: {
      name: 'Signal (Standard High-Low): Attitude Discourage (Low = Discourage)',
      categoryLabel: 'Defense & Signals',
      description:
        'Standard attitude signaling: play your lowest card to discourage continuation in this suit.',
      source: 'Standard Dutch Defense',
    },
    SIG_STD_COUNT_EVEN: {
      name: 'Signal (Standard High-Low): Even Count (High-Low)',
      categoryLabel: 'Defense & Signals',
      description:
        'Standard count signal: start with a higher spot card when holding an even length (2 or 4 cards).',
      source: 'Standard Dutch Defense',
    },
    SIG_STD_COUNT_ODD: {
      name: 'Signal (Standard High-Low): Odd Count (Low-High)',
      categoryLabel: 'Defense & Signals',
      description:
        'Standard count signal: start with your lowest card when holding an odd length (1, 3, or 5 cards).',
      source: 'Standard Dutch Defense',
    },
    SIG_SCHIEDAMS_ENCOURAGE_LOW: {
      name: 'Signal (Schiedams): Reverse Encourage (Low = Encourage)',
      categoryLabel: 'Defense & Signals',
      description:
        'Upside-down attitude when following suit in Schiedams style: play a low card to encourage continuation.',
      source: 'Schiedams Signaling',
    },
    SIG_SCHIEDAMS_DISCOURAGE_HIGH: {
      name: 'Signal (Schiedams): Reverse Discourage (High = Discourage)',
      categoryLabel: 'Defense & Signals',
      description:
        'Upside-down attitude when following suit in Schiedams style: play a high spot card to discourage the suit.',
      source: 'Schiedams Signaling',
    },
    SIG_SCHIEDAMS_SUIT_PREFERENCE: {
      name: 'Signal (Schiedams): Suit Preference on Discard',
      categoryLabel: 'Defense & Signals',
      description:
        'Schiedams discard signal ("black asks red, red asks black"): 2–5 black asks for ♦, 7–10 black asks for ♥, 2–5 red asks for ♣, 7–10 red asks for ♠.',
      source: 'CARDPLAY_TRACING_ARCHITECTURE §4.2',
    },
    SIG_SCHIEDAMS_NEUTRAL_6: {
      name: 'Signal (Schiedams): Neutral 6 on Discard',
      categoryLabel: 'Defense & Signals',
      description:
        'Schiedams discard signal with no specific suit preference: the card 6 is neutral.',
      source: 'CARDPLAY_TRACING_ARCHITECTURE §4.2',
    },
    SIG_ODD_EVEN_ENCOURAGE: {
      name: 'Signal (Odd=Encourage): Odd Card Encourages',
      categoryLabel: 'Defense & Signals',
      description:
        'Play or discard an odd spot card (3, 5, 7, 9) to encourage partner in that suit.',
      source: 'Odd-Even / Roman Signaling',
    },
    SIG_ODD_EVEN_DISCOURAGE: {
      name: 'Signal (Odd=Encourage): Even Card Discourages',
      categoryLabel: 'Defense & Signals',
      description:
        'Play or discard an even spot card (2, 4, 6, 8, 10) to discourage the suit.',
      source: 'Odd-Even / Roman Signaling',
    },
    SIG_REV_COUNT_EVEN: {
      name: 'Signal (Reverse Count): Even Length (Low-High)',
      categoryLabel: 'Defense & Signals',
      description:
        'Upside-down count (low = even): play the lowest card first from an even number of cards (2 or 4).',
      source: 'Bridge TV / Reverse Count',
    },
    SIG_REV_COUNT_ODD: {
      name: 'Signal (Reverse Count): Odd Length (High-Low)',
      categoryLabel: 'Defense & Signals',
      description:
        'Upside-down count (low = even): play a high spot card first from an odd number of cards (3 or 5).',
      source: 'Bridge TV / Reverse Count',
    },
    SIG_LAVINTHAL_SUIT_PREFERENCE: {
      name: 'Signal (Lavinthal): Suit Preference on Discard / Ruff',
      categoryLabel: 'Defense & Signals',
      description:
        'Play a high card for the higher-ranking remaining side suit or a low card for the lower-ranking side suit (giving a ruff or Lavinthal discard), and follow partner’s suit preference immediately after winning the ruff (Red 10).',
      source: 'Lavinthal / Bridge TV Defense & Red 10 / Session 163 & 357',
    },
    DEF_FOLLOW_PARTNER_SIGNAL: {
      name: "Defense: Follow Partner's Signal from Previous Trick",
      categoryLabel: 'Defense & Signals',
      description:
        'Read partner’s attitude, suit-preference (including Lavinthal after a ruff), or proven high-low doubleton signal from earlier tricks to return partner’s suit or give a ruff (unblocking a top honor when appropriate), unless dummy is visibly void with trumps and a safe alternative exists.',
      source: 'Modular Defense AI (Session 163, 347, 349 & 357)',
    },
    DEF_LEAD_THROUGH_STRENGTH: {
      name: "Defense: Lead Through Dummy's Strength",
      categoryLabel: 'Defense & Signals',
      description:
        'As the defender on dummy’s left, lead through a vulnerable honor or tenace (A-Q, K-x, Q-x-x) in dummy so partner can finesse or cash, while avoiding suits with known ruff danger or a visible dummy master suit.',
      source: 'NBB Defense / Session 168 & 349',
    },
    DEF_LEAD_TO_WEAKNESS: {
      name: "Defense: Lead Up to Dummy's Weakness",
      categoryLabel: 'Defense & Signals',
      description:
        'As the defender on dummy’s right, choose a suit where dummy is weak (including active switches against NT when declarer avoids a strong dummy suit, Red 09), avoid underleading an Ace into a dummy singleton against trumps, and stay away from dummy’s tenaces (A-Q, K-J), ruff danger, or visible master suits.',
      source: 'NBB Defense & Red 09 / Session 168, 349 & 357',
    },
    DEF_DEFENSIVE_HOLD_UP: {
      name: 'Defense: Defensive Hold-Up (Hold Up Ace)',
      categoryLabel: 'Defense & Signals',
      description:
        'Hold up the Ace as defender when dummy has a long side suit without side entries, or on round 2 of your own long suit against NT with no outside entry to keep partner’s communication intact (NBB Red 04).',
      source: 'NBB Defense & NBB Red 04 / Session 168 & 343',
    },
    SIG_SMITH_ECHO: {
      name: "Signal (Smith Echo): Attitude on Declarer's Work Suit vs NT",
      categoryLabel: 'Defense & Signals',
      description:
        'Against NT when declarer first attacks their work suit, play a high spot card (7–10) to encourage the opening lead suit from trick 1, or a low spot (2–5) to request a switch.',
      source: 'Smith Echo Convention / Session 168',
    },
    DEC_DRAW_TRUMPS: {
      name: 'Declarer: Draw Trumps per Plan of Action',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Lead trumps according to the declarer plan to remove opponents’ trumps while preserving needed trump entries, dummy ruffs, and crossing to dummy for a marked trump finesse after a known LHO void (NBB Red 04).',
      source: 'Session 66 Declarer Plan & NBB Red 04 / Session 342 & 350',
    },
    DEC_CASH_WINNING_HONORS: {
      name: 'Declarer: Cash High Cards / Immediate Winners',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Cash top honors (Aces or master cards) to secure guaranteed tricks, including isolated side winners before a one-way trump transfer, 2nd-hand touching honors (K-Q-J / K-Q-10 / Q-J-10) opposite low cards, 2nd-hand A-x opposite low cards in an attacked trump-contract/slam suit, or in 2nd hand opposite a low singleton without breaking an A-Q tenace.',
      source: 'Session 40, 66, 348, 350 & 356 Card Play AI',
    },
    DEC_FINESSE: {
      name: 'Declarer: Finesse (for a Missing Honor)',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Lead toward an A-Q or K-J tenace (or a two-way Queen tenace A-J-x vs K-10-x) to trap a missing honor; steer the finesse away from the (shifting) dangerous hand (Blue 07), leverage exact 40-HCP counting, vacant places from preempts, and passive lead clues (Red 09), while overtaking partner’s led honor in 3rd seat with A-K once the sole remaining missing honor is proven bare.',
      source: 'NBB Card Play (Blue 07 & Red 09) / Session 111, 348, 350 & 356',
    },
    DEC_RUFF_IN_SHORT_HAND: {
      name: 'Declarer: Ruff in the Short Hand',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Lead a side suit in which the short-trump hand (usually dummy) is void to score extra trump tricks before drawing trumps.',
      source: 'NBB Card Play & Declarer Plan',
    },
    DEC_DEVELOP_LONG_SUIT: {
      name: 'Declarer: Establish Length in a Long Side Suit',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Attack a long suit in hand or dummy to promote low cards into winning tricks.',
      source: 'NBB Card Play & Declarer Plan',
    },
    DEC_UNBLOCK_ENTRIES: {
      name: 'Declarer: Unblock and Manage Entries',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Play blocking high cards from the shorter hand in time (including under partner in 3rd/4th hand), overtake partner, or cross via a trump ruff after drawing trumps to reach established master winners in the opposite hand.',
      source: 'CARDPLAY_TRACING_ARCHITECTURE §3 & NBB Red 04 / Session 167, 342 & 356',
    },
    DEC_HOLD_UP: {
      name: 'Declarer: Hold-Up to Cut Communication',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Hold up the Ace or promoted master stopper in NT and relevant suit contracts (NBB Green 9 & Red 04, Rule of Seven & dummy-ruff hold-up) to sever communication with the dangerous hand, unless a dangerous switch threatens.',
      source: 'NBB Biedermeijer Green 9 & Red 04 / Session 120, 341 & 342',
    },
    DEC_SA_PLAN: {
      name: 'Declarer: 7-Step NT Play Plan (NBB Green 9)',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Count top tricks, calculate the deficit, identify the work suit(s) and guaranteed length tricks, develop the work suit into the safe hand without cashing away the sole remaining stopper in an attacked suit in either hand, and manage entries (Blue 07 & Green 9).',
      source: 'NBB Biedermeijer Green 9 & Blue 07 / Session 120, 350 & 356',
    },
    DEC_ELIMINATION_ENDPLAY: {
      name: 'Declarer: Elimination and Throw-In (Strip & Endplay)',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Strip safe side suits first while preserving the exit card and entry to throw a defender in, forcing them to break a frozen tenace (such as A-Q or guarded K-x) or concede a ruff-and-sluff (NBB Red 05 & Visual Flashes Flash 4).',
      source: 'NBB Red 05 & Visual Flashes Flash 4 / Session 344',
    },
    DEC_CROSS_RUFF: {
      name: 'Declarer: Cross-Ruff (Cash Side Winners First)',
      categoryLabel: 'Declarer & Dummy',
      description:
        'When planning a mutual cross-ruff, cash safe side-suit winners first before scoring trumps separately in both hands without drawing trumps prematurely (Visual Flashes Flash 3).',
      source: 'Visual Flashes Flash 3 / Session 345',
    },
    DEC_DUMMY_REVERSAL: {
      name: 'Declarer: Dummy Reversal',
      categoryLabel: 'Declarer & Dummy',
      description:
        'Ruff losers in the longer trump hand while preserving dummy’s high trumps to draw opponents’ remaining trumps afterward (Visual Flashes Flash 5).',
      source: 'Visual Flashes Flash 5 / Session 345',
    },
    SYS_FORCED_SINGLE_CARD: {
      name: 'System: Forced Single Card (WBF Law 44)',
      categoryLabel: 'Solver & Bridge Laws',
      description:
        'Only one legal card is available (e.g., last card or forced to follow suit with a singleton); the play is fixed without heuristic choice.',
      source: 'WBF Laws of Duplicate Bridge 2017 — Law 44',
    },
    SOLVER_DDS_OPTIMAL: {
      name: 'Solver: Double Dummy Solver / Monte Carlo Trick Optimization',
      categoryLabel: 'Solver & Bridge Laws',
      description:
        'Analytical card choice determined by a Double Dummy Solver (WASM/DDS) or Monte Carlo trick evaluation.',
      source: 'Session 40 & 66 DDS Integration',
    },
    TAC_BIJSPEL_HONNEUR_REDDEN: {
      name: 'Tactic: Card Play — Protecting Vulnerable Honors',
      categoryLabel: 'Solver & Bridge Laws',
      description:
        'Tie-breaker at equal expected tricks: keep vulnerable honors (such as K-x or Q-x-x) guarded by discarding a safe spot from an idle suit instead of unguarding the honor.',
      source: 'Tactical Guide Card Play / Session 371',
    },
    TAC_BIJSPEL_TEMPO_ENTREE: {
      name: 'Tactic: Card Play — Preserving Tempo & Entries',
      categoryLabel: 'Solver & Bridge Laws',
      description:
        'Tie-breaker at equal expected tricks: protect critical entries and communication to dummy or partner while avoiding unnecessary leads away from vulnerable tenaces.',
      source: 'Tactical Guide Card Play / Session 371',
    },
    TAC_BIJSPEL_DOWN_SCENARIO: {
      name: 'Tactic: Card Play — Playing for the Setting Scenario',
      categoryLabel: 'Solver & Bridge Laws',
      description:
        'Defensive tie-breaker at equal expected tricks: cash a sure master card immediately when one trick defeats the contract, or retain attacking entries when more tricks are needed.',
      source: 'Tactical Guide Card Play / Session 371',
    },
    TAC_UITTELLEN_VERDELING: {
      name: 'Tactic: Counting Distribution & Vacant Places',
      categoryLabel: 'Solver & Bridge Laws',
      description:
        'Closed 13-card distribution deduction from bidding, opening lead (Rule of 11), played tricks, and shows-out to refine finesse direction and ruff risk at equal expected tricks.',
      source: 'Tactical Guide Counting Distribution / Session 371',
    },
    TAC_FALSE_CARD: {
      name: 'Tactic: Costless False Card (Guarded Deception)',
      categoryLabel: 'Solver & Bridge Laws',
      description:
        'Under strict guardrails, plays an unexpected but strategically equivalent card (such as the higher of touching honors in 4th hand) at zero trick cost and without disrupting partner signals.',
      source: 'Tactical Guide False Cards / Session 371',
    },
    SLAM_TRUMP_SAFETY: {
      name: 'Slam Play: Trump Safety & Control (6-/7-Level)',
      categoryLabel: 'Declarer & Dummy',
      description:
        'In 6- and 7-level contracts, draws a master trump or the last opposing trump before risking an early side-suit finesse or cashing side winners.',
      source: 'Slam Play Heuristic / Session 372',
    },
    SLAM_PIMC_PLAN_OPTIMAL: {
      name: 'Slam Play: Adaptive PIMC Plan Verification (6-/7-Level)',
      categoryLabel: 'Solver & Bridge Laws',
      description:
        'Evaluates declarer and dummy lines in small and grand slams (6-/7-level) via public-information PIMC simulations with noise-resistant override thresholds.',
      source: 'Slam Play PIMC / Session 372',
    },
  },
  fr: {
    LEAD_TOP_OF_SEQUENCE: {
      name: 'Entame : Tête de séquence (RRx / RDV / DV10)',
      categoryLabel: 'Entames',
      description:
        'Entamez de la plus haute carte d’une séquence de trois honneurs contigus (ex. R-D-V, D-V-10, V-10-9) ou d’une séquence brisée (ex. R-D-10).',
      source: 'Règles de jeu de la carte NBB',
    },
    LEAD_FOURTH_FROM_LONGEST: {
      name: 'Entame : 4e meilleure de la couleur la plus longue (et forte)',
      categoryLabel: 'Entames',
      description:
        'Entamez à SA (ou à la couleur sans séquence) de la 4e carte en partant du haut dans votre couleur la plus longue pour affranchir la longueur et indiquer la parité au partenaire.',
      source: 'Règles de jeu de la carte NBB',
    },
    LEAD_ACE_FROM_AK: {
      name: 'Entame : As de As-Roi (ou levée maîtresse immédiate)',
      categoryLabel: 'Entames',
      description:
        'Entamez de l’As avec As-Roi contre un contrat à l’atout ou encaissez une levée certaine pour garder le contrôle de la levée.',
      source: 'Règles de jeu de la carte NBB',
    },
    LEAD_PARTNERS_SUIT: {
      name: 'Entame : Couleur nommée par le partenaire',
      categoryLabel: 'Entames',
      description:
        'Entamez dans la couleur déclarée par le partenaire pendant les enchères (la plus haute de deux petites ou la plus petite de trois avec un honneur).',
      source: 'Règles de jeu de la carte NBB',
    },
    LEAD_SINGLETON: {
      name: 'Entame : Singleton contre un contrat à l’atout',
      categoryLabel: 'Entames',
      description:
        'Entamez d’un singleton dans une couleur latérale contre un contrat à l’atout afin de pouvoir couper plus tard en main, sauf avec 4+ atouts (jeu de raccourcissement dans votre couleur longue, Rouge 10) ou un singleton dans une couleur nommée par les adversaires.',
      source: 'Règles de jeu de la carte NBB / Rouge 10 / Session 357',
    },
    LEAD_TOP_OF_DOUBLETON: {
      name: 'Entame : Plus haute d’un doubleton',
      categoryLabel: 'Entames',
      description:
        'Jouez la plus haute carte d’un doubleton (gros-petit) contre un contrat à l’atout pour signaler la courte.',
      source: 'Règles de jeu de la carte NBB',
    },
    LEAD_TRUMP: {
      name: 'Entame : Entame à l’atout',
      categoryLabel: 'Entames',
      description:
        'Entamez à l’atout lorsque les enchères ou une forte tenue dans une couleur latérale nommée par les adversaires demandent de limiter les coupes du déclarant (Rouge 10), et encaissez aussitôt un atout maître en cours de coup lorsqu’il fait chuter le contrat.',
      source: 'Règles de jeu de la carte NBB / Rouge 10 / Session 349 & 357',
    },
    LEAD_KING_FROM_AK: {
      name: 'Entame : Roi de As-Roi',
      categoryLabel: 'Entames',
      description:
        'Entamez du Roi avec As-Roi selon la convention du système (toujours le Roi en Acol, ou uniquement avec As-Roi sec en doubleton).',
      source: 'NBB / Bridge TV / Feuille Acol',
    },
    LEAD_135: {
      name: 'Entame : 1re / 3e / 5e meilleure',
      categoryLabel: 'Entames',
      description:
        'Entamez contre un contrat à l’atout de la 3e carte avec 3 ou 4 cartes et de la 5e avec 5+ cartes selon la règle 1re/3e/5e.',
      source: 'Accords d’entame NBB / Bridge TV',
    },
    LEAD_INTERNAL_SEQUENCE: {
      name: 'Entame : Tête de séquence intérieure (RV10 / D109 / AV10)',
      categoryLabel: 'Entames',
      description:
        'Entamez du plus haut honneur d’une séquence intérieure (Valet de R-V-10 ou A-V-10 à SA, 10 de D-10-9).',
      source: 'Accords d’entame NBB / Bridge TV',
    },
    LEAD_SMALL_FROM_HONOR: {
      name: 'Entame : Petite sous un honneur',
      categoryLabel: 'Entames',
      description:
        'Jouez la plus petite carte d’une couleur contenant un honneur isolé pour laisser le partenaire prendre la main et protéger l’honneur.',
      source: 'NBB Biedermeijer Bleu / Petite sous honneur',
    },
    LEAD_SECOND_FROM_BAD_SUIT: {
      name: 'Entame : 2e meilleure d’une couleur faible',
      categoryLabel: 'Entames',
      description:
        'Jouez à SA ou à l’atout la 2e carte en partant du haut dans une couleur sans honneur pour nier toute figure.',
      source: 'NBB / Bridge TV Petite sous honneur & 2e de faible',
    },
    LEAD_MUD: {
      name: 'Entame : MUD (Middle-Up-Down) de petites cartes',
      categoryLabel: 'Entames',
      description:
        'Jouez contre SA la carte intermédiaire (2e) d’une couleur faible sans honneur (MUD) pour indiquer une longueur sans force.',
      source: 'Acol / Système international à SA',
    },
    DEF_SECOND_HAND_LOW: {
      name: 'Défense : Second en main, petit',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Fournissez le plus petit possible en deuxième position sur une petite carte pour préserver vos gros honneurs.',
      source: 'Défense NBB / Session 40',
    },
    DEF_COVER_HONOR_WITH_HONOR: {
      name: 'Défense : Couvrir honneur par honneur',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Couvrez un honneur joué (R, D, V) en deuxième position avec le plus économique des honneurs supérieurs pour promouvoir les cartes du partenaire.',
      source: 'Défense NBB',
    },
    DEF_THIRD_HAND_HIGH: {
      name: 'Défense : Troisième en main, fort',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Jouez votre plus forte carte en troisième position lorsque le partenaire entame une petite carte et que la levée est disputée.',
      source: 'Défense NBB / Session 40',
    },
    DEF_THIRD_HAND_LOWEST_OF_EQUALS: {
      name: 'Défense : Troisième en main, la plus basse des égales',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Jouez en troisième position la plus petite d’honneurs contigus équivalents (ex. Dame de R-D ou Valet de D-V, y compris les équivalences reliées par des cartes déjà jouées ou visibles au mort) afin que le partenaire déduise l’honneur supérieur.',
      source: 'Défense NBB / Session 349',
    },
    DEF_THIRD_HAND_ECONOMICAL: {
      name: 'Défense : Troisième économe sous une carte maîtresse ou l’As',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Ne gaspillez pas d’honneurs élevés lorsque le partenaire gagne déjà sûrement (y compris face à un mort visible en 4e incapable de battre ou couper), gagnez au plus juste au-dessus du mort en 4e, ne faites pas d’impasse contre une chicane connue en 2e et ne dépassez pas le dernier atout du partenaire.',
      source: 'IA de jeu Sessions 64, 347 & 349',
    },
    DEF_FOURTH_HAND_CHEAPEST_WIN: {
      name: 'Défense : Quatrième en main gagne au plus juste',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Remportez la levée en quatrième position avec la plus petite carte battant la carte maîtresse actuelle, intercalez la Dame en second contre SA (NBB Rouge 04) ou prenez de la carte maîtresse en second à l’atout lorsqu’elle fait chuter le contrat ou que le mort est épuisé dans la couleur.',
      source: 'IA de jeu Sessions 40, 343 & 349',
    },
    DEF_FOURTH_HAND_DUCK: {
      name: 'Défense : Quatrième en main fournit sa plus petite carte',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Fournissez la plus petite carte dans la couleur demandée lorsque la levée ne peut plus être gagnée en quatrième position.',
      source: 'IA de jeu Session 40',
    },
    DEF_PARTNER_PROTECTION: {
      name: 'Défense : Protéger le partenaire (ne pas surprendre)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Fournissez économiquement et ne reprenez jamais inutilement une levée déjà acquise au partenaire.',
      source: 'IA de jeu Session 64',
    },
    DEF_RUFF_OR_OVERRUFF: {
      name: 'Défense : Couper ou surcouper en cas de chicane',
      categoryLabel: 'Défense & Signalisation',
      description:
        'En cas de chicane dans la couleur jouée, utilisez le plus petit atout permettant de gagner ou surcouper la levée, la plus basse d’une séquence maîtresse imprenable face au risque de surcoupe, ou coupez assez haut en second devant un mort chicane pour forcer un gros atout du mort.',
      source: 'IA de jeu Sessions 67, 347 & 349',
    },
    DEF_TRUMP_PROMOTION: {
      name: 'Défense : Promotion d’atout & uppercut',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Rejouez une couleur en double chicane ou coupez haut en troisième (uppercut) avec un honneur d’atout promotable (D/V/10) pour forcer le déclarant à surcouper et promouvoir une levée d’atout supplémentaire pour la défense (Rouge 10).',
      source: 'NBB Biedermeijer Rouge 10 / Session 357',
    },
    DEF_AVOID_UNDERRUFF_DISCARD: {
      name: 'Défense : Défausser une perdante (ne jamais sous-couper)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Défaussez une perdante sûre en cas de chicane (en préservant maîtresses, rentrées, appels de coupe et en créant une chicane sur un singleton à l’atout) si couper est vain.',
      source: 'IA de jeu Sessions 67 & 347',
    },
    SIG_STD_ATTITUDE_ENCOURAGE: {
      name: 'Signal (Standard Gros-Petit) : Appel (gros = encourageant)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Signalisation d’appel standard : fournissez une grosse petite carte pour encourager le partenaire à rejouer cette couleur (y compris en laissant passer l’As en troisième pour appeler une coupe après une entame en doubleton probable sans reprise annexe, NBB Rouge 04).',
      source: 'Défense néerlandaise standard & NBB Rouge 04 / Session 343',
    },
    SIG_STD_ATTITUDE_DISCOURAGE: {
      name: 'Signal (Standard Gros-Petit) : Refus (petit = décourageant)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Signalisation d’appel standard : fournissez votre plus petite carte pour dissuader la poursuite dans cette couleur.',
      source: 'Défense néerlandaise standard',
    },
    SIG_STD_COUNT_EVEN: {
      name: 'Signal (Standard Gros-Petit) : Nombre pair (gros-petit)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Signal de parité standard : commencez par une carte plus haute avec un nombre pair de cartes (2 ou 4).',
      source: 'Défense néerlandaise standard',
    },
    SIG_STD_COUNT_ODD: {
      name: 'Signal (Standard Gros-Petit) : Nombre impair (petit-gros)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Signal de parité standard : commencez par la plus petite carte avec un nombre impair de cartes (1, 3 ou 5).',
      source: 'Défense néerlandaise standard',
    },
    SIG_SCHIEDAMS_ENCOURAGE_LOW: {
      name: 'Signal (Schiedams) : Appel inversé (petit = encourageant)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Signalisation inversée à la couleur (style Schiedams) : fournissez une petite carte pour encourager la poursuite.',
      source: 'Signalisation Schiedams',
    },
    SIG_SCHIEDAMS_DISCOURAGE_HIGH: {
      name: 'Signal (Schiedams) : Refus inversé (gros = décourageant)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Signalisation inversée à la couleur (style Schiedams) : fournissez une grosse petite carte pour refuser la couleur.',
      source: 'Signalisation Schiedams',
    },
    SIG_SCHIEDAMS_SUIT_PREFERENCE: {
      name: 'Signal (Schiedams) : Préférence de couleur en défausse',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Défausse Schiedams (« noir demande rouge, rouge demande noir ») : 2–5 noir demande ♦, 7–10 noir demande ♥, 2–5 rouge demande ♣, 7–10 rouge demande ♠.',
      source: 'CARDPLAY_TRACING_ARCHITECTURE §4.2',
    },
    SIG_SCHIEDAMS_NEUTRAL_6: {
      name: 'Signal (Schiedams) : 6 neutre en défausse',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Défausse Schiedams sans préférence de couleur particulière : le 6 est neutre.',
      source: 'CARDPLAY_TRACING_ARCHITECTURE §4.2',
    },
    SIG_ODD_EVEN_ENCOURAGE: {
      name: 'Signal (Impair=Appel) : Carte impaire encourageante',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Fournissez ou défaussez une carte impaire (3, 5, 7, 9) pour encourager le partenaire dans cette couleur.',
      source: 'Impair=Appel / Signalisation italienne',
    },
    SIG_ODD_EVEN_DISCOURAGE: {
      name: 'Signal (Impair=Appel) : Carte paire décourageante',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Fournissez ou défaussez une carte paire (2, 4, 6, 8, 10) pour refuser la couleur.',
      source: 'Impair=Appel / Signalisation italienne',
    },
    SIG_REV_COUNT_EVEN: {
      name: 'Signal (Parité inversée) : Nombre pair (petit-gros)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Parité inversée (petit = pair) : jouez d’abord la plus petite carte avec un nombre pair (2 ou 4).',
      source: 'Bridge TV / Parité inversée',
    },
    SIG_REV_COUNT_ODD: {
      name: 'Signal (Parité inversée) : Nombre impair (gros-petit)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Parité inversée (petit = pair) : jouez d’abord une grosse petite carte avec un nombre impair (3 ou 5).',
      source: 'Bridge TV / Parité inversée',
    },
    SIG_LAVINTHAL_SUIT_PREFERENCE: {
      name: 'Signal (Lavinthal) : Préférence de couleur en défausse / coupe',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Jouez une grosse carte pour la plus haute des deux couleurs latérales restantes ou une petite carte pour la plus basse (sur coupe ou défausse Lavinthal), et suivez aussitôt la préférence du partenaire après la coupe (Rouge 10).',
      source: 'Lavinthal / Défense Bridge TV & Rouge 10 / Session 163 & 357',
    },
    DEF_FOLLOW_PARTNER_SIGNAL: {
      name: 'Défense : Suivre le signal du partenaire de la levée précédente',
      categoryLabel: 'Défense & Signalisation',
      description:
        'Lisez le signal d’appel, de refus, de préférence (y compris Lavinthal après coupe) ou de doubleton gros-petit avéré du partenaire pour rejouer sa couleur ou donner une coupe (en débloquant un honneur supérieur au besoin), sauf si le mort est visiblement chicane avec atout et qu’une alternative sûre existe.',
      source: 'IA de défense modulaire (Sessions 163, 347, 349 & 357)',
    },
    DEF_LEAD_THROUGH_STRENGTH: {
      name: 'Défense : Traverser la force du mort',
      categoryLabel: 'Défense & Signalisation',
      description:
        'En tant que défenseur à gauche du mort, rejouez à travers un honneur vulnérable ou une fourchette (A-D, R-x, D-x-x) du mort pour que le partenaire puisse faire l’impasse ou encaisser, tout en évitant les risques de coupe connus ou une couleur maîtresse visible au mort.',
      source: 'Défense NBB / Session 168 & 349',
    },
    DEF_LEAD_TO_WEAKNESS: {
      name: 'Défense : Jouer vers la faiblesse du mort',
      categoryLabel: 'Défense & Signalisation',
      description:
        'En tant que défenseur à droite du mort, choisissez une couleur faible au mort (y compris un changement actif à SA lorsque le déclarant évite une longue menace du mort, Rouge 09), ne jouez pas sous un As à l’atout vers un singleton du mort et évitez les fourchettes du mort (A-D, R-V), les risques de coupe ou les couleurs maîtresses visibles.',
      source: 'Défense NBB & Rouge 09 / Session 168, 349 & 357',
    },
    DEF_DEFENSIVE_HOLD_UP: {
      name: 'Défense : Retenir l’As (Laisser passer défensif)',
      categoryLabel: 'Défense & Signalisation',
      description:
        'En défense, retenez l’As lorsque le mort détient une longue couleur sans reprise latérale, ou au 2e tour de votre propre couleur longue contre SA sans reprise annexe pour préserver la communication avec le partenaire (NBB Rouge 04).',
      source: 'Défense NBB & NBB Rouge 04 / Session 168 & 343',
    },
    SIG_SMITH_ECHO: {
      name: 'Signal (Écho Smith) : Attitude à SA sur la couleur travaillée par le déclarant',
      categoryLabel: 'Défense & Signalisation',
      description:
        'À SA, lorsque le déclarant attaque sa couleur d’affranchissement, jouez une grosse petite carte (7–10) pour confirmer l’intérêt de la couleur d’entame, ou une petite (2–5) pour demander un changement.',
      source: 'Convention Écho Smith / Session 168',
    },
    DEC_DRAW_TRUMPS: {
      name: 'Déclarant : Purger les atouts selon le Plan de Jeu',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Jouez atout conformément au Plan de Jeu pour neutraliser les atouts adverses tout en préservant les rentrées à l’atout, les coupes du mort et la traversée vers le mort pour une impasse à l’atout marquée après chicane connue à gauche (NBB Rouge 04).',
      source: 'Plan de Jeu Session 66 & NBB Rouge 04 / Session 342 & 350',
    },
    DEC_CASH_WINNING_HONORS: {
      name: 'Déclarant : Encaisser les gros honneurs / levées maîtresses',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Encaissez les honneurs maîtres (As ou cartes maîtresses) pour assurer les levées certaines, y compris les gagnantes isolées avant un transfert d’atout sans retour, les honneurs contigus en 2e main (R-D-V / R-D-10 / D-V-10) face à des petites cartes, A-x en 2e main face à de petites cartes dans une couleur attaquée à l’atout/chelem, ou en 2e main face à un petit singleton sans briser une fourchette A-D.',
      source: 'IA de jeu Sessions 40, 66, 348, 350 & 356',
    },
    DEC_FINESSE: {
      name: 'Déclarant : Impasse (sur un honneur manquant)',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Jouez vers une fourchette A-D ou R-V (ou une impasse bilatérale à la Dame A-V-x face à R-10-x) pour capturer un honneur manquant ; orientez l’impasse loin de la main dangereuse (évolutive, Bleu 07), exploitez le compte exact des 40 H, les places vacantes après barrage et les indices d’entame passive (Rouge 09), et surpassez en 3e main l’honneur du partenaire avec A-R dès que le seul honneur manquant est sec.',
      source: 'Jeu de la carte NBB (Bleu 07 & Rouge 09) / Session 111, 348, 350 & 356',
    },
    DEC_RUFF_IN_SHORT_HAND: {
      name: 'Déclarant : Couper de la main courte',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Jouez une couleur latérale où la main courte à l’atout (généralement le mort) est chicane afin de réaliser des levées d’atout supplémentaires avant de purger.',
      source: 'Jeu de la carte NBB & Plan de Jeu',
    },
    DEC_DEVELOP_LONG_SUIT: {
      name: 'Déclarant : Affranchir la longueur d’une longue couleur latérale',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Attaquez une longue couleur en main ou au mort pour transformer les petites cartes en levées gagnantes.',
      source: 'Jeu de la carte NBB & Plan de Jeu',
    },
    DEC_UNBLOCK_ENTRIES: {
      name: 'Déclarant : Débloquer et gérer les communications',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Jouez à temps les grosses cartes bloquantes de la main courte (y compris sous le partenaire en 3e/4e main), surpassez le partenaire ou traversez par une coupe après purge des atouts pour rejoindre les cartes maîtresses affranchies en face.',
      source: 'CARDPLAY_TRACING_ARCHITECTURE §3 & NBB Rouge 04 / Session 167, 342 & 356',
    },
    DEC_HOLD_UP: {
      name: 'Déclarant : Laisser passer / couper les communications (Hold-up)',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Retenez l’As ou l’arrêt maître à SA et en contrat à l’atout approprié (NBB Vert 9 & Rouge 04, Règle de Sept & maintien de coupe au mort) pour couper les communications de la main dangereuse, sauf menace de contre-attaque dangereuse.',
      source: 'NBB Biedermeijer Vert 9 & Rouge 04 / Session 120, 341 & 342',
    },
    DEC_SA_PLAN: {
      name: 'Déclarant : Plan de Jeu à SA en 7 étapes (NBB Vert 9)',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Comptez les levées maîtresses, calculez le déficit, identifiez la couleur à affranchir et les levées de longueur garanties, développez-la vers la main sûre sans sacrifier le dernier arrêt dans une couleur attaquée en main ou en face, et gérez les rentrées (Bleu 07 & Vert 9).',
      source: 'NBB Biedermeijer Vert 9 & Bleu 07 / Session 120, 350 & 356',
    },
    DEC_ELIMINATION_ENDPLAY: {
      name: 'Déclarant : Élimination et mise en main',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Éliminez d’abord les couleurs latérales sûres en conservant la carte de sortie et la rentrée afin de mettre un défenseur en main, l’obligeant à jouer dans une fourchette (A-D ou R-x) ou en coupe et défausse (NBB Rouge 05 & Flashs Visuels Flash 4).',
      source: 'NBB Rouge 05 & Flashs Visuels Flash 4 / Session 344',
    },
    DEC_CROSS_RUFF: {
      name: 'Déclarant : Double coupe (encaisser les gagnantes latérales d’abord)',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Lors d’une double coupe, encaissez d’abord les levées maîtresses latérales sûres avant de faire vos atouts séparément dans les deux mains sans purger prématurément (Flashs Visuels Flash 3).',
      source: 'Flashs Visuels Flash 3 / Session 345',
    },
    DEC_DUMMY_REVERSAL: {
      name: 'Déclarant : Mort inversé (Dummy Reversal)',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Coupez dans la main longue à l’atout sur une couleur courte tout en préservant les gros atouts du mort pour purger ensuite les atouts adverses (Flashs Visuels Flash 5).',
      source: 'Flashs Visuels Flash 5 / Session 345',
    },
    SYS_FORCED_SINGLE_CARD: {
      name: 'Système : Carte unique forcée (WBF Law 44)',
      categoryLabel: 'Solveur & Lois du Bridge',
      description:
        'Une seule carte légale est disponible (ex. dernière carte ou obligation de fournir un singleton) ; le choix est imposé sans heuristique.',
      source: 'WBF Laws of Duplicate Bridge 2017 — Law 44',
    },
    SOLVER_DDS_OPTIMAL: {
      name: 'Solveur : Double Dummy Solver / Optimisation Monte Carlo',
      categoryLabel: 'Solveur & Lois du Bridge',
      description:
        'Choix de carte analytique déterminé par un solveur Double Dummy (WASM/DDS) ou une évaluation de levées Monte Carlo.',
      source: 'Intégration DDS Sessions 40 & 66',
    },
    TAC_BIJSPEL_HONNEUR_REDDEN: {
      name: 'Tactique : Jeu de la carte — Protéger les honneurs vulnérables',
      categoryLabel: 'Solveur & Lois du Bridge',
      description:
        'Départage à levées attendues égales : conservez la garde des honneurs vulnérables (comme R-x ou D-x-x) en défaussant une petite carte inutile dans une couleur morte.',
      source: 'Guide tactique Jeu de la carte / Session 371',
    },
    TAC_BIJSPEL_TEMPO_ENTREE: {
      name: 'Tactique : Jeu de la carte — Préserver le tempo et les rentrées',
      categoryLabel: 'Solveur & Lois du Bridge',
      description:
        'Départage à levées attendues égales : préservez les rentrées et communications cruciales vers le mort ou le partenaire tout en évitant d’ouvrir des fourchettes fragiles.',
      source: 'Guide tactique Jeu de la carte / Session 371',
    },
    TAC_BIJSPEL_DOWN_SCENARIO: {
      name: 'Tactique : Jeu de la carte — Jouer le plan de chute',
      categoryLabel: 'Solveur & Lois du Bridge',
      description:
        'Départage défensif à levées attendues égales : encaissez immédiatement la carte maîtresse lorsqu’une seule levée fait chuter le contrat, ou conservez vos rentrées offensives sinon.',
      source: 'Guide tactique Jeu de la carte / Session 371',
    },
    TAC_UITTELLEN_VERDELING: {
      name: 'Tactique : Comptage de la distribution et des places vacantes',
      categoryLabel: 'Solveur & Lois du Bridge',
      description:
        'Déduction complète des 13 cartes à partir des enchères, de l’entame (Règle des 11), des levées jouées et des coupes pour affiner les impasses et risques de coupe à levées égales.',
      source: 'Guide tactique Comptage de la distribution / Session 371',
    },
    TAC_FALSE_CARD: {
      name: 'Tactique : Fausse carte gratuite (tromperie encadrée)',
      categoryLabel: 'Solveur & Lois du Bridge',
      description:
        'Sous garde-fous stricts, joue une carte inattendue mais stratégiquement équivalente (ex. le plus haut d’honneurs contigus en 4e position) sans perte de levée ni gêne pour la signalisation.',
      source: 'Guide tactique Fausses cartes / Session 371',
    },
    SLAM_TRUMP_SAFETY: {
      name: 'Jeu de chelem : Sécurité et contrôle d’atout (palier 6/7)',
      categoryLabel: 'Déclarant & Mort',
      description:
        'Dans les contrats au palier de 6 ou 7, encaisse l’atout maître ou purge le dernier atout adverse avant de tenter une impasse latérale précoce ou d’encaisser des couleurs annexes.',
      source: 'Heuristique de chelem / Session 372',
    },
    SLAM_PIMC_PLAN_OPTIMAL: {
      name: 'Jeu de chelem : Vérification adaptative PIMC du plan (palier 6/7)',
      categoryLabel: 'Solveur & Lois du Bridge',
      description:
        'Évalue le plan de jeu du déclarant et du mort en petit et grand chelem (palier 6/7) par simulations PIMC sur information publique avec seuils résistants au bruit.',
      source: 'PIMC de chelem / Session 372',
    },
  },
};

function localizeCardPlayCatalogItem(
  item: CardPlayRuleCatalogItem,
  taal: OndersteundeTaal
): CardPlayRuleCatalogItem {
  if (taal === 'nl') return item;
  const tr = CARD_PLAY_RULE_TRANSLATIONS[taal]?.[item.id];
  const categoryLabel =
    CARD_PLAY_CATEGORY_LABELS[taal]?.[item.category] ?? item.categoryLabel;
  if (!tr) {
    return {
      ...item,
      categoryLabel,
    };
  }
  return {
    ...item,
    name: tr.name,
    categoryLabel: tr.categoryLabel || categoryLabel,
    description: tr.description,
    source: tr.source,
  };
}

export function getCardPlayRuleCatalog(
  taal: OndersteundeTaal = 'nl'
): readonly CardPlayRuleCatalogItem[] {
  if (taal === 'nl') return CARD_PLAY_RULE_CATALOG;
  return CARD_PLAY_RULE_CATALOG.map((item) => localizeCardPlayCatalogItem(item, taal));
}

export function getCardPlayRuleById(
  id: string,
  taal: OndersteundeTaal = 'nl'
): CardPlayRuleCatalogItem | undefined {
  const item = CARD_PLAY_RULE_CATALOG.find((r) => r.id === id);
  if (!item) return undefined;
  return localizeCardPlayCatalogItem(item, taal);
}

export function getImplementedCardPlayRules(
  taal: OndersteundeTaal = 'nl'
): CardPlayRuleCatalogItem[] {
  return getCardPlayRuleCatalog(taal).filter((item) => item.status === 'implemented');
}

export function getPlannedCardPlayRules(
  taal: OndersteundeTaal = 'nl'
): CardPlayRuleCatalogItem[] {
  return getCardPlayRuleCatalog(taal).filter((item) => item.status === 'planned');
}

export interface CardPlayRuleCatalogStats {
  total: number;
  implemented: number;
  planned: number;
  implementedPercentage: number;
}

export function getCardPlayRuleCatalogStats(
  taal: OndersteundeTaal = 'nl'
): CardPlayRuleCatalogStats {
  const catalog = getCardPlayRuleCatalog(taal);
  const total = catalog.length;
  const implemented = catalog.filter((item) => item.status === 'implemented').length;
  const planned = catalog.filter((item) => item.status === 'planned').length;
  const implementedPercentage = total > 0 ? Math.round((implemented / total) * 100) : 0;

  return {
    total,
    implemented,
    planned,
    implementedPercentage,
  };
}
