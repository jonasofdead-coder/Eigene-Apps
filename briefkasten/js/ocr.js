// Texterkennung mit Tesseract, komplett auf dem Gerät. Alle Dateien liegen in vendor/tesseract.
import { drehen, fuerErkennung, guete, leinwand, resteFinden, verkleinern, zeilenGerade } from './bild.js';
const V = new URL('../vendor/tesseract/', import.meta.url).href;
let bereit = null, fortschritt = () => {};

function start() {
  return bereit ??= (async () => {
    const { default: T } = await import('../vendor/tesseract/tesseract.esm.min.js');
    const w = await T.createWorker('deu', 1, { workerPath: V + 'worker.min.js', corePath: V + 'tesseract-core-simd-lstm.wasm.js', langPath: V, workerBlobURL: false, cacheMethod: 'none', gzip: true,
      logger: m => m.status === 'recognizing text' && fortschritt(m.progress) });
    // Sauvola (2) trennt Schrift und Papier Stelle für Stelle, das hilft bei Schatten und Knicken.
    await w.setParameters({ tessedit_pageseg_mode: '3', user_defined_dpi: '190', preserve_interword_spaces: '0', thresholding_method: '2' });
    return w;
  })().catch(e => { bereit = null; throw e; });
}
export async function beenden() { const w = await bereit?.catch(() => null); bereit = null; await w?.terminate(); }

// Datum oder Geldbetrag in sauberer Form: Hier irrt sich eher die Selbsteinschätzung der Erkennung als der Text.
const FORM = /^\D?(([0-3]?\d\.[01]?\d\.(19|20)?\d\d)|(\d{1,3}(\.\d{3})*,\d\d))\D?$/;

/** Setzt Wörter nach ihrer Lage zu Zeilen zusammen. Große Lücken werden zu Tabs, so bleiben Tabellen lesbar. */
export function zeilenBilden(woerter, B = 1, H = 1) {
  const w = woerter.filter(x => x.t.trim() && x.k > 22 && x.y1 - x.y0 > 6).sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1)), zeilen = [];
  for (const x of w) { const m = (x.y0 + x.y1) / 2, h = x.y1 - x.y0;
    const z = zeilen.findLast((z, i) => i > zeilen.length - 7 && Math.abs(z.m - m) < Math.min(z.h, Math.max(h, 14)) * .55);
    if (z) { z.w.push(x); z.m = (z.m * (z.w.length - 1) + m) / z.w.length; z.h = Math.max(z.h, h); } else zeilen.push({ m, h, w: [x] }); }
  return zeilen.sort((a, b) => a.m - b.m).map(z => { z.w.sort((a, b) => a.x0 - b.x0); let t = '', vor = null; const ab = [], hs = z.w.map(x => x.y1 - x.y0).sort((a, b) => a - b), h = hs[hs.length >> 1];
    for (const x of z.w) { const neu = !vor || x.x0 - vor.x1 > h * 1.7, w = x.t.replace(/ı/g, 'i').replace(/(?<=\p{L})£|£(?=\p{L})/gu, 'f'); if (neu) ab.push({ x: x.x0 / B, t: w }); else ab.at(-1).t += ' ' + w; vor = x; }
    t = ab.map(a => a.t).join('\t');
    const schwach = z.w.filter(x => x.k < 62 && /\d/.test(x.t)).map(x => x.t); return { t, y: z.m / H, h: h / H, x: z.w[0].x0 / B, s: ab, ...(schwach.length ? { schwach } : {}) }; });
}

// Bei scharfen Fotos bleibt es bei der Vorgabe: Sonst werden Knitterfalten zu Buchstaben (an echten Briefen gemessen).
// faktor steuert, wie blass Schrift sein darf (Vorgabe von Tesseract: 0.34). Klein findet auch hellgraue und leicht unscharfe Zeilen, die sonst ganz fehlen.
async function durchgang(c, art, f = 1, faktor = .34) {
  const w = await start(); await w.setParameters({ tessedit_pageseg_mode: art, thresholding_kfactor: String(faktor) }); const { data } = await w.recognize(f === 1 ? c : verkleinern(c, c.width * f), {}, { blocks: true, text: false }), woerter = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const x of l.words) if (x.text.trim()) woerter.push({ t: x.text, k: x.confidence < 40 && FORM.test(x.text) ? 40 : x.confidence, x0: x.bbox.x0 / f, y0: x.bbox.y0 / f, x1: x.bbox.x1 / f, y1: x.bbox.y1 / f });
  // Wörter, die höher als breit sind, stehen quer: Dann liegt das Blatt falsch herum, auch wenn sie lesbar waren.
  return { woerter, gut: woerter.filter(x => /\p{L}{3,}/u.test(x.t) && x.k > 70 && x.x1 - x.x0 > (x.y1 - x.y0) * .9).length };
}

/** Legt mehrere Durchgänge zusammen: An jeder Stelle gewinnt die Fassung, bei der sich die Erkennung sicherer war. */
export function mischen(...listen) {
  const wert = w => w.k + 3 * Math.min(8, w.t.replace(/[^\p{L}\d]/gu, '').length) - (/[^\p{L}\d.,:;/()€%&"„“'’+*§@_-]/u.test(w.t) ? 12 : 0), alle = listen.flat().filter(w => w.k > 22).sort((x, y) => wert(y) - wert(x)), da = [];
  // Manchmal reicht der Kasten eines Worts über seinen Nachbarn ("August" über "2026") und würde ihn verdrängen. Hat ein anderer Durchgang dasselbe Wort enger umrissen, gilt der enge Kasten.
  for (const w of alle) for (const o of alle) if (o.t === w.t && o.x1 - o.x0 < (w.x1 - w.x0) * .8 && o.x0 > w.x0 - 9 && o.x1 < w.x1 + 9 && Math.abs(o.y0 - w.y0) < 14) { w.x0 = o.x0; w.x1 = o.x1; }
  const ziffern = t => t.replace(/\D/g, '');
  for (const w of alle) { const f = (w.x1 - w.x0) * (w.y1 - w.y0); let zu = 0;
    for (const d of da) { const bx = Math.min(w.x1, d.x1) - Math.max(w.x0, d.x0), by = Math.min(w.y1, d.y1) - Math.max(w.y0, d.y0); if (bx > 0 && by > 0) zu = Math.max(zu, bx * by / Math.min(f, (d.x1 - d.x0) * (d.y1 - d.y0)));
      // Gleiche Stelle, aber andere Ziffern: Dann ist die Zahl nicht sicher gelesen.
      if (zu > .3) { const a = ziffern(w.t), e = ziffern(d.t); if (a !== e && a.length > 2 && a.length === e.length && w.k > 60) d.k = Math.min(d.k, 55); break; } }
    if (zu <= .3) da.push(w); }
  return da;
}

/** Liest Stellen einzeln nach, an denen Schrift steht, die bisher kein Durchgang erfasst hat. */
async function nachlesen(bild, woerter, faktor) {
  const erg = []; for (const r of resteFinden(bild, woerter)) { const b = r.x1 - r.x0, h = r.y1 - r.y0, z = leinwand(b + 24, h + 24), x = z.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, z.width, z.height); x.drawImage(bild, r.x0, r.y0, b, h, 12, 12, b, h);
    for (const w of (await durchgang(z, '7', 1, faktor)).woerter) if ((w.k > 65 || FORM.test(w.t)) && /[\p{L}\d]{2}/u.test(w.t)) erg.push({ ...w, x0: w.x0 + r.x0 - 12, x1: w.x1 + r.x0 - 12, y0: w.y0 + r.y0 - 12, y1: w.y1 + r.y0 - 12, nach: true }); }
  return erg;
}

/** Liest eine Seite. Liegt sie quer oder auf dem Kopf, wird sie gedreht und nochmal gelesen. */
export async function lesen(c, melden = () => {}) {
  let teil = 0; fortschritt = p => melden([0, .42, .84, .94][teil] + p * [.42, .42, .1, 0][teil]); const wie = guete(c), blass = wie.felder > 5 && wie.schaerfe < .72 && wie.spitze < .82, fein = v => blass ? v : .34; let bild = zeilenGerade(c), les = fuerErkennung(bild, wie), a = await durchgang(les, '3', 1, fein(.2)), grad = 0;
  if (a.gut < 14) for (const g of [90, 270, 180]) { const d = zeilenGerade(drehen(c, g)), dl = fuerErkennung(d, wie), v = await durchgang(dl, '3', 1, fein(.2)); if (v.gut > a.gut * 1.5 + 4) { a = v; grad = g; bild = d; les = dl; if (v.gut > 30) break; } }
  teil = 1; const b = await durchgang(les, '11', 1, fein(.08)), kopf = leinwand(bild.width, bild.height * .46); kopf.getContext('2d').drawImage(les, 0, 0);
  // Der Briefkopf wird noch einmal kleiner gelesen: Knicke und Papierrauschen verschwinden, ein Datum auf dem Falz wird so erst lesbar.
  teil = 2; const k = await durchgang(kopf, '11', .75, fein(.2)), w = mischen(a.woerter, b.woerter, k.woerter); teil = 3; w.push(...await nachlesen(les, w, fein(.1))); const gut = w.filter(x => /\p{L}{3,}/u.test(x.t) && x.k > 70).length;
  const lang = w.filter(x => /\p{L}{2,}|\d{2,}/u.test(x.t)), sicher = lang.length ? lang.reduce((s, x) => s + x.k, 0) / lang.length : 0;
  return { zeilen: zeilenBilden(w, bild.width, bild.height), sicher, gut, grad, bild, guete: wie, nach: w.filter(x => x.nach).map(x => x.t) };
}
