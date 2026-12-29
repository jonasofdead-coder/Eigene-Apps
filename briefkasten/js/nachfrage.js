// Rückfrage: Wenn die App bei einem Brief nicht sicher ist, zeigt sie ihre besten Vermutungen und ein Feld zum Selbsteintragen.
import { html, useState, useRef } from '../vendor/preact/preact.js';
import * as K from './kern.js'; import { Symbol, OrdnerMarke, Bild, Blatt, Lupe } from './teile.js'; import { OrdnerBlatt } from './ansichten.js'; import { tag } from './filter.js'; import { euro } from './extrakt.js';
export const WORAN = { ordner: 'Ordner', absender: 'Absender', datum: 'Datum', betrag: 'Betrag', aufgabe: 'Aufgabe', frist: 'Frist', text: 'Schrift schlecht lesbar', titel: 'Titel' };
export const woran = b => K.FRAGEN.filter(u => b.unsicher.includes(u)).map(u => WORAN[u]).join(', ');
export const offeneFragen = () => K.zustand.briefe.filter(b => b.stand !== 'neu' && b.unsicher.length).sort((a, b) => b.angelegt - a.angelegt);
/** "87,42", "1.234,5 €" oder "12.50" als Zahl. Leer = null, Unsinn = undefined. */
export const zahlLesen = t => { if (!t.trim()) return null; const n = parseFloat(t.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : undefined; };
const komma = n => n == null ? '' : n.toFixed(2).replace('.', ',');

/** Auswahl aller Ordner samt "Neuer Ordner". */
export function OrdnerWahl({ wert, setze, kinder }) {
  const [neu, setNeu] = useState(false);
  return html`${kinder(html`<select aria-label="Ordner wählen" value=${wert} onChange=${e => { const v = e.target.value; if (v === '+') { e.target.value = wert; setNeu(true); } else setze(v); }}>${!wert && html`<option value="" selected>Bitte wählen</option>`}${K.ordnerAlle().map(o => html`<option value=${o.id} selected=${o.id === wert}>${o.name}</option>`)}<option value="+">Neuer Ordner …</option></select>`)}${neu && html`<${OrdnerBlatt} zu=${() => setNeu(false)} fertig=${o => setze(o.id)} />`}`;
}
/** Ordner, in denen schon am meisten liegt. Sie füllen die Vorschläge auf, wenn die App selbst kaum eine Vermutung hat. */
const haeufig = () => { const n = {}; for (const b of K.zustand.briefe) if (b.stand === 'fertig' && b.ordner !== 'sonstiges') n[b.ordner] = (n[b.ordner] || 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1]).map(e => e[0]); };
const Chips = ({ name, l, wert, setze }) => html`<div class="antworten" role="radiogroup" aria-label=${name}>${l.map(([v, t, klein]) => html`<button role="radio" aria-checked=${v === wert} onClick=${() => setze(v)}><b>${t}</b>${klein && html`<small>${klein}</small>`}</button>`)}</div>`;

export function Nachfrage({ ids, zu }) {
  const [i, setI] = useState(0), b = K.briefVon(ids[i]); if (!b) return null;
  return html`<${Frage} key=${b.id} b=${b} nr=${ids.length > 1 ? `${i + 1} von ${ids.length}` : ''} zu=${zu} weiter=${i < ids.length - 1 ? () => setI(i + 1) : null} />`;
}
function Frage({ b, nr, zu, weiter }) {
  const w = b.wahl || {}, v = b.vorschlag || {}, [offen] = useState(() => K.FRAGEN.filter(u => b.unsicher.includes(u))), hat = u => offen.includes(u), [lupe, setLupe] = useState(false), [fehler, setFehler] = useState('');
  const beste = (w.ordner || []).filter(id => K.ordnerVon(id).id === id).slice(0, 3), /* Nur was wirklich in Frage kommt. Gibt es gar keinen Anhaltspunkt, die Ordner, die du am meisten nutzt. */ mehr = [...beste, ...(beste.some(x => x !== 'sonstiges') ? [] : haeufig().slice(0, 2)), 'sonstiges'].filter((x, i, l) => l.indexOf(x) === i).slice(0, 3), [f, setzF] = useState(() => ({ ordner: b.ordner !== 'sonstiges' ? b.ordner : beste[0] || '', absender: b.absender, briefdatum: b.briefdatum, betrag: komma(b.betrag), text: b.aufgabe?.text || '', frist: b.aufgabe?.frist || '', titel: b.titel })), akt = useRef(f), setF = x => { setFehler(''); setzF(akt.current = { ...akt.current, ...x }); };
  const ordner = [...new Set([...mehr, f.ordner].filter(Boolean))], zahl = zahlLesen(f.betrag), tun = [...new Set([b.aufgabe?.text, v.aufgabe?.text, 'Betrag überweisen', 'Antworten', 'Termin wahrnehmen'].filter(Boolean))].slice(0, 4);
  const speichern = schliessen => { const f = akt.current, x = {}, n = zahlLesen(f.betrag);
    if (hat('ordner')) { if (!f.ordner) return setFehler('Wähl bitte einen Ordner aus.'); x.ordner = f.ordner; }
    if (hat('absender')) x.absender = f.absender.trim(); if (hat('titel')) x.titel = f.titel.trim() || 'Brief'; if (hat('datum')) x.briefdatum = f.briefdatum || null;
    if (hat('betrag')) { if (n === undefined) return setFehler('Den Betrag bitte als Zahl eingeben, zum Beispiel 87,42.'); x.betrag = n; x.betragArt = n == null ? null : b.betragArt || 'info'; }
    if (hat('aufgabe') || hat('frist')) x.aufgabe = f.text.trim() ? { ...(b.aufgabe || {}), text: f.text.trim(), frist: f.frist || null, geschaetzt: false, alt: b.aufgabe?.frist === (f.frist || null) ? b.aufgabe?.alt : false } : null;
    K.beantworten(b.id, x); if (weiter) weiter(); else { K.melde(x.ordner ? `Abgelegt in ${K.ordnerVon(x.ordner).name}` : 'Gespeichert'); schliessen(); } };
  return html`<${Blatt} titel=${nr || 'Kurze Frage'} zu=${zu} rechts=${weiter && (() => html`<button class="text" onClick=${weiter}>Später</button>`)} kinder=${schliessen => html`<div class="frage">
    <button class="blick" onClick=${() => setLupe(true)} aria-label="Brief groß ansehen"><${Bild} id=${b.id} k="m" stand=${b.stand} /></button>
    <h3>Hier bin ich mir nicht sicher</h3><p>${b.titel}${b.absender && !hat('absender') ? `, ${b.absender}` : ''}</p>
    ${fehler && html`<p class="fehler" role="alert">${fehler}</p>`}
    ${hat('text') && html`<p class="hinweis">Die Schrift war schlecht zu lesen. Am besten fotografierst du den Brief noch einmal bei gutem Licht.</p>`}
    ${hat('ordner') && html`<section><h4>Wohin gehört der Brief?</h4><div class="karte" role="radiogroup" aria-label="Ordner">${ordner.map((id, k) => html`<button key=${id} class="zeile" role="radio" aria-checked=${id === f.ordner} onClick=${() => setF({ ordner: id })}><${OrdnerMarke} id=${id} g=${32} /><span>${K.ordnerVon(id).name}${!k && id === beste[0] && html`<small>Am ehesten</small>`}</span><i class="kreis">${id === f.ordner && html`<${Symbol} n="check" g=${15} s=${3} />`}</i></button>`)}
      <${OrdnerWahl} wert=${f.ordner} setze=${id => setF({ ordner: id })} kinder=${wahl => html`<label class="zeile anderer"><${Symbol} n="folder" g=${22} /><span>Anderer oder neuer Ordner</span><${Symbol} n="chevron-down" g=${18} />${wahl}</label>`} /></div></section>`}
    ${hat('absender') && html`<section><h4>Von wem ist der Brief?</h4>${!!w.absender?.length && html`<${Chips} name="Absender" l=${w.absender.map(a => [a, a])} wert=${f.absender} setze=${a => setF({ absender: a })} />`}<label class="feld"><span>Oder selbst eintragen</span><input value=${f.absender} placeholder="Firma, Amt oder Person" onInput=${e => setF({ absender: e.target.value })} /></label></section>`}
    ${hat('datum') && html`<section><h4>Von wann ist der Brief?</h4><${Chips} name="Datum" l=${[...(w.briefdatum || []).slice(0, 3).map(d => [d, tag(d)]), [null, 'Steht nicht drauf']]} wert=${f.briefdatum || null} setze=${d => setF({ briefdatum: d })} /><label class="feld"><span>Oder selbst eintragen</span><input type="date" value=${f.briefdatum || ''} onInput=${e => setF({ briefdatum: e.target.value || null })} /></label></section>`}
    ${hat('betrag') && html`<section><h4>Welcher Betrag zählt?</h4><${Chips} name="Betrag" l=${[...(w.betrag || []).slice(0, 4).map(x => [x.n, euro(x.n), x.text]), [null, 'Kein Betrag']]} wert=${zahl} setze=${n => setF({ betrag: komma(n) })} /><label class="feld"><span>Oder selbst eintragen, in €</span><input inputmode="decimal" value=${f.betrag} onInput=${e => setF({ betrag: e.target.value })} /></label></section>`}
    ${(hat('aufgabe') || hat('frist')) && html`<section><h4>${hat('aufgabe') ? 'Musst du etwas tun?' : 'Bis wann ist es zu erledigen?'}</h4>${hat('aufgabe') && html`<${Chips} name="Aufgabe" l=${[['', 'Nein, nichts'], ...tun.map(t => [t, t])]} wert=${f.text} setze=${t => setF({ text: t, frist: t && !akt.current.frist && v.aufgabe?.frist || akt.current.frist })} /><label class="feld"><span>Oder selbst eintragen</span><input value=${f.text} placeholder="Zum Beispiel: Vertrag unterschreiben" onInput=${e => setF({ text: e.target.value })} /></label>`}
      ${hat('frist') && v.frist && html`<${Chips} name="Frist" l=${[...new Set([b.aufgabe?.frist, v.frist])].filter(Boolean).map(d => [d, tag(d)])} wert=${f.frist} setze=${d => setF({ frist: d })} />`}${f.text && html`<label class="feld"><span>Bis wann?</span><input type="date" value=${f.frist} onInput=${e => setF({ frist: e.target.value })} /></label>`}</section>`}
    ${hat('titel') && html`<section><h4>Wie soll der Brief heißen?</h4><label class="feld"><span>Titel</span><input value=${f.titel} onInput=${e => setF({ titel: e.target.value })} /></label></section>`}
    <button class="breit gelb" onClick=${() => speichern(schliessen)}>${weiter ? 'Speichern und weiter' : 'Speichern'}</button></div>${lupe && html`<${Lupe} id=${b.id} seiten=${b.seiten.length} zu=${() => setLupe(false)} />`}`} />`;
}
