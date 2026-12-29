// Speicher auf dem Gerät (IndexedDB). Bilder liegen als ArrayBuffer, das ist in Safari am zuverlässigsten.
let db = null;
const oeffnen = () => db ??= new Promise((ok, nein) => {
  const r = indexedDB.open('briefkasten', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('briefe', { keyPath: 'id' }); r.result.createObjectStore('bilder'); r.result.createObjectStore('einst'); };
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => nein(r.error);
});
async function mit(stores, art, f) {
  const d = await oeffnen();
  return new Promise((ok, nein) => { const t = d.transaction(stores, art); let e; t.oncomplete = () => ok(e instanceof IDBRequest ? e.result : undefined); t.onerror = t.onabort = () => nein(t.error || new Error('Speichern fehlgeschlagen.')); e = f(t); });
}
export const alleBriefe = () => mit(['briefe'], 'readonly', t => t.objectStore('briefe').getAll());
export const briefSpeichern = b => mit(['briefe'], 'readwrite', t => { t.objectStore('briefe').put(b); });
/** Speichert Brief und Seiten in einem Zug: entweder alles oder nichts. */
export const briefAnlegen = (b, bilder) => mit(['briefe', 'bilder'], 'readwrite', t => { t.objectStore('briefe').put(b); for (const [k, v] of Object.entries(bilder)) t.objectStore('bilder').put(v, `${b.id}:${k}`); });
export const bildHolen = (id, k) => mit(['bilder'], 'readonly', t => t.objectStore('bilder').get(`${id}:${k}`));
export const bilderVon = id => mit(['bilder'], 'readonly', t => t.objectStore('bilder').getAllKeys(IDBKeyRange.bound(id + ':', id + ':\uffff')));
export const bilderSpeichern = (id, bilder) => mit(['bilder'], 'readwrite', t => { for (const [k, v] of Object.entries(bilder)) t.objectStore('bilder').put(v, `${id}:${k}`); });
export const briefLoeschen = id => mit(['briefe', 'bilder'], 'readwrite', t => { t.objectStore('briefe').delete(id); t.objectStore('bilder').delete(IDBKeyRange.bound(id + ':', id + ':\uffff')); });
export const einstHolen = async (k, std) => (await mit(['einst'], 'readonly', t => t.objectStore('einst').get(k))) ?? std;
export const einstSetzen = (k, v) => mit(['einst'], 'readwrite', t => { t.objectStore('einst').put(v, k); });
