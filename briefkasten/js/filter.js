// Suche, Filter und Datumstexte.
import { euro, deutsch, nurJahr, absenderKurz, abstand } from './extrakt.js';
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], KURZ = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
export const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const tag = s => nurJahr(s) ? s : s ? `${+s.slice(8)}. ${KURZ[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '';
export const monat = s => nurJahr(s) ? s : `${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
export const tageBis = (s, h = heute()) => Math.round((Date.parse(s) - Date.parse(h)) / 864e5);
export function fristText(s, h = heute()) { const n = tageBis(s, h); return n < 0 ? `überfällig seit ${tag(s)}` : n === 0 ? 'heute fällig' : n === 1 ? 'morgen fällig' : n < 15 ? `noch ${n} Tage` : `bis ${tag(s)}`; }
/** Text neben einer Aufgabe, dazu die passende Farbe. */
export function stand(a, lang) { if (a.erledigt) return { t: `Erledigt am ${tag(a.erledigt)}`, k: 'fertig' }; if (a.alt) return { t: a.frist ? `war zu erledigen bis ${tag(a.frist)}` : 'war zu erledigen', k: 'alt' }; if (!a.frist) return { t: 'Ohne Frist', k: '' }; const n = tageBis(a.frist); return { t: fristText(a.frist) + (lang && n >= 0 && n < 15 ? `, ${tag(a.frist)}` : ''), k: n < 0 ? 'spaet' : '' }; }
export const norm = s => (s || '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Briefe ohne Datum gehören zu keinem Jahr, außer du hast die Ankunft selbst eingetragen. */
export const OHNE = 'ohne', jahrName = j => j === OHNE ? 'Nicht zuordenbar' : j;
export const jahrVon = b => b.stand !== 'fertig' || b.briefdatum || b.eigen?.includes('angekommen') ? b.angekommen.slice(0, 4) : OHNE;
/** Alle vorkommenden Jahre, das neueste zuerst, "Nicht zuordenbar" ganz am Ende. */
export const jahreVon = l => [...new Set(l.map(jahrVon))].sort((a, b) => (a === OHNE) - (b === OHNE) || b.localeCompare(a));
/** alt = Frist war beim Einscannen eines alten Briefs längst vorbei. Zählt nicht als offen. */
export const status = b => !b.aufgabe || (b.aufgabe.alt && !b.aufgabe.erledigt) ? 'ohne' : b.aufgabe.erledigt ? 'erledigt' : 'offen';

const speicher = new WeakMap();
function heu(b, name) {
  let h = speicher.get(b); if (h) return h;
  const d = [b.angekommen, b.briefdatum, b.aufgabe?.frist].filter(Boolean).map(x => `${deutsch(x)} ${monat(x)}`);
  const kopf = norm([b.titel, b.absender, name, b.art, b.kurz, b.notiz, b.aufgabe?.text, b.betrag != null ? `${euro(b.betrag)} ${String(b.betrag).replace('.', ',')}` : '', ...d, ...(b.nummern || []).map(n => n.name + ' ' + n.wert)].join(' \n '));
  speicher.set(b, h = { kopf, alles: kopf + '\n' + norm(b.text), dicht: norm((b.nummern || []).map(n => n.wert).join('|')).replace(/[^a-z0-9|]/g, '') }); return h;
}
export function passt(b, f, ordnerName) {
  if (f.jahr && jahrVon(b) !== f.jahr) return false; if (f.ordner && b.ordner !== f.ordner) return false; if (f.art && b.art !== f.art) return false; if (f.status && status(b) !== f.status) return false;
  const w = norm(f.suche).split(/\s+/).filter(Boolean); if (!w.length) return true;
  const h = heu(b, ordnerName); return w.every(x => h.alles.includes(x)) || (/\d{4}/.test(f.suche) && h.dicht.includes(norm(f.suche).replace(/[^a-z0-9]/g, '')));
}
/** Kurze Textstelle um den Treffer, wenn das Wort nur im Brieftext vorkommt. */
export function fundstelle(b, suche, ordnerName) {
  const w = norm(suche).split(/\s+/).filter(x => x.length > 1); if (!w.length || !b.text) return null; const h = heu(b, ordnerName); const x = w.find(x => !h.kopf.includes(x)); if (!x) return null;
  for (const z of b.text.split('\n')) { const n = [...z].map(norm); let s = '', i = -1; const pos = []; n.forEach((c, k) => { for (const q of c) { pos.push(k); s += q; } }); i = s.indexOf(x); if (i < 0) continue;
    const a = pos[i], e = pos[i + x.length - 1] + 1, c = [...z], l = Math.max(0, a - 26); return { vor: (l ? '… ' : '') + c.slice(l, a).join('').replace(/\t/g, ' '), treffer: c.slice(a, e).join(''), nach: c.slice(e, e + 50).join('').replace(/\t/g, ' ') + (c.length > e + 50 ? ' …' : '') }; }
  return null;
}
export const sortiert = l => [...l].sort((a, b) => b.angekommen.localeCompare(a.angekommen) || b.angelegt - a.angelegt);
export function gruppiert(l, schl) { const m = new Map(); for (const b of l) { const k = schl(b); (m.get(k) || m.set(k, []).get(k)).push(b); } return [...m]; }

/** Unterordner entstehen von selbst: einer je Absender. "SKF", "SKF GmbH" und "SKF Gruppe" sind derselbe. */
const GATTUNG = /^(stadt|gemeinde|markt|landkreis|finanzamt|stadtwerke|landratsamt|amtsgericht|sparkasse|volksbank|raiffeisenbank|hochschule|universitat|schule|gymnasium|autohaus|hausverwaltung|praxis|kanzlei|dr|firma|deutsche|technische|staatliche|industrie|bundesamt|verein)$/;
export function unterordner(l) {
  const worte = s => norm(absenderKurz(s)).split(/[^a-z0-9]+/).filter(Boolean), zahl = new Map(), gr = []; for (const b of l) zahl.set(b.absender || '', (zahl.get(b.absender || '') || 0) + 1);
  const namen = [...zahl.keys()].filter(Boolean).map(n => ({ n, w: worte(n) })).sort((a, b) => a.w.length - b.w.length || zahl.get(b.n) - zahl.get(a.n) || a.n.localeCompare(b.n));
  for (const x of namen) { const k = x.w.join(' '), g = gr.find(g => (g.w.length && !(g.w.length === 1 && GATTUNG.test(g.w[0])) && g.w.every((q, i) => q === x.w[i])) || (g.id.length > 6 && abstand(g.id, k) < (g.id.length > 18 ? 3 : 2))); if (g) g.namen.push(x.n); else gr.push({ id: k || x.n, w: x.w, namen: [x.n] }); }
  const fertig = gr.map(g => ({ id: g.id, name: [...g.namen].sort((a, b) => zahl.get(b) - zahl.get(a) || a.length - b.length)[0], briefe: l.filter(b => g.namen.includes(b.absender)) })).sort((a, b) => b.briefe.length - a.briefe.length || a.name.localeCompare(b.name));
  if (zahl.has('')) fertig.push({ id: '-', name: 'Ohne Absender', briefe: l.filter(b => !b.absender) }); return fertig;
}
