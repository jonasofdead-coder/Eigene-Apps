// Liest aus dem erkannten Text die wichtigen Angaben. Läuft komplett auf dem Gerät, ohne KI.
import { MERKMALE, ARTEN, BEKANNT, WERBUNG } from './ordner.js';

const MON = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const MONKURZ = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'];
export const iso = (j, m, t) => { const d = new Date(Date.UTC(j, m - 1, t)); return d.getUTCMonth() === m - 1 && d.getUTCDate() === t ? d.toISOString().slice(0, 10) : null; };
export const plusTage = (s, n) => { const d = new Date(s + 'T00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const plusMonate = (s, n) => { const [j, m, t] = s.split('-').map(Number), e = new Date(Date.UTC(j, m - 1 + n + 1, 0)).getUTCDate(); return new Date(Date.UTC(j, m - 1 + n, Math.min(t, e))).toISOString().slice(0, 10); };
/** Manche Briefe nennen nur ein Jahr. Dann ist das Datum einfach "2025", ohne einen Tag zu erfinden. */
export const nurJahr = s => /^\d{4}$/.test(s || '');
export const deutsch = s => s ? s.split('-').reverse().join('.') : '';
export const euro = n => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n);

const TAG = '([0-3]?\\d)', DATUM = new RegExp(`(?<![\\d.,])${TAG}\\s?[.,]\\s?(?:([01]?\\d)\\s?[.,]\\s?((?:19|20)\\d\\d|\\d\\d)(?![\\d.,]*\\d)|\\s?(${MON.join('|')}|maerz|marz|${MONKURZ.join('|')})[.a-z]*\\s+((?:19|20)\\d\\d|\\d\\d(?![\\d.:,]|\\s*(?:uhr|bis|€|eur))))`, 'giu');
const ENG = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], EM = 'january|february|march|april|may|june|july|august|september|october|november|december', ENGLISCH = new RegExp(`(?<![\\d.,])([0-3]?\\d)(?:st|nd|rd|th)?\\s+(${EM})\\s+(20\\d\\d)|(?<!\\p{L})(${EM})\\s+([0-3]?\\d)(?:st|nd|rd|th)?,?\\s+(20\\d\\d)`, 'giu');
const BALD = new Date().getFullYear() - 1990;
export function daten(t) {
  const erg = []; t = t.replace(/(?<!\d)[1Il|](?=[0-3]\d[.:;,][01]\d[.:;,](19|20)\d\d)/g, ' ') // Tabellenstrich vor dem Datum, als 1 gelesen
    .replace(/(?<![\d.,] ?)([0-3]\d) ([01]\d)\.(?=20\d\d(?!\d))/g, '$1.$2.')
    .replace(/(?<!\d)([0-3]?\d)[.:;,]([01]\d)[.:;,](?=(?:19|20)\d\d(?!\d))/g, '$1.$2.').replace(/(\d\d\.[01]\d\.)20 (?:0(\d\d)|(\d\d))(?![\d.,])/g, (m, a, b, c) => (a + '20' + (b || c)).padEnd(m.length));
  for (const m of t.matchAll(DATUM)) {
    let j = m[3] || m[5]; j = +j < 100 ? (+j > BALD ? 1900 : 2000) + +j : +j; // "85" ist 1985 und keine Frist im Jahr 2085
    const mon = m[2] ? +m[2] : 1 + (/^m(a|ae|ä)r/i.test(m[4]) ? 2 : MONKURZ.findIndex(k => m[4].toLowerCase().startsWith(k)));
    const d = iso(j, mon, +m[1]); if (d && j > 1950 && j < 2100) erg.push({ d, i: m.index, l: m[0].length });
  }
  // "17 June 2026" und "June 17, 2026"
  for (const m of t.matchAll(ENGLISCH)) { const d = iso(+(m[3] || m[6]), 1 + ENG.indexOf((m[2] || m[4]).slice(0, 3).toLowerCase()), +(m[1] || m[5])); if (d) erg.push({ d, i: m.index, l: m[0].length }); }
  return erg;
}
const BETRAG = /(?<![\d.,/])([-–]\s?)?((?:\d{1,3}(?:[. ]\d{3})+|\d{1,7})\s?[,.]\s?\d{2})(?!\d|[.,]\d|\s?%)\s*(€|eur\b|euro\b|e\b)?/gi;
export function betraege(t) {
  const ohneDatum = t.replace(DATUM, s => '#'.repeat(s.length)), erg = [];
  for (const m of ohneDatum.matchAll(BETRAG)) {
    const s = m[2].replace(/\s/g, ''), n = parseFloat(s.slice(0, -3).replace(/[.,]/g, '') + '.' + s.slice(-2));
    const vor = /(€|eur|euro)\s*$/i.test(ohneDatum.slice(Math.max(0, m.index - 6), m.index));
    if (n >= 0 && n < 5e6 && (s.at(-3) === ',' || m[3])) erg.push({ n, i: m.index, eur: !!m[3] || vor, minus: !!m[1] });
  }
  for (const m of ohneDatum.matchAll(/(?<![\d.,])(\d{1,3}(?:\.\d{3})*|\d{1,6})\s?(?:,-+\s?)?(€|euro\b|eur\b)/gi)) if (!erg.some(e => m.index >= e.i && m.index <= e.i + 14)) erg.push({ n: +m[1].replace(/\./g, ''), i: m.index, eur: true });
  return erg.sort((a, b) => a.i - b.i);
}
export function ibanGueltig(s) { const t = s.replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(t) || (t.startsWith('DE') && t.length !== 22)) return false; const r = (t.slice(4) + t.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55); let m = 0; for (const c of r) m = (m * 10 + +c) % 97; return m === 1; }

/* ---------- Aufräumen ---------- */
/** Wirft weg, was die Texterkennung aus Lochrand, Falz und Tabellenstrichen macht. Danach hat jede Zeile saubere Abschnitte (s) mit ihrer Lage (x). */
export function saeubern(z) {
  return z.map(l => {
    let s = (l.s || l.t.split('\t').map((t, i) => ({ t, x: i ? null : l.x }))).flatMap(q => q.t.split(/\s*[|¦]+\s*/).map((t, i) => ({ t, x: i ? null : q.x })));
    s = s.map(q => ({ x: q.x, t: q.t.replace(/^[\s\\_\[\]{}=~«»‚'`´„]+(?=\S)|[\s\\_\[\]{}=~«»`´]+$/g, '').replace(/(^|\s)(\p{Lu}) (?=\p{Ll}{6,})/gu, '$1$2').replace(/(\d) €/g, '$1 €').replace(/(?<=\p{L}{3})!(?=\s+(GmbH|AG|KG|SE|eG|e\.\s?V)(?!\p{L}))/gu, 'l').replace(/(?<!\d)([0-3]\d)[:.,]([01]\d)[:.,](20\d\d)(?!\d)/g, '$1.$2.$3').replace(/(?<!\p{L})[B8]K[KX](?!\p{L})/gu, 'BKK').trim() })).filter(q => /[\p{L}\d€]/u.test(q.t));
    while (s.length > 1 && (s[0].x ?? 1) < .125 && !/\p{L}{3,}|\d{2,}/u.test(s[0].t)) s.shift();
    while (s.length > 1 && s.at(-1).t.length < 3 && !/[\d€]/.test(s.at(-1).t)) s.pop();
    return { ...l, s, t: s.map(q => q.t).join('\t'), x: s[0]?.x ?? l.x };
  }).filter(l => /\p{L}{2,}|\d{2,}|^€/u.test(l.t));
}
const WORTSCHATZ = 'Direktversicherung Krankenversicherung Lebensversicherung Haftpflichtversicherung Rechtsschutzversicherung Zweckverband Verkehrsüberwachung Kommunale Wohnungsgenossenschaft Kundenservice Finanzamt Stadtwerke Sparkasse Volksbank Versicherung Krankenkasse Bausparkasse Hausverwaltung Hochschule Universität Landratsamt Zahnarztpraxis Autohaus Familienkasse Rentenversicherung Bescheid Einkommensteuer Einkommensteuerbescheid Steuerbescheid Steuerbescheinigung Festsetzung Rechnung Beitragsrechnung Rechnungsbetrag Gesamtbetrag Nebenkostenabrechnung Betriebskostenabrechnung Nebenkosten Mieterhöhung Lohnabrechnung Entgeltabrechnung Gehaltsabrechnung Lohnsteuerbescheinigung Meldebescheinigung Arbeitsunfähigkeitsbescheinigung Zählerstand Zählernummer Stromrechnung Gasrechnung Jahresabrechnung Abschlag Guthaben Nachzahlung Erstattung Überweisung überweisen spätestens Lastschrift abgebucht Kündigung Mahnung Zahlungserinnerung Personalausweis Personalfragebogen Wahlbenachrichtigung Hauptuntersuchung Kraftfahrzeugsteuer Verwarnungsgeld Rückmeldung Semesterbeitrag Unterlagen einreichen Rundfunkbeitrag'.split(' ').filter(w => w.length > 7), SCHATZ = new Map();
for (const w of WORTSCHATZ) { const k = w.length; SCHATZ.has(k) || SCHATZ.set(k, []); SCHATZ.get(k).push(w.toLowerCase()); }
const einAnders = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++n > 1) return false; return n === 1; }, wieVorlage = (w, v) => w === w.toUpperCase() ? v.toUpperCase() : w[0] === w[0].toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v;
/** Berichtigt Wörter, bei denen genau ein Buchstabe falsch gelesen wurde: gegen den Wortschatz und gegen das, was sonst öfter im Brief steht. */
function berichtigen(seiten) {
  const zahl = new Map(); for (const z of seiten) for (const l of z) for (const w of l.t.match(/\p{L}{6,}/gu) || []) { const k = w.toLowerCase(); zahl.set(k, (zahl.get(k) || 0) + 1); }
  const ersatz = new Map(); for (const [w, n] of zahl) { const v = w.length > 7 && !SCHATZ.get(w.length)?.includes(w) && SCHATZ.get(w.length)?.find(x => einAnders(w, x)); if (v) { ersatz.set(w, v); continue; }
    if (n > 1 || w.length < 7) continue; for (const [x, m] of zahl) if (m > 2 && x.length === w.length && einAnders(w, x) && w.slice(-2) === x.slice(-2)) { ersatz.set(w, x); break; } }
  if (!ersatz.size) return seiten; const heil = t => t.replace(/\p{L}{6,}/gu, w => { const v = ersatz.get(w.toLowerCase()); return v ? wieVorlage(w, v) : w; });
  return seiten.map(z => z.map(l => ({ ...l, t: heil(l.t), s: l.s?.map(q => ({ ...q, t: heil(q.t) })) })));
}
const abschnitte = z => z.flatMap((l, i) => (l.s || l.t.split('\t').map(t => ({ t, x: null }))).map((q, k) => ({ ...q, y: l.y, h: l.h, i, k, zeile: l })));

/** Liest aus dem Adressfeld, an wen der Brief ging. So lernt die App den eigenen Namen kennen. */
export function empfaengerFinden(z) {
  const q = abschnitte(z).filter(a => a.y > .1 && a.y < .42);
  for (const o of q) { if (!/^(D[ -])?\d{5}\s+\p{L}{3,}/u.test(o.t)) continue;
    const drueber = q.filter(a => a.y < o.y && o.y - a.y < .075 && (a.x == null || o.x == null || Math.abs(a.x - o.x) < .03)).sort((a, b) => b.y - a.y), str = drueber[0]; if (!str || !/\d/.test(str.t) || /tel|fax/i.test(str.t)) continue;
    const n = drueber.slice(1).find(a => !/^(herrn?|herm|frau|familie|\*.*)$/i.test(a.t)); if (!n || RECHT.test(n.t) || STELLE.test(n.t)) continue;
    const m = n.t.replace(/^(herrn?|herm|frau|familie)\s+/i, '').match(/^(\p{Lu}[\p{L}'-]+(?:,)?)((?:\s+\p{Lu}[\p{L}'-]+){1,3})$/u); if (!m) continue;
    const komma = m[1].endsWith(','), w = m[2].trim().split(/\s+/), nach = komma ? m[1].slice(0, -1) : w.at(-1); return { name: m[0], nachname: nach.toLowerCase(), strasse: str.t, ort: o.t.replace(/^(D[ -])?\d{5}\s+/, '') }; }
  return null;
}

/* ---------- Absender ---------- */
const RECHT = /(?<=^|[\s(])(gmbh(\s*&\s*co\.?\s*kg)?|ag(?!\p{L})|e\.?\s?g\.?(?=\s|,|$)|e\.?\s?k\.?(?=\s|,|$)|kg(aa)?|ohg|se|mbh|ug|gbr|e\.?\s?v\.?(?=\s|,|$)|a\.\s?g\.?|k\.?d\.?ö\.?r\.?|aör|inc|ltd|s\.?a\.?r\.?l)(?!\p{L})/iu;
const STELLE = /stadtwerke|finanzamt|zollamt|krankenkasse|versicherung|hochschule|universit[äa]t|\bpraxis\b|praxis\b|zahnarzt|autohaus|hausverwaltung|\bbank\b|bausparkasse|sparkasse|volksbank|landratsamt|agentur für arbeit|jobcenter|rentenversicherung|familienkasse|beitragsservice|studierendenwerk|^stadt |^gemeinde |^markt |amtsgericht|klinik|verein|werkstatt|kanzlei|genossenschaft|kindergarten|schule|b[üu]cherei|bibliothek|polizei|zweckverband|verkehrs[üu]berwachung|\b(bkk|ikk|aok)\b|beh[öo]rde\b/i;
const KEIN_ABSENDER = /^(herrn?|herm|frau|familie|an |datum|kunden|rechnung|vertrag|seite|telefon|tel\b|fax|e-?mail|www|iban|bic|ihr[e]?\b|unser|sehr geehrte|betreff|postfach|\d|name\b|geburts|vorname|bei r[üu]ckfragen|bitte|amtlich|betreuende|es betreut|sie werden|telefonischer|krankenkasse bzw|mit |f[üu]r |pers[öo]nliche|gegr[üu]ndet|zukunft|termin|mitteilung|deutsche post|dialogpost|infopost|entgelt bezahlt|einschreiben|empf[äa]nger|ansprechpartner|sachbearbeite|bearbeite|sprechzeiten|gesch[äa]ftsbereich|gesch[äa]ftszeichen|abteilung|leserservice|meldebescheinigung|freie werkstatt|wir sind da|an alle|dv ?\d|(dia)?l?ogpost|eine? (service|marke) )/iu;
/** Beschriftungen in Formularen. Als Überschrift sind manche davon richtig, als Absender nie. */
const FORMULAR = /^(anschrift|adresse|wohnort|stra[ßs]e|staatsangeh[öo]rigkeit|familienstand|steuerklasse|konfession|unterschrift|personalfragebogen|fragebogen|formular|antrag)\W*$/i;
const BRAUCHT_ORT = /^(finanzamt|stadtwerke|stadtverwaltung|landratsamt|rathaus|b[üu]rgerb[üu]ro|amtsgericht|personalausweisbeh[öo]rde|ausl[äa]nderbeh[öo]rde|stadtkasse|ordnungsamt|sparkasse|volksbank|jobcenter|zollamt|hauptzollamt|einwohnermeldeamt)$/i;
export const absenderKurz = s => s.replace(/\s*[–—|•·]\s.*$/, '').replace(RECHT, '').replace(/[\s,;:.&-]+$/, '').replace(/\s{2,}/g, ' ').trim() || s.trim();
export const schluessel = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');

/** Fasst Buchstaben zusammen, die beim Lesen vom Foto leicht verwechselt werden. "Lindenhot" ist dann "Lindenhof", aber Maier bleibt nicht Meier. */
export const leseform = s => s.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'b').replace(/rn|nn/g, 'm').replace(/vv/g, 'w').replace(/[1|!lj]/g, 'i').replace(/0/g, 'o').replace(/5/g, 's').replace(/8/g, 'b').replace(/f/g, 't').replace(/[qg9]/g, 'g').replace(/e/g, 'c');
export function abstand(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; let v = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); v = n; } return v[b.length]; }
/** Mindestens ein Wort, das ein Wort sein kann: mit Selbstlaut und verschiedenen Buchstaben. Bekannte Kürzel wie HDI dürfen ohne sein. */
const NURSORTE = /^(krankenkasse|versicherung|bank|verein|schule|praxis|klinik|werkstatt|kanzlei|beh[öo]rde|sparkasse|zahnarzt)$/i;
const echtesWort = s => BEKANNT.some(b => b[0].test(s)) || !NURSORTE.test(s) && (l => l.filter(w => new Set(w.toLowerCase()).size > 2 || /^\p{Lu}{3}$/u.test(w)).length > l.length / 2)(s.match(/\p{L}{3,}/gu) || []) && (s.match(/\p{L}{3,}/gu) || []).some(w => new Set(w.toLowerCase()).size > 2 && (/[aeiouyäöü]/i.test(w) && /[^aeiouyäöü]/i.test(w) || w.length < 5 && w === w.toUpperCase()));
const GROSSSTADT = new Set('berlin hamburg münchen köln frankfurt stuttgart düsseldorf leipzig dortmund essen bremen dresden hannover nürnberg duisburg bochum wuppertal bielefeld bonn münster mannheim karlsruhe augsburg wiesbaden kiel aachen magdeburg freiburg krefeld mainz lübeck erfurt oberhausen rostock kassel hagen potsdam saarbrücken osnabrück heidelberg darmstadt regensburg würzburg ingolstadt ulm heilbronn wolfsburg göttingen reutlingen koblenz erlangen jena trier fürth bamberg bayreuth aschaffenburg schweinfurt coburg passau landshut'.split(' '));
function absenderFinden(z, text, ich) {
  const kand = new Map(), voll = schluessel(text), abs = abschnitte(z); let ort = '';
  // "Hamburg" aus "Hamburg, 10. November" oder "20099 Hamburg" ist ein Ort und kein Absender.
  const nurOrt = s => { const w = s.trim(); return /^\p{Lu}\p{Ll}{3,}$/u.test(w) && (GROSSSTADT.has(w.toLowerCase()) || new RegExp(`\\d{5}\\s+${w}(?!\\p{L})|(?<!\\p{L})${w},\\s*(den\\s*)?[0-3]?\\d(?!\\d)`, 'u').test(text)); };
  const dazu = (s, p) => { if (/^\W*(versicherungsschein|versicherungspolice|police|notfallkarte|meldebescheinigung|gutschrift|lieferschein|mitgliedsausweis)(-?\s?(nr|nummer))?\W*$/i.test(s) || nurOrt(s) || /[!?]\W*$/.test(s) || NURMONAT.test(s.split('\t')[0].trim())) return; s = s.split('\t')[0].replace(/^[^\p{L}\d]+|[^\p{L}\d.)]+$/gu, '').replace(/(?<=\p{L})[\s,]+postfach\b.*$/iu, '').trim(); if (s.length < 3 || s.length > 70 || ANREDE.test(s) || KEIN_ABSENDER.test(s) || FORMULAR.test(s) || /[€%!?]|^(jetzt|neu|nur|ihr)\b|@|www\.|\btel\b|\btel[.:]/i.test(s) || (s.match(/\p{L}/gu) || []).length < s.length * .6 || daten(s).length || ich.some(n => s.toLowerCase().split(/[^\p{L}]+/u).includes(n)) && !RECHT.test(s) || SORTE.test(s) && !RECHT.test(s) && !STELLE.test(s)) return;
    s = s.replace(/^\p{Lu}[.\s]\s*(?=\p{Lu}\p{L}{4,})/u, m => STELLE.test(s) ? '' : m); if (!echtesWort(s) || (b => b.length > 9 && new Set(b).size < Math.min(6, b.length * .35))(s.toLowerCase().match(/\p{L}/gu) || [])) return;
    s = s.replace(/,\s+((am|an der|im|auf dem|zum|zur)\s\p{Lu}.*|[^,]*\s\d+\s?[a-z]?|[^,]*(stra[ßs]e|str\.|platz|weg|allee))$/iu, '');
    const firma = s.match(RECHT); if (firma && /^\s*,/.test(s.slice(firma.index + firma[0].length))) s = s.slice(0, firma.index + firma[0].length); // "Muster GmbH, Musterhof": nach dem Komma beginnt die Anschrift
    const erst = s.match(/^\p{Ll}{3,}(?=\s)/u)?.[0]; if (erst) { const g = [...text.matchAll(new RegExp('(?<!\\p{L})\\p{L}' + erst + '(?!\\p{L})', 'giu'))].map(m => m[0]); if (g.length > 1) s = g[0] + s.slice(erst.length); }
    const k = schluessel(absenderKurz(s)); if (k.length < 3) return; const e = kand.get(k) || { s: absenderKurz(s), p: 0 }; e.p += p; kand.set(k, e); };
  // Kleine Absenderzeile über dem Adressfeld: "Firma, Straße 1, 12345 Ort", "Firma AG, 12345 Ort" oder nur "Markt 1, 12345 Ort"
  const gruss = abs.find(a => ANREDE.test(a.t))?.y ?? 1, oben = abs.filter(a => a.y < Math.min(.4, gruss)), zeile = (t, p) => { const m = t.match(/^(.{3,75}?)\s*(?:[,·•:+]|\s[–-]\s|\.\s(?=\p{Lu}))\s*(?:(.{3,60}?)[,·•:+ –-]+)?\s*(?:D-)?\d{5}\s+(\p{Lu}\p{L}{2,})/u); if (!m) return false;
    if (/(stra[ßs]e|str\.?|weg|platz|allee|ring|gasse|markt|ufer|berg|hof)\s*\d+\s*[a-z]?$|[\p{L}:.]\s\d{1,3}\s?[a-z]?$/iu.test(m[1]) || m[2] && /^\W*\d{1,3}\s?[a-z]?\W*$/i.test(m[2])) { ort ||= m[3]; return false; } ort ||= m[3]; dazu(m[1], p); return true; };
  oben.forEach((a, i) => { if (a.k && !(a.x > .5) && oben[i - 1]?.t.length > 3) return; // gehört zum Abschnitt links davon
    const davor = [a, ...oben.filter(b => b.i === a.i && b.k > a.k && b.x < .5)].map(b => b.t).join(', '), wert = a.y < .115 && a.i > 0 ? 5 : 9; if (!zeile(davor, wert)) { const n = oben.find((b, k) => k > i && b.y > a.y && b.y - a.y < .02 && (a.x == null || b.x == null || Math.abs(a.x - b.x) < .03)); if (n && /^\d{5}\s/.test(n.t) && a.t.includes(',')) zeile(a.t + ' ' + n.t, 8); } });
  z.forEach((l, i) => { const t = l.t;
    if (l.y < .22) for (const a of l.s || [{ t }]) { const klein = /^\p{Ll}/u.test(a.t), lang = a.t.split(/\s+/).length > 6; const p = (RECHT.test(a.t) ? 4 : 0) + (STELLE.test(a.t) ? 4 : 0) + (i === 0 ? 4 : i < 3 ? 1 : 0) + (l.h > .014 ? 1.5 : 0) - (klein ? 4 : 0) - (lang ? 4 : 0); if (p > 0 && !/\d{5}\s+\p{L}|stra[ßs]|str\./iu.test(a.t)) dazu(a.t, p); }
    else if (l.y > .8 && (RECHT.test(t) || STELLE.test(t)) && !/bank|sparkasse/i.test(t.split('\t')[0])) dazu(t, 2);
    const g = t.match(/^ihre?\s+(?:team\s+(?:von|der|vom)?\s*)?(.{3,50})$/i); if (l.y > .45 && g && (RECHT.test(g[1]) || STELLE.test(g[1]) || /amt$/i.test(g[1]))) dazu(g[1], g[1].split(/\s+/).length < 4 ? 5 : 3);
  });
  { const o = oben.filter(a => a.y < .13), pl = o.filter(a => /(?<!\d)\d{5}\s+\p{Lu}\p{L}{2,}/u.test(a.t)); for (const a of o) if ((a.x ?? 0) < .5 && pl.some(q => q.y >= a.y && q.y - a.y < .055 && (q.x == null || a.x == null || Math.abs(q.x - a.x) < .04)) && a === o.find(b => (b.x ?? 0) < .5)) dazu(a.t, 3); }
  // Bekannte Namen zählen, wenn sie im Kopf stehen oder auffallend oft vorkommen.
  for (const [m, name] of BEKANNT) { const im = z.filter(l => l.y < .27 && m.test(l.t)).length, oft = (text.match(new RegExp(m.source, 'gi')) || []).length; if (name && (im || oft > 4)) { const da = [...kand.values()].find(e => m.test(e.s)); if (da) da.p += 3; else dazu(name, 3 + Math.min(4, oft)); } }
  if (![...kand.values()].some(e => RECHT.test(e.s) || STELLE.test(e.s) || e.p >= 5)) z.forEach((l, i) => { const g = /^(mit )?(freundliche[nr]?|viele[n]?|liebe[n]?|herzliche[n]?|sch[öo]ne|beste[n]?|sportliche[n]?|alles liebe)( gr[üu](ß|ss)en?)?[,!]?$/i.test(l.t.trim()) && z[i + 1]?.t.trim(); if (g && /^(dein[e]?\s+)?(\p{Lu}[\p{L}.-]+\s*){1,3}$/u.test(g)) dazu(g.replace(/^deine?\s+/i, ''), 4); });
  if (![...kand.values()].some(e => e.p >= 2.5)) for (const m of text.matchAll(/((?:\p{Lu}(?:\p{L}{0,3}\.|[\p{L}&+-]*)[ ]){1,4})(GmbH|AG|SE|KG|eG|e\.V\.)/gu)) dazu(m[1].replace(/^(Die|Der|Das|Bei|Von)\s/, ''), 3);
  for (const [k, e] of kand) { let n = 0, p = -1; if (k.length > 4) while ((p = voll.indexOf(k, p + 1)) >= 0) n++; else n = text.split(/[^\p{L}\d]+/u).filter(w => schluessel(w) === k).length; if (k.length < 4 && !/^\p{Lu}{2,4}$/u.test(e.s)) e.p -= 6; e.p += Math.min(4, (n - 1) * 1.2); }
  // "Finanzamt" und "Finanzamt Musterstadt" sind derselbe Absender: der genauere Name gewinnt.
  const alle = [...kand.values()]; for (const e of alle) for (const f of alle) if (e !== f && f.p > 0 && schluessel(f.s).startsWith(schluessel(e.s)) && f.s.length > e.s.length && f.s.length < e.s.length + 16 && !/^\W+\p{L}{1,3}$/u.test(f.s.slice(e.s.length))) { f.p = Math.max(f.p, e.p) + 1; e.p = 0; }
  // "de dienst Franken gGmbH" ist ein Bruchstück von "Blutspendedienst Franken".
  for (const e of alle) { const t = e.p > 0 && e.s.match(/^\p{Ll}{1,3}\s+(.{6,})$/u)?.[1].replace(/\s+g?(GmbH|AG|KG|SE|eG|e\.?\s?V\.?).*$/, '').trim(), f = t && alle.find(f => f !== e && f.p > 0 && schluessel(f.s).endsWith(schluessel(t))); if (f) { f.p = Math.max(e.p, f.p) + 1; e.p = 0; } }
  // Ein Logo mit großem Abstand zerfällt in "Muster" und "Direktversicherung AG". Steht der ganze Name anderswo, auch leicht verlesen, gilt der ganze.
  for (const e of alle) { const t = e.p > 0 && schluessel(e.s), f = t?.length > 7 && alle.filter(f => f !== e && f.p > 0 && /\s/.test(f.s) && schluessel(f.s).length > t.length + 2).find(f => abstand(schluessel(f.s).slice(-t.length), t) <= (t.length > 12 ? 3 : 1)); if (f) { f.p = Math.max(e.p, f.p) + 1; e.p = 0; } }
  // Fast gleiche Namen sind Lesefehler desselben Absenders: es gilt die Schreibweise, die öfter vorkommt.
  const oft = e => voll.split(schluessel(e.s)).length, alleWorte = text.match(/\p{L}{4,}/gu) || [], haeuf = w => alleWorte.filter(x => x === w).length, ganzeWorte = e => { const l = e.s.match(/\p{L}{4,}/gu) || []; return l.length ? l.reduce((n, w) => n + haeuf(w), 0) / l.length : 0; }; for (const e of alle) for (const f of alle) if (e !== f && e.p > 0 && f.p > 0 && e.s.length > 7 && abstand(schluessel(e.s), schluessel(f.s)) < (e.s.length > 12 ? 4 : 3) && (oft(f) > oft(e) || oft(f) === oft(e) && (ganzeWorte(f) > ganzeWorte(e) || ganzeWorte(f) === ganzeWorte(e) && alle.indexOf(f) < alle.indexOf(e)))) { f.p = Math.max(e.p, f.p) + 1; e.p = 0; }
  // Bei "Stadtwerke" oder "Finanzamt" gehört der Ort dazu. Ist er in der Absenderzeile verstümmelt, hilft dieselbe Postleitzahl an anderer Stelle.
  const orte = [...text.matchAll(/(?<!\d)\d{5}\s+(\p{Lu}\p{Ll}{3,})/gu)].map(m => m[1]), ganz = orte.find(o => ort && o.toLowerCase().startsWith(ort.toLowerCase().slice(0, 3)) && o.length > ort.length) || ort; for (const e of alle) if (e.p > 0 && BRAUCHT_ORT.test(e.s) && ganz) e.s += ' ' + ganz;
  // Ein verlesener Ort wird mit den Orten hinter den Postleitzahlen verglichen.
  for (const e of alle) e.s = e.s.replace(/\p{Lu}\p{Ll}{6,}/gu, w => { const n = orte.filter(o => o === w).length, b = orte.find(o => o !== w && abstand(o.toLowerCase(), w.toLowerCase()) < 3 && orte.filter(x => x === o).length > n); return b || w; });
  // Steht dasselbe Wort irgendwo größer gedruckt, gilt diese Schreibweise: Die winzige Absenderzeile wird öfter falsch gelesen.
  const worte = abs.filter(a => a.y < .3).flatMap(a => (a.t.match(/\p{L}{6,}/gu) || []).map(w => ({ w, h: a.h })));
  for (const e of alle) e.s = e.s.replace(/\p{L}{6,}/gu, w => { const h = Math.max(0, ...worte.filter(x => x.w === w).map(x => x.h)), b = worte.filter(x => x.w !== w && abstand(x.w.toLowerCase(), w.toLowerCase()) === 1 && (x.w.length === w.length ? x.h > h * 1.25 : x.w.slice(-3) === w.slice(-3) && haeuf(x.w) > haeuf(w))).sort((x, y) => y.h - x.h)[0]; return b ? b.w : w; });
  const s = alle.sort((a, b) => b.p - a.p), schoen = e => e && (/^\p{Ll}/u.test(e.s) && !/\s/.test(e.s) ? e.s[0].toUpperCase() + e.s.slice(1) : /\s/.test(e.s) && e.s === e.s.toUpperCase() ? e.s.replace(/\p{L}{5,}/gu, w => w[0] + w.slice(1).toLowerCase()) : e.s);
  return { name: s[0]?.p >= 2.5 ? schoen(s[0]) : '', sicher: s[0]?.p >= 5 || s[0]?.p >= 4 && !(s[1]?.p > 0) && /\p{L}{3,}\s+\p{Lu}\p{L}{3,}/u.test(s[0].s), /* einziger Name im ganzen Kopf */ wahl: s.filter(e => e.p >= 2).slice(0, 3).map(schoen) };
}

/* ---------- Datum, Betreff ---------- */
const NURMONAT = new RegExp('^(?:\\p{Lu}[\\p{L} .-]{2,28},?\\s+)?(?:im\\s+)?(' + MON.join('|') + ')\\s+((?:19|20)\\d\\d)(?:\\s*,?\\s*seite.*)?$', 'iu');
function briefdatum(z, heute, text) {
  const grenze = plusTage(heute, 21), k = [], abs = abschnitte(z), dv = text.match(/\bDV\s?([01]\d)[.,](\d\d)\b/), post = dv && +dv[1] > 0 && +dv[1] < 13 ? '20' + dv[2] + '-' + dv[1] : null;
  // Steht dasselbe Datum irgendwo als Frist, ist es kaum das Briefdatum.
  const frist = new Set(); for (const d of daten(text)) if (/(\bbis|sp[äa]testens|f[äa]llig|abgebucht|gültig|zum|seit|\bab|letzter tag)[^.\n]{0,22}$/i.test(text.slice(Math.max(0, d.i - 40), d.i))) frist.add(d.d);
  const zahl = {}; for (const d of daten(text)) zahl[d.d] = (zahl[d.d] || 0) + 1;
  abs.forEach((l, n) => { for (const d of daten(l.t)) { if (d.d > grenze) continue; const vorher = abs[n - 1], davor = (l.t.slice(0, d.i).trim() || (vorher?.i === l.i ? vorher.t : '')).toLowerCase(), allein = !l.t.slice(0, d.i).trim() && l.t.length < d.l + 12, etikett = allein && vorher?.i === l.i && vorher.t.length < 15 && !/\d/.test(vorher.t);
    let p = l.y < .45 ? 3 : 0; const unterschrift = /^\p{Lu}[\p{L} .\/-]{2,30},\s*(den\s*)?$/iu.test(davor) && !/tag,?\s*(den\s*)?$|mittwoch/.test(davor) && !l.t.slice(d.i + d.l).trim(); // "Würzburg, den 3. Juli 2021" steht bei Zeugnissen und Verträgen unten
    // "Datum" als Spaltenkopf ein bis zwei Zeilen darüber
    const kopf = abs.some(a => /^((rechnungs|brief|ausstellungs|erstellungs|bescheid|druck)-?)?datum:?$/i.test(a.t) && l.y - a.y > .004 && l.y - a.y < .03 && (a.x == null || l.x == null || Math.abs(a.x - l.x) < .12));
    if (kopf || /(^|[^\p{L}-])(brief)?datum\s*:?\s*$/u.test(davor) || /^\s*datum/.test(davor)) p += 11;
    else if (/(rechnungs|ausstellungs|druck|erstellungs|bescheid)-?datum|(aus|fest|er|be)?-?ge?stellt am|[üu]bermittelt am|erstellt am|ausgefertigt am/.test(davor)) p += 9;
    else if (/(mon|diens|donners|frei|sams|sonn)tag,?\s*(den\s*)?$|mittwoch,?\s*(den\s*)?$/.test(davor)) p -= 9;
    else if (/\p{L}{3,},?\s*(den|,)\s*$/u.test(davor) && l.y < .5) p += 7;
    else if (l.y >= .5 && unterschrift) p += 7;
    else if (/geb|eintritt|geburts|zeitraum|von\s*$|bis|liefer|leistung|behandlung|ab\s*$|seit|zum\s*$|am\s*$|fällig|stichtag|austritt|ablauf/.test(davor)) p -= 6;
    else if (allein && l.y < .5) p += etikett ? 1 : 5;
    if (allein && betraege(l.zeile.t).length) p -= 7; // Zeile einer Leistungstabelle
    if (/^\s*(bis|–|-)/.test(l.t.slice(d.i + d.l, d.i + d.l + 5))) p -= 4; if (daten(l.t).length > 1 && /^[\s\d.–-]+$/.test(l.t)) p -= 12; if (d.d > heute && /^\D{0,12}\d{1,2}([:.]\d\d)?\s*uhr/i.test(l.t.slice(d.i + d.l))) p -= 15;
    if (frist.has(d.d) && !kopf && !unterschrift && !/datum\s*:?\s*$/.test(davor)) p -= 12;
    if (post && Math.abs((+d.d.slice(0, 4) - +post.slice(0, 4)) * 12 + +d.d.slice(5, 7) - +post.slice(5)) < 2) p += 4;
    p += Math.min(3, (zahl[d.d] - 1) * 1.5); const schwach = l.zeile.schwach?.some(w => w.includes(l.t.slice(d.i, d.i + d.l).trim()));
    k.push({ d: d.d, p: p - l.i * .02, schwach, fest: p >= 6 || allein }); } });
  // Ein Brief ist so alt wie sein jüngstes Datum: Geburtstage und Erstzulassungen liegen weit davor.
  for (const x of k) if (k.some(y => y.p > 0 && y.d > plusTage(x.d, 500))) x.p -= 5;
  k.sort((a, b) => b.p - a.p); const b = k[0], wahl = [...new Set(k.filter(x => x.p > -4).map(x => x.d))].slice(0, 3);
  if (b && b.p > 4) { const fern = post && Math.abs((+b.d.slice(0, 4) - +post.slice(0, 4)) * 12 + +b.d.slice(5, 7) - +post.slice(5)) > 2; return { d: b.d, sicher: (!b.schwach || !!post) && !fern && b.fest, wahl }; }
  // Manche Briefe nennen nur "im November 2026". Dann gilt der Monat, ohne einen Tag zu erfinden.
  const nm = abs.filter(a => a.y < .5).map(a => a.t.match(NURMONAT)).find(Boolean); if (nm) { const tag = abs.filter(a => a.y < .5).map(a => a.t.match(/^\p{Lu}\p{L}+,\s*(?:den\s*)?([0-3]?\d)\.?$/u)).find(Boolean), genau = tag && iso(+nm[2], 1 + MON.indexOf(nm[1].toLowerCase()), +tag[1]); if (genau && genau <= grenze) return { d: genau, sicher: true, wahl: [genau, ...wahl] }; const d = iso(+nm[2], 1 + MON.indexOf(nm[1].toLowerCase()), 1); if (d && d <= grenze) return { d, monat: true, sicher: true, wahl: [d, ...wahl] }; }
  // Letzte Spur: der Aufdruck der Post ("DV 11.26" heißt November 2026).
  if (post && post + '-01' <= grenze) return { d: post + '-01', monat: true, sicher: true, wahl: [post + '-01', ...wahl] };
  return b && b.p > 0 ? { d: b.d, sicher: false, wahl } : { d: null, sicher: false, wahl };
}
const ANREDE = /^(sehr geehrte|guten (tag|morgen)|hallo|liebe[rs]?\s|werte)/i, SORTE = /rechnung|bescheid|abrechnung|mahnung|kündigung|vertrag|information|einladung|bescheinigung|fragebogen|personalbogen|zeugnis|ausweis|ablesung|erh[öo]hung|kosten/i;
function betreffFinden(z, absender) {
  const ganz = a => { let t = a.t, ende = (a.x ?? 0) + a.t.length * a.h * .74; for (const n of abs.filter(b => b.i === a.i && b.k > a.k)) { if (n.x == null || n.x - ende > .15 || !/\p{L}{3}/u.test(n.t)) break; t += ' ' + n.t; ende = n.x + n.t.length * n.h * .74; } return t; };
  const abs = abschnitte(z), marke = abs.find(a => a.y < .6 && /^betreff\s*:?\s*\S{3}|^betr\.\s*\S{3}/i.test(a.t)); if (marke) return { t: marke.t.replace(/^(betreff|betr\.)\s*:?\s*/i, ''), y: marke.y };
  const gut = a => a && a.t.length > 6 && !/^(rechnungs|kunden|vertrags|liefer|bestell|beleg|auftrags|leistungs)?-?(datum|nummer|nr\.?|zeitraum|konto)\s*:?$/i.test(a.t) && !/\d{5}\s+\p{L}+/u.test(a.t) && !KEIN_ABSENDER.test(a.t.replace(/^\d\.\s*(?=\p{Lu}\p{L}{5,})/u, 'x').replace(/^(ihre?|unsere?|rechnung|vertrag|kunden|mit |mitteilung|persönliche|termin)/i, 'x')) && !/(^|\s)(hauspost|post|rechnungs|liefer|absender)?-?(adresse|anschrift)\b|hr-prüf|@|www\.|\btel\b/i.test(a.t) && (a.t.match(/\p{L}/gu) || []).length > 5 && !ANREDE.test(a.t);
  const an = abs.find(a => ANREDE.test(a.t) && a.y < .7), nah = (a, b) => a.x == null || b.x == null || Math.abs(a.x - b.x) < .045 || a.k === 0 && b.k === 0 && Math.abs(a.x - b.x) < .12;
  if (an) { const v = abs.filter(a => a.y < an.y && an.y - a.y < .13 && nah(a, an) && !daten(a.t).some(d => d.l > a.t.length - 4)), l = v.at(-1), n = v.at(-2);
    if (gut(l) && !/^[^\t]{0,28}\t\S+$/.test(l.zeile.t)) return { t: gut(n) && Math.abs(l.y - n.y) < l.h * 2.1 && n.y > .22 && n.zeile.s?.length < 2 ? n.t + ' ' + l.t : ganz(l), y: l.y };
    if (l && /^nr\.?\s*\S*\d/i.test(l.t) && gut(n)) return { t: n.t, y: n.y }; }
  const grenze = an ? an.y : .55, ak = schluessel(absender), wert = a => (MERKMALE.some(m => m[1] > 3 && m[2].test(a.t)) ? 3 : 0) + (SORTE.test(a.t) ? 2 : 0) + a.h * 90 - (a.y < .16 && !SORTE.test(a.t) ? 2.5 : 0) - (ak && schluessel(a.t).includes(ak) ? 3 : 0) - (/^\p{Ll}/u.test(a.t) ? 1.5 : 0) - (a.k > 0 || betraege(a.zeile.t).length ? 4 : 0); // Tabellenzeilen sind keine Überschrift
  const b = abs.filter(a => a.y > .03 && a.y < grenze && a.t.length < 90 && gut(a)).sort((x, y) => wert(y) - wert(x))[0]; if (!b || wert(b) <= 3) return { t: '', y: 0 };
  const danach = abs.find(a => a.y > b.y && a.y - b.y < b.h * 2.4 + .006 && nah(a, b) && /^(mit|f[üu]r|zu[rm]?|der|des|und|[üu]ber)\s/.test(a.t)); return { t: danach ? b.t + ' ' + danach.t : ganz(b), y: b.y };
}

/* ---------- Ordner ---------- */
/** Kurze Stichwörter gelten nur als ganzes Wort, sonst findet "GEZ" auch "gezahlt". */
export const wortMuster = w => new RegExp('(?<!\\p{L})' + w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + (w.trim().length < 5 ? '(?!\\p{L})' : ''), 'iu');
/** Gibt den besten Ordner zurück und dazu die Rangliste, aus der die App bei Unsicherheit Vorschläge macht. eigene = selbst angelegte Ordner mit Stichwörtern. */
function einordnen(z, text, betreff, absender, gelernt, eigene) {
  const p = {}, b = betreff, kopf = z.filter(l => l.y < .3).map(l => l.t).join('\n') + '\n' + absender, rumpf = z.filter(l => l.y < .9).map(l => l.t).join('\n');
  for (const [o, g, m] of MERKMALE) { const w = (m.test(b) ? 3 : 0) + (m.test(kopf) ? 1.4 : 0) + (m.test(rumpf) ? 1 : 0); if (w) p[o] = (p[o] || 0) + g * w; }
  const plus = (o, n) => { p[o] = (p[o] || 0) + n; };
  // Lohnabrechnungen nennen immer auch Kranken- und Rentenversicherung.
  if (LOHN.test(rumpf)) plus('arbeit', 25);
  if (/personal(frage)?bogen/i.test(rumpf)) plus('arbeit', 25);
  if (/arbeitsunf[äa]hig(keits-|keitsbescheinigung| seit)/i.test(rumpf) && /diagnose|erstbescheinigung|folgebescheinigung/i.test(rumpf)) plus('gesundheit', 25);
  if (/(?<!lohn)steuerbescheinigung/i.test(b)) plus('steuer', 14);
  // Arbeits- und Praktikumszeugnisse gehören zur Arbeit, alle anderen zur Schule. "Zwischenzeugnis" gibt es bei beiden.
  if (/(arbeits|praktikums|dienst)-?zeugnis/i.test(b)) plus('arbeit', 30);
  else if (/(?<!f[üu]hrungs)zeugnis|hochschulreife/i.test(b) && /schuljahr|jahrgangsstufe|klassenleit|gymnasium|realschule|abitur|abschlusspr[üu]fung|(bachelor|master|diplom)pr[üu]fung/i.test(rumpf)) plus('bildung', 25);
  else if (/zeugnis/i.test(b) && /t[äa]tigkeit|unternehmen|arbeitgeber|besch[äa]ftig/i.test(rumpf) && !/hochschule|universit|schule\b/i.test(kopf)) plus('arbeit', 20);
  if (/finanzamt/i.test(kopf)) plus('steuer', 12);
  if (/kfz-?versicherung/i.test(b)) plus('versicherung', 12);
  if (/krankenkasse/i.test(absender)) plus('gesundheit', 10);
  if (/(?<!bau)sparkasse|volksbank|raiffeisen|bank(\s|$)/i.test(absender)) plus('bank', 9);
  if (/apotheke|praxis|zahnarzt|klinik|\bdr\.\s/i.test(absender)) plus('gesundheit', 9);
  for (const [m, , o] of BEKANNT) if (m.test(absender)) plus(o, 8);
  // "Rechnungen" ist nur der Auffang-Ordner für Rechnungen, die sonst nirgends hingehören.
  if (p.rechnungen && !/inkasso|forderungsmanagement|hauptforderung/i.test(text) && Object.entries(p).some(([k, v]) => k !== 'rechnungen' && v >= 6)) p.rechnungen *= .35;
  // Eigene Ordner: Name und Stichwörter hat der Mensch selbst gewählt, sie zählen deshalb mehr als die eingebauten Merkmale.
  // Die eigene Anschrift zählt nicht: Wer im "Gartenweg" wohnt, bekommt sonst jeden Brief in seinen Ordner "Garten".
  const an = empfaengerFinden(z), ohne = t => an ? [an.name, an.strasse, an.ort].filter(Boolean).reduce((t, w) => t.split(w).join(' '), t) : t, ohneStrasse = (t, w) => /(weg|stra[ßs]e|str\.?|platz|allee|gasse)$/i.test(w.trim()) ? t : t.replace(/\p{L}+(?:weg|stra[ßs]e|str\.|platz|allee|gasse)(?!\p{L})/giu, ' '), wo = [b, kopf, rumpf].map(ohne), beste = Math.max(0, ...Object.values(p)), nurText = new Set();
  for (const o of eigene) for (const [w, g] of [[o.name, 6], ...(o.worte || []).map(w => [w, 45])]) if (w.trim().length > 2) { const m = wortMuster(w), [q1, q2, q3] = wo.map(t => m.test(ohneStrasse(t, w))), n = (q1 ? 3 : 0) + (q2 ? 1.4 : 0) + (q3 ? 1 : 0); if (n) plus(o.id, g * n); if (q1 || m.test(absender)) nurText.add('!' + o.id); else if (n) nurText.add(o.id); }
  const l = Object.entries(p).sort((a, c) => c[1] - a[1]), g = gelernt[schluessel(absender)], rang = l.filter(e => e[1] >= 2).map(e => e[0]);
  let erg = !l.length || l[0][1] < 4 ? { id: 'sonstiges', sicher: false } : { id: l[0][0], sicher: l[0][1] >= 9 && (!l[1] || l[0][1] >= l[1][1] * 1.25) || l[0][1] >= 6 && (l[1]?.[1] || 0) < 2 };
  // Steht das Stichwort nur irgendwo im Text, etwa in einer Zeile vom Kontoauszug, und passt ein anderer Ordner gut: lieber fragen.
  if (nurText.has(erg.id) && !nurText.has('!' + erg.id) && beste >= 9) erg.sicher = false;
  // Gemerkte Korrektur: gilt nur, wenn sonst derselbe Fehler herauskäme oder die Regeln unsicher sind. Bei einer anderen Art von Brief wird gefragt.
  let vonRegeln; if (g && (!erg.sicher || erg.id === g.von)) { const art = artFinden(erg.id, b, text); vonRegeln = { ordner: erg.id, art }; erg = { id: g.zu, sicher: !g.arten || g.arten.includes(art) }; }
  return { ...erg, vonRegeln, rang: [...new Set([...(erg.id === 'sonstiges' && rang.length ? [] : [erg.id]), ...rang])].slice(0, 4) };
}
const LOHN = /^(?!.*meldebescheinigung zur sozialversicherung).*?(?:brutto.{0,4}netto|lohnabrechnung|gehaltsabrechnung|entgeltabrechnung|verdienstabrechnung|sv-nummer|lohnart)/is;
export function artFinden(ordner, betreff, text, kopf = '') { const A = [['Mahnung', /mahnung|zahlungserinnerung/i], ['Gutschrift', /gutschrift/i], ['Kündigung', /k[üu]ndigung(?!s(recht|frist))/i], ['Einladung', /einladung/i], ['Termin', /terminbest[äa]tigung|vorladung|\bladung\b/i]]; if (/mahnung|zahlungserinnerung/i.test(betreff)) return 'Mahnung'; if (ordner === 'rechnungen' && /rechnungs-?(nummer|nr|datum)/i.test(text) && !/mahnung|zahlungserinnerung|inkasso|gutschrift/i.test(text)) return 'Rechnung'; if (ordner === 'gesundheit' && !/arbeitsunf[äa]hig/i.test(text) && /krankenkasse|krankenversicherung|\b[abi][ok]k\b|barmer|\bdak\b|\btk\b|gesundheitskasse/i.test(kopf + ' ' + text.split('\n').slice(0, 5).join(' '))) return 'Krankenkasse'; if (!(ARTEN[ordner] || []).some(([n, m]) => m.source !== '.' && m.test(betreff))) for (const [n, m] of A) if (m.test(betreff)) return n; if (/(ihre|deine) k[üu]ndigung\b.{0,60}(erhalten|best[äa]tig|eingegangen)|best[äa]tigen .{0,40}(ihre|deine) k[üu]ndigung/is.test(text)) return 'Kündigung'; for (const q of [betreff, text.split('\n').slice(0, betreff ? Math.ceil(text.split('\n').length * .5) : 999).join('\n')]) if (q) for (const [n, m] of ARTEN[ordner] || []) if (m.source !== '.' && m.test(q)) return n; return ordner === 'rechnungen' ? 'Rechnung' : ''; }
const istWerbung = (text, betrag, aufgabe) => { const n = new Set((text.match(WERBUNG) || []).map(w => w.toLowerCase())).size + (/an (die|alle) (bewohner|haushalte|anwohner|nachbarn)|liebe (nachbarinnen|anwohner)/i.test(text) ? 2 : 0); return betrag?.art !== 'zahlen' && !aufgabe?.frist && n >= (/dialogpost|infopost/i.test(text) ? 1 : 3); };

/* ---------- Betrag ---------- */
const B = [
  [100, 'zahlen', /nachzahlung|nachforderung|noch zu zahlen|zu zahlende[rn]? betrag|zahlbetrag|offene[rn]? (gesamt)?(betrag|forderung)|restbetrag|zu [üu]berweisen|restzahlung/i],
  [99, 'bekommen', /auszahlungsbetrag|[üu]berweisungsbetrag|(?<!bar|geld)auszahlung\b/i], [97, 'bekommen', /(erstatten|[üu]berweisen|zahlen) wir (ihnen|dir)|wir (erstatten|zahlen|[üu]berweisen) (ihnen|dir)|entsch[äa]digung/i], [96, 'bekommen', /guthaben|erstattung|gutschrift|r[üu]ckzahlung/i],
  [94, 'zahlen', /verwarnungsgeld|bu[ßs]+geld|semesterbeitrag|gesamtforderung/i],
  [88, 'zahlen', /gesamtbetrag|gesamtsumme|endbetrag|rechnungsbetrag|rechnungssumme|summe brutto|brutto-?betrag|gesamtbeitrag|gesamt(preis)? (brutto|eur)|zu zahlen|^\W*brutto\W*$|zusammen (also )?|insgesamt/i],
  [84, 'info', /h[öo]he der kapitalertr[äa]ge/i], [80, 'info', /neue[rn]? (monatliche[rn]? )?(abschlag|beitrag|miete|preis)|jahresbeitrag|beitrag ab|abschlag ab|betr[äa]gt (k[üu]nftig|ab)/i],
  [66, 'info', /abschlag|beitrag|\b(letzte|monatliche|neue)[rn]? rate|miete\b|j[äa]hrlich|monatlich/i], [60, 'zahlen', /\bgesamt\b|\bsumme\b|betrag|kosten|geb[üu]hr/i],
];
const NICHT = /bisher|bereits|vorauszahlung|geleistete|gezahlte|selbstbeteiligung|deckungssumme|versicherungssumme|netto(?!-?verdienst)|umsatzsteuer|mahngeb(?!.{0,25}(zusammen|insgesamt|gesamt))|bis zu|verbrauch|je kwh|gesamt-?brutto|h[öo]chstens|grundpreis|zwischensumme|beitragspflichtig|arbeitsentgelt|sparer-pauschbetrag|nettobetrag|zzgl|\bmind(estens|\.)|f[üu]r jede|jede[rns]? weitere|\b(andernfalls|ansonsten)\b|bei (verlust|verzug|zahlungsverzug|sperrung)|pro (tag|woche|st[üu]ck|kwh|mahnung)|verf[üu]gungsrahmen|dispo|limit\b|guthabenzins|guthaben vortrag|vortrag\b|mindest(guthaben|bestell|umsatz|abnahme)|bausparsumme|kontaktlos|freistellungsauftrag|zwangsgeld|jahresentgelt|jahrespreis|berufsunf[äa]higkeitsrente|einkaufswert|\bkauf\b.{0,30}\bab\s*$/i;
/** Fasst Fließtext zu Absätzen zusammen, Tabellenzeilen bleiben einzeln. */
function absaetze(z) {
  const erg = []; let vor = null;
  for (const l of z) { const sw = l.schwach || [], tab = /\t.*\d|\d.*\t/.test(l.t); if (vor && !tab && !vor.tab && !(l.x != null && vor.x != null && Math.abs(l.x - vor.x) > .15) && l.y - vor.y < Math.max(l.h, vor.h) * 2.6 && l.y > .24) { vor.t = /\p{Ll}-$/u.test(vor.t) && /^\p{Ll}/u.test(l.t) && !/^(und|oder|bzw)/.test(l.t) ? vor.t.slice(0, -1) + l.t : vor.t + ' ' + l.t; vor.y = l.y; vor.schwach.push(...sw); } else erg.push(vor = { t: l.t, x: l.x, y: l.y, h: l.h, tab, schwach: [...sw] }); }
  return erg;
}
function betragFinden(z, ich, lohn, rohtext) {
  // Tabelle mit vielen Parteien (Hausabrechnung): Nur die eigene Zeile zählt, die letzte Spalte ist der Rest.
  const zeilen = z.map(l => ({ l, b: betraege(l.t) })).filter(q => q.b.length > 3 && /\p{L}{3}/u.test(q.l.t.split('\t')[0]));
  if (zeilen.length > 3) { const wer = q => q.l.t.split('\t')[0].toLowerCase().split(/[^\p{L}]+/u), meine = zeilen.filter(q => wer(q).some(w => ich.includes(w))), rest = q => { const n = q.b.map(x => x.n), r = q.b.at(-1); let geprueft = false; for (let a = 0; a < n.length - 2; a++) for (let c = a + 1; c < n.length - 1; c++) if (r.n > 0 && Math.abs(Math.abs(n[a] - n[c]) - r.n) < .015) geprueft = true; return { n: r.n, art: r.minus ? 'bekommen' : 'zahlen', sicher: geprueft }; };
    const wahl = (meine.length ? meine : zeilen).map(q => ({ n: rest(q).n, text: q.l.t.split('\t')[0].slice(0, 40) })).filter(w => w.n).slice(0, 4);
    if (/restzahlung|nachzahlung|zu zahlende|guthaben|r[üu]ckerstattung|vorauszahlung/i.test(rohtext)) return meine.length === 1 ? { ...rest(meine[0]), wahl } : { n: null, art: 'info', sicher: false, wahl }; }
  if (lohn) { const l = [/^\W*(auszahlung|[üu]berweisungsbetrag)/i, /^\W*([üu]berweisung|zahlungen)/i, /^\W*netto-?verdienst/i].map(m => z.findLast(l => m.test(l.t) && betraege(l.t).length)).find(Boolean); if (l) { const b = betraege(l.t)[0]; return { n: b.n, art: 'bekommen', sicher: !schwachIn(l, b.n), wahl: [{ n: b.n, text: 'Überweisung' }] }; } }
  const k = [], ab = absaetze(z), tab = z.some(l => /€|\b(eur|euro)\b|betrag|beitrag:/i.test(l.t)) || z.filter(l => /\t[\d.]+,\d\d$/.test(l.t)).length > 2;
  ab.forEach((l, i) => { if (l.y > .92 && !(l.y < .975 && /gesamtbetrag|endbetrag|rechnungsbetrag/i.test(l.t))) return; const bs = betraege(l.t); if (!bs.length) return;
    const nurZahl = !/\p{L}{4,}/u.test(l.t.replace(/euro?\b/gi, '')), vor = nurZahl && i ? ab[i - 1].t.split(/(?<=\p{L}{3}[.!?])\s/u).pop() + ' ' : '';
    // Spalten "bisher" und "ab 01.01.": Es zählt der neue Wert.
    const alt = l.tab && bs.length === 2 && ab.slice(Math.max(0, i - 9), i).some(q => /(\b(bisher|alt)\b|\bbis \d).*(\bab\b|\bneu\b|k[üu]nftig)/i.test(q.t) && !betraege(q.t).length) ? bs[0] : null;
    for (const x of bs) { if ((!x.eur && !tab) || !x.n) continue;
      const links = vor + l.t.slice(0, x.i), nah = (l.tab ? links : links.split(/(?<=\p{L}{3}[.!?])\s+(?=\p{Lu})/u).pop()).replace(/\((?![^()]*\d,\d\d)[^()]*\)/g, ' ').slice(-110);
      const danach = l.t.slice(x.i, x.i + 60); let p = x.eur ? 20 : 8, art = 'info'; for (const [g, a, m] of B) if (m.test(nah)) { p = g + (x.eur ? 6 : 0); art = a; break; }
      if (/([üu]berweisen|zahlen|begleichen) sie/i.test(nah)) { p = Math.max(p, 97); art = 'zahlen'; }
      const vonAuf = /\bvon\s+(bisher\s+|derzeit\s+)?[\d.,]+\s*(€|eur|euro)?\s+auf\s*$/i.test(nah); if (vonAuf || /(erh[öo]h|steig|sink|[äa]nder|pass|neu).{0,90}\bauf\s*$/i.test(nah)) { p = Math.max(p, vonAuf ? 92 : 86); art = 'info'; }
      if (/^[\d.,\s]+(€|eur|euro)?\s*(zu zahlen|f[äa]llig|nachzuzahlen|zu [üu]berweisen)/i.test(danach)) { p = Math.max(p, 98); art = 'zahlen'; }
      if (/\b(wir|ihnen|dir)\b/i.test(nah) && /^[\d.,\s]+(€|eur|euro)?[^.]{0,60}(?<!\p{L})([üu]berwiesen|erstattet|gutgeschrieben|zur[üu]ckgezahlt|ausgezahlt|erstatten|[üu]berweisen wir)(?!\p{L})/iu.test(l.t.slice(x.i, x.i + 110)) && !/(werkstatt|praxis|vermieter|an die|direkt an)/i.test(l.t.slice(x.i, x.i + 80))) { p = Math.max(p, 102); art = 'bekommen'; }
      const gemeint = /^[\d.,\s]+(€|eur|euro)?[^.\d]{0,12}\.\s+(bitte\s+)?([üu]berweisen?|zahlen?|begleichen?)\s+(sie\s+)?(bitte\s+)?(diesen?|ihn|den betrag)\b/i.test(l.t.slice(x.i, x.i + 80)); if (gemeint) { p = 99; art = 'zahlen'; }
      // Beginnt nach dem vorigen Betrag eine neue Beschriftung, zählt nur diese ("Grundpreis: 11,90 € Abschlag: 68,00 €").
      const eigen = nah.match(/\d,\d\d\s*(?:€|eur|euro)?(?:\s?\/\s?\p{L}+)?\s+([^\d]*\p{L}{5,}:?\s*)$/iu)?.[1] || nah;
      if (!vonAuf && !gemeint && NICHT.test(eigen.replace(/grundpreis(?=.*\bauf\s*$)/i, '')) || /(mwst|ust|mehrwertsteuer)/i.test(nah) && !/summe|gesamt|betrag|inkl/i.test(nah)) p -= 55; if (x === alt) p -= 40; if (/^[\d.,]+\s*(€|eur|euro)?\s+auf\s+[\d.,]+/i.test(danach) && /\bvon\s+(bisher\s+|derzeit\s+)?$/i.test(nah)) p -= 40; if (x === bs.at(-1) && l.tab) p += 2; if (l.h > .017) p += 6;
      k.push({ n: x.n, p, art, schwach: schwachIn(l, x.n), text: wofuer(nah), klar: x.eur && /,\d\d\s*$/.test(l.t.slice(Math.max(0, x.i - 4), x.i + 14).split(/€|eur/i)[0]) }); } });
  // Derselbe Betrag mehrfach genannt: spricht dafür, dass er der wichtige ist.
  for (const a of k) a.p += Math.min(8, 4 * (k.filter(b => b.n === a.n).length - 1));
  k.sort((a, b) => b.p - a.p || b.n - a.n);
  // Nur ein einziger Betrag im ganzen Brief: Der ist gemeint, auch ohne Stichwort davor.
  const klar = k.filter(x => x.klar); if (klar[0] && k[0].p < 80 && klar[0].p >= 20 && new Set(klar.map(x => x.n)).size === 1 && !lohn && !/fragebogen/i.test(rohtext)) { k.unshift(...k.splice(k.indexOf(klar[0]), 1)); const t = saetze(rohtext.replace(/\s+/g, ' ')).find(s => betraege(s).some(b => b.n === k[0].n)) || ''; k[0].p = 81; k[0].art = /erstatte|([üu]berweisen|zahlen) wir|gutgeschrieben|gutschrift|erhalten sie .{0,20}€|auszahl/i.test(t) ? 'bekommen' : k[0].art; }
  const wahl = k.filter((x, i) => x.p >= 20 && k.findIndex(y => y.n === x.n) === i).slice(0, 4).map(x => ({ n: x.n, text: x.text }));
  return k[0] && k[0].p >= 45 ? { n: k[0].n, art: k[0].art, sicher: k[0].p >= 80 && !(k[0].schwach && k.filter(x => x.n === k[0].n).length < 2), wahl } : k.some(x => x.p > -40) && /rechnung|mahnung|zahlungserinnerung|geb[üu]hr|zahlen sie|[üu]berweisen|begleichen|zahlbar/i.test(rohtext) && !lohn ? { n: null, art: 'info', sicher: false, wahl: wahl.length ? wahl : k.slice(0, 4).map(x => ({ n: x.n, text: x.text })) } : null;
}
/** Zwei, drei Wörter vor dem Betrag, damit man in der Rückfrage erkennt, wofür er steht. */
const wofuer = t => { const w = t.trim().replace(/[:\s–-]+$/, '').split(/\s+/).slice(-5); while (w.length > 1 && /^(von|auf|in|höhe|beträgt|betragen|über|um|ist|sind|eur|euro|€|-)$/i.test(w.at(-1))) w.pop(); while (w.length > 1 && !/^[\p{Lu}\d]/u.test(w[0])) w.shift(); return w.slice(-3).join(' ').slice(0, 34); };
const schwachIn = (l, n) => !!l.schwach?.some(w => betraege(w + ' €').some(x => x.n === n));

/* ---------- Aufgabe und Frist ---------- */
const ABBUCHUNG = /abgebucht|abbuchen|buchen wir|lastschrift(?!mandat erteilen)|ziehen wir|eingezogen|einziehen|bankeinzug|ziehen .{0,80}\bein\b|\b(konto|girokonto)\b.{0,60}\bbelastet\b|belasten wir/i;
const NICHTS = /(m[üu]ssen|brauchen) (sie )?(sich )?nichts( weiter)?|nichts (weiter(es)? )?(zu )?(tun|unternehmen|veranlassen)|kein handlungsbedarf|keine aktion/i;
const RECHTSMITTEL = /einspruch|widerspruch|k[üu]ndigungsrecht|einwendung|rechtsbehelf|klage|reklamation|beanstandung|widerruf/i;
const AUFGABEN = [
  ['Zählerstand ablesen und melden', /z[äa]hlerst[äa]nd.{0,60}(mitteilen|mit\b|melden|ablesen|durchgeben|[üu]bermitteln)|lesen sie .{0,30}z[äa]hler|(melden|teilen|geben|[üu]bermitteln) sie .{0,40}z[äa]hlerst/i],
  ['Semesterbeitrag überweisen', /semesterbeitrag.{0,220}([üu]berweisung|[üu]berweisen|eingegangen|einzuzahlen)|melden sie sich .{0,60}zur[üu]ck/i],
  ['Unterschreiben und zurückschicken', /unterschrieben.{0,50}zur[üu]ck|unterzeichnet.{0,50}zur[üu]ck|zur[üu]ck.{0,40}unterschrieben|unterschreiben sie|r[üu]cksendung.{0,40}unterschr/i],
  ['Formular ausfüllen und zurückschicken', /(formular|fragebogen|antrag|anh[öo]rungsbogen|vordruck).{0,60}(ausgef[üu]llt|ausf[üu]llen|zur[üu]ck)|f[üu]llen sie .{0,60}aus/i],
  ['Unterlagen einreichen', /(?<!\p{L})(reichen|legen|senden|schicken|[üu]bersenden) sie (?!immer|stets|dies(e[nrs]?|es) .{0,50}\bzu (ihr|dein|den|der|ihren)).{0,110}(ein\b|vor\b|nach\b|zu\b|\bbis\b|sachen|papiere|unterlagen|nachweis|bescheinigung|belege|kopie)|bitten (wir )?.{0,40}(vorlage|zusendung|[üu]bersendung)|\bbitten? (ich |wir )?(sie|dich|euch)\b.{0,130}(einzureichen|vorzulegen|zu [üu]bersenden|zu schicken|zuzusenden|nachzureichen|beizubringen)|\bbitten? (ich |wir )?(sie )?um (nachweise|unterlagen|belege|vorlage|zusendung|[üu]bersendung)|ben[öo]tigen wir .{0,60}(unterlagen|nachweis|belege)/iu],
  ['Dauerauftrag ändern', /([äa]ndern|passen|stellen|richten) sie .{0,50}dauerauftrag|dauerauftrag .{0,60}([äa]ndern|anpassen|anzupassen|umstellen|umzustellen)/i],
  ['Betrag überweisen', /[üu]berweisen sie|zahlen sie|begleichen sie|zahlbar|um [üu]berweisung|um zahlung|um begleichung|zu [üu]berweisen|zahlungsziel|zahlung bis|bitten?\b.{0,110}(zahlen|[üu]berweisen|begleichen|entrichten)|wenn sie .{0,60}(innerhalb|binnen).{0,60}zahlen|f[äa]llig am|f[äa]lligkeit|sofort f[äa]llig|ohne abzug|einzuzahlen|zahlen sie .{0,60}\bein\b/i],
  ['Termin bestätigen', /best[äa]tigen sie .{0,40}termin|termin.{0,40}best[äa]tigen/i],
  ['Termin wahrnehmen', /(mitarbeiter|techniker|ableser|monteur|handwerker|wir).{0,40}(kommt|kommen|liest|lesen|besuch|tauscht).{0,40}\bam\b|(termin|versammlung|ablesung|untersuchung|vorsprache).{0,60}(findet|am\b|um\b)|laden (wir )?(sie|euch|dich) .{0,140}\bein\b|erscheinen sie|seien sie .{0,60}(zu hause|anwesend|da\b)|sorgen sie .{0,60}(zug[äa]nglich|zugang|zu hause|anwesend)|best[äa]tigen (wir )?(ihren|deinen|ihnen|dir) .{0,20}termin|(pr[üu]fung|versammlung|veranstaltung|gespr[äa]ch|treffen|elternabend|verhandlung|kurs|feier|besichtigung|[üu]bergabe)\b.{0,30}(findet|beginnt|ist)\b.{0,20}\bam\b/i],
  ['Termin vereinbaren', /vereinbaren sie|termin.{0,30}vereinbaren/i],
  ['Abholen', /(denken sie|bitte|k[öo]nnen sie|liegt|steht).{0,170}(abhol|abzuholen|abholbereit|zur abholung)/i],
  ['Antworten', /(melden|best[äa]tigen|geben|teilen|antworten|informieren|wenden|kontaktieren) sie .{0,80}(bis|r[üu]ckmeldung|bescheid|mit\b)|um (ihre )?(r[üu]ckmeldung|antwort|mitteilung)/i],
  ['Prüfen und reagieren', /^bitte .{0,120}\bbis\b/i],
];
// Manche Firmen duzen. Damit die Muster oben auch dort greifen, wird die Bitte vorher in die Sie-Form gebracht.
const DU = { überweise: 'überweisen sie', zahle: 'zahlen sie', begleiche: 'begleichen sie', melde: 'melden sie', sende: 'senden sie', schick: 'schicken sie', schicke: 'schicken sie', reiche: 'reichen sie', fülle: 'füllen sie', bestätige: 'bestätigen sie', gib: 'geben sie', teile: 'teilen sie', lies: 'lesen sie', lege: 'legen sie', leg: 'legen sie', unterschreibe: 'unterschreiben sie', vereinbare: 'vereinbaren sie', bring: 'bringen sie', bringe: 'bringen sie', sorge: 'sorgen sie', sei: 'seien sie' };
const sieForm = s => s.replace(/(?<=(?:^|bitte|und|oder)\s*)(\p{L}+)(?=\s)/giu, w => DU[w.toLowerCase()] || w);
const ZAHLWORT = { ein: 1, eine: 1, einer: 1, eines: 1, einem: 1, zwei: 2, drei: 3, vier: 4, sechs: 6, acht: 8, zehn: 10, vierzehn: 14, dreißig: 30 };
// "bis 15.06." ohne (lesbares) Jahr: gemeint ist der nächste solche Tag nach dem Brief.
function ohneJahr(s, basis) { if (!basis || daten(s).length) return []; const erg = []; for (const m of s.matchAll(new RegExp(`(?<![\\d.,])([0-3]?\\d)\\.\\s?(${MON.join('|')})(?!\\p{L}|\\s*\\d{4})`, 'giu'))) for (const y of [+basis.slice(0, 4), +basis.slice(0, 4) + 1]) { const d = iso(y, 1 + MON.indexOf(m[2].toLowerCase()), +m[1]); if (d && d >= basis) { erg.push({ d, i: m.index, l: m[0].length, offen: true }); break; } } for (const m of s.matchAll(/(?<![\d.,])([0-3]?\d)\.\s?([01]?\d)\.(?!\d{4})\s?\d{0,3}(?![\d.,])/g)) { const j = +basis.slice(0, 4); for (const y of [j, j + 1]) { const d = iso(y, +m[2], +m[1]); if (d && d >= basis) { erg.push({ d, i: m.index, l: m[0].length, offen: true }); break; } } } return erg; }
function fristFinden(s, basis, heuteBasis) {
  const ds = [...daten(s), ...ohneJahr(s, basis)].filter(d => d.d >= (basis || heuteBasis) || !basis);
  const mit = ds.find(d => /(bis|sp[äa]testens|zum|f[äa]llig(keit)?( am)?|zahlungsziel|am)\s*:?\s*(sp[äa]testens\s*)?(zum\s*|am\s*|den\s*)*$/i.test(s.slice(0, d.i).trimEnd() + ' '.repeat(0)) || /(bis|sp[äa]testens|f[äa]llig|zahlungsziel|letzter tag|(ein|an)sendeschluss|anmeldeschluss)[^.]{0,48}$/i.test(s.slice(0, d.i)));
  if (mit) return { d: mit.d, sicher: !mit.offen };
  const r = s.match(/(?:innerhalb|binnen|in)\s+(?:von\s+)?(\d{1,3}|\p{L}+)\s+(tag|woche|monat)|(\d{1,3})\s+(tag)e?n?\s+(?:netto|ohne|nach|ab)/iu);
  if (r && basis) { const n = +(r[1] || r[3]) || ZAHLWORT[(r[1] || '').toLowerCase()], e = (r[2] || r[4]).toLowerCase(); if (n) return { d: e === 'tag' ? plusTage(basis, n) : e === 'woche' ? plusTage(basis, n * 7) : plusMonate(basis, n), sicher: false }; }
  return null;
}
const saetze = t => t.replace(/\s*\n\s*/g, ' ').replace(/(?<=(?<!\p{L})(?:jan|feb|mär|apr|jun|jul|aug|sept?|okt|nov|dez|nr|dr|prof|med|dent|inkl|zzgl|abzgl|mwst|str|tel|bzw|ca|gem|ggf|evtl|abs|art|vgl|st|hr|fr|mo|di|mi|do|sa|so|werkstr|hauptstr|\p{L}+str|usw|jew|max|min|mtl|einschl))\.(?=\s)/giu, '\u2024').split(/(?<=[^\d\s.]{2}[.!?])\s+(?=[\p{Lu}\d])|(?<=\d{4}[.!?])\s+(?=\p{Lu}\p{Ll}+ )|(?<=[€%][.!?])\s+(?=\p{Lu})/u).map(s => s.replace(/\u2024/g, '.'));
const OHNEAUFGABE = /^(Krankmeldung|Lohnabrechnung|Personalunterlagen|Sozialversicherung|Steuerbescheinigung|Zeugnis|Notenübersicht|Urkunde)$/;
const BEZAHLT = /(?<!nicht )(vollst[äa]ndig|bereits|schon|dankend) (?!.{0,24}\bnicht\b).{0,30}(bezahlt|beglichen)|(wurde|ist) (?!.{0,40}\b(nicht|un)).{0,40}\b(bezahlt|beglichen)\b(?! werden)|[üu]berweisen? (sie )?(bitte )?(nichts|kein geld)|nicht (mehr )?(zu )?[üu]berweisen|betrag .{0,30}dankend erhalten|bezahlt (per|mit|[üu]ber) (paypal|karte|kreditkarte|klarna|ec)/i;
function aufgabeFinden(z, betreff, datum, betrag, heute, art) {
  const links = z.filter(l => l.s?.[0]?.x < .4 && l.s[0].t.length > 40).length > 2;
  if (links) z = z.map(l => { if (l.y < .35 || !l.s || betraege(l.t).length) return l; const s = l.s.filter(q => !(q.x > .7)); return s.length === l.s.length ? l : { ...l, s, t: s.map(q => q.t).join('\t') }; }).filter(l => l.t);
  let a = z.findIndex(l => ANREDE.test(l.t)); if (a < 0) a = betreff ? z.findIndex(l => l.t && betreff.endsWith(l.t)) : -1; if (a < 0) a = z.findIndex(l => l.y > .3) - 1;
  const ab = absaetze(z.slice(a > 0 ? a + 1 : 0).filter(l => l.y < .9)), rumpf = ab.map(l => l.t.replace(/\t/g, ' ')).join('\n');
  const ss = ab.flatMap(l => saetze(l.t.replace(/\t/g, ' '))), prosa = ab.filter(l => !l.tab).flatMap(l => saetze(l.t.replace(/\t/g, ' '))), abb = ABBUCHUNG.test(rumpf), nichts = NICHTS.test(rumpf); let beste = null, hinweis = '';
  ss.forEach((s, i) => { s = sieForm(s.length > 420 ? s.slice(0, 420) : s);
    if (RECHTSMITTEL.test(s)) { if (!hinweis) { const f = fristFinden(s + ' ' + (ss[i + 1] || ''), datum, heute); if (f) hinweis = (/k[üu]ndigungsrecht/i.test(s) ? 'Sonderkündigung' : /einwendung/i.test(s) ? 'Einwendungen' : /widerspruch/i.test(s) ? 'Widerspruch' : 'Einspruch') + ' möglich bis ' + (f.sicher ? '' : 'etwa ') + deutsch(f.d); } return; }
    AUFGABEN.forEach(([n, m], r) => { if (!m.test(s) || beste?.r < r || beste?.r === r && beste.f) return; if (n === 'Betrag überweisen' && (betrag?.art === 'bekommen' || abb && !/[üu]berweisen sie|zahlen sie|begleichen sie/i.test(s))) return;
      let f = fristFinden(s, datum, heute); if (!f && ss[i + 1] && !RECHTSMITTEL.test(ss[i + 1])) f = /bis|fällig|innerhalb|binnen|frist/i.test(ss[i + 1]) ? fristFinden(ss[i + 1], datum, heute) : null;
      if (n === 'Termin wahrnehmen' && !(f ||= (d => d && { d: d.d, sicher: true })([s, ss[i - 1] || '', ss[i - 2] || '', betreff].flatMap(daten).find(d => !datum || d.d >= datum)))) return;
      if (!f && n === 'Unterlagen einreichen' && betrag?.art === 'zahlen' && ss.some(x => AUFGABEN[6][1].test(sieForm(x)) && !RECHTSMITTEL.test(x) && fristFinden(x, datum, heute))) return; if (n === 'Betrag überweisen' && !f) { const q = ss.find(x => /f[äa]llig|zahlungsziel|zahlbar/i.test(x) && !RECHTSMITTEL.test(x)); if (q) f = fristFinden(q, datum, heute); if (!f && /termine?n? .{0,20}f[äa]llig|f[äa]llig.{0,30}termine?n?/i.test(rumpf)) { const d = daten(rumpf.slice(rumpf.search(/f[äa]llig/i))).filter(d => !datum || d.d >= datum)[0]; if (d) f = { d: d.d, sicher: true }; } }
      if (!f && r < 7) { const q = ss.find(x => /\bbis (sp[äa]testens |zum )|letzter tag|sendeschluss|anmeldeschluss/i.test(x) && !RECHTSMITTEL.test(x) && daten(x).length === 1); if (q) f = fristFinden(q, datum, heute); }
      if (!f && n === 'Dauerauftrag ändern') { const d = ss.filter(x => /\bab\b|miete|beitrag/i.test(x)).flatMap(x => daten(x)).filter(d => !datum || d.d > datum)[0]; if (d) f = { d: d.d, sicher: true }; }
      if (beste?.r === r && !f) return; beste = { r, n, f, s }; }); });
  if (/leihfrist|ausgeliehen|entliehen/i.test(rumpf)) { const s = ss.map(sieForm).find(s => /(geben|bringen) sie .{0,90}zur[üu]ck/i.test(s)); if (s) beste = { r: 0, n: 'Zurückgeben', f: fristFinden(s, datum, heute), s }; }
  // Terminkarten bestehen oft nur aus einer Zeile, und die steht dann schon in der Überschrift.
  const karte = z.slice(0, a + 1).map(l => l.t.replace(/\t/g, ' ')).filter((t, i, l) => /termin/i.test(t + (l[i - 1] || '')));
  if (!beste) for (const s of [...ss, ...ab.map(l => l.t.replace(/\t/g, ' ')), ...karte]) { if (RECHTSMITTEL.test(s) || !/(?<!\d)([7-9]|1\d|2[0-2])([:.]\d\d)?\s*uhr/i.test(s)) continue; const d = [...daten(s), ...ohneJahr(s, datum || heute)].find(d => (!datum || d.d > datum) && /^\D{0,14}\d{1,2}([:.]\d\d)?(\s*(und|bis|-|–)\s*\d{1,2}([:.]\d\d)?)?\s*uhr/i.test(s.slice(d.i + d.l)) || (!datum || d.d > datum) && /zwischen \d/.test(s.slice(d.i + d.l, d.i + d.l + 30))); if (d) { beste = { r: 7, n: 'Termin wahrnehmen', f: { d: d.d, sicher: !d.offen }, s }; break; } }
  if (beste?.n === 'Betrag überweisen' && /dankend|bereits (bezahlt|beglichen)|bar bezahlt|betrag .{0,30}erhalten/i.test(rumpf)) beste = null;
  if (beste?.n === 'Betrag überweisen' && /(angebot|offerte).{0,40}keine rechnung|keine rechnung.{0,40}angebot|keine zahlungs(pflicht|verpflichtung)|vertrag kommt erst durch .{0,60}zustande/is.test(rumpf)) beste = null;
  if (nichts && beste && beste.r > 3) beste = null;
  if (/wahlbenachrichtigung/i.test(betreff + rumpf.slice(0, 300))) { const t = z.find(l => /wahltag|\bwahl am\b|(sonntag|samstag),/i.test(l.t) && daten(l.t).length); beste = { r: 0, n: 'Wählen gehen', f: t ? { d: daten(t.t)[0].d, sicher: true } : null }; }
  if (/^(Krankmeldung|Lohnabrechnung|Sozialversicherung|Steuerbescheinigung)$/.test(art) || art === 'Personalunterlagen' && !(beste?.n === 'Unterlagen einreichen' && beste.f)) beste = null;
  if (beste?.n === 'Betrag überweisen' && BEZAHLT.test(rumpf)) beste = null;
  // Eine Frist, die mehr als ein Jahr nach dem Brief liegt, ist fast immer etwas anderes, zum Beispiel ein Vertragsende.
  if (beste?.f && datum && beste.f.d > plusTage(datum, 400)) beste.f = null;
  // Sicherheitsnetz: Im Text steht "bis <Datum>", aber es wurde keine Aufgabe erkannt. Dann lieber nachfragen.
  const fristOffen = !beste && !nichts && !abb && ss.some(s => !RECHTSMITTEL.test(s) && daten(s).some(d => d.d >= (datum || heute) && /\bbis\s+(sp[äa]testens\s+|zum\s+|am\s+|einschlie[ßs]lich\s+)*$/i.test(s.slice(0, d.i)) && !/(preis|g[üu]ltig|laufzeit|garantie|vertrag|zeitraum|monat)[^.]{0,14}\bbis\b/i.test(s) && !/(vom?|ab|seit|zwischen)\s[^.]{0,12}\d{1,2}\.[^a-zäöü]{0,14}\bbis/i.test(s)));
  return { aufgabe: beste ? { text: beste.n, frist: beste.f?.d || null, geschaetzt: beste.f ? !beste.f.sicher : false } : null, hinweis, abb, vage: fristOffen && !OHNEAUFGABE.test(art) || !beste && !nichts && !abb && !/^(Krankmeldung|Lohnabrechnung|Personalunterlagen|Sozialversicherung|Steuerbescheid|Steuerbescheinigung|Zeugnis|Notenübersicht|Urkunde)$/.test(art) && /\bbitte\b/i.test(ss.filter(s => !RECHTSMITTEL.test(s) && !/bewahren|pr[üu]fen sie die angaben|bitte (beachten|wenden)|bitte (geben sie )?bei/i.test(s)).join(' ')), ss: prosa };
}

/* ---------- Nummern ---------- */
const NR = [['Kundennummer', /kunden-?\s?(?:nummer|nr)/i], ['Rechnungsnummer', /rechnungs-?\s?(?:nummer|nr)|rechnung\s+nr/i], ['Vertragsnummer', /vertrags-?\s?(?:nummer|nr|konto)/i], ['Versicherungsnummer', /versicherungs(?:schein)?-?\s?(?:nummer|nr)/i], ['Zählernummer', /z[äa]hler-?\s?(?:nummer|nr)/i], ['Steuernummer', /(?<!kfz-)steuer-?(?:nummer|nr)/i], ['Kfz-Steuernummer', /kfz-steuer-?(?:nummer|nr)/i], ['Aktenzeichen', /aktenzeichen|gesch[äa]ftszeichen|kassenzeichen/i], ['Kennzeichen', /kennzeichen/i], ['Matrikelnummer', /matrikel-?(?:nummer|nr)/i], ['Personalnummer', /personal-?\s?(?:nummer|nr)/i], ['Mitgliedsnummer', /mitglieds-?(?:nummer|nr)/i], ['Mieternummer', /mieter-?(?:nummer|nr)/i], ['Versichertennummer', /versicherten-?(?:nummer|nr)/i]];
function nummernFinden(z) {
  const erg = [];
  for (const l of z) for (const [n, m] of NR) { if (erg.some(e => e.name === n)) continue; const r = l.t.match(m); if (!r) continue;
    const w = l.t.slice(r.index + r[0].length).replace(/^[\s.:\t]+/, '').split('\t')[0].match(/^[A-Z0-9][A-Z0-9 .\/-]*[0-9A-Z]/i)?.[0]?.split(/\s(?=\p{L}{3,})/u)[0]; if (w && /\d/.test(w) && !/(stra[ßs]e|str\.?|weg|platz|allee|gasse|ring) \d+\s?[a-z]?$/i.test(w) && w.length > 2 && w.length < 32 && !daten(w).length) erg.push({ name: n, wert: w.trim() }); }
  const t = z.map(l => l.t).join('\n'); for (const m of t.matchAll(/\bDE\s?\d{2}(?:[ \t]?\d){18}\b/g)) { const i = m[0].replace(/\s/g, ''); if (ibanGueltig(i) && !erg.some(e => e.name === 'IBAN')) erg.push({ name: 'IBAN', wert: i.replace(/(.{4})(?=.)/g, '$1 ') }); }
  return erg;
}

/* ---------- Titel und Kurzbeschreibung ---------- */
function titelBauen(betreff, art, ordner, text, datum, absender) {
  if (art === 'Lohnabrechnung') { const m = text.match(new RegExp(`(?:für|monat|abrechnung|bezüge)[^\\n]{0,30}?(${MON.join('|')})\\s*((?:19|20)\\d\\d)`, 'i')) || text.match(new RegExp(`(${MON.join('|')})\\s+((?:19|20)\\d\\d)`, 'i'));
    const mo = m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + ' ' + m[2] : datum ? MON[+datum.slice(5, 7) - 1].replace(/^./, c => c.toUpperCase()) + ' ' + datum.slice(0, 4) : ''; return ('Lohnabrechnung ' + mo).trim(); }
  const flach = text.replace(/\s+/g, ' ');
  if (art === 'Steuerbescheid') { const w = flach.match(/(einkommen|umsatz|gewerbe|grund|erbschaft|kirchen)steuer(?!nummer)/i)?.[1], j = flach.match(/bescheid\s+f[üu]r\s+((?:19|20)\d\d)/i)?.[1]; if (w) return w[0].toUpperCase() + w.slice(1).toLowerCase() + 'steuerbescheid' + (j ? ' ' + j : ''); }
  if (art === 'Krankmeldung') { const k = krankZeit(text, datum); return 'Krankmeldung' + (k ? ` ${kurzTag(k[0])} bis ${deutsch(k[1])}` : ''); }
  let b = betreff.replace(/\t/g, ' ').replace(/^(betreff|betr\.|re:)\s*:?\s*/i, '').replace(/^(ihre?|unsere?)\s+(?=\p{Lu})/iu, '').replace(/\s*(nr\.?|nummer)\s*:?\s*[\w./-]*\d[\w./-]*/gi, '').replace(/\s+(?=\S*\d)(?=\S*[\/-])(?!\d{1,4}[\/-]\d{1,4}\s*$)[\w\/.-]+|(?<=^rechnung)\s+\S*\d\S*/gi, '').replace(/\s*[|_]\s*/g, ' ').replace(/\s+gem[äa][ßs]+\b.*$/i, '').replace(/[\s,:;–-]+$/, '').trim();
  if (b.length > 78) b = b.slice(0, 76).replace(/\s\S*$/, '') + ' …';
  if (!b && art === 'Ausweis') return /reisepass/i.test(text) ? 'Reisepass' : 'Personalausweis'; if (!b || /^(ihre )?rechnung$/i.test(b)) return art && art !== 'Rechnung' ? art : absender ? (art || b ? 'Rechnung ' : 'Brief von ') + absender : b || 'Brief';
  if (b === b.toUpperCase()) b = b.toLowerCase().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase());
  return b[0].toUpperCase() + b.slice(1);
}
const kurzTag = d => deutsch(d).slice(0, 6);
/** Zeitraum einer Krankmeldung: das Feld "seit" und das späteste Datum danach. */
function krankZeit(text, datum) { const ds = [...new Set(daten(text).map(d => d.d))].filter(d => datum && d >= plusTage(datum, -45) && d <= plusTage(datum, 200)).sort(); return ds.length > 1 ? [ds[0], ds.at(-1)] : null; }
function kurztext({ betrag, aufgabe, abb, art, text, ss, hinweis, datum, werbung }) {
  if (art === 'Krankmeldung') { const k = krankZeit(text, datum); return k ? `Krankgeschrieben vom ${deutsch(k[0])} bis ${deutsch(k[1])}.` : 'Arbeitsunfähigkeitsbescheinigung vom Arzt.'; }
  if (werbung) return 'Werbung, hier ist nichts zu tun.';
  const tabelle = /^(Lohnabrechnung|Steuerbescheid|Steuerbescheinigung|Personalunterlagen|Lohnsteuerbescheinigung)$/.test(art);
  const s = [], z = text.match(/(\d{1,2}\.\s?\d{1,2}\.\s?\d{4})\s*(?:bis|–|-|—)\s*(?:zum\s*)?(\d{1,2}\.\s?\d{1,2}\.\s?\d{4})/);
  if (betrag) { const e = euro(betrag.n), was = /lohnabrechnung/i.test(art) ? 'Auszahlung' : /steuerbescheid/i.test(art) ? 'Erstattung' : 'Guthaben';
    s.push(betrag.art === 'bekommen' ? `${was} von ${e}.` : abb && !aufgabe ? `${e} werden abgebucht.` : aufgabe && /überweisen/.test(aufgabe.text) ? `${e} zu zahlen.` : /abschlag/i.test(art) ? `Neuer Abschlag ${e}.` : `Betrag ${e}.`); }
  if (z) s.push(`Zeitraum ${z[1].replace(/\s/g, '')} bis ${z[2].replace(/\s/g, '')}.`);
  if (s.join(' ').length < 45 && !tabelle) { const x = ss.map(x => x.trim().replace(/^[\d()]{1,4}\s*(?=\p{L})/u, '')).find(x => x.length > 30 && x.split(/\s+/).filter(w => /^\p{Ll}/u.test(w)).length > x.split(/\s+/).length * .4 && x.length < 260 && !ANREDE.test(x) && !/[|\]\[{}§]|(^|\s)\S(\s\S){2,}(\s|$)/.test(x) && !/freundlichen gr|vielen dank|^anbei|^hiermit erhalten|^bitte|@|www|iban/i.test(x) && (x.replace(DATUM, '').match(/\d/g) || []).length < x.length * .12 && betraege(x).length < 2)?.replace(/^\p{Ll}/u, c => c.toUpperCase()); if (x) s.push(x.length > 150 ? x.slice(0, 148).replace(/\s\S*$/, '') + ' …' : x); }
  if (hinweis && s.join(' ').length < 90) s.push(hinweis + '.');
  return s.join(' ');
}

/** Hauptfunktion. seiten = Zeilen je Seite, gelernt = Korrekturen je Absender, eigene = eigene Ordner, ich = eigene Nachnamen (klein geschrieben). */
/** Jahre, um die es in einem Brief ohne Datum geht, zum Beispiel "Nebenkosten 2025". gut = steht klar da, alle = zur Auswahl. */
export function jahreFinden(betreff, text, heute, frist) {
  const p = {}, dies = heute.slice(0, 4), grenze = plusTage(heute, 21).slice(0, 4), JAHR = /(?<![\d.,\/–-]|\d )((?:19|20)\d\d)(?!\d|[.,–-]\d| \d{3,4}\b)/g;
  const zaehle = (t, plus) => { t = t.replace(/((?:19|20)\d\d)\s?[\/–-]\s?((?:19|20)\d\d)(?![\d.])/g, '$2').replace(/(?<!\d)(20)\d\d\/(\d\d)(?![\d\/.])/g, '$1$2');
    for (const m of t.matchAll(JAHR)) { const davor = t.slice(0, m.index); if (m[1] > grenze || m[1] < '1990' || /(?<!\p{L})(seit|geb\S*|gegr\S*|stand|fassung|version|auflage|iso|din|en|nr\.?|nummer|stra(ß|ss)e|str\.|postfach|ab|bis)\s*:?\s*$/iu.test(davor)) continue; p[m[1]] = (p[m[1]] || 0) + plus + (/jahr(es)?\s*:?\s*$/i.test(davor) ? 8 : 0); } };
  zaehle(betreff || '', 10); const z = (text || '').split('\n\n')[0].split('\n');
  z.forEach((t, i) => { if (/©|®|\bmarke\b|copyright|gesetz|bgbl|urteil|formular|vordruck/i.test(t)) return; zaehle(t, i < z.length * .5 ? 3 : i < z.length * .85 ? 1 : 0); if (/zeitraum|abrechnungsjahr/i.test(t)) { const d = daten(t).at(-1)?.d.slice(0, 4); if (d && d <= grenze) p[d] = (p[d] || 0) + 6; } });
  const l = Object.keys(p).filter(j => p[j] > 2).sort((a, b) => p[b] - p[a] || b - a), f = frist?.slice(0, 4);
  // Eine Abrechnung über 2025 kommt oft erst 2026: dann stehen beide Jahre zur Wahl.
  return { gut: l[0] || null, alle: [...new Set([...l.slice(0, 2), f && f <= dies ? f : null, l[0] && +l[0] === dies - 1 ? dies : null].filter(Boolean))].slice(0, 3) };
}
export function auswerten(seiten, { heute = new Date().toISOString().slice(0, 10), gelernt = {}, sicher = 90, eigene = [], ich = [], bekannte = [] } = {}) {
  seiten = berichtigen(seiten.map(saeubern)); const z = seiten[0] || [], alle = seiten.flatMap((s, i) => s.map(l => i ? { ...l, y: .3 + l.y * .55 } : l)), text = seiten.map(s => s.map(l => l.t).join('\n')).join('\n\n');
  const an = empfaengerFinden(z), namen = [...new Set([...ich, ...(an ? [an.nachname] : [])])];
  const abs = absenderFinden(z, text, namen), fast = bekannte.filter(n => n !== abs.name && n.length > 6 && abstand(schluessel(n), schluessel(abs.name)) < (n.length > 12 ? 3 : 2)), alt = fast.find(n => leseform(schluessel(n)) === leseform(schluessel(abs.name))), _ = alt && (abs.name = alt), /* nur ein Lesefehler neben einem früheren Absender: derselbe. Andere ähnliche Namen (Lahr und Lohr) werden höchstens vorgeschlagen. */ dat = briefdatum(z, heute, text), be = betreffFinden(z, abs.name), betreff = be.t, ord = einordnen(alle, text, betreff, abs.name, gelernt, eigene); let art = artFinden(ord.id, betreff, text, abs.name);
  if (art === 'Krankmeldung') { const a = praxisFinden(z); if (a) Object.assign(abs, { name: a, sicher: true }); const kz = krankZeit(text, dat.d); if (kz?.includes(dat.d) && !/festgestellt am|datum/i.test(text)) dat.sicher = false; }
  const betrag = betragFinden(alle, namen, art === 'Lohnabrechnung', text), auf = aufgabeFinden(alle, betreff, dat.d, betrag, heute, art), werbung = istWerbung(text, betrag, auf.aufgabe);
  if (werbung) { art = 'Werbung'; auf.aufgabe = null; auf.vage = false; abs.sicher = dat.sicher = true; } // bei Werbung sind Absender und Datum keine Rückfrage wert
  const da = betrag && betrag.n != null && !werbung ? betrag : null, unsicher = []; if (!abs.sicher) unsicher.push('absender'); if (!dat.sicher) unsicher.push('datum'); if (!ord.sicher) unsicher.push('ordner'); if (betrag && !betrag.sicher && !werbung) unsicher.push('betrag'); if (!auf.vage && auf.aufgabe && !auf.aufgabe.frist && /\bbis\s+((sp[äa]testens|zum|am|einschlie[ßs]lich)\s+)*\d{1,2}\s?[.,]\s?\d/i.test(text)) unsicher.push('aufgabe');
  if (!auf.vage && auf.aufgabe && !auf.aufgabe.frist && !unsicher.includes('aufgabe') && /\bbis\s+(sp[äa]testens\s+)?zum\s+[^\p{L}\s]{1,10}(\s|$)/iu.test(text)) unsicher.push('aufgabe'); if (!betrag && !werbung && /mahnung|rechnung|geb[üu]hr/i.test(text) && /(betrag|geb[üu]hr|summe|gesamt)[^\n]{0,24}(€|\beur\b)/i.test(text)) unsicher.push('betrag');
  if (!auf.aufgabe && !auf.abb && !werbung && !NICHTS.test(text) && !BEZAHLT.test(text) && (art === 'Bußgeld' || art === 'Mahnung' || art === 'Rechnung' && da?.art === 'zahlen')) auf.vage = true;
  if (auf.vage && /(wurde|ist|haben sie) .{0,14}(bereits|schon) .{0,24}(bezahlt|beglichen)|betrag .{0,30}(dankend )?erhalten/i.test(text) && !auf.aufgabe && !/\bbis (zum|sp[äa]testens)\b/i.test(text)) auf.vage = false; if (auf.vage || da?.art === 'zahlen' && !auf.aufgabe && !auf.abb && !NICHTS.test(text) && !/dankend|bereits .{0,20}(bezahlt|beglichen)|bar bezahlt|betrag .{0,30}erhalten/i.test(text)) unsicher.push('aufgabe'); if (!betreff && !art) unsicher.push('titel'); if (sicher < 72 || text.length < 120) unsicher.push('text');
  // Besteht der Text fast nur aus Bruchstücken, kann auch ein Betrag oder eine Bitte überlesen worden sein. Dann fragt die App nach, statt zu schweigen.
  if (bruchstuecke(z)) { if (!da && !unsicher.includes('betrag') && !/^(Krankmeldung|Personalunterlagen|Zeugnis|Notenübersicht|Urkunde)$/.test(art)) unsicher.push('betrag'); if (!auf.aufgabe && !unsicher.includes('aufgabe') && !OHNEAUFGABE.test(art)) unsicher.push('aufgabe'); }
  let ba = da?.art; if (ba === 'zahlen' && !auf.aufgabe && auf.abb) ba = 'abbuchung'; if (ba === 'info' && auf.abb) ba = 'abbuchung'; if (ba === 'zahlen' && !auf.aufgabe) ba = 'info';
  const jahre = dat.sicher ? { alle: [] } : jahreFinden(betreff, text, heute, auf.aufgabe?.frist); if (dat.d && !dat.sicher) jahre.alle = [...new Set([dat.d.slice(0, 4), ...jahre.alle])].slice(0, 3);
  return { vonRegeln: ord.vonRegeln, titel: titelBauen(betreff, art, ord.id, text, dat.d, abs.name), absender: abs.name, ordner: ord.id, art, briefdatum: dat.d || jahre.gut || null, nurMonat: !!dat.monat, betrag: da?.n ?? null, betragArt: da ? ba : null,
    aufgabe: auf.aufgabe, hinweis: auf.hinweis, kurz: kurztext({ betrag: da, aufgabe: auf.aufgabe, abb: auf.abb, art, text, ss: auf.ss, hinweis: auf.hinweis, datum: dat.d, werbung }), nummern: nummernFinden(alle), text, unsicher,
    wahl: { ordner: ord.rang, betrag: betrag?.wahl || [], briefdatum: dat.wahl, jahre: jahre.alle, absender: abs.wahl }, an };
}
const KURZWORT = new Set('der die das und in im am an zu zum zur von vom mit bis ist wir sie ihr es er so ab um aus auf bei für nr dr den dem des ein ich du dir uns wie was nur per pro str tel eur kg ag ug kv mo di mi do fr sa uhr ct kwh www de ohne als hat war sind oder auch nach über ihre wenn dass nicht noch'.split(' '));
/** Ist der Brieftext so zerstückelt, dass man ihm nicht trauen kann? */
function bruchstuecke(z) { const w = z.filter(l => l.y > .24 && l.y < .9).flatMap(l => l.t.split(/\s+/)).map(x => x.replace(/[^\p{L}]/gu, '')).filter(Boolean); return w.length > 20 && w.filter(x => x.length <= 3 && !KURZWORT.has(x.toLowerCase())).length > w.length * .24 && w.filter(x => x.length > 5).length < w.length * .3; }
/** Auf der Krankmeldung steht die Praxis im Stempelfeld: direkt über ihrer neunstelligen Betriebsstätten-Nummer. */
function praxisFinden(z) {
  const abs = abschnitte(z), nr = {}; for (const a of abs) for (const m of a.t.matchAll(/(?<!\d)\d{9}(?!\d)/g)) (nr[m[0]] ??= []).push(a);
  for (const l of Object.values(nr)) for (const a of l) { if (l.length < 2 || (a.x ?? 0) < .4) continue; const v = abs.filter(b => b.y < a.y && a.y - b.y < .05 && Math.abs((b.x ?? 0) - a.x) < .03), n = v[0] && { t: abs.filter(b => b.i === v[0].i && b.k >= v[0].k && b.x < .92).map(b => b.t).join(' ') }; if (n && /\p{L}{3}/u.test(n.t)) return absenderKurz((n.t + ' ' + (v[1] && /^\p{Lu}\p{L}+$/u.test(v[1].t) ? v[1].t : '')).replace(/ u (?=\p{L})/u, ' u. ')); }
  return abs.find(a => a.x > .4 && /praxis|mvz|dr\.\s?med/i.test(a.t))?.t || '';
}

/** Vergleicht das Ergebnis der Regeln mit dem der KI. Einig = sicher. Uneinig = Vorschlag, über den der Mensch entscheidet. */
/* ---------- Aus eigenen Einträgen lernen ---------- */
/** Kontonummern, E-Mail-Adressen, Telefonnummern: daran erkennt man denselben Absender wieder. */
const marken = t => [...new Set([...(t.match(/\b[A-Z]{2}\d{2}(?:[ \t]?\d){10,20}/g) || []).map(x => x.replace(/\s/g, '')), ...(t.match(/[\w.+-]+@[\w-]+\.[\w.]*\w/g) || []).map(x => x.toLowerCase()), ...(t.match(/(?<![\d.,])(?:\+49|0)[ \t]?\d[\d \t\/()-]{6,}\d/g) || []).map(x => x.replace(/^\+49/, '0').replace(/\D/g, '')).filter(x => x.length > 7 && x.length < 14)])];
const gleicheMarke = (a, b) => a === b || (a.length > 13 && b.length > 13 && /^[A-Z]{2}\d/.test(a) && /^[A-Z]{2}\d/.test(b) && (a.startsWith(b) || b.startsWith(a) || abstand(a, b) < 3));
const worte = t => new Set((t.toLowerCase().match(/\p{L}{4,}/gu) || []));
const aehnlich = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n || 1); };
const titelKern = t => (t || '').toLowerCase().replace(new RegExp(MON.join('|'), 'g'), '').replace(/[^\p{L}]+/gu, '');
/** Solche Briefe kommen fast immer vom selben Absender. Hier reicht die gleiche Art, sonst muss auch der Text passen. */
const IMMER_GLEICH = /^(Nebenkostenabrechnung|Mieterhöhung|Mietvertrag|Eigentümerversammlung|Lohnabrechnung|Lohnsteuerbescheinigung|Gehaltsanpassung|Sozialversicherung|Kfz-Steuer|Steuerbescheid|Zählerablesung|Jahresabrechnung|Abschlag|Preisänderung|Rundfunkbeitrag|Krankenkasse|BAföG|Rückmeldung|Rente)$/;
/** Hast du bei einem ähnlichen Brief schon einmal Absender oder Ordner selbst eingetragen, ist das wieder vorausgewählt. Gefragt wird trotzdem. */
export function erinnern(r, briefe) {
  const m = marken(r.text), w = worte(r.text), t = titelKern(r.titel), unklar = f => r.unsicher.includes(f), feld = f => r.unsicher.filter(x => x !== f); let best = null;
  for (const b of briefe) { if (!b.absender || !b.eigen?.includes('absender')) continue;
    const bm = marken(b.text || ''), gleich = m.some(x => bm.some(y => gleicheMarke(x, y)) && /* deine eigene Nummer steht in Briefen verschiedener Absender */ !briefe.some(o => o !== b && o.absender && !o.unsicher?.includes('absender') && schluessel(o.absender) !== schluessel(b.absender) && marken(o.text || '').some(y => gleicheMarke(x, y))));
    const j = aehnlich(w, worte(b.text || '')), p = gleich ? 3 + j : t.length > 4 && t === titelKern(b.titel) && j > .35 ? 2 + j : r.art === b.art && r.ordner === b.ordner && (IMMER_GLEICH.test(r.art || '') || j > .6) ? 1 + j : 0;
    if (p && (!best || p > best.p || (p === best.p && b.angelegt > best.b.angelegt))) best = { b, p }; }
  if (!best) return r; const b = best.b, e = { ...r, wahl: { ...r.wahl }, gemerkt: {}, vorher: { absender: r.absender, ordner: r.ordner } }, schl = schluessel(r.absender);
  // Ein klar gelesener anderer Absender geht vor, außer du hast genau diesen schon einmal berichtigt.
  const berichtigt = schl && b.regel?.absender && schluessel(b.regel.absender) === schl && schluessel(b.absender) !== schl;
  if (schl && schl !== schluessel(b.absender) && !berichtigt && (!unklar('absender') || best.p < 2)) return r;
  if (b.absender !== r.absender && (unklar('absender') || !r.absender || berichtigt)) { e.absender = b.absender; e.unsicher = ['absender', ...feld('absender')]; } if (e.absender === b.absender) e.gemerkt.absender = b.absender;
  e.wahl.absender = [b.absender, ...(r.wahl?.absender || []).filter(x => x !== b.absender)].slice(0, 4);
  if (b.ordner !== r.ordner && b.ordner !== 'sonstiges' && best.p >= 2 && (unklar('ordner') || (b.eigen.includes('ordner') && b.regel?.ordner === r.ordner))) { e.ordner = b.ordner; e.art = b.art; e.gemerkt.ordner = b.ordner; e.unsicher = ['ordner', ...e.unsicher.filter(x => x !== 'ordner')]; e.wahl.ordner = [b.ordner, ...(r.wahl?.ordner || []).filter(x => x !== b.ordner)].slice(0, 4); }
  return e;
}
export function zusammenfuehren(r, k, eigen = []) {
  // Steht der Tag nur im Text der Aufgabe ("Prüfung am 3. April"), ist er die Frist.
  if (k.aufgabe && !k.aufgabe.frist) { const imBrief = new Set(daten(r.text).map(d => d.d)); const d = daten(k.aufgabe.text).find(d => imBrief.has(d.d) && (!r.briefdatum || d.d > r.briefdatum)); if (d) k = { ...k, aufgabe: { ...k.aufgabe, frist: d.d } }; }
  if (/werbung/i.test(k.art || '') && k.ordner === 'rechnungen' && k.betrag == null && !k.aufgabe) k = { ...k, ordner: 'sonstiges', art: 'Werbung' };
  // Hat die KI hier schon einmal widersprochen, darf sie beim zweiten Mal nicht einfach gewinnen.
  const schon = r.vorschlag || {}, streit = f => r.unsicher.includes(f) && ({ datum: 'briefdatum' }[f] || f) in schon, e = { ...r }, offen = [], vorschlag = {}, u = f => r.unsicher.includes(f) && !streit(f), frei = f => !eigen.includes(f), kn = absenderKurz(k.absender || ''), a = schluessel(r.absender), b = schluessel(kn), nah = a && b && (a.includes(b) || b.includes(a)), rang = r.wahl?.ordner || [];
  // Zahlen der KI zählen nur gegen die Regeln, wenn sie wirklich im Brief stehen.
  const tage = new Set(daten(r.text).map(d => d.d)), summen = new Set(betraege(r.text).map(x => x.n)), kf = k.aufgabe?.frist, belegt = !kf || tage.has(kf) || k.aufgabe.geschaetzt;
  const zweifel = f => { if (!offen.includes(f)) offen.push(f); };
  if (frei('absender') && u('absender') && !kn) zweifel('absender');
  if (frei('absender') && r.gemerkt?.absender && u('absender') && !nah) { zweifel('absender'); if (kn) vorschlag.absender = kn; }
  else if (frei('absender') && kn && !nah) { if (u('absender')) { e.absender = kn; /* Steht der Name nirgends im gelesenen Text, hat ihn allein die KI vom Bild: kurz bestätigen lassen. */ if (!(kn.match(/\p{L}{4,}/gu) || []).some(w => schluessel(r.text).includes(schluessel(w))) || /^(familie|dein|euer|ihr)\s/i.test(kn)) zweifel('absender'); } else { vorschlag.absender = kn; offen.push('absender'); } }
  if (frei('ordner') && k.ordner !== r.ordner && r.gemerkt?.ordner && u('ordner')) { zweifel('ordner'); vorschlag.ordner = k.ordner; }
  else if (frei('ordner') && k.ordner !== r.ordner) { if (u('ordner')) { e.ordner = k.ordner; e.art = k.art; if (k.ordner === 'sonstiges' || rang.length > 1 && !rang.slice(0, 2).includes(k.ordner)) zweifel('ordner'); } else { vorschlag.ordner = k.ordner; offen.push('ordner'); } }
  else if (frei('ordner') && u('ordner') && k.ordner === 'sonstiges') zweifel('ordner');
  if (frei('art') && !e.art && k.art) e.art = k.art;
  // "1. Januar" sagt die KI gern, wenn nur das Jahr dasteht. Dann bleibt es beim Jahr.
  if (nurJahr(r.briefdatum) && k.briefdatum === r.briefdatum + '-01-01') k = { ...k, briefdatum: r.briefdatum };
  const istFrist = k.briefdatum && [r.aufgabe?.frist, kf].includes(k.briefdatum);
  if (frei('briefdatum') && k.briefdatum !== r.briefdatum && k.briefdatum && !istFrist) { if (u('datum') && tage.has(k.briefdatum)) e.briefdatum = k.briefdatum; else if (u('datum') && nurJahr(r.briefdatum)) zweifel('datum'); else if (u('datum') || tage.has(k.briefdatum)) { vorschlag.briefdatum = k.briefdatum; offen.push('datum'); } }
  if (frei('briefdatum') && u('datum') && (!k.briefdatum || istFrist || !e.briefdatum || nurJahr(e.briefdatum))) zweifel('datum');
  if (frei('betrag') && u('betrag') && k.betrag == null) zweifel('betrag');
  // Die Regeln nennen einen Betrag, um den es nicht erkennbar geht, und die KI sieht gar keinen: kurz fragen statt still behalten.
  if (frei('betrag') && r.betrag != null && !u('betrag') && k.betrag == null && (r.betragArt || 'info') === 'info') zweifel('betrag');
  if (frei('aufgabe') && r.aufgabe && !k.aufgabe && !u('aufgabe') && !(r.betragArt === 'zahlen' && /überweisen/.test(r.aufgabe.text)) && !/Wählen|Zurückgeben/.test(r.aufgabe.text)) zweifel('aufgabe');
  // In Bescheinigungen stehen Jahressummen, aber kein Betrag, der jemanden etwas angeht. Sieht sonst nur die KI einen Betrag, wird nachgefragt.
  if (frei('betrag') && k.betrag !== r.betrag && !(r.betrag == null && !u('betrag') && /^(Krankmeldung|Personalunterlagen|Sozialversicherung|Zeugnis|Notenübersicht|Urkunde)$/.test(r.art))) { if (r.betrag == null || u('betrag')) { if (summen.has(k.betrag)) { e.betrag = k.betrag; e.betragArt = k.betragArt; if (!u('betrag')) { vorschlag.betrag = k.betrag; offen.push('betrag'); } } else if (k.betrag != null) { vorschlag.betrag = k.betrag; offen.push('betrag'); } } else if (k.betrag != null && summen.has(k.betrag)) { vorschlag.betrag = k.betrag; offen.push('betrag'); } }
  if (frei('aufgabe')) { if (!r.aufgabe && k.aufgabe) { if (!u('aufgabe') && /k[üu]ndig|widerspr|einspruch|einwend/i.test(k.aufgabe.text)) { /* ein Recht, keine Pflicht */ } else if (belegt && (u('aufgabe') || kf)) { e.aufgabe = k.aufgabe; if (!u('aufgabe')) { vorschlag.aufgabe = k.aufgabe; offen.push('aufgabe'); } /* nur die KI sieht hier etwas zu tun: lieber kurz fragen */ } else { vorschlag.aufgabe = k.aufgabe; offen.push('aufgabe'); } }
    else if (r.aufgabe && k.aufgabe?.frist && k.aufgabe.frist !== r.aufgabe.frist) { if (r.aufgabe.frist && !tage.has(k.aufgabe.frist)) { /* von der KI ausgerechnet: Regeln behalten recht */ } else if (belegt && (!r.aufgabe.frist || r.aufgabe.geschaetzt)) e.aufgabe = { ...r.aufgabe, frist: k.aufgabe.frist, geschaetzt: k.aufgabe.geschaetzt }; else { vorschlag.frist = k.aufgabe.frist; offen.push('frist'); } } }
  if (frei('aufgabe') && u('aufgabe') && e.aufgabe && !e.aufgabe.frist) zweifel('aufgabe');
  // Ein früherer Widerspruch bleibt offen, wenn die KI diesmal nichts dazu sagt oder der Wert ohnehin nur von ihr stammt.
  for (const [f, w, hier] of [['absender', kn, r.absender], ['ordner', k.ordner, r.ordner], ['datum', k.briefdatum, r.briefdatum], ['betrag', k.betrag, r.betrag], ['aufgabe', k.aufgabe?.text, r.aufgabe?.text], ['frist', kf, r.aufgabe?.frist]]) { const s = { datum: 'briefdatum' }[f] || f; if (!streit(f) || !frei({ frist: 'aufgabe' }[s] || s) || offen.includes(f)) continue; const alt = f === 'aufgabe' ? schon.aufgabe?.text : schon[s]; if (w == null || w === '' || alt === hier) { offen.push(f); vorschlag[s] = schon[s]; } }
  if (frei('betragArt') && e.betrag != null) { const zahlt = e.aufgabe && /zahl|überweis|begleich/i.test(e.aufgabe.text); if (zahlt) e.betragArt = 'zahlen'; else if (e.betragArt === 'zahlen') e.betragArt = ABBUCHUNG.test(r.text) ? 'abbuchung' : 'info'; }
  if (frei('titel') && k.titel && (u('titel') || u('text') || u('ordner') || r.titel.length < 9)) e.titel = k.titel;
  if (frei('kurz') && k.kurz && k.kurz.length > 25) e.kurz = k.kurz;
  if (e.briefdatum !== r.briefdatum) e.nurMonat = false;
  // Vorschläge für die Rückfrage: zuerst, was die KI meint, dann die Rangliste der Regeln.
  const vorn = (x, l = []) => [...new Set([x, ...l].filter(v => v != null && v !== ''))].slice(0, 4), w = r.wahl || {};
  e.wahl = { jahre: w.jahre, ordner: vorn(e.ordner === 'sonstiges' ? k.ordner === 'sonstiges' ? null : k.ordner : e.ordner, [k.ordner === 'sonstiges' ? null : k.ordner, ...(w.ordner || [])]), briefdatum: vorn(tage.has(k.briefdatum) && !istFrist ? k.briefdatum : null, w.briefdatum), absender: r.gemerkt?.absender ? vorn(r.gemerkt.absender, [kn, ...(w.absender || [])]) : vorn(kn, w.absender), betrag: summen.has(k.betrag) && !(w.betrag || []).some(x => x.n === k.betrag) ? [{ n: k.betrag, text: 'laut KI' }, ...(w.betrag || [])].slice(0, 4) : w.betrag || [] };
  return { ...e, unsicher: offen, vorschlag };
}
