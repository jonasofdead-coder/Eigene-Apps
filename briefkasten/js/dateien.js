// Dateien erzeugen und weitergeben: PDF aus den Seiten, Kalendereintrag, Sicherung als ZIP.
import * as db from './db.js';
const enc = new TextEncoder();

export async function weitergeben(datei, titel) {
  // 'tippen': Das Vorbereiten hat zu lange gedauert, das iPhone verlangt einen neuen Fingertipp.
  if (navigator.canShare?.({ files: [datei] })) { try { await navigator.share({ files: [datei], title: titel }); return true; } catch (e) { if (e.name === 'AbortError') return false; if (e.name === 'NotAllowedError') return 'tippen'; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(datei); a.download = datei.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
}
export const dateiname = s => s.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 70) || 'Brief';

/** Baut aus JPEG-Seiten ein PDF im Format A4. seiten: [{ daten: ArrayBuffer, b, h }] */
export function pdfBauen(seiten) {
  const teile = [], stellen = []; let l = 0; const dazu = x => { const u = typeof x === 'string' ? enc.encode(x) : new Uint8Array(x); teile.push(u); l += u.length; }, obj = (n, f) => { stellen[n] = l; dazu(`${n} 0 obj\n`); f(); dazu('\nendobj\n'); };
  dazu('%PDF-1.4\n'); obj(1, () => dazu('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => dazu(`<</Type/Pages/Count ${seiten.length}/Kids[${seiten.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
  seiten.forEach((s, i) => { const n = 3 + i * 3, B = s.b > s.h ? 842 : 595, H = s.b > s.h ? 595 : 842, f = Math.min(B / s.b, H / s.h), b = s.b * f, h = s.h * f, c = `q ${b.toFixed(2)} 0 0 ${h.toFixed(2)} ${((B - b) / 2).toFixed(2)} ${((H - h) / 2).toFixed(2)} cm /B Do Q`;
    obj(n, () => dazu(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${B} ${H}]/Resources<</XObject<</B ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`)); obj(n + 1, () => dazu(`<</Length ${c.length}>>stream\n${c}\nendstream`));
    obj(n + 2, () => { dazu(`<</Type/XObject/Subtype/Image/Width ${s.b}/Height ${s.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${s.daten.byteLength}>>stream\n`); dazu(s.daten); dazu('\nendstream'); }); });
  const x = l, n = stellen.length; dazu(`xref\n0 ${n}\n0000000000 65535 f \n${stellen.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(teile, { type: 'application/pdf' });
}

/** Kalendereintrag mit Erinnerung am Vortag und am Tag selbst, jeweils 9 Uhr. */
export function icsBauen(b, jetzt = new Date()) {
  const f = b.aufgabe.frist.replace(/-/g, ''), d = new Date(b.aufgabe.frist + 'T00:00Z'); d.setUTCDate(d.getUTCDate() + 1);
  const t = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), falten = z => { const teile = []; let r = z; while (enc.encode(r).length > 73) { let n = 73; while (enc.encode(r.slice(0, n)).length > 73) n--; teile.push(r.slice(0, n)); r = ' ' + r.slice(n); } return [...teile, r].join('\r\n'); };
  const alarm = a => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t(b.aufgabe.text)}`, `TRIGGER;RELATED=START:${a}`, 'END:VALARM'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Briefkasten//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${b.id}@briefkasten.local`, `DTSTAMP:${jetzt.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${f}`, `DTEND;VALUE=DATE:${d.toISOString().slice(0, 10).replace(/-/g, '')}`,
    `SUMMARY:${t(b.aufgabe.text + (b.absender ? ' (' + b.absender + ')' : ''))}`, `DESCRIPTION:${t(b.titel + '\n' + (b.kurz || ''))}`, 'TRANSP:TRANSPARENT', ...alarm('-PT15H'), ...alarm('PT9H'), 'END:VEVENT', 'END:VCALENDAR'].map(falten).join('\r\n') + '\r\n';
}

/* ---------- Sicherung ---------- */
const TAB = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc = u => { let c = ~0; for (let i = 0; i < u.length; i++) c = TAB[(c ^ u[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export async function sichern(briefe, einst, melden = () => {}) {
  const teile = [], verz = []; let l = 0;
  const rein = (name, u) => { const n = enc.encode(name), p = crc(u), k = new DataView(new ArrayBuffer(30)); k.setUint32(0, 0x04034b50, true); k.setUint16(4, 20, true); k.setUint16(6, 0x800, true); k.setUint16(12, 33, true); k.setUint32(14, p, true); k.setUint32(18, u.length, true); k.setUint32(22, u.length, true); k.setUint16(26, n.length, true); teile.push(k.buffer, n, new Blob([u])); verz.push({ n, p, g: u.length, l }); l += 30 + n.length + u.length; };
  rein('daten.json', enc.encode(JSON.stringify({ app: 'briefkasten', version: 1, erstellt: new Date().toISOString(), briefe, einst })));
  for (const [i, b] of briefe.entries()) { for (const k of await db.bilderVon(b.id)) { const s = String(k).slice(b.id.length + 1); rein(`bilder/${b.id}/${s}.jpg`, new Uint8Array(await db.bildHolen(b.id, s))); } melden((i + 1) / briefe.length); }
  const start = l; for (const v of verz) { const k = new DataView(new ArrayBuffer(46)); k.setUint32(0, 0x02014b50, true); k.setUint16(4, 20, true); k.setUint16(6, 20, true); k.setUint16(8, 0x800, true); k.setUint16(14, 33, true); k.setUint32(16, v.p, true); k.setUint32(20, v.g, true); k.setUint32(24, v.g, true); k.setUint16(28, v.n.length, true); k.setUint32(42, v.l, true); teile.push(k.buffer, v.n); l += 46 + v.n.length; }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, verz.length, true); e.setUint16(10, verz.length, true); e.setUint32(12, l - start, true); e.setUint32(16, start, true); teile.push(e.buffer);
  return new File(teile, `Briefkasten-Sicherung-${new Date().toISOString().slice(0, 10)}.zip`, { type: 'application/zip' });
}
/** Liest eine Sicherung ein. Briefe, die es hier schon gibt, werden nur ersetzt, wenn die Sicherung neuer ist. Ein kaputter Brief hält die anderen nicht auf. */
export async function wiederherstellen(datei, melden = () => {}, { vorhanden = () => null, zuerst = async () => {} } = {}) {
  const falsch = () => new Error('Das ist keine Sicherung aus dieser App.');
  const ende = new Uint8Array(await datei.slice(Math.max(0, datei.size - 400)).arrayBuffer()); let p = ende.length - 22; while (p >= 0 && !(ende[p] === 0x50 && ende[p + 1] === 0x4b && ende[p + 2] === 5 && ende[p + 3] === 6)) p--; if (p < 0) throw falsch();
  const e = new DataView(ende.buffer, p), n = e.getUint16(10, true), vl = e.getUint32(12, true), vs = e.getUint32(16, true), v = new DataView(await datei.slice(vs, vs + vl).arrayBuffer()), dec = new TextDecoder(), eintr = new Map();
  for (let i = 0, o = 0; i < n; i++) { if (v.getUint32(o, true) !== 0x02014b50) throw falsch(); const nl = v.getUint16(o + 28, true), name = dec.decode(new Uint8Array(v.buffer, o + 46, nl)); if (v.getUint16(o + 10, true) !== 0) throw new Error('Diese ZIP-Datei wurde neu gepackt. Bitte die Originaldatei nehmen.'); eintr.set(name, { g: v.getUint32(o + 24, true), l: v.getUint32(o + 42, true), p: v.getUint32(o + 16, true) }); o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true); }
  const holen = async name => { const x = eintr.get(name); if (!x) throw falsch(); const k = new DataView(await datei.slice(x.l, x.l + 30).arrayBuffer()), s = x.l + 30 + k.getUint16(26, true) + k.getUint16(28, true), b = await datei.slice(s, s + x.g).arrayBuffer(); if (crc(new Uint8Array(b)) !== x.p) throw new Error('Die Sicherung ist beschädigt.'); return b; };
  let d; try { d = JSON.parse(dec.decode(await holen('daten.json'))); } catch (f) { throw /beschädigt/.test(f.message) ? f : falsch(); } if (d.app !== 'briefkasten' || !Array.isArray(d.briefe)) throw falsch();
  await zuerst(d.einst || {}); let i = 0, neu = 0, da = 0; const kaputt = [];
  for (const b of d.briefe) { const hier = vorhanden(b.id); if (hier && (b.geaendert || 0) <= (hier.geaendert || 0)) da++; else { const bilder = {}; let ganz = true;
      try { for (const name of eintr.keys()) if (name.startsWith(`bilder/${b.id}/`)) bilder[name.slice(`bilder/${b.id}/`.length, -4)] = await holen(name); ganz = b.seiten.every((_, k) => bilder['s' + k]); } catch (e) { console.error(e); ganz = false; }
      if (ganz) { await db.briefAnlegen(b, bilder); neu++; } else kaputt.push(b.titel || 'Brief'); } melden(++i / d.briefe.length); }
  return { neu, da, kaputt };
}
