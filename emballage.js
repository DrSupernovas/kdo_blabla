// Le papier d'un paquet : cinq faces collées, et des bandes qu'on arrache là où on veut, dans le sens du doigt.
import * as T from './lib/three.module.js';
import { Tissu } from './tissu.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), borne = (t) => Math.min(1, Math.max(0, t)), doux = (t) => t * t * (3 - 2 * t), entre = (a, b) => a + (b - a) * Math.random();
const PX = 512, G = 64, PLI = .035, TUILE = 1.35;
const toile = (l, h) => { const c = document.createElement('canvas'); c.width = l; c.height = h; return c.getContext('2d', { willReadFrequently: l === G }); };
const suite = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
function ligne(ampleur, rude = .5) { // le bord d'un papier déchiré : une ligne qui ondule, avec des détails de plus en plus petits
  const p = new Float32Array(257); p[0] = entre(-.4, .4) * ampleur; p[256] = entre(-.4, .4) * ampleur;
  for (let pas = 256, a = ampleur; pas > 1; pas /= 2, a *= rude) for (let i = pas / 2; i < 256; i += pas) p[i] = (p[i - pas / 2] + p[i + pas / 2]) / 2 + entre(-1, 1) * a;
  return p;
}
const franges = (mini, maxi) => { const a = ligne(1, .62), b = ligne(1, .8); return a.map((v, i) => mini + (maxi - mini) * Math.min(1, Math.abs(v) * .8 + Math.abs(b[i]) * .25)); }; // le blanc du papier, plus ou moins large

export class Emballage {
  constructor({ S, HT, largeur, papier, cotes, blanc, tourne }) {
    Object.assign(this, { S, HT, largeur, papier, cotes, blanc, tourne }); this.bandes = []; this.rang = 0; this.petite = toile(G, G); this.plein = new T.Box3(V(-S / 2, 0, -S / 2), V(S / 2, HT, S / 2));
    const masque = () => { const x = toile(PX, PX); x.fillStyle = '#fff'; x.fillRect(0, 0, PX, PX); return { x, t: this.texture(x) }; };
    this.faces = [0, 1, 2, 3, 4].map((k) => { // devant, droite, derrière, gauche, dessus
      const c = Math.round(Math.cos(k * Math.PI / 2)), s = Math.round(Math.sin(k * Math.PI / 2)), N = k < 4 ? V(s, 0, c) : V(0, 1, 0), U = k < 4 ? V(c, 0, -s) : V(1, 0, 0), W = k < 4 ? V(0, 1, 0) : V(0, 0, -1);
      return { k, N, U, W, O: k < 4 ? N.clone().multiplyScalar(S / 2).addScaledVector(U, -S / 2) : V(-S / 2, HT, S / 2), lv: k < 4 ? HT : S, rouge: masque(), blanc: masque(), grille: new Uint8Array(G * G).fill(1), qui: new Array(G * G).fill(null), aire: G * G };
    });
    this.coque = new T.Group(); tourne.add(this.coque);
    for (const f of this.faces) {
      const us = [0, PLI, S / 2, S - PLI, S], vs = [0, PLI, f.lv / 2, f.lv - PLI, f.lv], g = new T.BufferGeometry(), p = [], n = [], u1 = [], u2 = [], ix = [], r = V();
      vs.forEach((v, j) => us.forEach((u, i) => { p.push(...this.point(f.k, u, v, r).toArray()); n.push(...this.normale(f.k, u, v, r).toArray()); u1.push(...this.dessin(f.k, u, v)); u2.push(u / S, v / f.lv); if (i < 4 && j < 4) { const b = j * 5 + i; ix.push(b, b + 1, b + 5, b + 1, b + 6, b + 5); } }));
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u1, 2)); g.setAttribute('uv1', new T.Float32BufferAttribute(u2, 2)); g.setIndex(ix);
      for (const m of [this.matiere(blanc, f.blanc.t), this.matiere(this.papierDe(f.k), f.rouge.t)]) { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; this.coque.add(o); }
    }
  }
  texture(x) { const t = new T.CanvasTexture(x.canvas); t.channel = 1; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; }
  matiere(m, masque) { const c = m.clone(); c.alphaMap = masque; c.alphaTest = .5; return c; }
  papierDe(k) { return k === 1 || k === 3 ? this.cotes : this.papier; }
  point(k, u, v, r) { const f = this.faces[k]; return r.copy(f.O).addScaledVector(f.U, u).addScaledVector(f.W, v); }
  normale(k, u, v, r) { // les arêtes sont un peu rondes : la lumière y glisse
    const { S, HT, faces: F } = this, plus = (d, n) => { if (d < PLI) r.addScaledVector(F[n].N, 1 - Math.max(0, d) / PLI); }; r.copy(F[k].N);
    if (k < 4) { plus(u, (k + 3) % 4); plus(S - u, (k + 1) % 4); plus(HT - v, 4); } else { plus(v, 0); plus(S - v, 2); plus(u, 3); plus(S - u, 1); } return r.normalize();
  }
  dessin(k, u, v) { return k === 4 ? [u / TUILE, (this.HT + v) / TUILE] : k % 2 ? [u / this.S, v / this.HT] : [(k * this.S + u) / TUILE, v / TUILE]; } // où prendre le motif

  /* une « carte » : deux faces dépliées à plat. p : en travers, m : dans le sens de la bande */
  montant(k) { // un côté, puis le dessus
    const { S, HT } = this; return { LE: S, M1: HT, M2: S, f: [k, 4], N: [this.faces[k].N, this.faces[4].N], mir: 1,
      uv: (p, m, s) => { if (!s) return [p, m]; const d = m - HT; return [[p, d], [S - d, p], [S - p, S - d], [d, S - p]][k]; },
      de: (f, u, v) => f === k ? [u, v] : [[u, HT + v], [v, HT + S - u], [S - u, HT + S - v], [S - v, HT + u]][k] };
  }
  tour(k, deux) { // un côté, puis son voisin de droite
    const { S, HT } = this, n = (k + 1) % 4; return { LE: HT, M1: S, M2: deux ? S : 0, f: [k, n], N: [this.faces[k].N, this.faces[deux ? n : k].N], mir: -1, uv: (p, m, s) => [s ? m - S : m, p], de: (f, u, v) => [v, f === k ? u : S + u] };
  }
  sur(c, p, m, r) { const s = m > c.M1 && c.M2 ? 1 : 0, [u, v] = c.uv(p, m, s); return this.point(c.f[s], u, v, r); }
  reste(c, p, m) { if (p < 0 || p >= c.LE || m < 0 || m >= c.M1 + c.M2) return 0; const s = m >= c.M1 ? 1 : 0, [u, v] = c.uv(p, m, s), f = this.faces[c.f[s]]; return f.grille[Math.min(G - 1, Math.floor(v / f.lv * G)) * G + Math.min(G - 1, Math.floor(u / this.S * G))]; }

  toucher(ray) { // rayon dans le repère du paquet : quelle face, et y a-t-il encore du papier à cet endroit ?
    const b = V(); if (!ray.intersectBox(this.plein, b)) return null; const colle = (x) => Math.abs(x) < .002, { S, HT } = this, k = colle(b.y - HT) ? 4 : colle(b.z - S / 2) ? 0 : colle(b.x - S / 2) ? 1 : colle(b.z + S / 2) ? 2 : 3, f = this.faces[k]; const loin = b.distanceTo(ray.origin); b.sub(f.O); const u = b.dot(f.U), v = b.dot(f.W);
    const i = Math.floor(u / S * G), j = Math.floor(v / f.lv * G); let papier = false, q = null, u2 = u, v2 = v; for (const [a, c] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + c; if (x < 0 || y < 0 || x >= G || y >= G) continue; const n = y * G + x; if (f.grille[n]) papier = true; else if (f.qui[n]?.etat === 1 && !f.qui[n].auto) q ??= f.qui[n]; }
    if (!papier && !q) { let mieux = 7; for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) { const x = i + a, y = j + b, d = Math.hypot(a, b); if (d < mieux && x >= 0 && y >= 0 && x < G && y < G && f.grille[y * G + x]) { mieux = d; papier = true; q = null; u2 = (x + .5) / G * S; v2 = (y + .5) / G * f.lv; } } }
    return { k, u: u2, v: v2, papier, q, loin };
  }
  versPlan(ray, k) { const f = this.faces[k], p = ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(f.N, f.O), V()); if (!p) return null; p.sub(f.O); return [p.dot(f.U), p.dot(f.W)]; }

  /* arracher une bande : elle passe par le doigt, dans le sens du geste, sur les faces qu'on voit */
  arracher({ k, u, v }, du, dv, vues) {
    let c, dp, dm; const F = this.faces;
    if (k < 4 && Math.abs(dv) >= .8 * Math.abs(du)) { c = this.montant(k); dp = du; dm = dv; }
    else if (k < 4) { const d = (k + 1) % 4, g = (k + 3) % 4; c = vues(d) ? this.tour(k, true) : vues(g) ? this.tour(g, true) : this.tour(k, false); dp = dv; dm = du; }
    else { const d = V().addScaledVector(F[4].U, du).addScaledVector(F[4].W, dv), k2 = [0, 1, 2, 3].filter(vues).sort((a, b) => Math.abs(d.dot(F[b].N)) - Math.abs(d.dot(F[a].N)))[0] ?? 0; c = this.montant(k2); dm = -d.dot(F[k2].N); dp = d.dot(F[k2].U); }
    const [p0, mt] = c.de(k, u, v), sens = dm < 0 ? -1 : 1, pente = Math.max(-1.1, Math.min(1.1, dp / (dm || 1e-3))) * (Math.abs(dp) < Math.abs(dm) * .16 ? 0 : 1), milieu = (m) => p0 + pente * (m - mt), w = Math.min(c.LE, this.largeur * entre(.92, 1.08));
    let oa = -w / 2, ob = w / 2; if (p0 + oa < .4) { oa = -p0; ob = Math.max(oa + w, w * .35); } if (p0 + ob > c.LE - .4) { ob = c.LE - p0; oa = Math.min(oa, ob - w); }
    const part = (m) => { let n = 0; for (let i = 0; i <= 8; i++) n += this.reste(c, milieu(m) + oa + (ob - oa) * (i + .5) / 9, m); return n / 9; }, bout = c.M1 + c.M2;
    let mA = mt, mB = mt; while (mA > 0 && part(mA - .04) >= .16) mA -= .04; while (mB < bout && part(mB + .04) >= .16) mB += .04; mA = mA < .09 ? 0 : mA - .05; mB = mB > bout - .09 ? bout : mB + .05; if (mB - mA < .12) { mA = Math.max(0, mt - .1); mB = Math.min(bout, mt + .1); }
    const plein = (o) => { let n = 0; for (let i = 0; i < 24; i++) { const m = mA + (mB - mA) * (i + .5) / 24; n += this.reste(c, milieu(m) + o, m); } return n / 24; };
    for (const cote of [-1, 1]) { // pas de petite lamelle oubliée à côté ; pas de vide non plus
      const o0 = cote < 0 ? oa : ob; let fin = null; for (let d = .02; d <= .66; d += .04) if (plein(o0 + cote * d) < .06) { fin = d; break; }
      let o = o0; if (fin !== null) { o = o0 + cote * (fin + .1); let x = 0; while (x < (ob - oa) * .4 && plein(o0 - cote * x) < .04 && fin < .03) x += .04; if (x) o = o0 - cote * (x - .04); } if (cote < 0) oa = o; else ob = o;
    }
    if (p0 + oa < .1) oa = Math.min(oa, -p0 - .12); if (p0 + ob > c.LE - .1) ob = Math.max(ob, c.LE - p0 + .12);
    const la = ligne(.055), lb = ligne(.055), fa = franges(.004, .032), fb = franges(.004, .032), M = 128, mk = (i) => mA + (mB - mA) * i / M;
    const tracer = (x, marge, fr) => { x.beginPath(); x.moveTo(milieu(mA) + oa + la[0] - marge, mA - .03); for (let i = 0; i <= M; i++) x.lineTo(milieu(mk(i)) + oa + la[i * 2] - marge - fr * fa[i * 2], mk(i)); x.lineTo(milieu(mB) + oa + la[256] - marge, mB + .03); x.lineTo(milieu(mB) + ob + lb[256] + marge, mB + .03); for (let i = M; i >= 0; i--) x.lineTo(milieu(mk(i)) + ob + lb[i * 2] + marge + fr * fb[i * 2], mk(i)); x.lineTo(milieu(mA) + ob + lb[0] + marge, mA - .03); x.closePath(); };
    const nx = Math.max(4, Math.min(9, Math.round((ob - oa + .2) / .17) + 1)), q = this.decouper(c, { mA, mB, tracer, pmin: Math.max(0, Math.min(milieu(mA), milieu(mB)) + oa - .1), pmax: Math.min(c.LE, Math.max(milieu(mA), milieu(mB)) + ob + .1), rangee: (m) => suite(milieu(m) + oa - .1, milieu(m) + ob + .1, nx), nx });
    const n = Math.hypot(pente, 1), d = [pente / n * sens, sens / n]; q.d = d; q.l0 = -milieu(mt) * d[1] + mt * d[0]; return q;
  }
  decouper(c, { mA, mB, pmin, pmax, tracer, rangee, nx }) {
    const { S } = this, F = this.faces, parts = [0, 1].filter((s) => s ? c.M2 && mB > c.M1 + .004 : mA < c.M1 - .004), k = Math.min(230, 1000 / (mB - mA)), L = Math.max(16, Math.ceil((pmax - pmin) * k)), H = Math.max(16, Math.ceil((mB - mA) * k));
    const reperes = (s) => { const o = s ? c.M1 : 0, lv = F[c.f[s]].lv, px = (p, m) => { const [u, v] = c.uv(p, m, s); return [u / S * PX, (1 - v / lv) * PX]; }, f = [px(0, o), px(1, o), px(0, o + 1)], g = [[0, o], [1, o], [0, o + 1]].map(([p, m]) => [(p - pmin) / (pmax - pmin) * L, (1 - (m - mA) / (mB - mA)) * H]); return { o, f, g }; };
    const copie = (nom, marge, fr) => { const x = toile(L, H); x.fillStyle = '#000'; x.fillRect(0, 0, L, H); x.save(); const a = L / (pmax - pmin), b = -H / (mB - mA); x.setTransform(a, 0, 0, b, -pmin * a, H - mA * b); tracer(x, marge, fr); x.clip();
      for (const s of parts) { const { f, g } = reperes(s), a1 = f[1][0] - f[0][0], b1 = f[1][1] - f[0][1], a2 = f[2][0] - f[0][0], b2 = f[2][1] - f[0][1], D = a1 * b2 - a2 * b1, r = [0, 1].map((i) => { const h1 = g[1][i] - g[0][i], h2 = g[2][i] - g[0][i]; return [(h1 * b2 - h2 * b1) / D, (h2 * a1 - h1 * a2) / D]; }); x.setTransform(r[0][0], r[1][0], r[0][1], r[1][1], g[0][0] - r[0][0] * f[0][0] - r[0][1] * f[0][1], g[0][1] - r[1][0] * f[0][0] - r[1][1] * f[0][1]); x.drawImage(F[c.f[s]][nom].x.canvas, 0, 0); }
      x.restore(); return this.texture(x); };
    const rouge = copie('rouge', .007, 0), blanc = copie('blanc', 0, 1);
    for (const s of parts) for (const [nom, marge, fr] of [['rouge', -.003, 0], ['blanc', 0, -1]]) { const { o, f } = reperes(s), { x, t } = F[c.f[s]][nom], a = f[1][0] - f[0][0], b = f[1][1] - f[0][1], d = f[2][0] - f[0][0], e = f[2][1] - f[0][1]; x.save(); x.setTransform(a, b, d, e, f[0][0] - d * o, f[0][1] - e * o); tracer(x, marge, fr); x.fillStyle = '#000'; x.fill(); x.restore(); t.needsUpdate = true; }

    const rangs = []; for (const s of parts) { const lo = s ? Math.max(mA, c.M1) : mA, hi = s ? mB : Math.min(mB, c.M1), l = suite(lo, hi, Math.max(2, Math.round((hi - lo) / .17) + 1)); if (!s && hi === c.M1 && hi - PLI > l[l.length - 2] + .02) l.splice(-1, 0, hi - PLI); if (s && lo === c.M1 && lo + PLI < l[1] - .02) l.splice(1, 0, lo + PLI); l.forEach((m) => rangs.push({ m, s })); }
    const ny = rangs.length, n = nx * ny, P = new Float32Array(n), M = new Float32Array(n), r = V(), N0 = new Float32Array(n * 3), u1 = [], u2 = [];
    rangs.forEach(({ m, s }, j) => { const l = rangee(m); if (c.mir < 0) l.reverse(); l.forEach((p, i) => { const a = j * nx + i; P[a] = Math.max(pmin, Math.min(pmax, p)); M[a] = m; const [u, v] = c.uv(P[a], m, s); this.normale(c.f[s], u, v, r).toArray(N0, a * 3); u1.push(...this.dessin(c.f[s], u, v)); u2.push((P[a] - pmin) / (pmax - pmin), (m - mA) / (mB - mA)); }); });
    const t = new Tissu(nx, ny, (i, j) => { const a = j * nx + i; return this.point(c.f[rangs[j].s], ...c.uv(P[a], M[a], rangs[j].s), r).toArray(); }, null, null, .85, (i, j) => [P[j * nx + i], M[j * nx + i]]);
    t.uv('uv', (i, j) => u1.slice((j * nx + i) * 2, (j * nx + i) * 2 + 2)); t.uv('uv1', (i, j) => u2.slice((j * nx + i) * 2, (j * nx + i) * 2 + 2));
    const coupe = rangs.filter((x) => !x.s).length, quads = (nx - 1) * 6, mats = parts.map((s) => this.matiere(this.papierDe(c.f[s]), rouge)); if (parts.length > 1) { t.g.addGroup(0, coupe * quads, 0); t.g.addGroup(coupe * quads, (ny - 1 - coupe) * quads, 1); }
    const g = new T.Group(); for (const m of [this.matiere(this.blanc, blanc), mats.length > 1 ? mats : mats[0]]) { const o = new T.Mesh(t.g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); } this.tourne.add(g);
    const q = { s: t, g, c, P, M, N0, etat: 1, k: 0, t: 0, rang: this.rang++, sur: (p, m, x) => this.sur(c, p, m, x), mir: c.mir, N: c.N, M1: c.M1 }; this.bandes.push(q); this.dessiner(q);
    for (const s of parts) this.compter(F[c.f[s]], q); for (const s of parts) this.nettoyer(F[c.f[s]]); return q;
  }
  nettoyer(f) { // plus aucun filet blanc loin du papier qui reste
    const g = f.grille, loin = (i, j) => { for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < G && y < G && g[y * G + x]) return false; } return true; }, c = PX / G;
    for (const { x } of [f.rouge, f.blanc]) x.fillStyle = '#000';
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { if (!loin(i, j)) continue; let n = 1; while (i + n < G && loin(i + n, j)) n++; for (const { x } of [f.rouge, f.blanc]) x.fillRect(i * c, (G - 1 - j) * c, n * c, c); i += n; }
    f.rouge.t.needsUpdate = f.blanc.t.needsUpdate = true;
  }
  compter(f, q) { // où reste-t-il du papier ?
    const x = this.petite; x.drawImage(f.rouge.x.canvas, 0, 0, G, G); const d = x.getImageData(0, 0, G, G).data; f.aire = 0;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const n = j * G + i, y = d[((G - 1 - j) * G + i) * 4] > 127 ? 1 : 0; if (f.grille[n] && !y) f.qui[n] = q; f.grille[n] = y; f.aire += y; }
  }
  dessiner(q) { // le papier encore collé garde exactement la même lumière qu'avant
    q.s.dessiner(); if (q.etat === 2) return; const n = q.s.g.attributes.normal; for (let k = 0; k < q.s.n; k++) if (q.s.fixe[k] && !q.pris?.[k]) { n.array[k * 3] = q.N0[k * 3]; n.array[k * 3 + 1] = q.N0[k * 3 + 1]; n.array[k * 3 + 2] = q.N0[k * 3 + 2]; } n.needsUpdate = true;
  }
  dehors(q, m, r) { const k = doux(borne((m - q.M1 + .22) / .44)); return r.copy(q.N[0]).multiplyScalar(1 - k).addScaledVector(q.N[1], k).normalize(); }
  voisin(k, i, j) { // la case d'à côté, même de l'autre côté d'une arête
    const Z = G - 1; if (i >= 0 && j >= 0 && i < G && j < G) return [k, i, j];
    if (k === 4) return j < 0 ? [0, i, Z] : j >= G ? [2, Z - i, Z] : i < 0 ? [3, Z - j, Z] : [1, j, Z];
    if (j < 0) return null; if (j >= G) return [4, ...[[i, 0], [Z, i], [Z - i, Z], [0, Z - i]][k]]; return i < 0 ? [(k + 3) % 4, Z, j] : [(k + 1) % 4, 0, j];
  }
  miettes(seuil, coin) { // les petits bouts : tout seuls (seuil), ou qui ne tiennent plus que par une arête (coin)
    const F = this.faces, S = this.S, sortie = [], pris = new Set();
    for (const [limite, passe] of [[seuil, true], [coin, false]]) { const vu = F.map(() => new Uint8Array(G * G)); F.forEach((f0) => { for (let n = 0; n < G * G; n++) { if (!f0.grille[n] || vu[f0.k][n]) continue; const pile = [[f0.k, n % G, Math.floor(n / G)]], tas = []; vu[f0.k][n] = 1; let aire = 0;
      while (pile.length) { const [k, i, j] = pile.pop(); tas.push([k, i, j]); aire += S * F[k].lv / (G * G); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = this.voisin(k, i + a, j + b); if (!v || (!passe && v[0] !== k)) continue; const m = v[2] * G + v[1]; if (F[v[0]].grille[m] && !vu[v[0]][m]) { vu[v[0]][m] = 1; pile.push(v); } } }
      if (aire < limite) { const reste = tas.filter(([k, i, j]) => { const c = (k * G + j) * G + i; if (pris.has(c)) return false; pris.add(c); return true; }); if (reste.length) sortie.push(reste); } } }); }
    const l = []; for (const tas of sortie) for (const k of new Set(tas.map((x) => x[0]))) {
      const cases = tas.filter((x) => x[0] === k), f = F[k], c = this.montant(k === 4 ? 0 : k), o = k === 4 ? this.HT : 0, a = S / G, b = f.lv / G, i0 = Math.min(...cases.map((x) => x[1])), i1 = Math.max(...cases.map((x) => x[1])) + 1, j0 = Math.min(...cases.map((x) => x[2])), j1 = Math.max(...cases.map((x) => x[2])) + 1;
      const pmin = Math.max(0, (i0 - 1) * a), pmax = Math.min(S, (i1 + 1) * a), mA = o + Math.max(0, (j0 - 1) * b), mB = o + Math.min(f.lv, (j1 + 1) * b), nx = Math.max(3, Math.round((pmax - pmin) / .16) + 1);
      const q = this.decouper(c, { mA, mB, pmin, pmax, nx, rangee: () => suite(pmin, pmax, nx), tracer: (x) => { x.beginPath(); for (const [, i, j] of cases) x.rect((i - 1) * a, o + (j - 1) * b, a * 3, b * 3); } }); if (cases.length > 5) l.push(q); else { q.etat = 3; this.bandes.splice(this.bandes.indexOf(q), 1); q.g.removeFromParent(); this.jeter(q); }
    }
    return l;
  }
  jeter(q) { q.g.children.forEach((o) => { for (const m of [].concat(o.material)) { m.alphaMap?.dispose(); m.dispose(); } }); q.s.g.dispose(); }
  aire(filtre = () => true) { return this.faces.reduce((n, f) => n + (filtre(f.k) ? f.aire : 0), 0); }
  prochain(vues) { const f = this.faces.filter((x) => vues(x.k) && x.aire).sort((a, b) => b.aire - a.aire)[0]; if (!f) return null; let n = f.grille.indexOf(1), j = Math.floor(f.grille.lastIndexOf(1) / G / 2 + n / G / 2); const l = []; for (let i = 0; i < G; i++) if (f.grille[j * G + i]) l.push(i); if (l.length) n = j * G + l[Math.min(l.length - 1, 8)]; return { k: f.k, u: (n % G + .5) / G * this.S, v: (Math.floor(n / G) + .5) / G * f.lv }; }
}
