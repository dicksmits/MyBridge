/**
 * Gestructureerde biedtheorie-lesbrief op basis van NBB Biedermeijer
 * Blauw 5 (De strijd om de deelscore / Balancen) en Blauw 6 (Uitnemen).
 *
 * Alle platte teksten bevatten bewust geen markdown-opmaak (zoals **)
 * zodat ze direct bruikbaar zijn voor PDF-scripts en UI-weergave.
 */

export interface MeertaligeTekst {
  nl: string;
  en: string;
  fr: string;
}

export interface LesbriefSectie {
  id: string;
  titel: string;
  bron: string;
  samenvatting: string;
  kernprincipes: readonly string[];
}

export interface LesbriefVoorbeeld {
  id: string;
  titel: string;
  thema: 'balancen' | 'uitnemen';
  kwetsbaarheid: string;
  hand: string;
  biedverloop: string;
  aanbevolenBod: string;
  toelichting: string;
}

export interface LesbriefQuizVraag {
  id: string;
  thema: 'balancen' | 'uitnemen';
  vraag: string;
  opties: readonly string[];
  juistAntwoordIndex: number;
  uitleg: string;
}

export interface BiedtheorieLesbrief {
  id: string;
  titel: MeertaligeTekst;
  subtitel: MeertaligeTekst;
  samenvatting: MeertaligeTekst;
  bronnen: readonly string[];
  secties: readonly LesbriefSectie[];
  voorbeelden: readonly LesbriefVoorbeeld[];
  quizvragen: readonly LesbriefQuizVraag[];
}

export const LESBRIEF_BALANCEN_EN_UITNEMEN: BiedtheorieLesbrief = {
  id: 'nbb-blauw-5-6-balancen-en-uitnemen',
  titel: {
    nl: 'Balancen, de strijd om de deelscore en Uitnemen',
    en: 'Balancing, Partscore Competition and Sacrificing',
    fr: 'Réveil, bataille des partielles et Défense (Sacrifice)',
  },
  subtitel: {
    nl: 'NBB Biedermeijer Blauw 5 (De strijd om de deelscore) & Blauw 6 (Uitnemen)',
    en: 'NBB Biedermeijer Blue 5 (Partscore Competition) & Blue 6 (Sacrificing)',
    fr: 'NBB Biedermeijer Bleu 5 (La bataille des partielles) & Bleu 6 (La défense)',
  },
  samenvatting: {
    nl: 'Praktische handleiding voor competitief bieden op deelscore- en mancheniveau: het verschil tussen sandwichpositie en uitpaspositie, de misfit-vuistregel, heropeningsdoublet, Unusual 2SA, het liftprincipe en verantwoord uitnemen inclusief Unusual 4SA.',
    en: 'Practical guide to competitive bidding at partscore and game level: sandwich vs. balancing seat, misfit caution, reopening double, Unusual 2NT, the push principle, and sound sacrifices including Unusual 4NT.',
    fr: 'Guide pratique des enchères compétitives au niveau de la partielle et de la manche : position en sandwich vs. réveil, prudence en misfit, contre de réveil, 2SA bicolore, principe du palier supérieur et défenses saines dont 4SA bicolore.',
  },
  bronnen: [
    'NBB Biedermeijer Blauw 5 — De strijd om de deelscore (Balancen)',
    'NBB Biedermeijer Blauw 6 — Uitnemen (Redbod / Sacrifice)',
  ],
  secties: [
    {
      id: 'balancen-deelscore',
      titel: 'Deel 1 — Balancen en de strijd om de deelscore (Blauw 5)',
      bron: 'NBB Biedermeijer Blauw 5',
      samenvatting:
        'Laat de tegenpartij niet rustig op 2-niveau spelen zodra zij een fit hebben gevonden. In de uitpaspositie mag je lichter bieden door virtueel 2 tot 3 punten van partner te lenen, terwijl je in de sandwichpositie juist voorzichtig blijft.',
      kernprincipes: [
        'Sandwichpositie versus uitpaspositie: in de sandwichpositie (bijvoorbeeld na 1♣ – Pas – 1♥ – ?) is de openaar nog onbeperkt en kan partner weinig hebben; kom daar niet licht tussen. In de uitpaspositie (bijvoorbeeld na 1♥ – Pas – 2♥ – Pas – Pas – ?) hebben de tegenstanders hun kracht begrensd op circa 19–22 punten, dus heeft jouw partner automatisch punten over.',
        'De misfit-vuistregel ("zij geen fit, wij ook geen fit"): als de tegenpartij eindigt in 1SA of een misfitcontract (zoals 1♥ – Pas – 1SA – Pas – Pas), hebben zij geen fit. Dat betekent meestal dat ook ons paar geen goede fit heeft; pas met een lichte hand en heropen alleen met volle openingskracht (13+ HCP) of een sterke 6-kaart.',
        'Wapens in de uitpaspositie: gebruik het heropeningsdoublet (X) vanaf circa 8–10 HCP met kortheid in de vijandelijke kleur en steun voor de ongeboden kleuren; een natuurlijk kleurvolgbod (zoals 2♠ na 1♥ – Pas – 2♥ – Pas – Pas); 1SA in de uitpaspositie met 11–14 HCP evenwichtig en een dekking na 1-in-kleur – Pas – Pas; en Unusual 2SA (alert) na 1♥ – Pas – 2♥ – Pas – Pas of 1♠ – Pas – 2♠ – Pas – Pas voor beide lage kleuren (♣ en ♦).',
        'Het liftprincipe: het belangrijkste doel van balancen is de tegenpartij een trede omhoog duwen (van 2♥ naar 3♥ of van 2♠ naar 3♠) zodat zij sneller down gaan of op een ongemakkelijk niveau belanden. Is dat gelukt en past je partner, bied dan niet nog een keer zonder extra troeflengte of sterke verdeling.',
      ],
    },
    {
      id: 'uitnemen-redbod',
      titel: 'Deel 2 — Uitnemen en verantwoord redbieden (Blauw 6)',
      bron: 'NBB Biedermeijer Blauw 6',
      samenvatting:
        'Uitnemen betekent bewust een contract bieden dat waarschijnlijk down gaat, omdat de verwachte straf lager is dan de manchescore van de tegenpartij. Kwetsbaarheid, troeffit en gebrek aan tegenspel geven de doorslag.',
      kernprincipes: [
        'Kwetsbaarheid is beslissend: bij gunstige kwetsbaarheid (wij niet-kwetsbaar tegen zij kwetsbaar) mag een gedoubleerd redbod tot 3 down gaan (-500 tegen -620 manche = winst, en 2 down = -300 is ruime winst). Bij gelijke kwetsbaarheid loont uitnemen alleen als je maximaal 2 down gaat (niet-kwetsbaar -300 tegen -420; kwetsbaar -500 tegen -620). Bij ongunstige kwetsbaarheid (wij kwetsbaar tegen zij niet-kwetsbaar) vrijwel nooit uitnemen, want 2 down gedoubleerd kost al -500 tegen slechts -420.',
        'Handevaluatie voor een redbod: zoek een grote troeffit (minstens 9 troeven samen) en onregelmatige verdeling waarmee je slagen kunt winnen door introeven. Honneurs als Heer, Vrouw en Boer in je eigen lange kleuren zijn ideaal; veel verdedigende Azen in nevenkleuren of lengte met honneurs in de vijandelijke troefkleur wijzen juist op tegenspelen in plaats van uitnemen.',
        'Wees alert op een dubbele snit of ongunstige zitsel tegen de tegenpartij: heb je zelf drie of vier kaarten in hun troefkleur (bijvoorbeeld Vrouw-Boer-klein achter de openaar), dan kan hun manche juist down gaan doordat een snit mislukt. Pas dan liever in plaats van ze te redden.',
        'Wapens bij het uitnemen: bied 4♠ over 4♥ of 5♣/5♦ over 4♥/4♠ zodra de fit vaststaat bij gunstige kwetsbaarheid. Met een 5-5 of beter in beide lage kleuren (♣ en ♦) en kortheid in hun hoge kleur is Unusual 4SA (alert) een krachtig redbod waarmee partner de beste lage kleur (5♣ of 5♦) kiest.',
      ],
    },
  ],
  voorbeelden: [
    {
      id: 'vb-1-sandwich-vs-uitpas',
      titel: 'Voorbeeld 1 — Sandwichpositie versus uitpaspositie',
      thema: 'balancen',
      kwetsbaarheid: 'Allen niet-kwetsbaar',
      hand: '♠ H 10 8 5 2  ♥ 7 3  ♦ A 9 4  ♣ V 6 2 (9 HCP)',
      biedverloop: 'Scenario A: 1♣ – Pas – 1♥ – ?   |   Scenario B: 1♥ – Pas – 2♥ – Pas – Pas – ?',
      aanbevolenBod: 'Scenario A: Pas   |   Scenario B: 2♠',
      toelichting:
        'In Scenario A (sandwichpositie) is de openaar nog onbeperkt en de schoppenkleur bevat slechts een enkele Heer; passen is verstandig. In Scenario B (uitpaspositie) hebben de tegenstanders een hartenfit op 2-niveau gevonden en zijn beide handen begrensd. Nu leen je virtueel 2–3 punten van partner en balanceer je actief met 2♠.',
    },
    {
      id: 'vb-2-misfit-vuistregel',
      titel: 'Voorbeeld 2 — De misfit-vuistregel na 1♥ – Pas – 1SA',
      thema: 'balancen',
      kwetsbaarheid: 'Allen niet-kwetsbaar',
      hand: '♠ H V 8 3  ♥ 6  ♦ B 9 5 2  ♣ H 10 7 4 (9 HCP)',
      biedverloop: '1♥ – Pas – 1SA – Pas – Pas – ?',
      aanbevolenBod: 'Pas',
      toelichting:
        'Na 1♥ – Pas – Pas zou je met deze 4-1-4-4 en 9 HCP graag een heropeningsdoublet geven. Na 1♥ – Pas – 1SA – Pas – Pas hebben de tegenstanders echter geen hartenfit. Volgens de regel "zij geen fit, wij ook geen fit" laat je hen rustig 1SA spelen en heropen je alleen met volle openingskracht (13+ HCP).',
    },
    {
      id: 'vb-3-unusual-2sa-uitpas',
      titel: 'Voorbeeld 3 — Unusual 2SA in de uitpaspositie',
      thema: 'balancen',
      kwetsbaarheid: 'Allen niet-kwetsbaar',
      hand: '♠ 6  ♥ 8 4  ♦ H B 9 5 2  ♣ A V 10 7 3 (10 HCP)',
      biedverloop: '1♠ – Pas – 2♠ – Pas – Pas – ?',
      aanbevolenBod: '2SA (alert: beide lage kleuren ♣ en ♦)',
      toelichting:
        'De tegenstanders zijn gestopt in 2♠ met een duidelijke schoppenfit. Met 5-5 in ♣ en ♦ en singleton ♠ wil je niet voor 2♠ passen, maar ook niet gokken tussen 3♣ en 3♦. Unusual 2SA vraagt partner om zijn beste lage kleur op 3-niveau te kiezen.',
    },
    {
      id: 'vb-4-liftprincipe',
      titel: 'Voorbeeld 4 — Het liftprincipe respecteren',
      thema: 'balancen',
      kwetsbaarheid: 'Allen niet-kwetsbaar',
      hand: '♠ H V 9 5 2  ♥ 8 4  ♦ A 7 3  ♣ B 6 2 (10 HCP)',
      biedverloop: '1♥ – Pas – 2♥ – Pas – Pas – 2♠ – 3♥ – Pas – Pas – ?',
      aanbevolenBod: 'Pas',
      toelichting:
        'Je 2♠-balancering heeft haar werk gedaan: de tegenpartij zit een trede hoger in 3♥ en partner kon over 3♥ niet vrijwillig naar 3♠ verhogen. Bied niet nogmaals met een gewone 5-kaart en evenwichtige bijverdeling; tevreden passen wint op de lange termijn de meeste punten.',
    },
    {
      id: 'vb-5-uitnemen-en-unusual-4sa',
      titel: 'Voorbeeld 5 — Verantwoord uitnemen met 4♠ en Unusual 4SA',
      thema: 'uitnemen',
      kwetsbaarheid: 'Wij niet-kwetsbaar, zij kwetsbaar (gunstig)',
      hand: '♠ 4  ♥ 8 3  ♦ H V 10 6 2  ♣ H B 9 5 3 (9 HCP)',
      biedverloop: '1♠ – Pas – 4♠ – ?',
      aanbevolenBod: '4SA (alert: beide lage kleuren ♣ en ♦ als redbod)',
      toelichting:
        'Bij gunstige kwetsbaarheid is de kans groot dat 4♠ gemaakt wordt (-620). Je hebt nul Azen voor het tegenspel, een singleton schoppen om te introeven en 5-5 met Heer-Vrouw en Heer-Boer in de lage kleuren. Met Unusual 4SA kies je samen met partner het beste redbod (5♣ of 5♦): zelfs 3 down gedoubleerd (-500) levert winst op. Bij ongunstige kwetsbaarheid pas je met dezelfde hand.',
    },
  ],
  quizvragen: [
    {
      id: 'q1-uitpas-vs-sandwich',
      thema: 'balancen',
      vraag: 'Waarom mag je in de uitpaspositie (na 1♥ – Pas – 2♥ – Pas – Pas) lichter bieden dan in de sandwichpositie (na 1♣ – Pas – 1♥)?',
      opties: [
        'Omdat de tegenpartij in de uitpaspositie haar kracht al heeft begrensd, waardoor partner automatisch punten over heeft.',
        'Omdat een heropeningsbod in de uitpaspositie altijd mancheforcing is.',
        'Omdat je in de sandwichpositie nooit een 5-kaart mag bieden.',
      ],
      juistAntwoordIndex: 0,
      uitleg:
        'Zodra tegenstanders op 2-niveau stoppen, bezitten zij samen ruwweg 19–22 HCP; de overige punten zitten bij partner, zodat je virtueel 2 tot 3 punten van partner mag lenen.',
    },
    {
      id: 'q2-misfit',
      thema: 'balancen',
      vraag: 'Het bieden verloopt 1♥ – Pas – 1SA – Pas – Pas – ?. Je hebt 9 HCP met ♠ H V 8 3  ♥ 6  ♦ B 9 5 2  ♣ H 10 7 4. Wat bied je?',
      opties: [
        'Doublet (X) om de deelscore op te eisen.',
        'Pas, want zij hebben geen fit en wij meestal ook niet.',
        '2♣ als goedkoopste 4-kaart.',
      ],
      juistAntwoordIndex: 1,
      uitleg:
        'Na 1♥ – Pas – 1SA – Pas – Pas geldt de misfit-vuistregel: zij hebben geen fit, dus wij waarschijnlijk ook niet. Heropen pas vanaf volle openingskracht (13+ HCP).',
    },
    {
      id: 'q3-unusual-2sa',
      thema: 'balancen',
      vraag: 'Wat betekent 2SA in de uitpaspositie na 1♠ – Pas – 2♠ – Pas – Pas – 2SA?',
      opties: [
        '18–19 HCP evenwichtig met dubbele schoppenstop.',
        'Unusual 2SA: tweekleurenspel in beide lage kleuren (♣ en ♦), partner kiest 3♣ of 3♦.',
        'Vraag naar azen en koningen.',
      ],
      juistAntwoordIndex: 1,
      uitleg:
        'Met een sterke evenwichtige hand zou je eerst doubleren. Een direct 2SA-bod in uitpaspositie na 2♥ of 2♠ is Unusual 2SA voor beide lage kleuren (♣ en ♦).',
    },
    {
      id: 'q4-liftprincipe',
      thema: 'balancen',
      vraag: 'Je balanceerde met 2♠ na 1♥ – Pas – 2♥ – Pas – Pas. De tegenpartij biedt 3♥ en je partner past. Je hebt een gewone 5-kaart ♠ en 10 HCP. Wat doe je volgens het liftprincipe?',
      opties: [
        'Passen: de tegenpartij zit al een trede hoger, je doel is bereikt.',
        'Altijd 3♠ bieden om het contract terug te winnen.',
        'Strafdoubleren omdat ze een niveau hoger zijn gegaan.',
      ],
      juistAntwoordIndex: 0,
      uitleg:
        'Het liftprincipe zegt dat je tevreden past zodra de tegenpartij een niveau omhoog is geduwd en partner niet vrijwillig heeft gesteund.',
    },
    {
      id: 'q5-kwetsbaarheid-uitnemen',
      thema: 'uitnemen',
      vraag: 'Bij welke kwetsbaarheid is uitnemen op 4- of 5-niveau tegen een vijandelijke manche (zoals 4♥ of 4♠) het meest aantrekkelijk?',
      opties: [
        'Ongunstig: wij kwetsbaar, zij niet-kwetsbaar.',
        'Gunstig: wij niet-kwetsbaar, zij kwetsbaar.',
        'Kwetsbaarheid maakt voor uitnemen geen verschil.',
      ],
      juistAntwoordIndex: 1,
      uitleg:
        'Niet-kwetsbaar tegen kwetsbaar levert zelfs 3 down gedoubleerd (-500) winst op tegen een gemaakte kwetsbare manche (-620). Andersom kost 2 down gedoubleerd (-500) direct meer dan hun niet-kwetsbare manche (-420).',
    },
    {
      id: 'q6-handevaluatie-uitnemen',
      thema: 'uitnemen',
      vraag: 'Welke eigenschap maakt een hand juist ONGESCHIKT om uit te nemen tegen 4♥?',
      opties: [
        'Een 9-kaart fit in ♠ met een singleton ♥ en Heer-Vrouw in je lange kleur.',
        'Twee neven-Azen en een 3-kaart ♥ met Vrouw-Boer waardoor een snit in hun kleur kan mislukken.',
        'Een 5-5 verdeling in ♣ en ♦ bij gunstige kwetsbaarheid zonder Azen.',
      ],
      juistAntwoordIndex: 1,
      uitleg:
        'Defensieve Azen en lengte met honneurs in de vijandelijke troefkleur vergroten de kans dat je 4♥ down speelt. Uitnemen doe je met aanvallende verdeling (introeven) en weinig tegenspel.',
    },
  ],
};

/**
 * Genereert een schone platte-tekstweergave van de lesbrief zonder markdown-opmaak (**),
 * direct geschikt voor PDF-scripts en drukwerk.
 */
export function genereerLesbriefPlatteTekst(lesbrief: BiedtheorieLesbrief): string {
  const regels: string[] = [];

  regels.push(lesbrief.titel.nl);
  regels.push(lesbrief.subtitel.nl);
  regels.push('');
  regels.push(lesbrief.samenvatting.nl);
  regels.push('');
  regels.push('Bronnen:');
  for (const bron of lesbrief.bronnen) {
    regels.push(`- ${bron}`);
  }
  regels.push('');

  for (const sectie of lesbrief.secties) {
    regels.push(sectie.titel);
    regels.push(`Bron: ${sectie.bron}`);
    regels.push(sectie.samenvatting);
    regels.push('Kernprincipes:');
    sectie.kernprincipes.forEach((principe, idx) => {
      regels.push(`${idx + 1}. ${principe}`);
    });
    regels.push('');
  }

  regels.push('Voorbeeldspellen en biedverlopen');
  regels.push('');
  for (const vb of lesbrief.voorbeelden) {
    regels.push(vb.titel);
    regels.push(`Kwetsbaarheid: ${vb.kwetsbaarheid}`);
    regels.push(`Hand: ${vb.hand}`);
    regels.push(`Biedverloop: ${vb.biedverloop}`);
    regels.push(`Aanbevolen bod: ${vb.aanbevolenBod}`);
    regels.push(`Toelichting: ${vb.toelichting}`);
    regels.push('');
  }

  regels.push('Quizvragen met antwoorden');
  regels.push('');
  lesbrief.quizvragen.forEach((q, idx) => {
    regels.push(`Vraag ${idx + 1}: ${q.vraag}`);
    q.opties.forEach((optie, optIdx) => {
      const letter = String.fromCharCode(65 + optIdx);
      regels.push(`  ${letter}. ${optie}`);
    });
    const juisteLetter = String.fromCharCode(65 + q.juistAntwoordIndex);
    regels.push(`Antwoord: ${juisteLetter} — ${q.uitleg}`);
    regels.push('');
  });

  return regels.join('\n').trim();
}
