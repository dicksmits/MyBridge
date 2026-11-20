// scripts/inspect-bridgeplus.mjs
const tournooiId = process.argv[2] || 'S202725';

const urls = [
  `https://www.bridgeplus.com/nos-simultanes/resultats/?p=clubs/${tournooiId}`,
  `https://www.bridgeplus.com/nos-simultanes/resultats/?p=board/${tournooiId}`,
  `https://trf.bridgeplus.com/SIM_REALBRIDGE/${tournooiId}-LV/mobile/index.html`,
  `https://trf.bridgeplus.com/SIM_REALBRIDGE/${tournooiId}-LV/mobile/javascript/config.js`,
  `https://trf.bridgeplus.com/SIM_REALBRIDGE/${tournooiId}-LV/files/search/bookText.xml`,
];

for (const url of urls) {
  console.log('\n====================================');
  console.log('URL:', url);
  try {
    const res = await fetch(url);
    console.log('Status:', res.status, res.headers.get('content-type'));
    const text = await res.text();
    console.log('Lengte:', text.length, 'tekens');

    // Zoek naar interessante links, API-aanroepen, PBN/DUP of spelteksten
    const matches = text.match(
      /(https?:\/\/[^\s"'<>]+|ajax[^\s"'<>]*|api[^\s"'<>]*|\.pbn|\.dup|\.xml|\.json|Donne\s*1|Nord|Sud|Est|Ouest)/gi
    );
    if (matches) {
      console.log('Gevonden patronen (eerste 25):', [...new Set(matches)].slice(0, 25));
    }
    console.log('Fragment (eerste 500 tekens):\n', text.slice(0, 500));
  } catch (err) {
    console.log('Fout:', err.message);
  }
}
