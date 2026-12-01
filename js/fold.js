// Einstellungsseiten übersichtlich: Jede Karte mit Überschrift wird aufklappbar. Beim ersten Besuch sind nur die
// wichtigsten Karten offen, der Rest ist eingeklappt; was der Nutzer auf- oder zuklappt, merkt sich die App.
const KEY = 'vvFold';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
const store = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } };
// Seite → Kartentitel, die anfangs offen sind (Anfang des Titels genügt)
export const OPEN = {
  profile: ['Fahrer', 'Trainer', '🎨 Avatar'],
  ridesettings: ['Anzeige'],
  sound: ['Ton', 'Musik'],
  notify: ['Benachrichtigungen', 'Privatsphäre'],
  appsettings: ['Erscheinungsbild'],
  connect: ['Strava', 'Cloud-Speicher'],
  devices: [],
};
export function foldCards(root, page, openList = OPEN[page] || []) {
  const st = load();
  for (const card of root.querySelectorAll('.card')) {
    if (card.dataset.fold || card.closest('.modal,.dlg,details.fold')) continue;
    const first = card.firstElementChild; if (!first) continue;
    const head = first.matches('h2') ? first : first.matches('.row') && first.querySelector(':scope > h2') ? first : null;
    if (!head || card.children.length < 2) continue;
    const title = head.querySelector('h2')?.textContent.trim() || head.textContent.trim(), k = page + ':' + title.replace(/\s+/g, ' ').slice(0, 50);
    const det = document.createElement('details'), sum = document.createElement('summary'), body = document.createElement('div');
    det.className = 'fold'; body.className = 'foldbody';
    sum.append(head); while (card.firstChild) body.append(card.firstChild);
    det.append(sum, body); card.append(det); card.dataset.fold = '1'; card.classList.add('foldcard');
    det.open = k in st ? !!st[k] : openList.some(t => title.startsWith(t));
    det.addEventListener('toggle', () => { const s = load(); s[k] = det.open; store(s); });
  }
}
// Alle Karten der Seite auf- oder zuklappen
export function foldAll(root, open) { for (const d of root.querySelectorAll('details.fold')) d.open = open; }
