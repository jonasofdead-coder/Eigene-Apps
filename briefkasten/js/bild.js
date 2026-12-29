// Bildverarbeitung: Blatt im Foto finden, gerade ziehen, Schatten ausgleichen.
export const SEITE_MAX = 2200;

export function leinwand(b, h) { const c = document.createElement('canvas'); c.width = Math.round(b); c.height = Math.round(h); return c; }
const ctxVon = c => c.getContext('2d', { willReadFrequently: true });

export async function bildLaden(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const f = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = leinwand(img.naturalWidth * f, img.naturalHeight * f);
    ctxVon(c).drawImage(img, 0, 0, c.width, c.height);
    return c;
  } catch { throw new Error('Dieses Bild lässt sich nicht öffnen.'); }
  finally { URL.revokeObjectURL(url); }
}

function huelle(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const halb = q => { const h = []; for (const x of q) { while (h.length > 1 && kreuz(h[h.length - 2], h[h.length - 1], x) <= 0) h.pop(); h.push(x); } h.pop(); return h; };
  return halb(p).concat(halb([...p].reverse()));
}
const flaeche = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

function ordnen(p) {
  const s = [...p].sort((a, b) => a[1] - b[1]);
  const oben = s.slice(0, 2).sort((a, b) => a[0] - b[0]), unten = s.slice(2).sort((a, b) => a[0] - b[0]);
  return [oben[0], oben[1], unten[1], unten[0]];
}

// Größter/kleinster Wert im Umkreis r, erst waagrecht, dann senkrecht.
function umkreis(g, B, H, r, max) {
  const t = new Float32Array(g.length), z = new Float32Array(g.length), w = max ? Math.max : Math.min;
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) { let v = g[y * B + x]; for (let q = Math.max(0, x - r), e = Math.min(B - 1, x + r); q <= e; q++) v = w(v, g[y * B + q]); t[y * B + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) { let v = t[y * B + x]; for (let q = Math.max(0, y - r), e = Math.min(H - 1, y + r); q <= e; q++) v = w(v, t[q * B + x]); z[y * B + x] = v; }
  return z;
}
function viereckAus(punkte, B, H) {
  const l = new Int16Array(H).fill(32767), r = new Int16Array(H).fill(-1);
  for (const p of punkte) { const px = p % B, y = (p / B) | 0; if (px < l[y]) l[y] = px; if (px > r[y]) r[y] = px; }
  const rand = []; for (let y = 0; y < H; y++) if (r[y] >= 0) rand.push([l[y], y], [r[y], y]);
  let h = huelle(rand); const hf = flaeche(h);
  while (h.length > 26) { let m = 1e9, mi = 0; for (let i = 0; i < h.length; i++) { const a = flaeche([h[(i + h.length - 1) % h.length], h[i], h[(i + 1) % h.length]]); if (a < m) { m = a; mi = i; } } h.splice(mi, 1); }
  let vb = 0, v = null; const L = h.length;
  for (let a = 0; a < L - 3; a++) for (let b = a + 1; b < L - 2; b++) for (let e = b + 1; e < L - 1; e++) for (let q = e + 1; q < L; q++) { const F = flaeche([h[a], h[b], h[e], h[q]]); if (F > vb) { vb = F; v = [h[a], h[b], h[e], h[q]]; } }
  if (!v) return null;
  v = ordnen(v); const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), o = len(v[0], v[1]), u = len(v[3], v[2]), li = len(v[0], v[3]), re = len(v[1], v[2]);
  return { v, passt: vb / hf, voll: punkte.length / hf, anteil: vb / (B * H), gerade: Math.min(o, u) / Math.max(o, u), hoch: Math.min(li, re) / Math.max(li, re) };
}
function groesstes(frei, B, n) { // größte zusammenhängende Fläche
  const marke = new Uint8Array(n), stapel = new Int32Array(n); let gross = [];
  for (let i = 0; i < n; i++) {
    if (marke[i] || !frei[i]) continue;
    let sp = 0; const punkte = []; stapel[sp++] = i; marke[i] = 1;
    const dazu = p => { if (!marke[p] && frei[p]) { marke[p] = 1; stapel[sp++] = p; } };
    while (sp) { const p = stapel[--sp], px = p % B; punkte.push(p); if (px > 0) dazu(p - 1); if (px < B - 1) dazu(p + 1); if (p >= B) dazu(p - B); if (p < n - B) dazu(p + B); }
    if (punkte.length > gross.length) gross = punkte;
  }
  return gross;
}

/** Sucht die vier Ecken des Blatts. Liefert Ecken in 0..1 oder null, wenn kein Blatt klar zu sehen ist. */
export function eckenFinden(c, zeig) {
  const B = 260, H = Math.round(B * c.height / c.width), k = leinwand(B, H), x = ctxVon(k), n = B * H;
  x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, B, H);
  const d = x.getImageData(0, 0, B, H).data, roh = new Float32Array(n);
  // Papier ist hell und wenig farbig: Farbigkeit abziehen trennt es auch von hellen Holztischen und bunten Trennblättern.
  for (let i = 0; i < n; i++) { const r = d[i * 4], gr = d[i * 4 + 1], b = d[i * 4 + 2]; roh[i] = Math.max(1, .3 * r + .59 * gr + .11 * b - 1.1 * Math.max(0, Math.max(r, gr, b) - Math.min(r, gr, b) - 8)); }
  // Schrift verschwindet (hell gewinnt im kleinen Umkreis), übrig bleibt das nackte Papier mit seinem Schattenverlauf.
  const zu = umkreis(umkreis(roh, B, H, 3, true), B, H, 3, false), g = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let q = 0; q < B; q++) { let s = 0, m = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const yy = y + j, xx = q + i; if (yy >= 0 && yy < H && xx >= 0 && xx < B) { s += zu[yy * B + xx]; m++; } } g[y * B + q] = s / m; }
  // Schatten ändern die Helligkeit langsam, eine Papierkante springt. Gemessen wird der Sprung im Verhältnis zur Helligkeit.
  const kante = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let q = 0; q < B; q++) { const i = y * B + q, a = g[i - (q > 1 ? 2 : q)], b = g[i + (q < B - 2 ? 2 : B - 1 - q)], o = g[i - B * (y > 1 ? 2 : y)], u = g[i + B * (y < H - 2 ? 2 : H - 1 - y)]; kante[i] = Math.hypot(a - b, o - u) / (Math.max(a, b, o, u) + 12); }
  const mitte = []; for (let y = H * .3 | 0; y < H * .7; y++) for (let q = B * .3 | 0; q < B * .7; q++) mitte.push(g[y * B + q]); mitte.sort((a, b) => a - b); const hell = mitte[mitte.length * .6 | 0];
  let sieger = null;
  for (const t of [.1, .14, .19, .25, .32]) for (const dunkel of [.2, .32, .45]) {
    const frei = new Uint8Array(n); for (let i = 0; i < n; i++) frei[i] = kante[i] < t && g[i] > hell * dunkel ? 1 : 0;
    const f = groesstes(frei, B, n); if (f.length < n * .15) continue;
    const e = viereckAus(f, B, H); if (!e || e.passt < .92 || e.voll < .6 || e.anteil < .18 || e.gerade < .6 || e.hoch < .6) continue;
    // Ein von oben fotografiertes Blatt ist fast ein Rechteck. Schräge Seiten heißen meist: ein Schatten hat eine Ecke verschluckt.
    const wert = e.passt * 1.5 + e.voll * .4 + e.gerade * 1.2 + e.hoch * .8 + Math.min(.8, e.anteil) * .6 - (e.anteil > .985 ? .5 : 0);
    if (!sieger || wert > sieger.wert) sieger = { ...e, wert, t, dunkel, f };
  }
  if (zeig) zeig({ sieger, B, H, g, kante });
  if (!sieger || sieger.anteil > .985) return null;
  // Die Kante selbst zählt nicht zur Fläche, das Blatt reicht rundum etwa zwei Punkte weiter.
  const e = sieger.v, mx = e.reduce((s, p) => s + p[0], 0) / 4, my = e.reduce((s, p) => s + p[1], 0) / 4, um = 1.6;
  return e.map(p => [Math.min(1, Math.max(0, (p[0] + Math.sign(p[0] - mx) * um + .5) / B)), Math.min(1, Math.max(0, (p[1] + Math.sign(p[1] - my) * um + .5) / H))]);
}

function homographie(z, q) { // bildet Ziel- auf Quellpunkte ab
  const A = [];
  for (let i = 0; i < 4; i++) { const [x, y] = z[i], [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); }
  for (let i = 0; i < 8; i++) {
    let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]];
    for (let r = 0; r < 8; r++) { if (r === i) continue; const f = A[r][i] / A[i][i]; for (let k = i; k < 9; k++) A[r][k] -= f * A[i][k]; }
  }
  return A.map((r, i) => r[8] / r[i]);
}

/** Zieht das Blatt gerade. Ohne Ecken wird nur verkleinert. */
export function geradeZiehen(c, ecken) {
  if (!ecken) { const f = Math.min(1, SEITE_MAX / Math.max(c.width, c.height)), z = leinwand(c.width * f, c.height * f), x = ctxVon(z); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, z.width, z.height); return z; }
  const q = ecken.map(p => [p[0] * c.width, p[1] * c.height]), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let b = Math.max(len(q[0], q[1]), len(q[3], q[2])), h = Math.max(len(q[0], q[3]), len(q[1], q[2]));
  const v = h / b; if (v > 1.28 && v < 1.56) h = b * 1.4142; else if (v > .64 && v < .78) b = h * 1.4142;
  const f = Math.min(1.3, SEITE_MAX / Math.max(b, h)); b = Math.round(b * f); h = Math.round(h * f);
  const m = homographie([[0, 0], [b, 0], [b, h], [0, h]], q);
  const S = ctxVon(c).getImageData(0, 0, c.width, c.height), s = S.data, W = c.width, HH = c.height, z = leinwand(b, h), zx = ctxVon(z), D = zx.createImageData(b, h), d = D.data;
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < b; x++, o += 4) {
    const n = 1 / (m[6] * x + m[7] * y + 1); let u = (m[0] * x + m[1] * y + m[2]) * n, w = (m[3] * x + m[4] * y + m[5]) * n;
    u = u < 0 ? 0 : u > W - 1.01 ? W - 1.01 : u; w = w < 0 ? 0 : w > HH - 1.01 ? HH - 1.01 : w;
    const iu = u | 0, iw = w | 0, fu = u - iu, fw = w - iw, i = (iw * W + iu) * 4, a = (1 - fu) * (1 - fw), e = fu * (1 - fw), g = (1 - fu) * fw, k = fu * fw, j = i + W * 4;
    d[o] = s[i] * a + s[i + 4] * e + s[j] * g + s[j + 4] * k; d[o + 1] = s[i + 1] * a + s[i + 5] * e + s[j + 1] * g + s[j + 5] * k; d[o + 2] = s[i + 2] * a + s[i + 6] * e + s[j + 2] * g + s[j + 6] * k; d[o + 3] = 255;
  }
  zx.putImageData(D, 0, 0); return z;
}

/** Gleicht Schatten aus: Das Papier wird überall weiß, Schrift und Farben bleiben. */
export function aufhellen(c) {
  const x = ctxVon(c), B = c.width, H = c.height, I = x.getImageData(0, 0, B, H), d = I.data, K = 48, gb = Math.ceil(B / K) + 1, gh = Math.ceil(H / K) + 1;
  let bg = new Float32Array(gb * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gb; gx++) {
    const hist = new Uint16Array(64); let n = 0;
    for (let y = Math.max(0, (gy - 1) * K); y < Math.min(H, (gy + 1) * K); y += 4) for (let q = Math.max(0, (gx - 1) * K); q < Math.min(B, (gx + 1) * K); q += 4) { const i = (y * B + q) * 4; hist[(d[i] * 77 + d[i + 1] * 151 + d[i + 2] * 28) >> 10]++; n++; }
    let s = 0, t = 63; for (; t > 0; t--) { s += hist[t]; if (s > n * .18) break; } bg[gy * gb + gx] = t * 4 + 2;
  }
  const sortiert = [...bg].sort((a, b) => a - b), boden = Math.max(40, sortiert[sortiert.length >> 1] * .5);
  bg = bg.map(v => Math.max(v, boden));
  for (let y = 0, i = 0; y < H; y++) { const fy = y / K, iy = fy | 0, ry = fy - iy;
    for (let q = 0; q < B; q++, i += 4) { const fx = q / K, ix = fx | 0, rx = fx - ix, p = iy * gb + ix;
      const h = (bg[p] * (1 - rx) + bg[p + 1] * rx) * (1 - ry) + (bg[p + gb] * (1 - rx) + bg[p + gb + 1] * rx) * ry, f = 262 / h;
      for (let k = 0; k < 3; k++) { const v = d[i + k] * f; d[i + k] = v > 255 ? 255 : v < 90 ? v * .82 : v; } } }
  x.putImageData(I, 0, 0); return c;
}

export function drehen(c, grad) {
  const quer = grad % 180 !== 0, z = leinwand(quer ? c.height : c.width, quer ? c.width : c.height), x = ctxVon(z);
  x.translate(z.width / 2, z.height / 2); x.rotate(grad * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return z;
}
export const alsBlob = (c, q = .82) => new Promise((ok, nein) => c.toBlob(b => b ? ok(b) : nein(new Error('Bild konnte nicht gespeichert werden.')), 'image/jpeg', q));
export function verkleinern(c, breite) { const z = leinwand(breite, c.height * breite / c.width), x = ctxVon(z); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, z.width, z.height); return z; }

/** Papier aus dem Ordner ist gewölbt, die Zeilen laufen dann in Bögen. Misst an vielen Stellen, wie schräg die Zeilen liegen, und zieht sie gerade. */
export function zeilenGerade(c) {
  const W = 900, H = Math.round(W * c.height / c.width), k = verkleinern(c, W), d = ctxVon(k).getImageData(0, 0, W, H).data, dunkel = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) dunkel[i] = d[i * 4] * 77 + d[i * 4 + 1] * 151 + d[i * 4 + 2] * 28 < 150 * 256 ? 1 : 0;
  const nx = 8, ny = 13, bw = W / 4.2, bh = H / 8, mess = [], S = 24, schritt = .004, hist = new Float32Array(Math.ceil(bh + bw * .22) + 4);
  for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
    const x0 = Math.round((W - bw) * gx / (nx - 1)), y0 = Math.round((H - bh) * gy / (ny - 1)), px = [], py = [];
    for (let y = y0; y < y0 + bh && y < H; y++) for (let x = x0; x < x0 + bw && x < W; x++) if (dunkel[y * W + x]) { px.push(x - x0 - bw / 2); py.push(y - y0); }
    if (px.length < 250 || px.length > bw * bh * .35) continue;
    let best = -1, bs = 0; const werte = [];
    for (let s = -S; s <= S; s++) { hist.fill(0); const m = s * schritt; for (let i = 0; i < px.length; i++) hist[(py[i] - m * px[i] + bw * .11 + 1) | 0]++;
      let e = 0; for (let i = 1; i < hist.length; i++) { const q = hist[i] - hist[i - 1]; e += q * q; } werte.push(e); if (e > best) { best = e; bs = m; } }
    werte.sort((a, b) => a - b); const klar = best / (werte[werte.length >> 1] + 1) - 1; if (klar > .35 && Math.abs(bs) < S * schritt * .97) mess.push({ x: (x0 + bw / 2) / W * 2 - 1, y: (y0 + bh / 2) / H * 2 - 1, s: bs, g: Math.min(3, klar) });
  }
  if (mess.length < 8) return c;
  // Glatte Fläche durch die Messwerte legen, Ausreißer verlieren bei jeder Runde an Gewicht.
  const f = (x, y) => [1, x, y, x * x, x * y, y * y, x * x * y, x * y * y, y * y * y], n = 9; let a = new Array(n).fill(0);
  const wo = (x, y) => f(x, y).reduce((s, v, i) => s + v * a[i], 0);
  for (let r = 0; r < 6; r++) { const M = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i === j ? (i < 3 ? .02 : .5) : 0));
    for (const m of mess) { const v = f(m.x, m.y), ab = r ? m.s - wo(m.x, m.y) : 0, g = m.g / (1 + (ab / .008) ** 2); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i][j] += g * v[i] * v[j]; M[i][n] += g * v[i] * m.s; } }
    for (let i = 0; i < n; i++) { let p = i; for (let q = i + 1; q < n; q++) if (Math.abs(M[q][i]) > Math.abs(M[p][i])) p = q; [M[i], M[p]] = [M[p], M[i]]; for (let q = 0; q < n; q++) { if (q === i) continue; const t = M[q][i] / M[i][i]; for (let j = i; j <= n; j++) M[q][j] -= t * M[i][j]; } }
    a = M.map((z, i) => z[n] / z[i]); }
  // Verschiebung = aufsummierte Schräge von der Blattmitte aus.
  const v = (x, y) => (a[0] + a[2] * y + a[5] * y * y + a[8] * y * y * y) * x + (a[1] + a[4] * y + a[7] * y * y) * x * x / 2 + (a[3] + a[6] * y) * x * x * x / 3, B = c.width, HH = c.height;
  let max = 0; for (let y = -1; y <= 1; y += .25) for (const x of [-1, -.5, .5, 1]) max = Math.max(max, Math.abs(v(x, y))); if (max * B / 2 < 4 || max > .12) return c;
  const q = ctxVon(c).getImageData(0, 0, B, HH), s = q.data, z = leinwand(B, HH), zx = ctxVon(z), D = zx.createImageData(B, HH), t = D.data, sp = 8;
  for (let x = 0; x < B; x++) { const xn = x / B * 2 - 1; let v0 = 0, v1 = 0;
    for (let y = 0; y < HH; y++) { const r = y % sp; if (!r) { v0 = v(xn, y / HH * 2 - 1) * B / 2; v1 = v(xn, (y + sp) / HH * 2 - 1) * B / 2; }
      let u = y + v0 + (v1 - v0) * r / sp; u = u < 0 ? 0 : u > HH - 1.01 ? HH - 1.01 : u; const iu = u | 0, w = u - iu, i = (iu * B + x) * 4, j = i + B * 4, o = (y * B + x) * 4;
      t[o] = s[i] * (1 - w) + s[j] * w; t[o + 1] = s[i + 1] * (1 - w) + s[j + 1] * w; t[o + 2] = s[i + 2] * (1 - w) + s[j + 2] * w; t[o + 3] = 255; } }
  zx.putImageData(D, 0, 0); return z;
}

/** Findet Stellen, an denen noch Schrift steht, die in keinem der Wörter vorkommt. Liefert Kästen in Bildpunkten. */
export function resteFinden(c, woerter, hoechstens = 14) {
  const W = 1000, f = c.width / W, H = Math.round(c.height / f), d = ctxVon(verkleinern(c, W)).getImageData(0, 0, W, H).data, n = W * H, m = new Uint8Array(n);
  for (let i = 0; i < n; i++) m[i] = d[i * 4] * 77 + d[i * 4 + 1] * 151 + d[i * 4 + 2] * 28 < 140 * 256 ? 1 : 0;
  // Linien, Falze und Rahmen sind keine Schrift.
  for (let y = 0; y < H; y++) for (let x = 0, a = 0; x <= W; x++) if (x === W || !m[y * W + x]) { if (x - a > 45) m.fill(0, y * W + a, y * W + x); a = x + 1; }
  for (let x = 0; x < W; x++) for (let y = 0, a = 0; y <= H; y++) if (y === H || !m[y * W + x]) { if (y - a > 45) for (let q = a; q < y; q++) m[q * W + x] = 0; a = y + 1; }
  for (const w of woerter) { const y1 = Math.min(H, w.y1 / f + 3), x0 = Math.max(0, w.x0 / f - 4 | 0), x1 = Math.min(W, w.x1 / f + 4 | 0); for (let y = Math.max(0, w.y0 / f - 3 | 0); y < y1; y++) m.fill(0, y * W + x0, y * W + x1); }
  const breit = new Uint8Array(n), marke = new Uint8Array(n), stapel = new Int32Array(n), erg = [];
  for (let y = 0; y < H; y++) for (let x = 0, zu = 0; x < W; x++) { if (m[y * W + x]) { for (let q = Math.max(0, x - 5); q <= x; q++) breit[y * W + q] = 1; zu = 6; } else if (zu-- > 0) breit[y * W + x] = 1; }
  for (let i = 0; i < n; i++) { if (!breit[i] || marke[i]) continue; let sp = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, tinte = 0; stapel[sp++] = i; marke[i] = 1;
    while (sp) { const p = stapel[--sp], x = p % W, y = (p / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; tinte += m[p];
      for (const q of [x && p - 1, x < W - 1 && p + 1, p - W, p + W]) if (q > 0 && q < n && breit[q] && !marke[q]) { marke[q] = 1; stapel[sp++] = q; } }
    const b = x1 - x0 + 1, h = y1 - y0 + 1; if (h < 8 || h > 42 || b < h * 1.9 || b > 700 || tinte < 45) continue; const voll = tinte / (b * h); if (voll < .09 || voll > .6) continue;
    erg.push({ x0: Math.max(0, (x0 - 6) * f), y0: Math.max(0, (y0 - 6) * f), x1: Math.min(c.width, (x1 + 7) * f), y1: Math.min(c.height, (y1 + 7) * f) }); }
  return erg.sort((a, b) => a.y0 - b.y0).slice(0, hoechstens);
}
