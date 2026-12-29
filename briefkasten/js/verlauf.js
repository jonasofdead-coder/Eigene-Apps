// Verlauf: Auch ein offenes Blatt zählt als Schritt. Wischen oder die Zurück-Taste schließt dann nur das Blatt und nicht die Seite dahinter.
import { useLayoutEffect, useRef } from '../vendor/preact/preact.js';
const ebenen = []; let zu = 0, still = false, danach = [];
const weiter = () => { const l = danach; danach = []; l.forEach(f => f()); };
addEventListener('popstate', e => {
  if (still) { still = false; e.stopImmediatePropagation(); weiter(); return; }
  const o = ebenen.at(-1); if (!o) return; e.stopImmediatePropagation();
  if (o.f() === false) history.pushState({ ...history.state, ebene: true }, ''); else { o.weg = true; ebenen.pop(); }
});
// Solange der Browser noch zurückblättert, darf nichts Neues in den Verlauf, sonst landet er eine Stelle zu weit hinten.
const aufraeumen = () => { if (!zu) return weiter(); const n = zu; zu = 0; still = true; history.go(-n); setTimeout(() => { if (still) { still = false; weiter(); } }, 1500); };
/** f schließt das Blatt. Gibt f false zurück, bleibt es offen (zum Beispiel, weil sonst Eingaben weg wären). */
export function useEbene(f) {
  const r = useRef(); r.current = f;
  useLayoutEffect(() => { const o = { f: () => r.current(), weg: false, da: false, zu: false }; ebenen.push(o); if (zu) { zu--; o.da = true; } else nachVerlauf(() => { if (!o.zu) { history.pushState({ ...history.state, ebene: true }, ''); o.da = true; } });
    return () => { o.zu = true; if (o.weg) return; ebenen.splice(ebenen.indexOf(o), 1); if (!o.da) return; if (!zu++) setTimeout(aufraeumen); }; }, []);
}
/** Führt f aus, sobald geschlossene Blätter aus dem Verlauf heraus sind. */
export const nachVerlauf = f => { if (zu || still) danach.push(f); else f(); };
/** Hält die Tabulatortaste in einem offenen Fenster. */
export function falle(e, el) { if (e.key !== 'Tab' || !el) return; const l = [...el.querySelectorAll('button, input, select, textarea, a[href]')].filter(x => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length), i = l.indexOf(document.activeElement); if (!l.length) return e.preventDefault(); if (e.shiftKey ? i <= 0 : i === l.length - 1 || i < 0) { e.preventDefault(); l.at(e.shiftKey ? -1 : 0).focus(); } }
