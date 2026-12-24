// Le paquet cadeau en 3D : papier brillant à étoiles dorées, ruban de satin, guirlandes floues.
import * as T from './lib/three.module.js';
import { Tissu } from './tissu.js';
import { Emballage } from './emballage.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const hasard = (() => { let s = 20261224; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
const entre = (a, b) => a + (b - a) * hasard();
const doux = (t) => t * t * (3 - 2 * t), borne = (t) => Math.min(1, Math.max(0, t));
const toile = (l, h, dessin) => { const c = document.createElement('canvas'); c.width = l; c.height = h; dessin(c.getContext('2d'), l, h); return c; };

/* ---------- matières ---------- */
function etoile(x, cx, cy, r, n = 8) {
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n, R = i % 2 ? r * .56 : r, l = r * .085;
    x.beginPath(); x.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.lineTo(cx + Math.cos(a + 1.57) * l, cy + Math.sin(a + 1.57) * l); x.lineTo(cx - Math.cos(a + 1.57) * l, cy - Math.sin(a + 1.57) * l); x.fill();
    if (!(i % 2)) for (const k of [.52, .74]) for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + Math.cos(a) * r * k + Math.cos(a + s * .8) * r * .09, cy + Math.sin(a) * r * k + Math.sin(a + s * .8) * r * .09, r * .095, r * .026, a + s * .8, 0, 7); x.fill(); }
  }
}
function motif(x, L) {
  const p = L / 2;
  for (let i = -1; i < 3; i++) for (let j = -1; j < 5; j++) {
    const cx = i * p + (j % 2 ? p / 2 : 0) + p / 4, cy = j * p / 2 + p / 4;
    etoile(x, cx, cy, p * .23);
    for (const [dx, dy, r] of [[.25, 0, .016], [.25, .1, .009], [.25, -.1, .009], [.17, .16, .007], [.33, -.16, .007]]) { x.beginPath(); x.arc(cx + dx * p, cy + dy * p, r * p, 0, 7); x.fill(); }
  }
}
function sapins(x, L) { // petits sapins et flocons
  const p = L / 3; for (let i = -1; i < 4; i++) for (let j = 0; j < 6; j++) { const cx = i * p + (j % 2 ? p / 2 : 0) + p / 4, cy = j * p / 2 + p / 4; if ((i + j + 9) % 2) { for (let k = 0; k < 3; k++) { const l = p * (.075 + k * .035), y = cy - p * .15 + k * p * .075; x.beginPath(); x.moveTo(cx, y - p * .06); x.lineTo(cx + l, y + p * .075); x.lineTo(cx - l, y + p * .075); x.fill(); } x.fillRect(cx - p * .014, cy + p * .07, p * .028, p * .05); } else etoile(x, cx, cy, p * .12, 6); }
}
function rayures(x, L) { // sucre d'orge
  x.save(); x.beginPath(); x.rect(0, 0, L, L); x.clip(); for (let i = -4; i < 5; i++) for (const [d, l] of [[0, .11], [.15, .018], [.21, .018]]) { const a = (i / 4 + d) * L; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + l * L, 0); x.lineTo(a + l * L + L, L); x.lineTo(a + L, L); x.fill(); } x.restore();
}
function matierePapier(maxAniso, fondCouleur = '#8c0e24', dore = '#ffdf96', fondReglage = 'rgb(0,112,0)', dessin = motif, reglageDessin = 'rgb(0,78,170)', L = 1024) {
  const tex = (c, srgb) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const couleur = tex(toile(L, L, (x) => { x.fillStyle = fondCouleur; x.fillRect(0, 0, L, L); x.fillStyle = dore; dessin(x, L); }), true);
  const reglage = tex(toile(L, L, (x) => { x.fillStyle = fondReglage; x.fillRect(0, 0, L, L); x.fillStyle = reglageDessin; dessin(x, L); }));
  const relief = tex(toile(256, 256, (x) => { x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { const g = 128 + entre(-9, 9); x.fillStyle = `rgba(${g},${g},${g},.5)`; x.beginPath(); x.arc(entre(0, 256), entre(0, 256), entre(4, 26), 0, 7); x.fill(); } }));
  return new T.MeshPhysicalMaterial({ map: couleur, metalnessMap: reglage, roughnessMap: reglage, metalness: 1, roughness: 1, bumpMap: relief, bumpScale: .6, clearcoat: .35, clearcoatRoughness: .28 });
}
function matiereSatin(couleur) {
  const fils = new T.CanvasTexture(toile(64, 64, (x) => { for (let i = 0; i < 64; i++) { const g = 118 + (i % 4) * 7; x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(0, i, 64, 1); } }));
  fils.wrapS = fils.wrapT = T.RepeatWrapping; fils.repeat.set(5, 14);
  return new T.MeshPhysicalMaterial({ color: couleur, roughness: .34, metalness: .18, sheen: 1, sheenColor: new T.Color('#fff1cf'), sheenRoughness: .35, bumpMap: fils, bumpScale: .12, side: T.DoubleSide });
}
function matiereBois(maxAniso) {
  const L = 1024, c = toile(L, L, (x) => {
    for (let p = 0; p < 5; p++) {
      const y0 = p * L / 5, h = L / 5; x.save(); x.beginPath(); x.rect(0, y0, L, h); x.clip();
      x.fillStyle = `hsl(${entre(19, 26)} ${entre(38, 48)}% ${entre(13, 18)}%)`; x.fillRect(0, y0, L, h);
      for (let i = 0; i < 90; i++) { let y = y0 + entre(0, h); x.strokeStyle = `hsla(${entre(16, 30)} 45% ${entre(6, 30)}% / ${entre(.08, .3)})`; x.lineWidth = entre(.6, 3.4); x.beginPath(); const f = entre(1, 3), a = entre(1, 9), d = entre(0, 6); for (let u = 0; u <= L; u += 32) x.lineTo(u, y + Math.sin(u / L * Math.PI * 2 * Math.round(f) + d) * a); x.stroke(); }
      x.fillStyle = '#080403'; x.fillRect(0, y0, L, 4); x.restore();
    }
  });
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1.8, 1.8); t.anisotropy = maxAniso; t.colorSpace = T.SRGBColorSpace;
  const b = t.clone(); b.colorSpace = T.NoColorSpace;
  return new T.MeshStandardMaterial({ map: t, bumpMap: b, bumpScale: 1.2, roughness: .42, metalness: 0 });
}

/* ---------- géométries ---------- */
function boiteArrondie(l, h, p, r, tuile, ouverte = false) { // UV à l'échelle, pour que le motif continue d'une face à l'autre
  const n = 5, g = new T.BoxGeometry(l, h, p, n * 2 + 1, n * 2 + 1, n * 2 + 1), pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, v = V(), c = V();
  const pas = (x, m) => { const k = Math.round((x / m + .5) * (n * 2 + 1)); const b = k <= n ? -m / 2 + r * (1 - Math.cos(k / n * Math.PI / 2)) * 1 : m / 2 - r * (1 - Math.cos((n * 2 + 1 - k) / n * Math.PI / 2)); return b; };
  for (let i = 0; i < pos.count; i++) {
    const f = V().fromBufferAttribute(nor, i); v.set(pas(pos.getX(i), l), pas(pos.getY(i), h), pas(pos.getZ(i), p));
    c.set(T.MathUtils.clamp(v.x, -l / 2 + r, l / 2 - r), T.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), T.MathUtils.clamp(v.z, -p / 2 + r, p / 2 - r));
    const d = v.clone().sub(c); if (d.lengthSq() > 1e-9) { d.normalize(); v.copy(c).addScaledVector(d, r); nor.setXYZ(i, d.x, d.y, d.z); }
    pos.setXYZ(i, v.x, v.y, v.z);
    if (Math.abs(f.x) > .5) uv.setXY(i, v.z / tuile * -f.x, v.y / tuile); else if (Math.abs(f.y) > .5) uv.setXY(i, v.x / tuile, -v.z / tuile); else uv.setXY(i, v.x / tuile * f.z, v.y / tuile);
  }
  if (ouverte) { const idx = [...g.index.array], m = (n * 2 + 1) ** 2 * 6; g.setIndex(idx.slice(0, m * 2).concat(idx.slice(m * 3))); } // sans le dessus
  return g;
}
function bande(chemin, axe, largeur, { n = 90, m = 10, plis = 0, fente = 0, g0 = null } = {}) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = chemin(t), q = chemin(Math.min(1, t + .004)), o = chemin(Math.max(0, t - .004)), a = axe(t).normalize(), nn = q.clone().sub(o).cross(a).normalize(), w = largeur(t), pince = (1 - Math.sin(Math.PI * Math.min(1, t))) ** 2;
    const dir = q.clone().sub(o).normalize();
    for (let j = 0; j <= m; j++) {
      const s = j / m * 2 - 1, k = p.clone().addScaledVector(a, s * w / 2).addScaledVector(nn, plis * pince * Math.cos(s * Math.PI * 2.5) + .012 * (1 - s * s));
      if (fente && t > .9) k.addScaledVector(dir, -fente * (t - .9) * 10 * (1 - Math.abs(s)));
      pos.push(k.x, k.y, k.z); uv.push(t * 3, j / m);
      if (i < n && j < m) { const b = i * (m + 1) + j; idx.push(b, b + m + 1, b + 1, b + 1, b + m + 1, b + m + 2); }
    }
  }
  if (g0) { g0.attributes.position.array.set(pos); g0.attributes.position.needsUpdate = true; g0.computeVertexNormals(); return g0; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function froissures() { // chaque petite facette du papier froissé regarde ailleurs
  const L = 160, P = Array.from({ length: 120 }, () => [entre(0, L), entre(0, L), entre(-1, 1), entre(-1, 1)]), t = new T.CanvasTexture(toile(L, L, (x) => { const im = x.createImageData(L, L), d = im.data;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { let m = 1e9, m2 = 1e9, q = P[0], q2 = q; for (const s of P) { let a = Math.abs(i - s[0]), b = Math.abs(j - s[1]); if (a > L / 2) a = L - a; if (b > L / 2) b = L - b; const e = a * a + b * b; if (e < m) { m2 = m; q2 = q; m = e; q = s; } else if (e < m2) { m2 = e; q2 = s; } }
      const w = .5 * Math.max(0, 1 - (Math.sqrt(m2) - Math.sqrt(m)) / 5), k = (j * L + i) * 4; d[k] = 128 + (q[2] * (1 - w) + q2[2] * w) * 62; d[k + 1] = 128 + (q[3] * (1 - w) + q2[3] * w) * 62; d[k + 2] = 235; d[k + 3] = 255; }
    x.putImageData(im, 0, 0); })); t.wrapS = t.wrapT = T.RepeatWrapping; t.channel = 1; return t;
}
function boutPlie(papier, S, HT, maxAniso, L = 1024) { // le côté du paquet, avec ses rabats pliés et son scotch
  const faire = (image, ombre, srgb) => { const t = new T.CanvasTexture(toile(L, L, (x) => {
    const m = x.createPattern(image, 'repeat'), ex = 1.35 / S, ey = 1.35 / HT, remplir = (points, dx, dy, a) => { x.save(); x.beginPath(); points.forEach(([u, v], i) => (i ? x.lineTo(u * L, v * L) : x.moveTo(u * L, v * L))); x.closePath(); if (ombre) { x.save(); x.shadowColor = 'rgba(20,0,4,.75)'; x.shadowBlur = 26; x.shadowOffsetY = a ? -7 : 7; x.fillStyle = '#5c0716'; x.fill(); x.restore(); } x.clip(); x.setTransform(ex, 0, 0, a ? -ey : ey, dx, dy); x.fillStyle = m; x.fillRect(-3 * L, -3 * L, 8 * L, 8 * L); x.restore(); if (ombre) { x.strokeStyle = 'rgba(255,190,190,.28)'; x.lineWidth = 2; x.beginPath(); points.forEach(([u, v], i) => (i ? x.lineTo(u * L, v * L) : x.moveTo(u * L, v * L))); x.closePath(); x.stroke(); } };
    remplir([[0, 0], [1, 0], [1, 1], [0, 1]], 130, 60, false); remplir([[0, 0], [1, 0], [.64, .57], [.36, .57]], 0, 0, false); remplir([[0, 1], [1, 1], [.66, .47], [.34, .47]], 210, 40, true);
    if (ombre) { x.fillStyle = 'rgba(255,246,232,.17)'; x.fillRect(L * .44, L * .42, L * .12, L * .1); x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 1.5; x.strokeRect(L * .44, L * .42, L * .12, L * .1); }
    else { x.fillStyle = 'rgb(0,60,0)'; x.fillRect(L * .44, L * .42, L * .12, L * .1); } })); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const m = papier.clone(), r = faire(papier.metalnessMap.image, false); m.map = faire(papier.map.image, true, true); m.metalnessMap = m.roughnessMap = r; return m;
}

export async function creerScene(canvas) {
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const rendu = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.5; rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap;
  const aniso = Math.min(8, rendu.capabilities.getMaxAnisotropy());
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 60);
  
  // Le « salon » qui se reflète dans le ruban et les boules : grandes lampes douces et petites guirlandes.
  { const e = new T.Scene(); e.background = new T.Color('#1a0c10');
    const lampe = (c, f, l, h, p) => { const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(f), side: T.DoubleSide })); m.position.copy(p); m.lookAt(0, 0, 0); e.add(m); };
    lampe('#ffe8c8', 8, 7, 4, V(-3, 8, 4)); lampe('#ffc98a', 12, 1.6, 7, V(-9, 2, 2)); lampe('#ffe3bd', 5, 3, 4, V(4, 5, 9)); lampe('#a9c6ff', 3, 2, 7, V(9, 3, -3)); lampe('#ffd9a8', 2.4, 9, 3, V(2, 1, 10));
    const petite = new T.SphereGeometry(.13, 8, 6); for (let i = 0; i < 70; i++) { const a = entre(0, 6.283), m = new T.Mesh(petite, new T.MeshBasicMaterial({ color: new T.Color(i % 6 ? '#ffcf85' : '#ff8d75').multiplyScalar(entre(14, 40)) })); m.position.set(Math.cos(a) * 8, entre(-.5, 6), Math.sin(a) * 8); e.add(m); }
    const g = new T.PMREMGenerator(rendu); scene.environment = g.fromScene(e, .015).texture; scene.environmentIntensity = .95; g.dispose(); }

  const soleil = new T.SpotLight('#ffe0b5', 190, 30, .5, .9, 2); soleil.position.set(-4.2, 7.6, 5.4); soleil.target.position.set(0, .6, 0); soleil.castShadow = true; soleil.shadow.mapSize.set(1024, 1024); soleil.shadow.radius = 7; soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .02; soleil.shadow.camera.near = 3; soleil.shadow.camera.far = 18; scene.add(soleil, soleil.target);
  const contre = new T.SpotLight('#ff9d5c', 90, 24, .7, 1, 2); contre.position.set(5, 4, -5.5); contre.target.position.set(0, .8, 0); scene.add(contre, contre.target);


  const bois = matiereBois(aniso); bois.transparent = true; { const u = new T.CanvasTexture(toile(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 30, 128, 128, 126); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#bbb'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); })); bois.alphaMap = u; }
  const table = new T.Mesh(new T.CircleGeometry(11, 64), bois); table.rotation.x = -Math.PI / 2; table.rotation.z = .24; table.receiveShadow = true; scene.add(table);

  /* trois paquets l'un dans l'autre : sous le papier une boîte, dans la boîte un paquet plus petit… */
  const C = 2.1, H = 1.4, CL = 2.14, LR = .4, S = 2.19, HT = 1.79; // boîte, couvercle, ruban, côté et hauteur du papier : le papier touche la boîte
  const satin = matiereSatin('#e9cf9c'), or = new T.MeshStandardMaterial({ color: '#e6bd6a', metalness: .7, roughness: .42 }), pose = (m, ombre = true) => { m.castShadow = ombre; m.receiveShadow = true; return m; }, boules = [];
  const lin = new T.CanvasTexture(toile(256, 256, (x) => { x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 2) { x.fillStyle = `rgba(255,255,255,${entre(.02, .16)})`; x.fillRect(i, 0, 1, 256); x.fillStyle = `rgba(0,0,0,${entre(.02, .16)})`; x.fillRect(0, i, 256, 1); } })); lin.wrapS = lin.wrapT = T.RepeatWrapping; lin.repeat.set(2.2, 2.2);
  const cartons = ['#1c4635', '#571019', '#1c4635'].map((color) => new T.MeshStandardMaterial({ color, roughness: .66, bumpMap: lin, bumpScale: .5 })), creme = new T.MeshStandardMaterial({ color: '#94714a', roughness: .94, bumpMap: lin, bumpScale: .3 });
  const plis = froissures(); plis.repeat.set(1, 2.4); const blanc = new T.MeshStandardMaterial({ color: '#f4eee3', roughness: .95, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, normalMap: plis, normalScale: new T.Vector2(.3, .3) });
  const papiers = [matierePapier(aniso), matierePapier(aniso, '#0a1b40', '#dfe7f2', 'rgb(0,112,0)', sapins, 'rgb(0,84,150)', 768), matierePapier(aniso, '#a3937a', '#8c0e24', 'rgb(0,122,0)', rayures, 'rgb(0,112,0)', 768)];
  const niveaux = [[1, .75, .86, 0], [.6, .75, 1.2, .034], [.36, H, 1.5, .056]].map(([ech, Hm, largeur, y], n) => { // échelle, hauteur des murs, largeur des bandes, hauteur du sol
    const paquet = new T.Group(), tourne = new T.Group(), boite = new T.Group(), couvercle = new T.Group(), murs = [], Y0 = Hm - .06, HL = HT - .03 - Y0, carton = cartons[n]; paquet.rotation.y = -.56; paquet.scale.setScalar(ech); paquet.position.y = y; paquet.visible = !n; scene.add(paquet); paquet.add(tourne); tourne.add(boite); // « tourne » : tout ce qui tourne quand on fait pivoter le paquet
    if (n < 2) { // quatre murs qui tomberont à plat
      const fond2 = pose(new T.Mesh(new T.BoxGeometry(C - .03, .028, C - .03), creme)); fond2.position.y = .016; boite.add(fond2);
      for (let k = 0; k < 4; k++) { const g = new T.Group(), axe = new T.Group(), m = pose(new T.Mesh(new T.BoxGeometry(k % 2 ? C - .061 : C, Hm, .03), [carton, carton, carton, carton, carton, creme])); g.rotation.y = k * Math.PI / 2; axe.position.set(0, .016, C / 2 - .015); m.position.y = Hm / 2; axe.add(m); g.add(axe); boite.add(g); murs.push({ axe, a: 0, v: 0, retard: [0, .1, .05, .14][k], pose: false, n: [[0, 1], [1, 0], [0, -1], [-1, 0]][k] }); }
    } else {
      const caisse = pose(new T.Mesh(boiteArrondie(C, H, C, .02, .8, true), carton)); caisse.position.y = H / 2; boite.add(caisse);
      const interieur = new T.Mesh(new T.BoxGeometry(C - .06, H - .03, C - .06), new T.MeshStandardMaterial({ color: '#e6d9bf', roughness: .9, vertexColors: true, side: T.BackSide })); { const p = interieur.geometry.attributes.position, c = new Float32Array(p.count * 3).map((_, i) => (p.getY(Math.floor(i / 3)) < 0 ? .3 : .95)); interieur.geometry.setAttribute('color', new T.BufferAttribute(c, 3)); const i = [...interieur.geometry.index.array]; interieur.geometry.setIndex(i.slice(0, 12).concat(i.slice(18))); } interieur.receiveShadow = true; interieur.position.y = H / 2 + .015; boite.add(interieur);
      { const f = new T.Shape(), e = C / 2 - .004, i = C / 2 - .03; f.moveTo(-e, -e); f.lineTo(e, -e); f.lineTo(e, e); f.lineTo(-e, e); f.closePath(); const t = new T.Path(); t.moveTo(-i, -i); t.lineTo(-i, i); t.lineTo(i, i); t.lineTo(i, -i); t.closePath(); f.holes.push(t); const m = pose(new T.Mesh(new T.ShapeGeometry(f), new T.MeshStandardMaterial({ color: '#d8cbb0', roughness: .9 }))); m.rotation.x = -Math.PI / 2; m.position.y = H - .001; boite.add(m); }
      { const n2 = 30, g = new T.PlaneGeometry(C - .07, C - .07, n2, n2), p = g.attributes.position, l = Array.from({ length: 16 }, () => { const a = entre(0, 6.283); return [Math.cos(a), Math.sin(a), entre(-.9, .9), entre(.05, .16)]; }), d = (C - .07) / 2; // le papier de soie au fond
        for (let k = 0; k < p.count; k++) { const x = p.getX(k), y2 = p.getY(k); let h = 0; l.forEach(([a, b, c, w], i) => { h += Math.abs(x * a + y2 * b - c) * w * (i % 2 ? 1 : -1); }); p.setZ(k, h * .8 + entre(-.012, .012) + .2 * Math.max(Math.abs(x), Math.abs(y2)) ** 5 / d ** 5); } const plat = g.toNonIndexed(); plat.computeVertexNormals(); const m = pose(new T.Mesh(plat, new T.MeshStandardMaterial({ color: '#fffaf0', roughness: .85, side: T.DoubleSide, emissive: '#3a2a1c', emissiveIntensity: .25 }))); m.rotation.x = -Math.PI / 2; m.position.y = H - .42; boite.add(m); }
    }
    couvercle.position.y = Y0; boite.add(couvercle); const capot = pose(new T.Mesh(boiteArrondie(CL, HL, CL, .02, .8), carton)); capot.position.y = HL / 2; couvercle.add(capot);
    for (const [e, l] of [[CL / 2 - .1, .012]]) { const f = new T.Shape(), i = e - l; f.moveTo(-e, -e); f.lineTo(e, -e); f.lineTo(e, e); f.lineTo(-e, e); f.closePath(); const h = new T.Path(); h.moveTo(-i, -i); h.lineTo(-i, i); h.lineTo(i, i); h.lineTo(i, -i); h.closePath(); f.holes.push(h); const m = new T.Mesh(new T.ShapeGeometry(f), or); m.receiveShadow = true; m.rotation.x = -Math.PI / 2; m.position.y = HL + .003; couvercle.add(m); }
    { const f = new T.Shape(); f.moveTo(0, -.3); f.bezierCurveTo(-.62, .1, -.3, .48, 0, .17); f.bezierCurveTo(.3, .48, .62, .1, 0, -.3); const m = new T.Mesh(new T.ShapeGeometry(f, 24), or); m.receiveShadow = true; m.rotation.set(-Math.PI / 2, 0, .56); m.scale.setScalar(.9); m.position.set(0, HL + .003, 0); couvercle.add(m); } // un cœur doré imprimé
    const papier = papiers[n]; papier.bumpMap = null; return { paquet, tourne, couvercle, murs, Y0, HL, Hm, ech, y, souples: [], emb: new Emballage({ S, HT, largeur, papier, cotes: boutPlie(papier, S, HT, aniso, n ? 768 : 1024), blanc, tourne }) };
  });
  let niv = 0, { paquet, tourne, couvercle, emb, Y0, HL } = niveaux[0]; const passerA = (n) => { niv = n; ({ paquet, tourne, couvercle, emb, Y0, HL } = niveaux[n]); };

  /* le ruban : quatre bandes autour du papier, un gros nœud, et deux bouts qui pendent */
  const LB = S / 2 + HT - .03, rubans = [], tourner = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
  const bandeSouple = (l, L, ny, chemin, a, pli) => { const s = new Tissu(3, ny, (i, j) => tourner(chemin(j / (ny - 1) * L, (i - 1) * l / 2), a), l / 2, L / (ny - 1), pli); s.uv('uv', (i, j) => [j / (ny - 1) * L * 1.2, i / 2]); const m = pose(new T.Mesh(s.g, satin)); m.frustumCulled = false; paquet.add(m); return { s, m }; };
  for (let k = 0; k < 4; k++) rubans.push(bandeSouple(LR, LB, 24, (d, x) => d < S / 2 ? [x, HT + .014 + (x ? 0 : .008), d] : [x, HT - (d - S / 2), S / 2 + .014 + (x ? 0 : .008)], k * Math.PI / 2, .3));
  const bouts = [[.56, 2.15, 0], [-.54, 1.85, Math.PI / 2]].map(([cote, L, a]) => { // ils partent en biais du nœud, passent l'arête à côté de la bande, puis pendent
    const an = Math.atan(cote / (S / 2)), c = Math.cos(an), n = Math.sin(an), b = bandeSouple(.3, L, 20, (d, x) => { const px = d * n + x * c, pz = d * c - x * n, bas = pz - S / 2 - .045; return bas > 0 ? [px, HT + .045 - bas, S / 2 + .045] : [px, HT + .045 + .09 * Math.sin(borne(d / 1.15) * Math.PI), pz]; }, a, .22);
    b.fente = true; b.poses = []; for (let k = 0; k < b.s.n; k++) if (k < 6 || b.s.p[k * 3 + 1] > HT + .044) b.poses.push(k); return b; });
  // Un vrai nœud : tirer un bout fait passer la boucle de droite dans le nœud ; quand elle est passée, plus rien ne tient et tout glisse.
  const ruban = new T.Group(), LBO = .58, AN = .56; paquet.add(ruban); ruban.position.y = HT + .012;
  const boucle = (k) => (u) => { const s = Math.sin(Math.PI * u); return V(1.12 * k * s ** .8, .1 + .34 * k * s ** 1.3 + .78 * k ** .85 * Math.sin(2 * Math.PI * u) * .5 * (.3 + .7 * s), 0); }, largeurB = (u) => LBO * (.36 + .64 * Math.sin(Math.PI * u) ** .6), axeB = () => V(0, .1, 1), optB = { n: 56, m: 8, plis: .03 };
  const nouer = (k) => (u) => { const a = u * Math.PI * 2 + .6; return V(0, .135 + .03 * k + Math.cos(a) * (.135 + .05 * k), Math.sin(a) * (.2 + .1 * k)); }, axeN = () => V(1, 0, 0), largeurN = (u) => .34 - .05 * Math.cos(u * 6.283 + .6), optN = { n: 40, m: 8, plis: .012 };
  const boucleA = pose(new T.Mesh(bande(boucle(1), axeB, largeurB, optB), satin)), boucleB = pose(new T.Mesh(bande(boucle(1), axeB, largeurB, optB), satin)), noeud = pose(new T.Mesh(bande(nouer(0), axeN, largeurN, optN), satin)); boucleA.rotation.y = AN + .16; boucleB.rotation.y = AN + Math.PI - .16; noeud.rotation.y = AN; ruban.add(boucleA, boucleB, noeud); boucleA.frustumCulled = noeud.frustumCulled = false;
  const assouplir = (mesh, chemin, axe, largeur, pleine, ny, dir) => { // la même forme, mais en tissu, pour quand le nœud lâche
    mesh.updateMatrixWorld(); const M = new T.Matrix4().makeRotationY(mesh.rotation.y).setPosition(0, ruban.position.y, 0), P = Array.from({ length: ny }, (_, j) => chemin(j / (ny - 1))), W = [0]; for (let j = 1; j < ny; j++) W.push(W[j - 1] + P[j].distanceTo(P[j - 1]));
    const s = new Tissu(3, ny, (a, j) => P[j].clone().addScaledVector(axe().normalize(), (a - 1) * largeur(j / (ny - 1)) / 2).applyMatrix4(M).toArray(), [0, pleine / 2, pleine], W, .12); s.uv('uv', (a, j) => [W[j] * 1.2, a / 2]); const m = pose(new T.Mesh(s.g, satin)); m.frustumCulled = false; m.visible = false; paquet.add(m); return { s, m, dir }; };
  const souples = [...rubans.map((b, k) => ({ ...b, dir: [Math.sin(k * Math.PI / 2), Math.cos(k * Math.PI / 2)] })), { ...bouts[0], dir: [.25, .97] }, { ...bouts[1], dir: [.97, .25] }, assouplir(boucleB, boucle(1), axeB, largeurB, LBO, 30, [.97, .25]), assouplir(noeud, nouer(1), axeN, largeurN, .3, 16, [.25, .97])];

  niveaux[0].souples = souples;

  /* l'enveloppe : un dos doublé de rouge, une poche, un rabat souple fermé par un cachet de cire */
  const enveloppe = new T.Group(), EL = .74, EH = .5, RAB = .66, cachet = new T.Group(); let plierRabat, ombreRabat; {
    const texture = (l, h, d) => { const c = new T.CanvasTexture(toile(l, h, d)); c.colorSpace = T.SRGBColorSpace; c.anisotropy = aniso; return c; };
    const velin = (x, L, h) => { x.fillStyle = '#efe3cb'; x.fillRect(0, 0, L, h); for (let k = 0; k < 2600; k++) { x.fillStyle = k % 2 ? 'rgba(255,255,255,.16)' : 'rgba(120,90,50,.07)'; x.fillRect(Math.random() * L, Math.random() * h, entre(1, 7), 1); } };
    const doublure = (x, L, h) => { x.fillStyle = '#6d1222'; x.fillRect(0, 0, L, h); x.fillStyle = '#c99a4c'; for (let b = 0; b * 34 < h; b++) for (let a = 0; a * 34 < L + 34; a++) { x.beginPath(); x.arc(a * 34 + (b % 2) * 17, 17 + b * 34, 2.6, 0, 7); x.fill(); } };
    const mat = (o) => new T.MeshStandardMaterial({ color: '#b9a98a', roughness: .86, side: T.DoubleSide, ...o });
    const dos = pose(new T.Mesh(new T.PlaneGeometry(EL * 2, EH * 2), mat({ map: texture(768, 520, (x, L, h) => { velin(x, L, h); x.save(); x.beginPath(); x.rect(14, 0, L - 28, h); x.clip(); doublure(x, L, h); x.restore(); const g = x.createLinearGradient(0, 0, 0, h * .6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,0,4,.6)'); x.fillStyle = g; x.fillRect(0, 0, L, h); }) }))); dos.position.z = -.018; enveloppe.add(dos);
    { const f = new T.Shape(); f.moveTo(-EL, EH); f.quadraticCurveTo(-.2, .06, 0, -.03); f.quadraticCurveTo(.2, .06, EL, EH); f.lineTo(EL, -EH); f.lineTo(-EL, -EH); f.closePath(); const g = new T.ShapeGeometry(f, 20), q = g.attributes.position, u = g.attributes.uv; for (let k = 0; k < q.count; k++) u.setXY(k, q.getX(k) / (2 * EL) + .5, q.getY(k) / (2 * EH) + .5);
      const poche = pose(new T.Mesh(g, mat({ map: texture(1024, 692, (x, L, h) => { velin(x, L, h); x.save(); x.shadowColor = 'rgba(70,40,15,.55)'; x.shadowBlur = 16; x.shadowOffsetY = -3; x.fillStyle = '#efe3cb'; x.beginPath(); x.moveTo(0, h + 4); x.quadraticCurveTo(L * .4, h * .66, L * .5, h * .6); x.quadraticCurveTo(L * .6, h * .66, L, h + 4); x.fill(); x.restore(); }) }))); poche.position.z = .018; enveloppe.add(poche); }
    const ombrePoche = new T.Mesh(new T.PlaneGeometry(EL * 2 - .02, EH * 2), new T.MeshBasicMaterial({ color: '#2a1206', transparent: true, opacity: .5, depthWrite: false, alphaMap: new T.CanvasTexture(toile(512, 346, (x, L, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, L, h); x.filter = 'blur(9px)'; x.strokeStyle = '#fff'; x.lineWidth = 16; x.beginPath(); x.moveTo(-6, -4); x.quadraticCurveTo(L * .365, h * .44, L / 2, h * .53); x.quadraticCurveTo(L * .635, h * .44, L + 6, -4); x.stroke(); })) })); ombrePoche.position.z = .0125; enveloppe.add(ombrePoche);
    const nl = 26, nc = 10, g = new T.BufferGeometry(), q = new Float32Array((nl + 1) * (nc + 1) * 3), u = [], idx = [], large = (s) => EL * Math.sqrt((1 - s) * (1.09 - s) / 1.09); // un triangle à pointe arrondie
    for (let l = 0; l <= nl; l++) for (let c = 0; c <= nc; c++) { u.push(large(l / nl) * (c / nc * 2 - 1) / (2 * EL) + .5, 1 - l / nl); if (l < nl && c < nc) { const k = l * (nc + 1) + c; idx.push(k, k + nc + 1, k + 1, k + 1, k + nc + 1, k + nc + 2); } }
    g.setAttribute('position', new T.BufferAttribute(q, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(idx);
    const dessus = pose(new T.Mesh(g, mat({ side: T.FrontSide, map: texture(768, 340, velin) }))), dedansR = pose(new T.Mesh(g, mat({ side: T.BackSide, map: texture(768, 340, (x, L, h) => { velin(x, L, h); x.save(); x.beginPath(); x.moveTo(22, 0); x.lineTo(L - 22, 0); x.lineTo(L * .53, h * .92); x.lineTo(L * .47, h * .92); x.clip(); doublure(x, L, h); x.restore(); }) }))); dessus.frustumCulled = dedansR.frustumCulled = false; enveloppe.add(dessus, dedansR);
    ombreRabat = new T.Mesh(new T.PlaneGeometry(EL * 2, EH * 2), new T.MeshBasicMaterial({ color: '#2a1206', transparent: true, depthWrite: false, alphaMap: new T.CanvasTexture(toile(512, 346, (x, L, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, L, h); x.filter = 'blur(7px)'; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(14, 0); x.lineTo(L * .47, h * .69); x.lineTo(L * .53, h * .69); x.lineTo(L - 14, 0); x.fill(); })) })); ombreRabat.position.z = .0195; enveloppe.add(ombreRabat);
    // la cire : une galette irrégulière, un bourrelet, un creux, et un cœur en relief
    const na = 160, nr = 56, R = .118, coeurD = (x, y) => { x = Math.abs(x); if (x + y > 1) return Math.hypot(x - .25, y - .75) - .35355; const m = .5 * Math.max(x + y, 0); return Math.min(Math.hypot(x, y - 1), Math.hypot(x - m, y - m)) * Math.sign(x - y); }, pc2 = [], ic = []; for (let a = 0; a <= na; a++) for (let b = 0; b <= nr; b++) { const an = a / na * 6.28319, v = b / nr, bord = 1 + v * (.05 * Math.sin(an * 3 + 1) + .04 * Math.sin(an * 5 + .4) + .018 * Math.sin(an * 11)), x = Math.cos(an) * v * R * bord, y = Math.sin(an) * v * R * bord, c = coeurD(x / (R * .92), y / (R * .92) + .56);
      pc2.push(x, y, (v < .74 ? .012 : .012 + .015 * Math.sin((v - .74) / .26 * Math.PI)) * (v > .9 ? Math.sqrt(Math.max(0, 1 - ((v - .9) / .1) ** 2)) : 1) + .012 * doux(borne(.62 - c * 8))); if (a < na && b < nr) { const k = a * (nr + 1) + b; ic.push(k, k + 1, k + nr + 1, k + 1, k + nr + 2, k + nr + 1); } }
    const gc = new T.BufferGeometry(); gc.setAttribute('position', new T.Float32BufferAttribute(pc2, 3)); gc.setIndex(ic); gc.computeVertexNormals(); const cire = new T.MeshPhysicalMaterial({ color: '#64030f', roughness: .5, clearcoat: .12, clearcoatRoughness: .4, side: T.DoubleSide }); cachet.add(pose(new T.Mesh(gc, cire)), new T.Mesh(new T.CircleGeometry(R * .97, 40), cire)); enveloppe.add(cachet);
    plierRabat = (k) => { // k : 0 fermé, .16 la cire lâche, 1 ouvert vers l'arrière
      const f = borne(k / .16), o = doux(borne((k - .16) / .84)), a0 = .26 * f * (1 - o) + o * (Math.PI + .15), cb = -.52 * f * (1 - o) + .7 * Math.sin(o * Math.PI), ds = RAB / nl; let y = EH, z = .024 * (1 - o) - .016 * o;
      for (let l = 0; l <= nl; l++) { const s = l / nl, a = a0 + cb * s; if (l) { y -= Math.cos(a) * ds; z += Math.sin(a) * ds; } const w = large(s); for (let c = 0; c <= nc; c++) { const b = (l * (nc + 1) + c) * 3; q[b] = w * (c / nc * 2 - 1); q[b + 1] = y; q[b + 2] = z; } if (l === nl - 3) { cachet.position.set(0, y + Math.sin(a) * .002, z + Math.cos(a) * .002); cachet.rotation.x = -a; } }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals(); ombreRabat.material.opacity = .42 * (1 - borne(k / .5)); };
    plierRabat(0); }
  niveaux[2].paquet.add(enveloppe);

  /* la feuille pliée : la vraie lettre est imprimée dessus, au même endroit que sur la page */
  const feuillet = new T.Group(); feuillet.visible = false; niveaux[2].paquet.add(feuillet); let lettre = null, lettrePerimee = false;
  function plierLettre(m) {
    if (lettre) { feuillet.clear(); lettre.tex.dispose(); }
    const ratio = m.l / m.h, w = Math.min(1.34, 3 * .88 * ratio), haut = w / ratio, n = Math.min(3, Math.ceil(haut / .9)), hp = haut / n, tex = new T.CanvasTexture(m.image); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = aniso;
    const recto = new T.MeshStandardMaterial({ map: tex, color: '#bdb8b0', roughness: .92 }), verso = new T.MeshStandardMaterial({ color: '#bab2a2', roughness: .92, side: T.BackSide }), net = new T.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, opacity: 0 });
    const volet = (k, dy, parent) => { const g = new T.PlaneGeometry(w, hp, 1, 1), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, (k + u.getY(i)) / n); const o = new T.Group(); o.position.y = dy; const v = new T.Mesh(g, net); v.position.z = .0012; o.add(pose(new T.Mesh(g, recto)), pose(new T.Mesh(g, verso)), v); parent.add(o); };
    const base = n === 3 ? 1 : 0, hautP = new T.Group(), basP = new T.Group(); volet(base, 0, feuillet); if (n > 1) { hautP.position.y = hp / 2; volet(base + 1, hp / 2, hautP); feuillet.add(hautP); } if (n > 2) { basP.position.y = -hp / 2; volet(0, -hp / 2, basP); feuillet.add(basP); }
    lettre = { ...m, w, hp, n, tex, net, hautP, basP, decale: n === 2 ? -hp / 2 : 0 }; deplier(0, 0, 0);
  }
  const perimer = () => { lettrePerimee = true; };
  function deplier(a, b, plat) { const reste2 = .16 * (1 - plat); lettre.hautP.rotation.x = Math.PI + (reste2 - Math.PI) * a; lettre.basP.rotation.x = -(Math.PI + (reste2 - Math.PI) * b); lettre.hautP.position.z = .007 * (1 - a); lettre.basP.position.z = .0035 * (1 - b); }

  /* autour : branches de sapin et boules */
  { const g = new T.ConeGeometry(.0105, .25, 4); g.translate(0, .125, 0); const n = 210, B = [[-.55, 2.02, .12, 1.6], [-.75, 1.72, -.32, 1.5], [.95, 2.1, 3, 1.5], [1.35, 1.95, 3.42, 1.5], [-1.95, 1.05, -.1, 1.6], [-2.15, -.1, -.5, 1.5], [2.25, .75, 3.1, 1.5], [2.3, -.6, 3.6, 1.6]], m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: '#fff', roughness: .62 }), n * B.length), o = new T.Object3D(), col = new T.Color(); let k = 0;
    const tige = new T.MeshStandardMaterial({ color: '#3a2415', roughness: .9 });
    for (const [x, z, a, L] of B) {
      const c = new T.QuadraticBezierCurve3(V(x, .07, z), V(x - Math.cos(a) * L * .5, .2, z + Math.sin(a) * L * .5 + .1), V(x - Math.cos(a) * L, .1, z + Math.sin(a) * L));
      scene.add(pose(new T.Mesh(new T.TubeGeometry(c, 16, .016, 5), tige)));
      for (let i = 0; i < n; i++) { const t = entre(.02, 1), p = c.getPoint(t), d = c.getTangent(t), r = entre(0, 6.283), cote = V(0, 1, 0).applyAxisAngle(d, r); o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().multiplyScalar(entre(.5, .95)).add(cote).normalize()); const s = (1.15 - t * .5) * entre(.75, 1.1); o.scale.set(1, s, 1); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k++, col.setHSL(entre(.33, .41), entre(.3, .5), hasard() > .86 ? .55 : entre(.09, .2))); }
    }
    pose(m); m.frustumCulled = false; scene.add(m);
    const boule = (x, z, r, c, ru, me) => { const q = V(x, r, z).applyAxisAngle(V(0, 1, 0), -paquet.rotation.y); boules.push([q.x, q.y, q.z, r + .045]); const b = pose(new T.Mesh(new T.SphereGeometry(r, 40, 28), new T.MeshStandardMaterial({ color: c, roughness: ru * .8, metalness: Math.max(me, .72) }))); b.position.set(x, r, z); const h = pose(new T.Mesh(new T.CylinderGeometry(r * .2, r * .22, r * .2, 16), new T.MeshStandardMaterial({ color: '#d9aa55', metalness: 1, roughness: .3 }))); h.position.set(x + r * .62, r * 1.72, z + r * .3); h.lookAt(b.position); h.rotateX(Math.PI / 2); scene.add(b, h); };
    boule(-1.28, 1.62, .27, '#b0142e', .14, .5); boule(-.72, 2.2, .19, '#e8bd66', .22, 1); boule(1.42, 1.72, .24, '#e8bd66', .16, 1); boule(1.02, 2.28, .15, '#b0142e', .14, .5); boule(2.3, .7, .33, '#b0142e', .14, .5); boule(-2.4, .5, .28, '#efe6d8', .22, .6); }

  /* guirlandes floues, poussière d'or, lueur */
  const rond = new T.CanvasTexture(toile(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,.62)'); g.addColorStop(.8, 'rgba(255,255,255,.7)'); g.addColorStop(.91, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
  const flou = new T.CanvasTexture(toile(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
  const lampions = []; for (let i = 0; i < 150; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: rond, color: new T.Color(['#ffb650', '#ffa53f', '#ffcf80', '#ff6a45', '#ffe0ae'][i % 5])  , blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); const f = i % 6, u = (Math.floor(i / 6) + .5) / 25 - .5; s.position.set(u * 24 + entre(-.35, .35), -.5 + f * 1.25 + Math.cos(u * 14 + f * 2.1) * .55 + entre(-.22, .22), -8.5 - (f % 3) * 1.3); s.scale.setScalar(entre(.28, .95)); s.userData = { b: entre(.1, .42), p: entre(0, 6.28), v: entre(.4, 1.5) }; scene.add(s); lampions.push(s); }
  const N = 70, pg = new T.BufferGeometry(), pp = new Float32Array(N * 3), pc = new Float32Array(N * 3), grains = []; for (let i = 0; i < N; i++) grains.push(i < 70 ? { x: entre(-4, 4), y: entre(.2, 4.5), z: entre(-3.4, -1.7), a: entre(0, 6), v: entre(.04, .14), libre: true } : { a: entre(0, 6.283), r: entre(.1, .95), h: entre(1.3, 4.4), d: entre(0, .9), s: entre(-1.6, 1.6), f: entre(4, 13) });
  pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3)); const poudre = new T.Points(pg, new T.PointsMaterial({ map: flou, size: .13, vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); poudre.frustumCulled = false; scene.add(poudre);

  /* fond peint à la taille de l'écran */
  let finesse = 1, fond; const taille = () => {
    const L = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (!L || !h) return; rendu.setPixelRatio(Math.min(devicePixelRatio, L * h > 9e5 ? 1.5 : 2) * finesse); rendu.setSize(L, h, false); cam.aspect = L / h; cam.updateProjectionMatrix();
    fond?.dispose(); fond = new T.CanvasTexture(toile(256, Math.round(256 * h / L), (x, l, H2) => { const g = x.createLinearGradient(0, 0, 0, H2); g.addColorStop(0, '#1c0c16'); g.addColorStop(.4, '#4a1a22'); g.addColorStop(.65, '#2c1015'); g.addColorStop(1, '#170a0a'); x.fillStyle = g; x.fillRect(0, 0, l, H2); const c = x.createRadialGradient(l / 2, H2 * .42, 0, l / 2, H2 * .42, l * .8); c.addColorStop(0, 'rgba(214,112,48,.42)'); c.addColorStop(1, 'rgba(190,96,40,0)'); x.fillStyle = c; x.fillRect(0, 0, l, H2); })); fond.colorSpace = T.SRGBColorSpace; scene.background = fond; };
  taille(); addEventListener('resize', taille);

  /* mouvement */
  // Les étapes : 0 tirer le ruban, 1 il tombe, 2 déchirer le papier, 3 la boîte attend, 4 le couvercle est posé à côté, 8 les murs tombent (et on repart à 2 avec le paquet suivant), 5 l'enveloppe attend, 6 elle s'ouvre, 7 fini.
  let etape = 0, t = 0, tEtape = 0, tCouvercle = -1, tLettre = -1, levee = 0, veutLevee = 0, ouvert = 0, veutOuvert = 0, lache = false, deplie = false, main = null, avant = performance.now(), vivant = true, px = 0, py = 0, cx = 0, cy = 0, reste = 0, manuel = false, arretImage = false, surDessus = 0, suit = 1, posee = false, jeu = { consigne() {}, son() {}, sortie() {}, fini() {} };
  const bouge = (e) => { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; }; addEventListener('pointermove', bouge);
  const PAS = 1 / 75, rayon = new T.Raycaster(), souris = new T.Vector2(), plan = new T.Plane(), vibre = (m) => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(m); };
  const bout = bouts[0], finBout = V(), depart = V(), cible = V(), tenu = V(); let tire = 0, tire0 = 0, prise = 0, auto = -1; // prise : 0 rien, 1 le doigt, 2 tout seul
  const milieuFin = (v) => v.fromArray(bout.s.p, ((bout.s.ny - 1) * 3 + 1) * 3);
  const detendre = () => { for (let k = 6; k < bout.s.n; k++) bout.s.fixe[k] = 0; }; // dès qu'on tire, il glisse sur le paquet
  for (const b of bouts) { b.s.fixe.fill(0); for (const k of b.poses) b.s.fixe[k] = 1; b.s.actif = true; for (let i = 0; i < 170; i++) b.s.pas(PAS, { gravite: 7, air: .96, boite: { e: S / 2 + .035, y: HT + .035 }, sol: .02 }); b.s.dessiner(true); }

  const viser = (x, y) => { const r = canvas.getBoundingClientRect(); souris.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); rayon.setFromCamera(souris, cam); };
  function saisir(x, y) { milieuFin(depart); plan.setFromNormalAndCoplanarPoint(cam.getWorldDirection(V()).negate(), paquet.localToWorld(depart.clone())); viser(x, y); const q = rayon.ray.intersectPlane(plan, V()); if (!q) return; tenu.copy(q); cible.copy(depart); tire0 = tire; prise = 1; detendre(); }
  function suivre(x, y) { viser(x, y); const q = rayon.ray.intersectPlane(plan, V()); if (!q) return; const d = q.sub(tenu); cible.copy(depart).add(d.applyAxisAngle(V(0, 1, 0), -paquet.rotation.y)); if (cible.y < .1) cible.y = .1; }
  function lacherRuban() { // la boucle est passée : le nœud s'ouvre et tout glisse du paquet
    etape = 1; tEtape = 0; if (prise !== 1) prise = 0; ruban.visible = false; jeu.consigne(''); jeu.son('tombe', .7); vibre(15);
    for (const { s, m } of souples) { m.visible = true; s.actif = true; s.calme = 0; s.fixe.fill(0); for (let k = 0; k < s.n; k++) { const a = k * 3, f = Math.max(0, 1 - Math.hypot(s.p[a], s.p[a + 2]) / 1.1); s.lancer(k, 0, .9 * f, 0, PAS); } }
  }
  function glisser(b, h) { // ce qui est encore posé dessus part vers son côté, de plus en plus vite
    const { s, dir } = b, v = 2.9 * doux(borne((tEtape - .15) / .7)) + Math.max(0, tEtape - 1.6) * 4; let reste3 = false;
    for (let k = 0; k < s.n; k++) { const a = k * 3; if (s.p[a + 1] > HT - .04 && Math.abs(s.p[a]) < S / 2 + .04 && Math.abs(s.p[a + 2]) < S / 2 + .04) { reste3 = true; if (!s.fixe[k]) { s.o[a] = s.p[a] - dir[0] * v * h; s.o[a + 2] = s.p[a + 2] - dir[1] * v * h; } } }
    if (reste3) s.calme = 0; return reste3;
  }

  /* déchirer : on pince le bord, la déchirure avance, la bande se décolle et suit la main */
  const devantNous = (N) => { const a = paquet.rotation.y + tourne.rotation.y; return N.y > .5 || N.z * Math.cos(a) - N.x * Math.sin(a) > .2; }, vues = (k) => devantNous(emb.faces[k].N), pendantes = () => emb.bandes.filter((q) => q.etat === 1 && !q.auto), enVue = (q) => q.s.fixe.some((f, k) => f && vues(q.c.f[q.M[k] >= q.M1 && q.c.M2 ? 1 : 0])), a1 = V(), a2 = V(), a3 = V(), a4 = V();
  const rayonLocal = (x, y) => { viser(x, y); return rayon.ray.clone().applyMatrix4(tourne.matrixWorld.clone().invert()); }, sousLeDoigt = (x, y) => { const la = emb.toucher(rayonLocal(x, y)); viser(x, y); let mieux = la ? la.loin * ech + .03 : 1e9, q = null; for (const b of pendantes()) { b.s.g.boundingSphere ??= new T.Sphere(V(), 50); const c = rayon.intersectObject(b.g.children[0], false)[0]; if (c && c.distance < mieux) { mieux = c.distance; q = b; } } // un morceau qui pend : on peut le rattraper
    return q ? { ...la, papier: false, q } : la; };
  function dechirer(ou, sens2, doigt) { // ou : l'endroit touché ; sens2 : la direction du doigt sur cette face
    const q = emb.arracher(ou, sens2[0], sens2[1], vues), { s } = q, [dp, dq] = q.d; s.actif = true; q.auto = !doigt; q.veut = 0; q.bruit = 0; jeu.consigne('');
    q.a = 1e9; q.b = -1e9; q.sl = new Float32Array(s.n); q.la = new Float32Array(s.n); q.br = new Float32Array(s.n); for (let k = 0; k < s.n; k++) { q.sl[k] = q.P[k] * dp + q.M[k] * dq; q.la[k] = -q.P[k] * dq + q.M[k] * dp; q.br[k] = Math.random() * .1; q.a = Math.min(q.a, q.sl[k]); q.b = Math.max(q.b, q.sl[k]); }
    q.tenus = []; for (let k = 0; k < s.n; k++) if (Math.hypot(q.sl[k] - q.a, (q.la[k] - q.l0) * .8) < .27) q.tenus.push(k); if (q.tenus.length < 3) q.tenus = [...q.sl.keys()].sort((x, y) => Math.hypot(q.sl[x] - q.a, q.la[x] - q.l0) - Math.hypot(q.sl[y] - q.a, q.la[y] - q.l0)).slice(0, 4); q.pris = new Uint8Array(s.n); for (const k of q.tenus) q.pris[k] = 1;
    s.froisser(Array.from({ length: 3 }, () => { const a = Math.random() * 6.283, c = Math.cos(a), d = Math.sin(a); return [c, d, c * (.15 + Math.random() * .7) + d * (.15 + Math.random() * .7)]; }), .84);
    craquer(.9); return q;
  }
  let dechires = 0, dernier = -9; const craquer = (v) => { dernier = t; jeu.son('dechire' + (1 + dechires++ % 4), v); vibre([10, 20, 14, 20, 10]); };
  const c1 = V(); function surLeTrace(q, x, y) { // où en est le doigt le long de la bande, vue à l'écran : 0 au départ, 1 au bout
    const [dp, dq] = q.d, R = canvas.getBoundingClientRect(), E = []; let l = 0, mieux = 1e9, ici = 0; for (let i = 0; i <= 24; i++) { const sl = q.a + (q.b - q.a) * i / 24; q.sur(sl * dp - q.l0 * dq, sl * dq + q.l0 * dp, c1); tourne.localToWorld(c1).project(cam); const X = R.left + (c1.x + 1) / 2 * R.width, Y = R.top + (1 - c1.y) / 2 * R.height; if (i) l += Math.hypot(X - E[i - 1][0], Y - E[i - 1][1]); E.push([X, Y, l]); }
    for (let i = 1; i <= 24; i++) { const [X, Y, a] = E[i - 1], [X2, Y2, b] = E[i], n = (X2 - X) ** 2 + (Y2 - Y) ** 2 || 1, f = borne(((x - X) * (X2 - X) + (y - Y) * (Y2 - Y)) / n), d = Math.hypot(X + (X2 - X) * f - x, Y + (Y2 - Y) * f - y); if (d < mieux) { mieux = d; ici = (a + (b - a) * f) / l; } }
    return { ici, long: l };
  }
  function pincer(q, x, y) { main = q; q.main = true; jeu.consigne(''); q.auto = false; q.k0 = q.k; q.veut = q.k; q.x0 = x; q.y0 = y; q.attend = 0; q.u0 = surLeTrace(q, x, y).ici; for (const k of q.tenus) q.s.fixe[k] = 1; }
  function tirerLaBande(q, x, y) { const { ici, long } = surLeTrace(q, x, y); q.doigt = [x, y]; q.veut = Math.max(q.veut, q.k0 + (1 - q.k0) * borne((ici - q.u0) / Math.max(.3, .86 - q.u0)), q.k0 + (1 - q.k0) * Math.hypot(x - q.x0, y - q.y0) / (q.k0 > .05 ? Math.max(90, long * (1 - q.k0) * .7) : long * Math.max(.35, .95 - q.u0))); } // un bout repris vient plus vite
  /* ce qui est tombé se pose par-dessus ce qui traîne déjà */
  const RN = 84, relief = { n: RN, pas: .11, h: new Float32Array(RN * RN) }, figes = new Float32Array(RN * RN); let compteur = 0;
  function semer(h, s) { for (let a = 0; a < s.n * 3; a += 3) { const y = s.p[a + 1] + .014, i = Math.floor(s.p[a] / relief.pas + RN / 2), j = Math.floor(s.p[a + 2] / relief.pas + RN / 2); if (y > .8 || i < 1 || j < 1 || i > RN - 2 || j > RN - 2) continue; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const n = (j + v) * RN + i + u; if (h[n] < y) h[n] = y; } } }
  function refaireRelief() {
    const p = relief.pas; for (let j = 0; j < RN; j++) for (let i = 0; i < RN; i++) { const x = (i + .5 - RN / 2) * p, z = (j + .5 - RN / 2) * p; let y = .02; if (niv) y += borne((Math.max(Math.abs(x), Math.abs(z)) - 1.7) / 1.2) * .1; else for (const [bx, by, bz, br] of boules) { const d = br + .1 - Math.hypot(x - bx, z - bz); if (d > 0) y = Math.max(y, by + Math.sqrt(Math.max(0, br * br - Math.max(0, br - d) ** 2)) + .02); } figes[j * RN + i] = y; }
    for (const { s } of niveaux[niv].souples) semer(figes, s); for (const q of emb.bandes) if (q.etat === 2 && q.s.calme >= 40) semer(figes, q.s);
  }
  function reliefPour(q) { relief.h.set(figes); for (const x of emb.bandes) if (x.etat === 2 && x.rang < q.rang && x.s.calme < 40) semer(relief.h, x.s); return relief; }
  const versNous = (x, z) => V(x, 0, z).applyAxisAngle(V(0, 1, 0), -paquet.rotation.y); // x : vers la droite de l'écran, z : vers nous
  function tomber(q, force) { // la bande est libre : elle s'envole sur le côté et se pose
    q.etat = 2; q.t = 0; q.s.fixe.fill(0); q.s.actif = true; q.s.calme = 0; detacher(q); const droite2 = versNous(1, 0); let c = 0; for (let k = 0; k < q.s.n; k++) c += q.s.p[k * 3] * droite2.x + q.s.p[k * 3 + 2] * droite2.z; c /= q.s.n;
    q.vent = versNous(Math.sign(c || 1), -.35 + Math.random() * .5).normalize(); for (const k of q.tenus || q.s.fixe.keys()) q.s.lancer(k, q.vent.x * force, .5, q.vent.z * force, PAS);
  }
  function detacher(q) { // tombé : il ne tourne plus avec le paquet
    const { c, s } = sens; for (const l of [q.s.p, q.s.o]) for (let a = 0; a < l.length; a += 3) { const x = l[a], z = l[a + 2]; l[a] = x * c + z * s; l[a + 2] = z * c - x * s; }
    paquet.add(q.g); q.s.dessiner();
  }
  const autour = boules.map((b) => [...b]); function boulesVues() { const { c, s } = sens; boules.forEach(([x, , z], i) => { autour[i][0] = x * c - z * s; autour[i][2] = x * s + z * c; }); return autour; } // les boules, vues depuis le paquet qui tourne
  function avancerFeuille(q, h) {
    const { s } = q; q.t += h;
    if (q.etat === 1) {
      const kAvant = q.k; if (q.main) q.k += (Math.min(1, q.veut) - q.k) * Math.min(1, h * 14); else if (q.auto) q.k += h * .85; q.bruit += q.k - kAvant; if (q.bruit > .2 && t - dernier > .38) { q.bruit = 0; craquer(.75); }
      if (!q.main && !q.auto && q.k > .22 && !emb.aire() && (q.attend = (q.attend || 0) + h) > .9) finir(q); // plus rien autour : il tombe de son poids
      const tenue = q.main || q.auto;
      const [dp, dq] = q.d, av = q.k * (q.b - q.a + .5), long = Math.min(av, 1.5) * .84, p = (q.a + av) * dp - q.l0 * dq, v = (q.a + av) * dq + q.l0 * dp;
      q.sur(p, v, a1); q.sur(p + dp * .02, v + dq * .02, a2).sub(a1).normalize(); if (a2.lengthSq() < .5) a2.set(0, 1, 0); emb.dehors(q, v, a3); a4.crossVectors(a3, a2).normalize(); a1.addScaledVector(a2, long * .42).addScaledVector(a3, long * .9 + .05); a1.y = Math.max(.12, a1.y);
      if (q.main && q.doigt) { q.sur(p, v, c1); viser(...q.doigt); const w = tourne.localToWorld(a1.clone()), f = cam.getWorldDirection(V()), prof = w.clone().sub(cam.position).dot(f) / rayon.ray.direction.dot(f), but = tourne.worldToLocal(rayon.ray.at(prof, V())); a1.lerp(but, .75); const loin = a1.distanceTo(c1), maxi = Math.max(.12, Math.min(av, 2.4) * .93); if (loin > maxi) a1.lerpVectors(c1, a1, maxi / loin); a1.y = Math.max(.1, a1.y); } // le bout du papier reste sous le doigt
      if (tenue) for (const k of q.tenus) { const l = (q.la[k] - q.l0) * .55 * q.mir, r = q.sl[k] - q.a, b = k * 3, m = Math.min(1, h * 26); s.fixe[k] = 1; s.poser(k, s.p[b] + (a1.x + a4.x * l - a2.x * r * .8 - s.p[b]) * m, s.p[b + 1] + (a1.y + a4.y * l - a2.y * r * .8 - s.p[b + 1]) * m, s.p[b + 2] + (a1.z + a4.z * l - a2.z * r * .8 - s.p[b + 2]) * m); }
      let colles = 0; for (let k = 0; k < s.n; k++) if (s.fixe[k]) { if (q.sl[k] - q.a + Math.abs(q.la[k] - q.l0) * .3 + q.br[k] < av) s.fixe[k] = 0; else colles++; } if (tenue) for (const k of q.tenus) s.fixe[k] = 1; else for (const k of q.tenus) if (q.sl[k] - q.a < av) s.fixe[k] = 0;
      if (!colles || q.k > .985) { if (main === q) { main = null; q.main = false; } tomber(q, 2.6); for (const m of emb.miettes(1.15 * emb.largeur, .72)) tomber(m, .9); setTimeout(() => jeu.son('froisse', .45), 350); }
    } else if (q.t < 1.6 && q.vent) for (let k = 0; k < s.n; k++) if (s.p[k * 3 + 1] > .5) { s.o[k * 3] -= q.vent.x * .0011; s.o[k * 3 + 2] -= q.vent.z * .0011; }
    s.pas(h, { gravite: 5.4, air: .978, boite: { e: CL / 2 + .012, y: HT - .018, ...(q.etat === 2 && sens) }, sol: .02, boules: q.etat === 1 && !niv ? boulesVues() : null, relief: q.etat === 2 ? reliefPour(q) : null });
  }
  /* faire tourner le paquet : il suit le doigt, puis se cale sur un quart de tour */
  let angle = 0, angleVeut = 0, angle0 = 0, vitA = 0, enMain = false, envie = 0, xT = 0, sens = { c: 1, s: 0 }; const QUART = Math.PI / 2;
  function tournerAvec(x) { angleVeut = angle0 + (x - xT) * 2 * cam.position.distanceTo(paquet.position) * Math.tan(cam.fov * Math.PI / 360) / canvas.clientHeight * 1.35 / ech; }
  function lacherPaquet() { enMain = false; const n = (angleVeut - angle0) / QUART + borne(Math.abs(vitA) / 9) * Math.sign(vitA) * .6; angleVeut = (Math.round(angle0 / QUART) + (Math.abs(n) > .13 ? Math.sign(n) * Math.max(1, Math.round(Math.abs(n))) : 0)) * QUART; }
  function pivoter(dt) {
    if (etape !== 2) return; const attachees = emb.bandes.some((q) => q.etat < 2), encore = emb.aire() > 0 || attachees, cherche = encore && !enMain && !main && !emb.bandes.some((q) => q.etat < 2 && (q.auto || enVue(q))) && !emb.aire(vues);
    if (!encore && enMain) lacherPaquet(); if (!encore && emb.bandes.every((q) => q.t > .5)) angleVeut = Math.round(angle / (4 * QUART)) * 4 * QUART; // tout est déchiré : le paquet se remet de face
    if (enMain) { const a = angle; angle += (angleVeut - angle) * Math.min(1, dt * 22); if (dt) vitA += ((angle - a) / dt - vitA) * Math.min(1, dt * 14); }
    else { const vm = encore ? 5 : 2.7, ve = Math.max(-vm, Math.min(vm, (angleVeut - angle) * (encore ? 7 : 4.5))), am = (encore ? 34 : 8) * dt; vitA += Math.max(-am, Math.min(am, ve - vitA)); if (Math.abs(angleVeut - angle) < .004 && Math.abs(vitA) < .06) { angle = angleVeut; vitA = 0; } else angle += vitA * dt; }
    envie += ((cherche && Math.abs(angleVeut - angle) < .02 && !calme ? 1 : 0) - envie) * Math.min(1, dt * 2.5); const vraiA = angle + envie * .075 * Math.sin(t * 2.4); // il se balance un peu : « tourne-moi »
    if (Math.abs(vitA) > .02) for (const { s } of [...niveaux[niv].souples, ...emb.bandes.filter((q) => q.etat === 2)]) if (s.calme) for (let a = 0; a < s.n * 3; a += 3) if (s.p[a] ** 2 + s.p[a + 2] ** 2 < 2.6) { s.calme = 0; break; } // ses coins poussent ce qui traîne autour
    if (Math.abs(vraiA - tourne.rotation.y) > 1e-5) { tourne.rotation.y = vraiA; tourne.updateMatrixWorld(true); sens = { c: Math.cos(vraiA), s: Math.sin(vraiA) }; }
  }

  function avancer() { // au clavier, Entrée suffit à chaque étape
    if (etape === 0 && prise !== 2) { milieuFin(depart); cible.copy(depart); prise = 2; auto = 0; detendre(); jeu.son('ruban', .8); } else if (etape === 2) { const q = pendantes()[0], ou = emb.prochain(vues); if (q) finir(q); else if (ou) dechirer(ou, [0, 1], false); else if (emb.aire()) angleVeut += 2 * QUART; } else if (etape === 3) soulever(1); else if (etape === 5) lache = true;
  }
  const finir = (q) => { q.auto = true; for (const k of q.tenus) q.s.fixe[k] = 1; };
  let parti = false; function soulever(v) { if (parti) return; if (v > .06 && !posee) { posee = true; jeu.son('couvercle', .9); } veutLevee = v; }
  function brancher(zone) {
    let x0 = 0, y0 = 0, xv = 0, yv = 0, bas = false, glisse = false, debut = null, quand = 0; zone.style.touchAction = 'none';
    const lacher = () => { if (main) { main.main = false; if (Math.max(main.k, main.veut) > (main.b - main.a > 1.7 ? .78 : .4)) finir(main); main = null; } }; // ne tient plus que par un fil : ça cède
    zone.onpointerdown = (e) => { lacher(); quand = etape; bas = true; glisse = false; x0 = xv = e.clientX; y0 = yv = e.clientY; try { zone.setPointerCapture(e.pointerId); } catch {} if (etape === 0 && prise !== 2) saisir(x0, y0); debut = etape === 2 ? { ...sousLeDoigt(x0, y0) } : null; };
    zone.onpointermove = (e) => { if (!bas) return; const d = Math.hypot(e.clientX - x0, e.clientY - y0); if (d > 12 && !glisse) { glisse = true; if (etape === 0) jeu.son('ruban', .8); }
      if (prise === 1) suivre(e.clientX, e.clientY);
      if (etape === 2 && prise !== 1) {
        if (main) tirerLaBande(main, e.clientX, e.clientY);
        else if (enMain) tournerAvec(e.clientX);
        else if (!debut) { debut = { ...sousLeDoigt(e.clientX, e.clientY) }; x0 = e.clientX; y0 = e.clientY; }
        else if (!debut.fait && d > 13) {
          const dx = Math.abs(e.clientX - x0), dy = Math.abs(e.clientY - y0);
          if (debut.q || debut.papier) { let q = debut.q; if (!q) { const l = emb.versPlan(rayonLocal(e.clientX, e.clientY), debut.k); q = dechirer(debut, l ? [l[0] - debut.u, l[1] - debut.v] : [0, y0 - e.clientY], true); } if (q.etat === 1) { pincer(q, x0, y0); tirerLaBande(q, e.clientX, e.clientY); } debut = { fait: true }; }
          else if (dy >= dx) { const la = sousLeDoigt(e.clientX, e.clientY); if (la && (la.papier || la.q)) { debut = la; x0 = e.clientX; y0 = e.clientY; } } // parti du bord, il arrive sur le papier
          else if (emb.aire() || emb.bandes.some((q) => q.etat < 2)) { enMain = true; xT = e.clientX; angle0 = angleVeut = angle; envie = 0; jeu.consigne(''); }
        }
      }
      const tirage = borne((y0 - e.clientY) / Math.min(230, zone.clientHeight * .28)); if (etape === 3) soulever(tirage); if (etape === 5 && quand === 5 && !lache) veutOuvert = tirage * .9; };
    zone.onpointerup = zone.onpointercancel = (e) => { if (!bas) return; bas = false; lacher(); if (enMain) lacherPaquet(); const touche = !glisse && e.type === 'pointerup';
      if (prise === 1 && etape > 0) { prise = 0; const s = bout.s; s.calme = 0; for (let k = s.n - 3; k < s.n; k++) s.fixe[k] = 0; }
      else if (etape === 0 && prise === 1) { if (tire > .86) { prise = 2; auto = tire * .9; depart.copy(cible); } else { prise = 0; if (touche) jeu.consigne('Garde le doigt appuyé, et tire'); } }
      else if (etape === 3) { { const oui = Math.max(levee, veutLevee) > .4; soulever(oui ? 1 : 0); parti = oui; } if (touche) jeu.consigne('Fais glisser le couvercle vers le haut'); }
      else if (etape === 5 && quand === 5) { if (Math.max(ouvert, veutOuvert) > .3) lache = true; else veutOuvert = 0; if (touche) jeu.consigne('Fais glisser le rabat vers le haut'); }
      else if (touche && etape === 2) { oisif = 2; jeu.consigne(debut?.papier || debut?.q ? 'Fais glisser ton doigt pour déchirer' : emb.aire(vues) || pendantes().some(enVue) ? 'Continue de déchirer' : 'Fais glisser ton doigt pour tourner le paquet'); } };
    zone.onclick = (e) => { if (e.detail === 0) avancer(); };
  }

  // Appareil lent : on baisse la finesse de l'image plutôt que la fluidité.
  let lentes = 0, comptees = 0; const mesurer = (d) => { if (d > .5 || document.hidden) return; comptees++; if (d > .03) lentes++; if (comptees === 24) { if (lentes > 14 && finesse > .45) { finesse *= .72; taille(); } comptees = lentes = 0; } };
  rendu.shadowMap.autoUpdate = false; rendu.shadowMap.needsUpdate = true;

  function relier(a, ra, b, rb) { // deux morceaux du même ruban restent attachés
    const pa = a.p, pb = b.p, A = ra * a.nx * 3, B = rb * b.nx * 3, d = (i, j) => Math.hypot(pa[A + i * 3] - pb[B + j * 3], pa[A + i * 3 + 1] - pb[B + j * 3 + 1], pa[A + i * 3 + 2] - pb[B + j * 3 + 2]), droit = d(0, 0) + d(2, 2) <= d(0, 2) + d(2, 0);
    for (let i = 0; i < 3; i++) for (let c = 0; c < 3; c++) { const x = A + i * 3 + c, y = B + (droit ? i : 2 - i) * 3 + c, m = (pa[x] + pb[y]) / 2; pa[x] += (m - pa[x]) * .4; pb[y] += (m - pb[y]) * .4; }
    if (a.calme < 40 || b.calme < 40) a.calme = b.calme = Math.min(a.calme, b.calme);
  }
  function tenirBout(h) { // le bout du ruban reste entre les doigts
    const s = bout.s, d = (s.ny - 1) * 3; if (!prise) { for (let i = 0; i < 3; i++) s.fixe[d + i] = 0; return; }
    if (etape === 0) { milieuFin(finBout); s.etire = Math.min(2.6, Math.max(s.etire, (S / 2 + Math.hypot(finBout.x, finBout.y - HT, finBout.z - S / 2)) / 2.05 * 1.02)); }
    for (let i = 0; i < 3; i++) { s.fixe[d + i] = 1; finBout.fromArray(s.p, (d + i) * 3); const vx = cible.x + (i - 1) * .15, f = Math.min(1, h * 22); s.poser(d + i, finBout.x + (vx - finBout.x) * f, finBout.y + (cible.y - finBout.y) * f, finBout.z + (cible.z - finBout.z) * f); }
    s.calme = 0;
  }
  function matiere(h) { // un petit pas de temps pour tout ce qui est souple
    const paquetPlein = { e: S / 2 + .012, y: HT + .012 }, nue = { e: CL / 2 + .02, y: HT - .01 };
    if (etape === 0) {
      if (prise === 2) { auto += h; const k = doux(borne(auto / 1.15)); cible.copy(depart).add(V(-.35 * k, -.15 * k + .25 * Math.sin(k * Math.PI), 2.3 * k)); }
      const loin = prise ? cible.distanceTo(prise === 1 ? depart : V().fromArray(bout.s.repos, ((bout.s.ny - 1) * 3 + 1) * 3)) : 0; const veut = prise === 2 ? Math.max(tire, borne(auto / 1.05)) : prise === 1 ? Math.max(tire, borne(tire0 + loin / 1.4)) : tire; tire += (veut - tire) * Math.min(1, h * 16);
      tenirBout(h);
      if (tire > .965) return lacherRuban();
    }
    const m = etape < 2 ? paquetPlein : etape < 4 ? { ...nue, ...sens } : { e: C / 2 + .02, y: H };
    if (niv) ; else if (etape === 0) bouts.forEach(({ s }, i) => s.pas(h, { gravite: 7, air: .95, boite: { e: S / 2 + .035, y: HT + .035 }, sol: .04 + i * .006 }));
    else { if (prise === 1) tenirBout(h); surDessus = 0; souples.forEach((b, i) => { if (b.s.calme >= 40) return; if (etape < 3 && glisser(b, h)) surDessus++; b.s.pas(h, { gravite: 7, air: .985, boite: m, boules, sol: .014 + i * .006 }); }); relier(souples[6].s, 0, souples[5].s, 0); relier(souples[7].s, 15, souples[4].s, 0); }
    if (emb.bandes.length && compteur++ % 8 === 0) refaireRelief(); for (const q of [...emb.bandes]) { if (q.etat === 1 && (q.main || q.auto || (q.k > .22 && !emb.aire()))) q.s.calme = 0; if (q.s.calme < 40) avancerFeuille(q, h); } // une bande endormie se réveille dès qu'on la touche
  }
  /* la boîte vide s'ouvre comme une fleur : ses murs tombent à plat, et on s'approche du paquet suivant */
  const range = [[-2.45, -2.2], [1.7, -1.5]].map(([x, z], n) => { const p = versNous(x, z).divideScalar(niveaux[n].ech); return [p.x, p.z]; }); range.push([-1.25, -2.45]); // où l'on pose chaque couvercle : sur les côtés, pour garder la vue
  let tMur = 0, ech = 1, sol = 0; const COUCHE = 1.5;
  function tomberMurs(dt) {
    const N = niveaux[niv], b = C / 2 - .015; tMur += dt; let bouge2 = false;
    for (const m of N.murs) { if (tMur < m.retard || m.pose) continue; bouge2 = true; m.v += (1.6 + 10 * Math.sin(m.a)) * dt; m.a += m.v * dt; if (m.a > COUCHE) { m.a = COUCHE; if (m.v > 1.2) { jeu.son('pose', .42); vibre(9); m.v *= -.16; } else m.pose = true; } m.axe.rotation.x = m.a; }
    if (bouge2) for (const { s } of [...N.souples, ...N.emb.bandes]) { let touche = false; for (const { a: an, n: [nx, nz] } of N.murs) if (an > .2) { const cot = 1 / Math.tan(an), loin = N.Hm * Math.sin(an) + .03; for (let a = 0; a < s.n * 3; a += 3) { const d = s.p[a] * nx + s.p[a + 2] * nz - b; const hors = Math.max(0, d - loin, Math.abs(s.p[a] * nz - s.p[a + 2] * nx) - C / 2, -d); if (hors > .3 || d < -.1) continue; const y = Math.max(.003, Math.min(d, loin) * cot - .02) + hors * .4; if (s.p[a + 1] > y) { s.p[a + 1] = s.o[a + 1] = y; touche = true; } } } if (touche) s.dessiner(); } // les papiers se font aplatir dessous
    const z = doux(borne((tMur - .7) / 1.35)), S2 = niveaux[niv + 1]; ech = N.ech + (S2.ech - N.ech) * z; sol = N.y + (S2.y - N.y) * z;
    if (tMur > 2.1) { passerA(niv + 1); etape = 2; tEtape = tMur = 0; angle = angleVeut = vitA = envie = 0; sens = { c: 1, s: 0 }; levee = veutLevee = 0; posee = lourd = parti = false; tCouvercle = -1; oisif = -1.6; refaireRelief(); jeu.consigne(niv === 1 ? 'Encore un paquet ?!' : 'Et encore un ! Promis, c\'est le dernier'); }
  }

  const penche = new T.Quaternion().setFromEuler(new T.Euler(-.17, 0, 0)), enQ = new T.Quaternion(), haut = V(), avant3 = V(), droite = V(), couchee = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2 + .1, .05, .32)), face = new T.Quaternion(), repos = V(.02, H - .2, .05), devant = V();
  function image(now) {
    if (!vivant) return; const reel = (now - avant) / 1000, dt = Math.max(0, Math.min(.08, reel)); avant = now; if (!manuel) mesurer(reel); t += dt; tEtape += dt; if (tCouvercle >= 0) tCouvercle += dt;
    reste += dt; while (reste >= PAS) { reste -= PAS; matiere(PAS); }
    if (etape === 1 && tEtape > .9 && (!surDessus || tEtape > 3)) { etape = 2; tEtape = 0; jeu.consigne('Déchire le papier'); }
    pivoter(dt); if (etape === 2 && !emb.aire() && emb.bandes.every((q) => q.etat === 2 && q.t > .9) && angle === angleVeut && !enMain) { if (niv < 2) niveaux[niv + 1].paquet.visible = true; angle = angleVeut = tourne.rotation.y = 0; tourne.updateMatrixWorld(true); sens = { c: 1, s: 0 }; etape = 3; tEtape = 0; jeu.consigne('Soulève le couvercle'); }
    if (etape === 3) { levee += (veutLevee - levee) * Math.min(1, dt * (veutLevee === 1 ? 3 : 10)); if (levee > .93) { etape = 4; tCouvercle = 0; jeu.consigne(''); } } if (etape === 8) tomberMurs(dt); const LV = niv < 2 ? 1.2 : .95;
    suit += ((prise === 1 || main ? 0 : 1) - suit) * Math.min(1, dt * 3); cx += (px - cx) * Math.min(1, dt * 3); cy += (py - cy) * Math.min(1, dt * 3);
    const o = tCouvercle < 0 || niv < 2 ? 0 : doux(borne(tCouvercle / 2.6)), kx = Math.tan(cam.fov * Math.PI / 360), dist = Math.max(4.3 / (2 * kx), 3.7 / (2 * kx * cam.aspect)) * (1 - .08 * o) * ech, az = (calme ? 0 : Math.sin(t * .32) * .05) + cx * .16 * suit, el = .4 + o * .2 - cy * .06 * suit;
    cam.position.set(Math.sin(az) * Math.cos(el) * dist, sol + 1.1 * ech + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist); cam.lookAt(0, sol + (1.2 + o * .2) * ech, 0); if (soleil.shadow.focus !== Math.min(1, ech * 1.3)) { soleil.shadow.focus = Math.min(1, ech * 1.3); soleil.shadow.normalBias = .02 * ech; soleil.target.position.y = .6 * ech; } cam.updateMatrixWorld();

    if (etape === 0) { if (!prise && !calme && t % 5.5 > 4.6 && t % 5.5 < 5) for (let i = 0; i < 6; i++) bout.s.o[((bout.s.ny - 1 - (i >> 1)) * 3 + i % 3) * 3 + 2] -= .0016;
      if (Math.abs(tire - tireVu) > .002) { tireVu = tire; const k = 1 - borne(tire / .84), n = doux(borne((tire - .66) / .3)); boucleA.visible = k > .03; if (boucleA.visible) bande(boucle(k), axeB, (u) => largeurB(u) * Math.min(1, .35 + k * 2.2), { ...optB, plis: .03 * k, g0: boucleA.geometry }); bande(nouer(n), axeN, largeurN, { ...optN, g0: noeud.geometry }); } }
    if (etape === 0) for (const b of bouts) b.s.dessiner(true); else if (!niv) for (const b of souples) if (b.s.calme < 40) b.s.dessiner(b.fente); for (const q of emb.bandes) if (q.s.calme < 40) emb.dessiner(q);
    if (etape === 2) { // on dit quoi faire après un petit moment sans rien
      const attachees = pendantes(), vues2 = emb.aire(vues) > 0 || attachees.some(enVue), attend = vues2 ? 1.8 : .5; if (main || enMain || vitA || !(emb.aire() || attachees.length) || emb.bandes.some((f) => f.auto && f.etat === 1)) oisif = Math.min(oisif, 0); else if ((oisif += dt) > attend && oisif - dt <= attend) jeu.consigne(!vues2 ? 'Tourne le paquet' : emb.bandes.length ? 'Continue de déchirer' : niv ? 'Déchire, dans le sens que tu veux' : 'Déchire le papier');
    }

    if (etape === 3) { const l = doux(levee); couvercle.position.set(0, Y0 + l * LV, 0); couvercle.rotation.set(-l * .07, 0, l * .035); }
    if (tCouvercle >= 0) { // la main pose le couvercle derrière, sur la table
      const T1 = tCouvercle, c = doux(borne(T1 / 1)), d = doux(borne((T1 - .72) / .75)); const [xc, zc] = range[niv]; couvercle.position.set(xc * c, (Y0 + LV + Math.sin(c * Math.PI) * .12) * (1 - d) + (niv ? .12 : 0) * d, zc * c); couvercle.rotation.set(-.07 * (1 - d), c * .3, .035 * (1 - d) + Math.sin(c * Math.PI) * .06);
      if (T1 > 1.36 && !lourd) { lourd = true; jeu.son('pose', .7); vibre(12); }
      if (niv < 2) { if (T1 > 1.5 && etape === 4) { etape = 8; tMur = 0; } }
      else {
      const z = doux(borne((T1 - 1.1) / 1.7)); if (z > 0 && !prisEnv) { prisEnv = true; jeu.son('froisse', .35); }
      const L = Math.max(0, tLettre), sort = doux(borne((L - .05) / .95)), part = borne((L - .9) / .85), inv = enQ.copy(paquet.quaternion).invert(); face.copy(inv).multiply(cam.quaternion); haut.set(0, 1, 0).applyQuaternion(face);
      devant.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(dist * .56).add(cam.position); paquet.worldToLocal(devant); devant.addScaledVector(haut, -.16 * doux(borne(ouvert * 1.4)) - .34 * sort);
      enveloppe.position.lerpVectors(repos, devant, z); enveloppe.position.y += Math.sin(z * Math.PI) * .3; enveloppe.quaternion.slerpQuaternions(couchee, enQ.copy(face).multiply(penche), doux(borne(z * 1.15)));
      if (T1 > 2.9 && etape === 4) { etape = 5; tEtape = 0; jeu.consigne('Ouvre la lettre'); }
      if (etape === 5) { // le rabat suit le doigt ; la cire résiste un peu, puis elle lâche
        ouvert = lache ? Math.min(1, ouvert + dt * 1.15) : ouvert + (veutOuvert - ouvert) * Math.min(1, dt * 11); plierRabat(ouvert);
        if (ouvert > .16 && !decolle) { decolle = true; jeu.consigne(''); jeu.sortie(); jeu.son('lettre', .9); vibre([12, 30, 14]); }
        if (ouvert > .985) { plierRabat(1); if (lettrePerimee) { lettrePerimee = false; plierLettre(jeu.lettre()); } etape = 6; tLettre = 0; feuillet.visible = true; }
      }
      if (decolle && lettre) { // la feuille pliée glisse hors de l'enveloppe, vient vers nous et se déplie
        feuillet.visible = true; if (etape === 6) tLettre += dt; const vers = doux(borne((L - .8) / 1.05)), a = doux(borne((L - 1.4) / 1.05)), b = doux(borne((L - 1.9) / 1.05)), plat = doux(borne((L - 2.8) / .5)), l = lettre;
        feuillet.position.set(0, -EH + .035 + l.hp / 2 + sort * (EH * 2 - .01), -.006).applyQuaternion(enveloppe.quaternion).add(enveloppe.position);
        const pas = l.w / l.l, D = pas * canvas.clientHeight / (2 * kx); avant3.set((l.x - canvas.clientWidth / 2) * pas, (canvas.clientHeight / 2 - l.y) * pas + l.decale, -D).multiplyScalar(ech).applyQuaternion(cam.quaternion).add(cam.position); paquet.worldToLocal(avant3);
        feuillet.position.lerp(avant3, vers); feuillet.quaternion.copy(enveloppe.quaternion).slerp(face, vers); enveloppe.position.addScaledVector(haut, -3.4 * part * part);
        deplier(a, b, plat); l.net.opacity = borne((L - 2.9) / .4); if (L > 1.35 && !deplie) { deplie = true; jeu.son('deplie', .8); }
        if (L > 3.4 && etape === 6) { etape = 7; jeu.fini(); }
      }
      }
    }

    for (const s of lampions) s.material.opacity = s.userData.b * (.72 + .28 * Math.sin(t * s.userData.v + s.userData.p));
    grains.forEach((g, i) => { const f = .14 + .12 * Math.sin(t * 2 + g.a * 5); pp[i * 3] = g.x + Math.sin(t * .4 + g.a) * .25; pp[i * 3 + 1] = .2 + (g.y + t * g.v) % 4.5; pp[i * 3 + 2] = g.z; pc[i * 3] = f; pc[i * 3 + 1] = f * .66; pc[i * 3 + 2] = f * .24; });
    pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true; rendu.shadowMap.needsUpdate = etape > 0 || prise > 0 || t < 1; rendu.render(scene, cam); if (!arretImage) requestAnimationFrame(image);
  }
  let oisif = 0, tireVu = 0, lourd = false, prisEnv = false, decolle = false; enveloppe.position.copy(repos); enveloppe.quaternion.copy(couchee); enveloppe.visible = true; image(avant + 16);
  return {
    jouer(j) { jeu = { ...jeu, ...j }; if (jeu.lettre) { plierLettre(jeu.lettre()); addEventListener('resize', perimer); feuillet.visible = true; } for (const b of souples) b.m.visible = true; for (const n of niveaux) n.paquet.visible = true; rendu.shadowMap.needsUpdate = true; rendu.render(scene, cam); feuillet.visible = false; souples.slice(6).forEach((b) => { b.m.visible = false; }); for (const n of niveaux) n.paquet.visible = n === niveaux[0]; /* préparée d'avance, pour ne pas saccader à l'ouverture */ brancher(j.zone); jeu.consigne('Tire sur le ruban'); }, avancer,
    essai(secondes) { manuel = arretImage = true; const n = Math.max(1, Math.round(secondes * 30)); for (let i = 0; i < n; i++) image(avant + 1000 / 30); return { etape, tire: +tire.toFixed(2), niveau: niv, papier: emb.aire(), bandes: emb.bandes.length }; }, // pour les essais
    pause() { arretImage = true; }, sansLettre() { feuillet.visible = false; rendu.render(scene, cam); }, qualite: () => finesse,
    arreter() { vivant = false; removeEventListener('resize', taille); removeEventListener('resize', perimer); removeEventListener('pointermove', bouge); scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.alphaMap?.dispose(); m.dispose(); } }); fond?.dispose(); rendu.dispose(); rendu.forceContextLoss(); },
  };
}
