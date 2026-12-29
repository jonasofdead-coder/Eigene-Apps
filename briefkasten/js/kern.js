// Zustand der App: Briefe laden, anlegen, auslesen, ändern und mit der KI am PC abgleichen.
import * as db from './db.js'; import * as B from './bild.js'; import * as ocr from './ocr.js';
import { auswerten, zusammenfuehren, schluessel, artFinden, wortMuster, euro, nurJahr, erinnern } from './extrakt.js'; import { ORDNER } from './ordner.js'; import { heute, tageBis } from './filter.js';

export const zustand = { bereit: false, briefe: [], einst: { gelernt: {}, eigene: [], name: '', namen: {}, pc: null, kiModus: 'alle', gesichert: null, ansicht: 'liste' }, liest: null, pcDa: null, pcFehler: '', meldung: null };
const hoerer = new Set(); export const abonnieren = f => (hoerer.add(f), () => hoerer.delete(f)); export const neu = () => hoerer.forEach(f => f());
let mt, spaeter = null;
/** Kurze Meldung unten. Ein "Rückgängig" bleibt seine volle Zeit stehen, andere Meldungen kommen danach. */
export function melde(text, aktion, ms = aktion ? 6000 : 3200) {
  if (text && zustand.meldung?.aktion?.text === 'Rückgängig' && aktion?.text !== 'Rückgängig') { spaeter = [text, aktion, ms]; return; }
  clearTimeout(mt); zustand.meldung = text ? { text, aktion } : null; neu(); const naechste = () => { const s = spaeter; spaeter = null; if (s) melde(...s); };
  if (text) mt = setTimeout(() => { zustand.meldung = null; neu(); naechste(); }, ms); else naechste();
}
const nichtGespeichert = e => { console.error(e); melde('Nicht gespeichert. Ist auf dem Gerät noch Platz frei?', null, 8000); throw Object.assign(new Error('Nicht gespeichert.'), { schon: true }); };
export const einstellen = async (k, v) => { const alt = zustand.einst[k]; zustand.einst[k] = v; neu(); await db.einstSetzen(k, v).catch(e => { if (zustand.einst[k] === v) zustand.einst[k] = alt; neu(); nichtGespeichert(e); }); };
export const ordnerAlle = () => [...ORDNER.slice(0, -1), ...zustand.einst.eigene, ORDNER.at(-1)];
export const ordnerVon = id => ordnerAlle().find(o => o.id === id) || ORDNER.at(-1);
/** Nachnamen, unter denen die eigene Post kommt: selbst eingetragen oder mindestens zweimal im Adressfeld gelesen. */
export const eigeneNamen = () => [...new Set([...zustand.einst.name.toLowerCase().split(/[\s,;]+/).filter(n => n.length > 2), ...Object.entries(zustand.einst.namen).filter(e => e[1] > 1).map(e => e[0])])];
export const briefVon = id => zustand.briefe.find(b => b.id === id);

/** Gelöschte Briefe tragen bis zum Aufräumen eine Marke. Wird die App vorher geschlossen, räumt der nächste Start auf. */
async function geladen() { const l = await db.alleBriefe(); for (const b of l) if (b.geloescht && !warten.has(b.id)) db.briefLoeschen(b.id).catch(console.error); return l.filter(b => !b.geloescht); }
export async function starten() {
  for (const k of Object.keys(zustand.einst)) zustand.einst[k] = await db.einstHolen(k, zustand.einst[k]);
  zustand.briefe = await geladen(); zustand.bereit = true; neu(); navigator.storage?.persist?.().catch(() => {});
  verarbeiten(); abgleich(); document.addEventListener('visibilitychange', () => { if (!document.hidden) { verarbeiten(); abgleich(); } });
  setInterval(() => { if (!document.hidden && zustand.einst.pc && zustand.briefe.some(b => b.ki === 'offen' || b.ki === 'beim-pc')) abgleich(); }, 12000);
}
const tausche = (alt, b) => { const i = zustand.briefe.indexOf(alt); if (i < 0) zustand.briefe = [...zustand.briefe, b]; else zustand.briefe = zustand.briefe.with(i, b); neu(); };
/** Zeigt den Brief sofort an und speichert ihn. Klappt das Speichern nicht, steht wieder der alte Stand da, statt etwas Falsches vorzugaukeln. */
async function setze(b) { b = { ...b, geaendert: Date.now() }; const alt = briefVon(b.id); tausche(alt, b); await db.briefSpeichern(b).catch(e => { if (alt && zustand.briefe.includes(b)) tausche(b, alt); nichtGespeichert(e); }); return b; }

/* ---------- Seiten aus Fotos und PDFs ---------- */
export async function seiteBauen(quelle, { ecken, grad = 0, scan = true } = {}) {
  let c = await B.bildLaden(quelle); const e = !scan ? null : ecken === undefined ? B.eckenFinden(c) : ecken;
  c = B.geradeZiehen(c, e); const unscharf = scan && B.istUnscharf(c); if (scan) B.aufhellen(c); if (grad) c = B.drehen(c, grad);
  const blob = await B.alsBlob(c, .92), r = { quelle, ecken: e, zweite: e?.zweite, unscharf, grad, scan, blob, b: c.width, h: c.height, url: URL.createObjectURL(blob) }; c.width = c.height = 0; return r;
}
let pdfjs = null;
export async function dateiZuSeiten(datei, melden = () => {}) {
  if (datei.type !== 'application/pdf' && !/\.pdf$/i.test(datei.name)) { const s = await seiteBauen(datei); if (!s.zweite) return [s]; return [s, await seiteBauen(datei, { ecken: s.zweite })]; }
  pdfjs ??= import('../vendor/pdf/pdf.min.mjs').then(p => (p.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf/pdf.worker.min.mjs', import.meta.url).href, p));
  const p = await pdfjs; let d, auftrag; try { d = await (auftrag = p.getDocument({ data: await datei.arrayBuffer(), isEvalSupported: false })).promise; } catch (e) { pdfjs = e?.name === 'PasswordException' || e?.name === 'InvalidPDFException' ? pdfjs : null; throw new Error(e?.name === 'PasswordException' ? 'Diese PDF ist mit einem Passwort geschützt.' : 'Diese PDF lässt sich nicht öffnen.'); }
  const erg = [], n = Math.min(d.numPages, 30);
  for (let i = 1; i <= n; i++) { melden(i, n); const s = await d.getPage(i), v1 = s.getViewport({ scale: 1 }), v = s.getViewport({ scale: B.SEITE_MAX / Math.max(v1.width, v1.height) }), c = B.leinwand(v.width, v.height), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await s.render({ canvasContext: x, viewport: v, canvas: c }).promise;
    const woerter = []; for (const t of (await s.getTextContent()).items) { if (!t.str?.trim()) continue; const m = p.Util.transform(v.transform, t.transform), h = Math.hypot(m[2], m[3]) || 12, breite = t.width * v.scale; let o = 0; for (const w of t.str.split(/(\s+)/)) { const l = w.length / t.str.length * breite; if (w.trim()) woerter.push({ t: w, k: 99, x0: m[4] + o, x1: m[4] + o + l, y0: m[5] - h * .8, y1: m[5] + h * .2 }); o += l; } }
    const zeilen = ocr.zeilenBilden(woerter, c.width, c.height).map(z => ({ ...z, h: z.h * .72 })), blob = await B.alsBlob(c, .85);
    erg.push({ quelle: blob, ecken: null, grad: 0, scan: false, blob, b: c.width, h: c.height, url: URL.createObjectURL(blob), zeilen: zeilen.reduce((n, z) => n + z.t.length, 0) > 80 ? zeilen : null }); c.width = c.height = 0; }
  const alle = d.numPages; await auftrag.destroy(); if (alle > n) melde(`Nur die ersten ${n} Seiten wurden übernommen.`); return erg;
}
async function kleineBilder(blob) { const c = await B.bildLaden(blob), aus = {}; for (const [k, w, q] of [['t', 380, .7], ['m', 900, .74]]) aus[k] = await (await B.alsBlob(B.verkleinern(c, Math.min(w, c.width)), q)).arrayBuffer(); return aus; }

export async function anlegen(seiten, dazu = {}) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7), bilder = await kleineBilder(seiten[0].blob);
  for (const [i, s] of seiten.entries()) bilder['s' + i] = await s.blob.arrayBuffer();
  const b = { id, angelegt: Date.now(), angekommen: heute(), stand: 'neu', seiten: seiten.map(s => [s.b, s.h]), zeilen: seiten.map(s => s.grad ? null : s.zeilen || null), titel: '', absender: '', ordner: 'sonstiges', art: '', briefdatum: null, betrag: null, betragArt: null, aufgabe: null, hinweis: '', kurz: '', nummern: [], text: '', notiz: '', unsicher: [], eigen: [], ki: null, ...dazu };
  await db.briefAnlegen(b, bilder); zustand.briefe = [...zustand.briefe, b]; neu(); seiten.forEach(s => URL.revokeObjectURL(s.url)); verarbeiten(); return b;
}

/** Hängt Seiten an einen abgelegten Brief und liest ihn neu. Was du selbst eingetragen hast, bleibt. */
export async function seitenAnhaengen(id, neue) {
  const b = briefVon(id), n = b.seiten.length, dazu = {}; for (const [i, s] of neue.entries()) dazu['s' + (n + i)] = await s.blob.arrayBuffer(); await db.bilderSpeichern(id, dazu);
  await setze({ ...briefVon(id), seiten: [...b.seiten, ...neue.map(s => [s.b, s.h])], zeilen: [...b.seiten.map(() => null), ...neue.map(s => s.grad ? null : s.zeilen || null)], stand: 'neu' }); neue.forEach(s => URL.revokeObjectURL(s.url)); verarbeiten();
}
/** Macht aus jeder Seite einen eigenen Brief. Zuerst entstehen die neuen, erst dann wird der alte gekürzt. */
export async function seitenTrennen(id) {
  const b = briefVon(id); for (let i = 1; i < b.seiten.length; i++) await anlegen([{ blob: new Blob([await db.bildHolen(id, 's' + i)], { type: 'image/jpeg' }), b: b.seiten[i][0], h: b.seiten[i][1], url: '' }], { angelegt: b.angelegt - i });
  await setze({ ...briefVon(id), seiten: [b.seiten[0]], zeilen: null, stand: 'neu' }); await db.bilderLoeschen(id, b.seiten.slice(1).map((_, i) => 's' + (i + 1))); bildVergessen(id); verarbeiten();
}

/* ---------- Auslesen ---------- */
let laeuft = false;
export async function verarbeiten() {
  if (laeuft) return; laeuft = true; let sperre = null; const kaputt = new Set();
  try { let b; while ((b = zustand.briefe.find(x => x.stand === 'neu' && !kaputt.has(x.id)))) {
    sperre ??= await navigator.wakeLock?.request('screen').catch(() => null); zustand.liest = { id: b.id, anteil: 0 }; neu();
    try { const seiten = []; let sicher = 100, neueErste = null;
      for (let i = 0; i < b.seiten.length; i++) { if (b.zeilen?.[i]) { seiten.push(b.zeilen[i]); continue; }
        let c = await B.bildLaden(new Blob([await db.bildHolen(b.id, 's' + i)], { type: 'image/jpeg' })); if (c.width !== b.seiten[i][0] || c.height !== b.seiten[i][1]) { b.seiten[i] = [c.width, c.height]; if (!i) neueErste = await B.alsBlob(c, .8); } const r = await ocr.lesen(c, a => { zustand.liest = { id: b.id, anteil: (i + a) / b.seiten.length }; neu(); });
        // Beim Lesen wurde das Bild gedreht oder glatt gezogen: diese bessere Fassung wird behalten.
        if (r.bild !== c) { c.width = c.height = 0; c = r.bild; const blob = await B.alsBlob(c, .8); await db.bilderSpeichern(b.id, { ['s' + i]: await blob.arrayBuffer() }); b.seiten[i] = [c.width, c.height]; if (!i) neueErste = blob; }
        seiten.push(r.zeilen); if (!i) sicher = r.sicher; c.width = c.height = 0; }
      if (neueErste) { await db.bilderSpeichern(b.id, await kleineBilder(neueErste)); bildVergessen(b.id); }
      const jetzt = briefVon(b.id); if (jetzt) await fertigGelesen(uebernehmen(jetzt, erinnern(auswerten(seiten, { heute: heute(), gelernt: zustand.einst.gelernt, sicher, eigene: zustand.einst.eigene, ich: eigeneNamen(), bekannte: [...new Set(zustand.briefe.filter(x => x.id !== b.id && x.stand === 'fertig' && (x.eigen.includes('absender') || !x.unsicher.includes('absender'))).map(x => x.absender).filter(Boolean))] }), zustand.briefe.filter(x => x.id !== b.id && x.stand === 'fertig'))));
    } catch (e) { console.error(e); kaputt.add(b.id); const jetzt = briefVon(b.id); if (jetzt) await setze({ ...jetzt, stand: 'fehler', titel: jetzt.titel || 'Brief ohne Text', unsicher: ['text'] }).catch(() => {}); }
    zustand.liest = null; neu();
  } } finally { laeuft = false; sperre?.release?.(); setTimeout(() => { if (!laeuft) ocr.beenden(); }, 45000); abgleich(); }
}
async function fertigGelesen(n) {
  if (n.empfaenger && !n.namenGezaehlt) { const k = n.empfaenger; n.namenGezaehlt = true; einstellen('namen', { ...zustand.einst.namen, [k]: (zustand.einst.namen[k] || 0) + 1 }); }
  await setze(n); const kiKommt = n.ki === 'offen' && zustand.einst.pc && ['bereit', 'rechnet'].includes(zustand.pcDa?.zustand);
  if (n.unsicher.some(u => FRAGEN.includes(u)) && !kiKommt) zustand.nachfrage?.(n);
}
/** Worüber die App nachfragt, in dieser Reihenfolge. */
export const FRAGEN = ['ordner', 'absender', 'datum', 'betrag', 'aufgabe', 'frist', 'text', 'titel'];
const tagVon = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, monatsEnde = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7), 0)).toISOString().slice(0, 10);
const datumUnklar = n => n.unsicher.includes('datum') && !n.eigen.includes('briefdatum');
/** War die Aufgabe schon beim Einscannen längst vorbei? Gerechnet wird immer ab dem Scan-Tag: Eine offene Aufgabe verschwindet nie von selbst, nur weil Zeit vergeht. Im Zweifel bleibt sie offen. */
function istAlt(n, am) {
  const f = n.aufgabe.frist, d = n.briefdatum || n.angekommen, her = x => nurJahr(x) ? (+x < +am.slice(0, 4) - 1 ? 999 : 0) : -tageBis(n.nurMonat && x === n.briefdatum ? monatsEnde(x) : x, am);
  if (datumUnklar(n) || (f && n.unsicher.includes('frist'))) return false;
  return f && (nurJahr(d) || !n.briefdatum) ? her(f) > 60 : her(d) > 60 && (!f || her(f) > 30);
}
/** Alte Briefe: Das Briefdatum gilt als Ankunft, und längst vorbeie Aufgaben zählen nicht als offen. */
function einordnenZeit(n) {
  const am = tagVon(n.angelegt); if (!n.eigen.includes('angekommen')) {
    // Ein bloßes Jahr zählt erst, wenn du es bestätigt hast. Sonst rutscht eine neue Abrechnung übers letzte Jahr sofort nach unten.
    if (n.briefdatum && !datumUnklar(n) && (nurJahr(n.briefdatum) ? n.eigen.includes('briefdatum') && n.briefdatum < am.slice(0, 4) : tageBis(n.nurMonat ? monatsEnde(n.briefdatum) : n.briefdatum, am) < -30)) { n.angekommen = n.briefdatum; n.angekommenGeschaetzt = true; }
    else if (n.angekommenGeschaetzt) { n.angekommen = am; n.angekommenGeschaetzt = false; } }
  if (n.aufgabe && !n.aufgabe.erledigt && !n.eigen.includes('aufgabe')) n.aufgabe = { ...n.aufgabe, alt: istAlt(n, am) };
}
function uebernehmen(b, r) {
  const n = { ...b, stand: 'fertig', zeilen: null, text: r.text, nummern: r.nummern, hinweis: r.hinweis, wahl: r.wahl, empfaenger: r.an?.nachname || null };
  for (const k of ['titel', 'absender', 'ordner', 'art', 'briefdatum', 'betrag', 'betragArt', 'aufgabe', 'kurz']) if (!b.eigen.includes(k)) n[k] = r[k];
  // Den Ordner hast du selbst gewählt: Dann muss auch die Art zu diesem Ordner passen.
  if (b.eigen.includes('ordner') && b.ordner !== r.ordner && !b.eigen.includes('art')) n.art = artFinden(b.ordner, r.titel, r.text);
  if (!b.eigen.includes('briefdatum')) n.nurMonat = r.nurMonat;
  n.unsicher = r.unsicher.filter(u => !b.eigen.includes({ datum: 'briefdatum', frist: 'aufgabe' }[u] || u)); einordnenZeit(n); n.gemerkt = r.gemerkt || null; n.regel = { unsicher: r.unsicher, ordner: r.vonRegeln?.ordner || (r.vorher || r).ordner, absender: (r.vorher || r).absender, titel: r.titel, art: r.vonRegeln?.art ?? r.art };
  n.ki = zustand.einst.kiModus === 'alle' || (zustand.einst.kiModus === 'unsicher' && n.unsicher.length) ? 'offen' : null; if (!n.titel) n.titel = 'Brief';
  n.doppelt = zustand.briefe.find(x => x.id !== b.id && x.stand === 'fertig' && x.briefdatum && x.briefdatum === n.briefdatum && x.betrag === n.betrag && (n.betrag != null || !nurJahr(n.briefdatum)) && schluessel(x.absender) === schluessel(n.absender) && [x.titel, x.regel?.titel].includes(n.titel))?.id || null;
  return n;
}
export const nochmalLesen = b => setze({ ...b, stand: 'neu', zeilen: null }).then(verarbeiten);

/* ---------- Ändern ---------- */
export async function aendern(id, felder) {
  const b = briefVon(id); if (!b) return; const n = { ...b, ...felder }, geaendert = Object.keys(felder).filter(k => JSON.stringify(b[k]) !== JSON.stringify(felder[k]));
  if (!geaendert.length) return b; n.eigen = [...new Set([...b.eigen, ...geaendert])];
  if (geaendert.includes('ordner')) { if (!geaendert.includes('art')) n.art = artFinden(n.ordner, n.titel, n.text) || (n.ordner === b.ordner ? b.art : '');
    merkeAbsender(n, b.ordner); }
  if (geaendert.includes('angekommen')) n.angekommenGeschaetzt = false; if (geaendert.includes('briefdatum')) { n.nurMonat = false; einordnenZeit(n); }
  // Steht der alte Betrag in der Beschreibung, wandert er mit.
  if (geaendert.includes('betrag') && b.betrag != null && !n.eigen.includes('kurz')) n.kurz = n.betrag != null ? b.kurz.replace(euro(b.betrag), () => euro(n.betrag)) : b.kurz.split(/(?<=\.)\s+(?=\p{Lu})/u).filter(x => !x.includes(euro(b.betrag))).join(' ');
  n.unsicher = b.unsicher.filter(u => !geaendert.includes({ datum: 'briefdatum', frist: 'aufgabe' }[u] || u)); if (b.vorschlag) { n.vorschlag = { ...b.vorschlag }; for (const k of geaendert) delete n.vorschlag[k]; if (geaendert.includes('aufgabe')) delete n.vorschlag.frist; }
  return setze(n);
}
/** Antwort auf eine Rückfrage. Auch ein bestätigter Wert gilt danach als vom Menschen festgelegt, und der Ordner wird für den Absender gemerkt. */
export async function beantworten(id, felder, offen = []) {
  const b = await aendern(id, felder) || briefVon(id); if (!b) return; const n = { ...b, unsicher: offen, vorschlag: offen.length ? b.vorschlag : null, eigen: [...new Set([...b.eigen, ...Object.keys(felder)])] };
  if (felder.ordner) merkeAbsender(n); if ('briefdatum' in felder) einordnenZeit(n);
  return setze(n);
}
/** Merkt sich den Ordner für diesen Absender, dazu die Art: Für andere Arten von Briefen desselben Absenders ist er nur ein Vorschlag. */
function merkeAbsender(b, vorher = 'sonstiges') { const s = schluessel(b.absender), g = zustand.einst.gelernt[s]; if (s.length > 2) einstellen('gelernt', { ...zustand.einst.gelernt, [s]: { von: b.regel?.ordner || vorher, zu: b.ordner, arten: [...new Set([...(g?.zu === b.ordner ? g.arten || [] : []), b.regel?.art ?? b.art])] } }); }
/** "Passt so": bestätigt die unsicheren Angaben. Mit gesehen nur die, die wirklich zu sehen waren. */
export const passtSo = (b, gesehen = b.unsicher) => { const u = b.unsicher.filter(x => gesehen.includes(x)), offen = b.unsicher.filter(x => !gesehen.includes(x)); if (u.includes('ordner') && b.ordner !== 'sonstiges') merkeAbsender(b); const n = { ...b, unsicher: offen, vorschlag: offen.length ? b.vorschlag : null, eigen: [...new Set([...b.eigen, ...u.map(x => ({ datum: 'briefdatum', frist: 'aufgabe' }[x] || x))])] }; if (u.includes('datum')) einordnenZeit(n); return setze(n); };
export async function abhaken(b) {
  const fertig = !b.aufgabe.erledigt; await setze({ ...b, aufgabe: { ...b.aufgabe, erledigt: fertig ? heute() : null }, eigen: [...new Set([...b.eigen, 'aufgabe'])] });
  if (fertig) melde('Erledigt: ' + b.aufgabe.text, { text: 'Rückgängig', f: () => abhaken(briefVon(b.id)) }); else melde(null);
}
const warten = new Map();
export function loeschen(b) {
  zustand.briefe = zustand.briefe.filter(x => x.id !== b.id); const weg = () => { warten.delete(b.id); return db.briefLoeschen(b.id); }; warten.set(b.id, { t: setTimeout(weg, 6500), weg }); db.briefSpeichern({ ...b, geloescht: true }).catch(console.error);
  melde('Brief gelöscht', { text: 'Rückgängig', f: () => { const w = warten.get(b.id); if (!w) return; clearTimeout(w.t); warten.delete(b.id); zustand.briefe = [...zustand.briefe, b]; db.briefSpeichern(b).catch(console.error); melde(null); if (b.stand === 'neu') verarbeiten(); } });
}
addEventListener('pagehide', () => { for (const w of warten.values()) { clearTimeout(w.t); w.weg(); } });
export async function ordnerSpeichern(o) { const l = zustand.einst.eigene; await einstellen('eigene', l.some(x => x.id === o.id) ? l.map(x => x.id === o.id ? o : x) : [...l, o]); }
/** Briefe, die nach den Stichwörtern in diesen eigenen Ordner gehören, aber noch woanders liegen. */
export function passendeBriefe(o) { const w = [o.name, ...(o.worte || [])].map(x => x.trim()).filter(x => x.length > 2); return zustand.briefe.filter(b => b.stand === 'fertig' && b.ordner !== o.id && !b.eigen.includes('ordner') && w.some(x => wortMuster(x).test([b.titel, b.absender, b.text].join('\n')))); }
export async function einsortieren(o, l) { for (const b of l) { const jetzt = briefVon(b.id); if (jetzt) await setze({ ...jetzt, ordner: o.id, art: '', unsicher: jetzt.unsicher.filter(u => u !== 'ordner'), eigen: [...new Set([...jetzt.eigen, 'ordner'])] }); } }
export async function ordnerLoeschen(id) { for (const b of zustand.briefe.filter(b => b.ordner === id)) await setze({ ...b, ordner: 'sonstiges', eigen: b.eigen.filter(e => e !== 'ordner') }); await einstellen('eigene', zustand.einst.eigene.filter(o => o.id !== id)); await einstellen('gelernt', Object.fromEntries(Object.entries(zustand.einst.gelernt).filter(([, g]) => g.zu !== id && g.von !== id))); }
export async function neuLaden() { for (const k of Object.keys(zustand.einst)) zustand.einst[k] = await db.einstHolen(k, zustand.einst[k]); zustand.briefe = await geladen(); bilder.clear(); neu(); }

/* ---------- Bilder anzeigen ---------- */
const bilder = new Map();
export function bildUrl(id, k) { const s = id + ':' + k; if (!bilder.has(s)) bilder.set(s, db.bildHolen(id, k).then(d => d ? URL.createObjectURL(new Blob([d], { type: 'image/jpeg' })) : null)); return bilder.get(s); }
export function bildVergessen(id) { for (const [k, v] of bilder) if (k.startsWith(id + ':')) { v.then(u => u && URL.revokeObjectURL(u)); bilder.delete(k); } }

/* ---------- KI am PC ---------- */
const ruf = async (pfad, opt = {}, ms = 5000, pc = zustand.einst.pc) => { const a = await fetch(pc.adresse + pfad, { ...opt, headers: { authorization: 'Bearer ' + pc.code, ...(opt.body ? { 'content-type': 'application/json' } : {}) }, signal: AbortSignal.timeout(ms), cache: 'no-store' }); if (a.status === 401) throw Object.assign(new Error('Der Code stimmt nicht mehr. Verbinde den PC neu.'), { code: 401 }); if (!a.ok) throw new Error('Der PC meldet einen Fehler (' + a.status + ').'); return a.json(); };
export async function pcVerbinden(adresse, code) {
  adresse = adresse.trim().replace(/\/+$/, ''); if (!/^https?:\/\//.test(adresse)) adresse = 'https://' + adresse; const pc = { adresse, code: code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') };
  let s; try { s = await ruf('/status', {}, 8000, pc); } catch (e) { throw e.code ? new Error('Der Code stimmt nicht.') : new Error('Der PC antwortet nicht. Ist er an, und ist Tailscale auf beiden Geräten verbunden?'); }
  await einstellen('pc', pc); zustand.pcDa = s; abgleich(); return s;
}
let gleicht = false;
export async function abgleich() {
  if (gleicht || !zustand.einst.pc || !zustand.bereit) return; gleicht = true;
  try { zustand.pcDa = await ruf('/status'); zustand.pcFehler = ''; neu();
    const { ergebnisse, bekannt } = await ruf('/ergebnisse', {}, 9000), fertig = [];
    for (const e of ergebnisse) { const b = briefVon(e.id); if (b && b.stand === 'neu') continue; /* erst fertig lesen */ if (b && ['offen', 'beim-pc'].includes(b.ki)) e.fehler ? await setze({ ...b, ki: 'fehler' }) : await fertigGelesen(kiUebernehmen(b, e.ergebnis)); /* sonst schon übernommen, nur noch nicht quittiert */ fertig.push(e.id); }
    if (fertig.length) await ruf('/abgeholt', { method: 'POST', body: JSON.stringify({ ids: fertig }) });
    if (zustand.einst.kiModus !== 'aus') for (const b of zustand.briefe.filter(b => b.stand !== 'neu' && (b.ki === 'offen' || (b.ki === 'beim-pc' && !bekannt.includes(b.id) && !fertig.includes(b.id))))) {
      const bild = []; try { for (let i = 0; i < Math.min(2, b.seiten.length); i++) { const c = await B.bildLaden(new Blob([await db.bildHolen(b.id, 's' + i)], { type: 'image/jpeg' })), k = B.verkleinern(c, Math.min(1180, c.width)); bild.push(k.toDataURL('image/jpeg', .8).split(',')[1]); c.width = k.width = 0; } } catch (e) { console.error(e); const jetzt = briefVon(b.id); if (jetzt) await setze({ ...jetzt, ki: 'fehler' }); continue; } // Ein kaputtes Bild hält die anderen Briefe nicht auf.
      await ruf('/briefe', { method: 'POST', body: JSON.stringify({ id: b.id, bilder: bild, text: b.text, heute: heute(), ich: eigeneNamen(), eigene: zustand.einst.eigene.map(o => ({ id: o.id, name: o.name, worte: o.worte || [] })) }) }, 30000); const jetzt = briefVon(b.id); if (jetzt) await setze({ ...jetzt, ki: 'beim-pc' }); }
  } catch (e) { zustand.pcDa = null; zustand.pcFehler = e.code === 401 ? e.message : ''; } finally { gleicht = false; neu(); }
}
function kiUebernehmen(b, k) {
  if (!ordnerAlle().some(o => o.id === k.ordner)) k = { ...k, ordner: 'sonstiges', art: '' }; // Ordner inzwischen gelöscht
  // Konnte die App den Text gar nicht lesen, ist jede Angabe offen.
  const m = zusammenfuehren(b.stand === 'fehler' ? { ...b, titel: '', unsicher: ['ordner', 'absender', 'datum', 'betrag', 'aufgabe', 'text', 'titel'] } : b, k, b.eigen), n = { ...b, ...m, ki: 'fertig', stand: 'fertig' };
  einordnenZeit(n);
  if (b.aufgabe?.erledigt && n.aufgabe) n.aufgabe = { ...n.aufgabe, erledigt: b.aufgabe.erledigt }; return n;
}
export const kiFragen = b => setze({ ...b, ki: 'offen' }).then(abgleich);
