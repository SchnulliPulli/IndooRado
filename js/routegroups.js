// Streckengruppen und Kategorien für die Streckenliste.
// Ähnliche Strecken stehen als eine Karte mit Varianten da. Jede Variante behält ihre alte Strecken-ID, damit
// Bestzeiten, Geister, Bergkönig-Wertungen, Abzeichen, Etappenrennen und der Verlauf unverändert weiterlaufen.
export const GROUPS = [
  { id: 'g-alpen', name: 'Alpen', icon: '🏔️', desc: 'Pässe, Gletscher und Königsetappen im Hochgebirge.', v: [['b-pass', 'Passo Bianco'], ['b-glacier', 'Gletscherstraße'], ['b-gipfel', 'Berühmte Berge'], ['b-tour', 'Königsetappe'], ['b-alps3', 'Drei Pässe']] },
  { id: 'g-mittel', name: 'Mittelgebirge', icon: '🌳', desc: 'Hügel, Wald und Dörfer – je nach Jahreszeit.', v: [['b-hills', 'Sommer'], ['b-forest', 'Herbst'], ['b-winter', 'Winter'], ['b-mix', 'Gemischter Belag']] },
  { id: 'g-offroad', name: 'Offroad', icon: '🚵', desc: 'Schotter, Feldweg, Singletrail und Grat.', v: [['b-gravel', 'Gravel'], ['b-feldweg', 'Feldweg'], ['b-trail', 'Singletrail'], ['b-grat', 'Gipfelgrat']] },
  { id: 'g-meer', name: 'Am Meer', icon: '🌊', desc: 'Küstenstraßen, Strände und Inseln.', v: [['b-coast', 'Küstenstraße'], ['b-rio', 'Rio'], ['b-piraten', 'Pirateninsel']] },
  { id: 'g-nord', name: 'Nordland', icon: '🛶', desc: 'Fjorde, Nadelwald und Nordlicht.', v: [['b-fjord', 'Fjordrunde'], ['b-wikinger', 'Wikinger']] },
  { id: 'g-flach', name: 'Flach & schnell (ERG)', icon: '⚡', desc: 'Kaum Höhenmeter – ideal für Intervalle und ERG-Workouts.', v: [['b-lake', 'Seenrunde'], ['b-flat', 'Provence-Achter']] },
];
export const GROUP_OF = Object.fromEntries(GROUPS.flatMap(g => g.v.map(([id, label]) => [id, { g, label }])));

// Kategorien (Filter oben in der Liste)
export const CATS = [['real', 'Echt & Training'], ['adv', 'Abenteuer'], ['fant', 'Fantasie'], ['hall', 'Halle'], ['own', 'Eigene']];
const ADV = ['b-jungle', 'b-burg', 'b-rom', 'b-wikinger', 'b-piraten', 'b-nil', 'b-wunder', 'b-savanne', 'b-zeitreise', 'b-afrika'],
  FANT = ['b-mond', 'b-weltall', 'b-marianen', 'b-dino', 'b-candy', 'b-wolken', 'b-lava', 'b-pilze', 'b-fantasie', 'b-portal', 'b-spielzeug'], HALL = ['b-spin'];
export const catOf = r => !r.builtin ? 'own' : HALL.includes(r.id) ? 'hall' : FANT.includes(r.id) ? 'fant' : ADV.includes(r.id) ? 'adv' : 'real';
