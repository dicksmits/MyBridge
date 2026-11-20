// scripts/inspect-bridgeplus-detail.mjs
const tournooiId = process.argv[2] || 'S202725';

// 1. Inspecteer pagina 2..5 van bookText.xml
const xmlRes = await fetch(
  `https://trf.bridgeplus.com/SIM_REALBRIDGE/${tournooiId}-LV/files/search/bookText.xml`
);
const xml = await xmlRes.text();
const pages = [...xml.matchAll(/<page Index="(\d+)"><!\[CDATA\[([\s\S]*?)\]\]><\/page>/g)];
console.log(`Aantal pagina's in bookText.xml: ${pages.length}`);
for (const p of pages.slice(1, 5)) {
  console.log(`\n--- PAGINA ${p[1]} ---`);
  console.log(p[2].replace(/\n{3,}/g, '\n\n').slice(0, 1400));
}

// 2. Inspecteer waar de borddata in board/S202725 staan
const boardRes = await fetch(
  `https://www.bridgeplus.com/nos-simultanes/resultats/?p=board/${tournooiId}`
);
const html = await boardRes.text();
console.log('\n====================================');
const idx = html.search(/Donne|Board\s*1|N:|deal|fr0|depot\/sim|admin-ajax|bridgeplus/i);
console.log('Eerste match rond index:', idx);
if (idx !== -1) {
  console.log(html.slice(Math.max(0, idx - 300), idx + 1500));
}
// Zoek ook naar alle <script>-blokken met data
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((m) => m[1].trim())
  .filter((s) => s.length > 200 && /donne|board|score|ajax|json|var\s+/i.test(s));
console.log(`\nRelevante inline scripts: ${scripts.length}`);
scripts.slice(0, 3).forEach((s, i) => {
  console.log(`\n--- SCRIPT ${i + 1} (lengte ${s.length}) ---`);
  console.log(s.slice(0, 1200));
});
