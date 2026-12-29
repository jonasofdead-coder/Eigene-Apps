// Speicher auf dem Gerät (IndexedDB). Bilder liegen als ArrayBuffer, das ist in Safari am zuverlässigsten.
let db = null;
const oeffnen = () => db ??= new Promise((ok, nein) => {
  const r = indexedDB.open('briefkasten', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('briefe', { keyPath: 'id' }); r.result.createObjectStore('bilder'); r.result.createObjectStore('einst'); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; r.result.onclose = () => { db = null; }; ok(r.result); }; r.onerror = () => { db = null; nein(r.error); };
});
async function mit(stores, art, f, nochmal = true) {
  const d = await oeffnen();
  // iOS trennt die Verbindung zum Speicher manchmal, wenn die App im Hintergrund war. Dann einmal neu öffnen.
  let t; try { t = d.transaction(stores, art); } catch (e) { if (!nochmal || e.name !== 'InvalidStateError') throw e; db = null; return mit(stores, art, f, false); }
  return new Promise((ok, nein) => { let e; t.oncomplete = () => ok(e instanceof IDBRequest ? e.result : undefined); t.onerror = t.onabort = () => nein(t.error || new Error('Speichern fehlgeschlagen.')); e = f(t); });
}
export const alleBriefe = () => mit(['briefe'], 'readonly', t => t.objectStore('briefe').getAll());
export const briefSpeichern = b => mit(['briefe'], 'readwrite', t => { t.objectStore('briefe').put(b); });
/** Speichert Brief und Seiten in einem Zug: entweder alles oder nichts. */
export const briefAnlegen = (b, bilder) => mit(['briefe', 'bilder'], 'readwrite', t => { t.objectStore('briefe').put(b); for (const [k, v] of Object.entries(bilder)) t.objectStore('bilder').put(v, `${b.id}:${k}`); });
export const bildHolen = (id, k) => mit(['bilder'], 'readonly', t => t.objectStore('bilder').get(`${id}:${k}`));
export const bilderVon = id => mit(['bilder'], 'readonly', t => t.objectStore('bilder').getAllKeys(IDBKeyRange.bound(id + ':', id + ':\uffff')));
export const bilderSpeichern = (id, bilder) => mit(['bilder'], 'readwrite', t => { for (const [k, v] of Object.entries(bilder)) t.objectStore('bilder').put(v, `${id}:${k}`); });
export const bilderLoeschen = (id, namen) => mit(['bilder'], 'readwrite', t => { for (const k of namen) t.objectStore('bilder').delete(`${id}:${k}`); });
export const briefLoeschen = id => mit(['briefe', 'bilder'], 'readwrite', t => { t.objectStore('briefe').delete(id); t.objectStore('bilder').delete(IDBKeyRange.bound(id + ':', id + ':\uffff')); });
export const einstHolen = async (k, std) => (await mit(['einst'], 'readonly', t => t.objectStore('einst').get(k))) ?? std;
export const einstSetzen = (k, v) => mit(['einst'], 'readwrite', t => { t.objectStore('einst').put(v, k); });
