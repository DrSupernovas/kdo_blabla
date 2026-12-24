// Une feuille souple (ruban ou papier) : des points reliés entre eux, qui tombent, se plient et se posent sur la boîte et la table.
import * as T from './lib/three.module.js';

export class Tissu {
  constructor(nx, ny, place, du, dv, pli, plat = null) { // du, dv : un pas régulier, ou la liste des positions ; plat(i, j) : la place de chaque point sur la feuille à plat
    const n = nx * ny, c = [], idx = []; this.nx = nx; this.ny = ny; this.n = n;
    this.p = new Float32Array(n * 3); this.fixe = new Uint8Array(n).fill(1); this.etire = 1; this.actif = false; this.calme = 0;
    const U = (i) => (du.length ? du[i] : i * du), W = (j) => (dv.length ? dv[j] : j * dv);
    const lie = (i, j, k, l, f, long) => { if (k >= 0 && k < nx && l < ny) { const A = plat?.(i, j), B = plat?.(k, l), a = plat ? B[0] - A[0] : U(k) - U(i), b = plat ? B[1] - A[1] : W(l) - W(j); c.push([(j * nx + i) * 3, (l * nx + k) * 3, Math.hypot(a, b), f, long, a, b]); } };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      this.p.set(place(i, j), (j * nx + i) * 3);
      lie(i, j, i + 1, j, 1, 0); lie(i, j, i, j + 1, 1, 1); lie(i, j, i + 1, j + 1, .6, 1); lie(i, j, i - 1, j + 1, .6, 1); lie(i, j, i + 2, j, pli, 0); lie(i, j, i, j + 2, pli, 1);
      if (i < nx - 1 && j < ny - 1) { const b = j * nx + i; idx.push(b, b + 1, b + nx, b + 1, b + nx + 1, b + nx); }
    }
    this.o = this.p.slice(); this.repos = this.p.slice(); this.c = c;
    this.g = new T.BufferGeometry(); this.g.setAttribute('position', new T.BufferAttribute(this.p.slice(), 3)); this.g.setIndex(idx); this.g.computeVertexNormals();
  }
  uv(nom, f) { const u = new Float32Array(this.n * 2); for (let k = 0; k < this.n; k++) u.set(f(k % this.nx, Math.floor(k / this.nx)), k * 2); this.g.setAttribute(nom, new T.BufferAttribute(u, 2)); }
  lancer(k, vx, vy, vz, h) { this.fixe[k] = 0; const a = k * 3; this.o[a] = this.p[a] - vx * h; this.o[a + 1] = this.p[a + 1] - vy * h; this.o[a + 2] = this.p[a + 2] - vz * h; }
  froisser(lignes, f) { // des plis qui restent : la feuille garde la marque
    for (const c of this.c) if (c[3] < .5) { const a = c[0] / 3, b = c[1] / 3, x = (a % this.nx + b % this.nx) / 2 / (this.nx - 1), y = (Math.floor(a / this.nx) + Math.floor(b / this.nx)) / 2 / (this.ny - 1); let m = 1; for (const [nx, ny, d] of lignes) if (Math.abs(x * nx + y * ny - d) < .06) m = Math.min(m, f); c[2] *= m; }
  }
  poser(k, x, y, z) { const a = k * 3; this.o.set([this.p[a], this.p[a + 1], this.p[a + 2]], a); this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; }
  pas(h, { gravite, air, boite, sol, boules, relief }) { // boite : { e: demi-côté, y: hauteur, c et s : cosinus et sinus si elle est tournée } ; boules : [x, y, z, rayon]
    const { p, o, fixe, c, n } = this, g = gravite * h * h, ca = boite?.c ?? 1, sa = boite?.s ?? 0; let agite = 0;
    for (let k = 0, a = 0; k < n; k++, a += 3) if (!fixe[k]) {
      const vx = (p[a] - o[a]) * air, vy = (p[a + 1] - o[a + 1]) * air, vz = (p[a + 2] - o[a + 2]) * air; o[a] = p[a]; o[a + 1] = p[a + 1]; o[a + 2] = p[a + 2];
      p[a] += vx; p[a + 1] += vy - g; p[a + 2] += vz; agite = Math.max(agite, Math.abs(vx) + Math.abs(vy) + Math.abs(vz));
    }
    for (let t = 0; t < 9; t++) {
      for (const [a, b, l0, f, long, lx, ly] of c) {
        const la = fixe[a / 3], lb = fixe[b / 3]; if (la && lb) continue;
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, l = long && this.etire !== 1 ? Math.hypot(lx, ly * this.etire) : l0, s = (d - l) / d * f / (la || lb ? 1 : 2);
        if (!la) { p[a] += dx * s; p[a + 1] += dy * s; p[a + 2] += dz * s; } if (!lb) { p[b] -= dx * s; p[b + 1] -= dy * s; p[b + 2] -= dz * s; }
      }
      if (t % 3 === 2) for (let k = 0, a = 0; k < n; k++, a += 3) if (!fixe[k]) {
        if (boite) {
          const X = sa ? p[a] * ca - p[a + 2] * sa : p[a], Z = sa ? p[a] * sa + p[a + 2] * ca : p[a + 2], px = boite.e - Math.abs(X), pz = boite.e - Math.abs(Z), py = boite.y - p[a + 1];
          if (px > 0 && pz > 0 && py > 0) {
            if (py < px && py < pz) { p[a + 1] = boite.y; o[a] += (p[a] - o[a]) * .12; o[a + 2] += (p[a + 2] - o[a + 2]) * .12; o[a + 1] = p[a + 1]; }
            else if (sa) { const x = px < pz ? Math.sign(X) * boite.e : X, z = px < pz ? Z : Math.sign(Z) * boite.e; p[a] = o[a] = x * ca + z * sa; p[a + 2] = o[a + 2] = z * ca - x * sa; }
            else if (px < pz) { p[a] = Math.sign(p[a]) * boite.e; o[a] = p[a]; } else { p[a + 2] = Math.sign(p[a + 2]) * boite.e; o[a + 2] = p[a + 2]; }
          }
        }
        if (boules) for (const [bx, by, bz, br] of boules) {
          const dx = p[a] - bx, dy = p[a + 1] - by, dz = p[a + 2] - bz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > br * br || d2 < 1e-8) continue;
          const f = br / Math.sqrt(d2) - 1; p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; for (let i = 0; i < 3; i++) o[a + i] += (p[a + i] - o[a + i]) * .5;
        }
        let bas = sol; if (relief) { const i = Math.floor(p[a] / relief.pas + relief.n / 2), j = Math.floor(p[a + 2] / relief.pas + relief.n / 2); if (i >= 0 && j >= 0 && i < relief.n && j < relief.n) bas = Math.max(sol, Math.min(relief.h[j * relief.n + i], p[a + 1] + .014)); } // ce qui traîne déjà par terre
        if (p[a + 1] < bas) { p[a + 1] = bas; o[a + 1] = bas; o[a] += (p[a] - o[a]) * .35; o[a + 2] += (p[a + 2] - o[a + 2]) * .35; }
      }
    }
    this.calme = agite < .0009 ? this.calme + 1 : 0;
  }
  dessiner(fente) {
    const q = this.g.attributes.position; q.array.set(this.p);
    if (fente) { const nx = this.nx, m = ((this.ny - 1) * nx + (nx >> 1)) * 3, d = m - nx * 3; for (let i = 0; i < 3; i++) q.array[m + i] += (this.p[d + i] - this.p[m + i]) * 1.3; }
    q.needsUpdate = true; this.g.computeVertexNormals();
  }
}
