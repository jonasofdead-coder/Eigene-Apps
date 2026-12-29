// Kleine Bausteine der Oberfläche.
import { html, useState, useEffect, useRef } from '../vendor/preact/preact.js'; import { SYMBOLE } from './symbole.js'; import { useEbene, falle } from './verlauf.js'; import { bildUrl, ordnerVon } from './kern.js';
export const Symbol = ({ n, g = 22, s = 1.9 }) => html`<svg class="symbol" width=${g} height=${g} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${s} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: SYMBOLE[n] || SYMBOLE.folder }} />`;
export const OrdnerMarke = ({ id, o = ordnerVon(id), g = 30 }) => html`<span class="marke" style=${`--f:${o.farbe};width:${g}px;height:${g}px`}><${Symbol} n=${o.icon} g=${Math.round(g * .6)} s=${2} /></span>`;

let beobachter = null; const ziele = new WeakMap();
const sichtbar = (el, f) => { beobachter ??= new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { ziele.get(e.target)?.(); beobachter.unobserve(e.target); } }), { rootMargin: '600px' }); ziele.set(el, f); beobachter.observe(el); return () => beobachter.unobserve(el); };
export function Bild({ id, k, alt = '', klasse = '', stand }) {
  const [u, setU] = useState(null), r = useRef();
  useEffect(() => { let da = true; const ab = sichtbar(r.current, () => bildUrl(id, k).then(x => da && setU(x))); return () => { da = false; ab(); }; }, [id, k, stand]);
  return html`<span ref=${r} class=${'bild ' + klasse}>${u && html`<img src=${u} alt=${alt} decoding="async" />`}</span>`;
}

export const GERAET = /Android/.test(navigator.userAgent) ? 'Handy' : /iPhone/.test(navigator.userAgent) ? 'iPhone' : 'Gerät';
/** Fehlertext, der sich selbst ins Bild schiebt. */
export function Fehler({ t }) { const r = useRef(); useEffect(() => { r.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [t]); return html`<p ref=${r} class="fehler" role="alert">${t}</p>`; }

/** Fläche von unten. Lässt sich am Griff nach unten wegziehen. halt() gibt true zurück, wenn noch etwas ungesichert ist. */
export function Blatt({ zu, titel, rechts, kinder, hoch, halt, zuText = 'Abbrechen' }) {
  const r = useRef(), [geht, setGeht] = useState(false), schliessen = () => { if (geht) return; setGeht(true); setTimeout(zu, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240); }, versuch = useRef(); versuch.current = () => { if (halt?.()) return false; schliessen(); }; useEbene(() => versuch.current());
  useEffect(() => { const drin = r.current.contains(document.activeElement), vorher = drin ? null : document.activeElement; if (!drin) r.current.focus({ preventScroll: true }); const f = e => { if ([...document.querySelectorAll('.blatt, .lupe')].at(-1) !== r.current) return; if (e.key === 'Escape') versuch.current(); falle(e, r.current); }; addEventListener('keydown', f); return () => { removeEventListener('keydown', f); vorher?.focus?.({ preventScroll: true }); }; }, []);
  const zug = useRef(null);
  const ab = e => { if (e.target.closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); zug.current = { y: e.clientY, v: 0, t: e.timeStamp, l: e.clientY }; r.current.style.transition = 'none'; };
  const beweg = e => { const z = zug.current; if (!z) return; const d = e.clientY - z.y; z.v = (e.clientY - z.l) / Math.max(1, e.timeStamp - z.t); z.l = e.clientY; z.t = e.timeStamp; r.current.style.transform = `translateY(${d > 0 ? d : d * .15}px)`; };
  const los = e => { const z = zug.current; if (!z) return; zug.current = null; r.current.style.transition = ''; if (e.clientY - z.y + z.v * 180 > 130) { r.current.style.transform = ''; versuch.current(); } else r.current.style.transform = ''; };
  return html`<div class=${'schleier' + (geht ? ' weg' : '')} onClick=${e => e.target === e.currentTarget && versuch.current()}><section ref=${r} class=${'blatt' + (hoch ? ' hoch' : '')} role="dialog" aria-modal="true" aria-label=${titel} tabindex="-1">
    <header onPointerDown=${ab} onPointerMove=${beweg} onPointerUp=${los} onPointerCancel=${los}><i class="griff" /><button class="text" onClick=${schliessen}>${zuText}</button><h2>${titel}</h2>${rechts ? rechts(schliessen) : html`<span />`}</header><div class="inhalt">${kinder(schliessen)}</div></section></div>`;
}

/** Vollbild-Ansicht einer Seite mit Zwei-Finger-Zoom und Doppeltipp. */
export function Lupe({ id, seiten, start = 0, zu }) {
  const [i, setI] = useState(start), [u, setU] = useState(null), r = useRef(), z = useRef({ s: 1, x: 0, y: 0 }), f = useRef(new Map()), v = useRef(null), tipp = useRef(0), rahmen = useRef(); useEbene(() => { zu(); });
  useEffect(() => { setU(null); z.current = { s: 1, x: 0, y: 0 }; bildUrl(id, 's' + i).then(setU); }, [id, i]);
  useEffect(() => { const vorher = document.activeElement; rahmen.current.querySelector('.rund').focus({ preventScroll: true }); const t = e => { falle(e, rahmen.current); if (e.key === 'Escape') zu(); if (e.key === 'ArrowRight') setI(i => Math.min(seiten - 1, i + 1)); if (e.key === 'ArrowLeft') setI(i => Math.max(0, i - 1)); }; addEventListener('keydown', t); return () => { removeEventListener('keydown', t); vorher?.focus?.({ preventScroll: true }); }; }, []);
  const setzen = weich => { const q = z.current, e = r.current; if (!e) return; const p = e.parentElement; q.s = Math.min(6, Math.max(1, q.s)); const mx = Math.max(0, (e.offsetWidth * q.s - p.clientWidth) / 2), my = Math.max(0, (e.offsetHeight * q.s - p.clientHeight) / 2); q.x = Math.min(mx, Math.max(-mx, q.x)); q.y = Math.min(my, Math.max(-my, q.y)); e.style.transition = weich ? 'transform .25s cubic-bezier(.2,.9,.3,1)' : 'none'; e.style.transform = `translate(${q.x}px,${q.y}px) scale(${q.s})`; };
  const mitte = () => { const p = [...f.current.values()], b = r.current.parentElement.getBoundingClientRect(), x = p.reduce((s, q) => s + q.x, 0) / p.length - b.left - b.width / 2, y = p.reduce((s, q) => s + q.y, 0) / p.length - b.top - b.height / 2; return { x, y, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 }; };
  const ab = e => { e.currentTarget.setPointerCapture(e.pointerId); f.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); v.current = { ...mitte(), x0: e.clientX, t: e.timeStamp }; };
  const beweg = e => { if (!f.current.has(e.pointerId) || !r.current) return; f.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = mitte(), q = z.current, w = v.current; if (m.d && w.d) { const n = Math.min(6, Math.max(1, q.s * m.d / w.d)), k = n / q.s; q.x = m.x - (w.x - q.x) * k; q.y = m.y - (w.y - q.y) * k; q.s = n; } else { q.x += m.x - w.x; q.y += m.y - w.y; } v.current = { ...w, ...m }; setzen(); };
  const los = e => { if (!f.current.delete(e.pointerId) || !r.current) return; const w = v.current; if (f.current.size) { v.current = { ...w, ...mitte() }; return; } const dx = e.clientX - w.x0;
    if (z.current.s < 1.05 && Math.abs(dx) > 60 && seiten > 1) { setI(i => Math.min(seiten - 1, Math.max(0, i + (dx < 0 ? 1 : -1)))); return; }
    if (Math.abs(dx) < 8 && e.timeStamp - w.t < 260) { if (e.timeStamp - tipp.current < 320) { const q = z.current; if (q.s > 1.2) { q.s = 1; q.x = q.y = 0; } else { q.x = -w.x * 1.5; q.y = -w.y * 1.5; q.s = 2.5; } setzen(true); tipp.current = 0; } else tipp.current = e.timeStamp; } };
  return html`<div ref=${rahmen} class="lupe" role="dialog" aria-modal="true" aria-label="Brief groß ansehen"><div class="flaeche" onPointerDown=${ab} onPointerMove=${beweg} onPointerUp=${los} onPointerCancel=${los}>${u && html`<img key=${u} ref=${r} src=${u} alt=${`Seite ${i + 1}`} draggable="false" />`}</div>
    <button class="rund" onClick=${zu} aria-label="Schließen"><${Symbol} n="x" /></button>${seiten > 1 && html`<nav><button onClick=${() => setI(i - 1)} disabled=${!i} aria-label="Vorige Seite"><${Symbol} n="chevron-left" /></button><span>Seite ${i + 1} von ${seiten}</span><button onClick=${() => setI(i + 1)} disabled=${i === seiten - 1} aria-label="Nächste Seite"><${Symbol} n="chevron-right" /></button></nav>`}</div>`;
}

export const Haken = ({ an, f, name }) => html`<button class=${'haken' + (an ? ' an' : '')} role="checkbox" aria-checked=${!!an} aria-label=${name} onClick=${e => { e.stopPropagation(); f(); }}><i>${an && html`<${Symbol} n="check" g=${16} s=${3} />`}</i></button>`;
export const Leer = ({ n, titel, text, kinder }) => html`<div class="leer"><span><${Symbol} n=${n} g=${34} s=${1.6} /></span><h2>${titel}</h2><p>${text}</p>${kinder}</div>`;

/** Feld für ein Datum. Kennt man den Tag nicht, reicht das Jahr: dann ist der Wert nur "2025". */
/** Dieselbe Aufgabe wie vorher? Nur dann bleibt eine alte Aufgabe als alt markiert. */
export const gleicheAufgabe = (a, f) => !!a && a.text === f.text.trim() && (a.frist || null) === (f.frist || null);
export const datumFehlt = w => !!w && !/^\d{4}-\d\d-\d\d$|^(19|20)\d\d$/.test(w);
export function DatumFeld({ name, wert, setze, unklar = '' }) {
  const [j, setJ] = useState(!!wert && wert.length < 10); useEffect(() => { if (wert) setJ(wert.length < 10); }, [wert]);
  return html`<div class=${'feld datum' + unklar}><label><span>${name}</span>${j ? html`<input key="j" inputmode="numeric" maxlength="4" placeholder="Zum Beispiel 2025" value=${wert.slice(0, 4)} onInput=${e => setze(e.target.value.replace(/\D/g, ''))} />` : html`<input key="t" type="date" value=${wert.length === 10 ? wert : ''} onInput=${e => setze(e.target.value)} />`}</label>
    <button type="button" class="umschalten" aria-label=${`${name}: ${j ? 'ganzes Datum' : 'nur das Jahr'} eingeben`} onClick=${() => { if (j) setJ(false); else if (wert) setze(wert.slice(0, 4)); else setJ(true); }}>${j ? 'Ganzes Datum' : 'Nur das Jahr'}</button></div>`;
}
