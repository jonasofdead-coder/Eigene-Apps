// Suche, Filter und Datumstexte.
import { euro, deutsch, nurJahr, absenderKurz, leseform, abstand } from './extrakt.js';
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

const ohnePunkt = s => s.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1');
/** Wörter der Suche, ohne Satzzeichen und Währung. */
const suchworte = s => { const w = norm(s).replace(/€/g, ' ').split(/\s+/).map(x => x.replace(/^["'(„]+|["')“.,;:!?]+$/g, '')).filter(Boolean); return w.some(x => /\d/.test(x)) ? w.filter(x => !/^eur(o)?$/.test(x)) : w; };
/** Andere Schreibweisen für dasselbe: 386.75 und 386,75, 15.1.27 und 15.01.2027, oelwechsel und ölwechsel. */
function formen(x) {
  const d = x.match(/^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}|\d{2}))?$/), v = [x]; if (d) v.push(`${d[1].padStart(2, '0')}.${d[2].padStart(2, '0')}.${d[3] ? (d[3].length === 2 ? '20' : '') + d[3] : ''}`);
  if (/^[\d.,]+$/.test(x)) { v.push(ohnePunkt(x)); if (/^\d+\.\d{1,2}$/.test(x)) v.push(x.replace('.', ',')); } else if (/[aou]e/.test(x)) v.push(x.replace(/([aou])e/g, '$1')); return [...new Set(v)];
}
/** Für Tippfehler: Jedes Suchwort muss einem Wort im Brief fast gleichen. */
export function aehnlich(b, suche, ordnerName) {
  const w = suchworte(suche); if (!w.length) return false; const h = heu(b, ordnerName); h.worte ??= [...new Set(h.alles.split(/[^a-z0-9]+/))].filter(x => x.length > 3);
  return w.every(x => formen(x).some(y => h.alles.includes(y)) || (x.length > 4 && /^[a-z-]+$/.test(x) && h.worte.some(y => abstand(x, y) <= (x.length > 7 ? 2 : 1))));
}
const speicher = new WeakMap();
function heu(b, name) {
  let h = speicher.get(b); if (h?.name === name) return h;
  const d = [b.angekommen, b.briefdatum, b.aufgabe?.frist].filter(Boolean).map(x => `${deutsch(x)} ${monat(x)}`);
  const kopf = norm([b.titel, b.absender, name, b.art, b.kurz, b.notiz, b.aufgabe?.text, b.betrag != null ? `${euro(b.betrag)} ${b.betrag.toFixed(2).replace('.', ',')}` : '', ...d, ...(b.nummern || []).map(n => n.name + ' ' + n.wert)].join(' \n '));
  speicher.set(b, h = { name, kopf, alles: kopf + '\n' + ohnePunkt(norm(b.text)), dicht: norm((b.nummern || []).map(n => n.wert).join('|')).replace(/[^a-z0-9|]/g, '') }); return h;
}
export function passt(b, f, ordnerName) {
  if (f.jahr && jahrVon(b) !== f.jahr) return false; if (f.ordner && b.ordner !== f.ordner) return false; if (f.art && b.art !== f.art) return false; if (f.status && status(b) !== f.status) return false;
  const w = suchworte(f.suche); if (!w.length) return true;
  const h = heu(b, ordnerName); return w.every(x => formen(x).some(y => h.alles.includes(y))) || (/\d{4}/.test(f.suche) && h.dicht.includes(norm(f.suche).replace(/[^a-z0-9]/g, '')));
}
/** Kurze Textstelle um den Treffer, wenn das Wort nur im Brieftext vorkommt. */
export function fundstelle(b, suche, ordnerName) {
  const w = suchworte(suche).filter(x => x.length > 1).flatMap((x, i, l) => { const h = heu(b, ordnerName); return formen(x).some(y => h.kopf.includes(y)) ? [] : formen(x).filter(y => h.alles.includes(y)); }); if (!w.length || !b.text) return null; const h = heu(b, ordnerName); const x = w.find(x => !h.kopf.includes(x)); if (!x) return null;
  for (const z of b.text.split('\n')) { const n = [...z].map(norm); let s = '', i = -1; const pos = []; n.forEach((c, k) => { for (const q of c) { pos.push(k); s += q; } }); i = s.indexOf(x); if (i < 0) continue;
    const a = pos[i], e = pos[i + x.length - 1] + 1, c = [...z], l = Math.max(0, a - 26); return { vor: (l ? '… ' : '') + c.slice(l, a).join('').replace(/\t/g, ' '), treffer: c.slice(a, e).join(''), nach: c.slice(e, e + 50).join('').replace(/\t/g, ' ') + (c.length > e + 50 ? ' …' : '') }; }
  return null;
}
export const sortiert = l => [...l].sort((a, b) => b.angekommen.localeCompare(a.angekommen) || b.angelegt - a.angelegt);
export function gruppiert(l, schl) { const m = new Map(); for (const b of l) { const k = schl(b); (m.get(k) || m.set(k, []).get(k)).push(b); } return [...m]; }

/** Unterordner entstehen von selbst: einer je Absender. "Muster", "Muster GmbH" und "Muster Gruppe" sind derselbe. */
// Wörter, die nur sagen, was für eine Stelle es ist. Erst mit einem Eigennamen dahinter ist ein Absender eindeutig.
const alsMenge = t => new Set(t.split(' ').map(leseform)), GATTUNG = alsMenge('stadt gemeinde markt landkreis finanzamt stadtwerke landratsamt amtsgericht sparkasse volksbank raiffeisenbank hochschule universitat schule gymnasium autohaus hausverwaltung praxis kanzlei dr firma deutsche technische staatliche industrie bundesamt verein amt bank vr klinikum klinik krankenhaus zahnarztpraxis arztpraxis zahnarzt apotheke rechtsanwalt rechtsanwalte steuerberater versicherung krankenkasse telekom kfz meisterbetrieb bezirk landesamt jobcenter agentur arbeit grundschule realschule mittelschule berufsschule akademie universitatsklinikum'), FUELL = alsMenge('fur und der die das des von am an im in angewandte wissenschaften');
export function unterordner(l) {
  const worte = s => norm(absenderKurz(s)).split(/[^a-z0-9]+/).filter(Boolean).map(leseform), kern = w => w.filter(q => !FUELL.has(q)), gattung = w => w.every(q => GATTUNG.has(q)), zahl = new Map(), gr = []; for (const b of l) zahl.set(b.absender || '', (zahl.get(b.absender || '') || 0) + 1);
  const namen = [...zahl.keys()].filter(Boolean).map(n => ({ n, w: worte(n) })).sort((a, b) => a.w.length - b.w.length || zahl.get(b.n) - zahl.get(a.n) || a.n.localeCompare(b.n));
  // Derselbe Absender, wenn der längere Name so beginnt ("Muster Gruppe"), dieselben Wörter umgestellt sind ("BKK Muster"), ein Kürzel davorsteht ("SWA Stadtwerke Adorf") oder nur der Beruf dazukommt.
  const gleich = (a, b) => { const g = kern(a), x = kern(b), n = x.length - g.length, ende = n > 0 && g.length > 1 && g.every((q, i) => q === x[n + i]); return !!g.length && ((!gattung(g) && g.every((q, i) => q === x[i])) || (g.length === x.length && [...g].sort().join() === [...x].sort().join()) || (ende && (gattung(x.slice(0, n)) || (n === 1 && x[0].length > 1 && x[0].length < 5 && x[0][0] === g[0][0])))); };
  for (const x of namen) { const k = x.w.join(' '), g = gr.find(g => gleich(g.w, x.w)); if (g) g.namen.push(x.n); else gr.push({ id: k || x.n, w: x.w, namen: [x.n] }); }
  const fertig = gr.map(g => ({ id: g.id, name: [...g.namen].sort((a, b) => zahl.get(b) - zahl.get(a) || a.length - b.length)[0], briefe: l.filter(b => g.namen.includes(b.absender)) })).sort((a, b) => b.briefe.length - a.briefe.length || a.name.localeCompare(b.name));
  if (zahl.has('')) fertig.push({ id: '-', name: 'Ohne Absender', briefe: l.filter(b => !b.absender) }); return fertig;
}
