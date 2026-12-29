// Start der App und Navigation zwischen den Seiten.
import { html, render, useState, useEffect, useRef } from '../vendor/preact/preact.js'; import * as K from './kern.js'; import { Symbol, Leer } from './teile.js'; import { Briefe, Ordner, Aufgaben, OrdnerSeite, BriefSeite, Neu, Einstellungen } from './ansichten.js'; import { status } from './filter.js'; import { Nachfrage } from './nachfrage.js';
const REITER = [['briefe', 'Briefe', 'mail'], ['ordner', 'Ordner', 'folder'], ['aufgaben', 'Aufgaben', 'list-checks']];
const istApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, istIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));

function App() {
  const [, tick] = useState(0), [reiter, setReiter] = useState('briefe'), [stapel, setStapel] = useState([]), [dateien, setDateien] = useState(null), [filter, setFilter] = useState({ suche: '', jahr: '', ordner: '', status: '' }), [vor, setVor] = useState(false), [frage, setFrage] = useState(null), feld = useRef(), lage = useRef({});
  useEffect(() => { const ab = K.abonnieren(() => tick(n => n + 1)); tick(n => n + 1); return ab; }, []); // der zweite Aufruf holt nach, was vor dem Zuhören passiert ist
  useEffect(() => { history.replaceState({ stapel: [] }, '', location.pathname); const p = e => { setVor(false); setStapel(e.state?.stapel || []); }; addEventListener('popstate', p); return () => removeEventListener('popstate', p); }, []);
  const gehe = (art, id) => { if (art === 'aufgaben') { setReiter('aufgaben'); return; } const s = [...stapel, { art, id, k: Date.now() }]; history.pushState({ stapel: s }, ''); setVor(true); setStapel(s); }, zurueck = () => history.back();
  const offen = K.zustand.briefe.filter(b => status(b) === 'offen').length, m = K.zustand.meldung, oben = stapel.length;
  const fertig = id => { setDateien(null); setReiter('briefe'); setFilter({ suche: '', jahr: '', ordner: '', status: '' }); if (id) { const s = [{ art: 'brief', id, k: Date.now() }]; if (stapel.length) history.replaceState({ stapel: s }, ''); else history.pushState({ stapel: s }, ''); setVor(false); setStapel(s); } else { if (stapel.length) { history.go(-stapel.length); } K.melde('Briefe werden nacheinander gelesen'); } };
  // Meldet sich, wenn ein Brief fertig gelesen ist und etwas unklar blieb: direkt auf der Seite des Briefs, sonst mit einem kurzen Hinweis.
  lage.current = { oben: stapel.at(-1), dateien, frage };
  useEffect(() => { K.zustand.nachfrage = b => { const l = lage.current; if (l.frage) return; if (!l.dateien && l.oben?.art === 'brief' && l.oben.id === b.id && !document.querySelector('.blatt, .lupe')) setFrage([b.id]); else K.melde('Bei einem Brief bin ich mir nicht sicher', { text: 'Ansehen', f: () => { K.melde(null); setFrage([b.id]); } }); }; return () => { K.zustand.nachfrage = null; }; }, []);
  if (!K.zustand.bereit) return null;
  return html`<main class="seite" inert=${!!oben || !!dateien}>${REITER.map(([r]) => html`<div key=${r} class="reiter" hidden=${r !== reiter}>${r === 'briefe' ? html`<${Briefe} gehe=${gehe} filter=${filter} setFilter=${setFilter} fragen=${setFrage} />` : r === 'ordner' ? html`<${Ordner} gehe=${gehe} />` : html`<${Aufgaben} gehe=${gehe} />`}</div>`)}</main>
    ${!dateien && html`<div class="unten" inert=${!!oben} hidden=${!!oben}><nav aria-label="Bereiche">${REITER.map(([r, n, i]) => html`<button class=${r === reiter ? 'an' : ''} aria-current=${r === reiter ? 'page' : undefined} onClick=${() => { if (r === reiter) document.querySelector('.reiter:not([hidden])').scrollTo({ top: 0, behavior: 'smooth' }); setReiter(r); }}><${Symbol} n=${i} g=${23} s=${r === reiter ? 2.3 : 1.9} /><span>${n}</span>${r === 'aufgaben' && !!offen && html`<i aria-label=${`${offen} offen`}>${offen}</i>`}</button>`)}</nav><button class="scan" onClick=${() => feld.current.click()} aria-label="Brief hinzufügen"><${Symbol} n="camera" g=${27} s=${2.1} /></button></div>`}
    <input ref=${feld} type="file" tabindex="-1" aria-hidden="true" id="datei" accept="image/*,application/pdf" multiple hidden onChange=${e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) setDateien(l); }} />
    ${stapel.map((s, i) => html`<div key=${s.k} class=${'seite ueber' + (vor && i === oben - 1 ? ' rein' : '')} inert=${i !== oben - 1}>${s.art === 'brief' ? html`<${BriefSeite} id=${s.id} gehe=${gehe} zurueck=${zurueck} fragen=${setFrage} />` : s.art === 'ordner' ? html`<${OrdnerSeite} id=${s.id} gehe=${gehe} zurueck=${zurueck} />` : html`<${Einstellungen} zurueck=${zurueck} />`}</div>`)}
    ${dateien && html`<${Neu} dateien=${dateien} zu=${() => setDateien(null)} fertig=${fertig} />`}
    ${frage && html`<${Nachfrage} ids=${frage} zu=${() => setFrage(null)} />`}
    <div class="meldung" role="status">${m && html`<p>${m.text}${m.aktion && html`<button onClick=${m.aktion.f}>${m.aktion.text}</button>`}</p>`}</div>`;
}
function Einrichten({ weiter }) {
  return html`<div class="einrichten"><img src="icons/icon-192.png" width="88" height="88" alt="" /><h1>Leg den Briefkasten auf deinen Home-Bildschirm</h1><ol class="schritte"><li>Tippe in Safari auf <b><${Symbol} n="share" g=${19} /> Teilen</b>.</li><li>Wähle <b>Zum Home-Bildschirm</b>.</li><li>Öffne die App über das neue Symbol.</li></ol><p>Nur dort bleiben deine Briefe dauerhaft gespeichert. Safari löscht Daten von Webseiten nach einer Weile.</p><button class="text" onClick=${weiter}>Hier nur ausprobieren</button></div>`;
}
function Wurzel() { const [ok, setOk] = useState(istApp || !istIphone); return ok ? html`<${App} />` : html`<${Einrichten} weiter=${() => setOk(true)} />`; }
render(html`<${Wurzel} />`, document.getElementById('app'));
K.starten().catch(e => { console.error(e); document.getElementById('app').innerHTML = '<div class="leer"><h2>Der Speicher lässt sich nicht öffnen</h2><p>Schließe die App ganz und öffne sie neu. Im privaten Modus von Safari funktioniert sie nicht.</p></div>'; });

let erste = !navigator.serviceWorker?.controller; // Beim allerersten Öffnen ist die Version nicht "neu"
if ('serviceWorker' in navigator && !new URLSearchParams(location.search).has('ohnesw')) navigator.serviceWorker.register('sw.js').then(r => {
  const gesehen = new Set(), neu = w => w && !gesehen.has(w) && gesehen.add(w) && w.addEventListener('statechange', () => { if (w.state !== 'installed') return; if (erste) { erste = false; return; } if (navigator.serviceWorker.controller) K.melde('Neue Version da', { text: 'Neu laden', f: () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('jetzt'); } }); });
  neu(r.installing); r.addEventListener('updatefound', () => neu(r.installing)); document.addEventListener('visibilitychange', () => !document.hidden && r.update().catch(() => {}));
}).catch(console.error);
