// Le paquet cadeau en 3D : papier brillant à étoiles dorées, ruban de satin, guirlandes floues.
import * as T from './lib/three.module.js';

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
function matierePapier(maxAniso) {
  const L = 1024, tex = (c, srgb) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const couleur = tex(toile(L, L, (x) => { x.fillStyle = '#8c0e24'; x.fillRect(0, 0, L, L); x.fillStyle = '#ffdf96'; motif(x, L); }), true);
  const reglage = tex(toile(L, L, (x) => { x.fillStyle = 'rgb(0,112,0)'; x.fillRect(0, 0, L, L); x.fillStyle = 'rgb(0,78,170)'; motif(x, L); }));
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
function bande(chemin, axe, largeur, { n = 90, m = 10, plis = 0, fente = 0 } = {}) {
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
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function avecCible(g, cible) { g.morphAttributes.position = [cible.attributes.position]; g.morphAttributes.normal = [cible.attributes.normal]; return g; }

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
  const dedans = new T.PointLight('#ffb95a', 0, 4.5, 2); dedans.position.set(0, 1.75, .1);

  const bois = matiereBois(aniso); bois.transparent = true; { const u = new T.CanvasTexture(toile(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 30, 128, 128, 126); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#bbb'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); })); bois.alphaMap = u; }
  const table = new T.Mesh(new T.CircleGeometry(11, 64), bois); table.rotation.x = -Math.PI / 2; table.rotation.z = .24; table.receiveShadow = true; scene.add(table);

  /* le paquet */
  const papier = matierePapier(aniso), satin = matiereSatin('#e9cf9c'), paquet = new T.Group(); paquet.rotation.y = -.56; scene.add(paquet); paquet.add(dedans);
  const C = 2, H = 1.45, HL = .42, CL = 2.13, LR = .4; // côté, hauteur, couvercle, largeur du ruban
  const pose = (m, ombre = true) => { m.castShadow = ombre; m.receiveShadow = true; return m; };
  const caisse = pose(new T.Mesh(boiteArrondie(C, H, C, .035, 1.35, true), papier)); caisse.position.y = H / 2; paquet.add(caisse);
  const interieur = new T.Mesh(new T.BoxGeometry(C - .05, H - .03, C - .05), new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, toneMapped: false })); { const p = interieur.geometry.attributes.position, c = new Float32Array(p.count * 3), bas = new T.Color('#ffd27a'), haut = new T.Color('#8a3a14'); for (let i = 0; i < p.count; i++) (p.getY(i) < 0 ? bas : haut).toArray(c, i * 3); interieur.geometry.setAttribute('color', new T.BufferAttribute(c, 3)); } interieur.position.y = H / 2 + .005; { const i = [...interieur.geometry.index.array]; interieur.geometry.setIndex(i.slice(0, 12).concat(i.slice(18))); } paquet.add(interieur);
  const couvercle = new T.Group(), Y0 = H - .1; couvercle.position.y = Y0; paquet.add(couvercle);
  const capot = pose(new T.Mesh(boiteArrondie(CL, HL, CL, .045, 1.35), papier)); capot.position.y = HL / 2; couvercle.add(capot);

  /* le ruban */
  const ruban = new T.Group(), cotes = []; paquet.add(ruban); ruban.position.y = Y0 + HL; const tirables = [];
  const plate = (l, h) => { const g = new T.PlaneGeometry(l, h, 10, 24), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const s = p.getX(i) / l * 2; p.setZ(i, .014 * (1 - s * s) + .004); u.setXY(i, p.getY(i), p.getX(i) / l + .5); } g.computeVertexNormals(); return g; };
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, haut = pose(new T.Mesh(plate(LR, CL / 2), satin)), g = new T.Group();
    haut.rotation.set(-Math.PI / 2, 0, 0); haut.position.set(0, .006, CL / 4); g.add(haut); g.rotation.y = a; ruban.add(g); tirables.push(g);
    const bord = new T.Group(), b1 = pose(new T.Mesh(plate(LR, HL + .02), satin)), b2 = pose(new T.Mesh(plate(LR, H - .1), satin)); b1.position.set(0, Y0 + HL / 2, CL / 2 + .004); b2.position.set(0, (H - .1) / 2, C / 2 + .004); bord.add(b1, b2); bord.rotation.y = a; paquet.add(bord); cotes.push(bord);
  }
  const boucles = [], axeDe = (a) => V(-Math.sin(a), 0, Math.cos(a)), sens = (a) => V(Math.cos(a), 0, Math.sin(a));
  const relache = (a, L, ph) => (t) => sens(a).multiplyScalar(t * L * 2.1).add(V(0, .05 + .07 * Math.sin(t * 10 + ph) * (1 - t * .5) - Math.max(0, t * L * 2.1 - 1.02) * .9, 0)).addScaledVector(axeDe(a), .12 * Math.sin(t * 5 + ph));
  const boucle = (deg, L, ep, leve, w) => {
    const a = deg * Math.PI / 180, inc = entre(-.12, .12), axe = () => axeDe(a).add(V(0, inc, 0));
    const forme = (t) => { const s = Math.sin(Math.PI * t); return sens(a).multiplyScalar(L * s ** .8).add(V(0, .06 + leve * s ** 1.3 + ep * Math.sin(2 * Math.PI * t) * .5 * (.35 + .65 * s), 0)); };
    const m = pose(new T.Mesh(avecCible(bande(forme, axe, (t) => w * (.34 + .66 * Math.sin(Math.PI * t) ** .7), { plis: .035 }), bande(relache(a, L, deg), () => axeDe(a), () => w)), satin)); ruban.add(m); boucles.push(m);
  };
  for (const [d, L, e, l, w] of [[4, 1.02, .66, .2, .42], [52, .93, .6, .2, .4], [128, .95, .6, .21, .4], [176, 1.02, .66, .2, .42], [232, .9, .58, .24, .4], [308, .9, .58, .24, .4], [30, .7, .56, .5, .37], [90, .66, .52, .46, .36], [150, .7, .56, .5, .37], [210, .66, .54, .52, .36], [270, .64, .54, .54, .36], [330, .66, .54, .52, .36]]) boucle(d, L, e, l, w);
  for (const [d, L] of [[72, 1.72], [112, 1.6], [20, 1.45]]) { // les deux bouts qui pendent
    const a = d * Math.PI / 180, r0 = 1.07 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const f = (t) => { const r = t * L, dep = Math.max(0, r - r0); return sens(a).multiplyScalar(Math.min(r, r0) + dep * .28).add(V(0, .05 + .09 * Math.sin(Math.min(1, r / r0) * Math.PI * 2.1) ** 2 - dep * .95, 0)).addScaledVector(axeDe(a), .1 * Math.sin(t * 5.2)); };
    const m = pose(new T.Mesh(avecCible(bande(f, () => axeDe(a), (t) => .3 * (.5 + .5 * Math.min(1, t * 4)), { fente: .16 }), bande(relache(a, L * .7, d), () => axeDe(a), () => .3, { fente: .16 })), satin)); ruban.add(m); boucles.push(m);
  }
  const coeur = pose(new T.Mesh(bande((t) => { const a = t * Math.PI * 2; return V(Math.sin(a) * .2, .46 + Math.cos(a) * .2, 0); }, () => V(0, 0, 1), () => .34), satin)); coeur.rotation.y = -.4; ruban.add(coeur);

  /* l'enveloppe */
  const enveloppe = new T.Group(); { const c = toile(768, 512, (x, L, h) => {
      const g = x.createLinearGradient(0, 0, L, h); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#efe0c4'); x.fillStyle = g; x.fillRect(0, 0, L, h); x.strokeStyle = '#c79a4a'; x.lineWidth = 5; x.strokeRect(20, 20, L - 40, h - 40);
      x.shadowColor = '#5a3a1a66'; x.shadowBlur = 16; x.shadowOffsetY = 5; x.fillStyle = '#fbf1dc'; x.beginPath(); x.moveTo(0, 0); x.lineTo(L / 2, h * .6); x.lineTo(L, 0); x.fill();
      const r = 58, y = h * .57; x.shadowBlur = 14; x.fillStyle = '#8a0f22'; x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, R = r + Math.sin(i * 1.9) * 4; x.lineTo(L / 2 + Math.cos(a) * R, y + Math.sin(a) * R); } x.fill(); x.shadowColor = 'transparent'; x.fillStyle = '#c43a4e'; x.beginPath(); x.moveTo(L / 2, y + 30); x.bezierCurveTo(L / 2 - 58, y - 8, L / 2 - 24, y - 44, L / 2, y - 14); x.bezierCurveTo(L / 2 + 24, y - 44, L / 2 + 58, y - 8, L / 2, y + 30); x.fill(); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; const f = new T.Mesh(new T.BoxGeometry(1.44, .96, .02), [0, 1, 2, 3, 4, 5].map((i) => new T.MeshStandardMaterial(i === 4 ? { map: t, roughness: .75 } : { color: '#f3e6cc', roughness: .8 }))); f.castShadow = true; enveloppe.add(f); }
  enveloppe.position.set(0, .7, 0); enveloppe.visible = false; paquet.add(enveloppe);

  /* autour : branches de sapin et boules */
  { const g = new T.ConeGeometry(.0105, .25, 4); g.translate(0, .125, 0); const n = 210, B = [[-.55, 2.02, .12, 1.6], [-.75, 1.72, -.32, 1.5], [.95, 2.1, 3, 1.5], [1.15, 1.8, 3.42, 1.5], [-1.5, .9, -.1, 1.8], [-1.6, -.2, -.5, 1.8], [1.7, .7, 3.1, 1.8], [1.7, -.5, 3.6, 1.9]], m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: '#fff', roughness: .62 }), n * B.length), o = new T.Object3D(), col = new T.Color(); let k = 0;
    const tige = new T.MeshStandardMaterial({ color: '#3a2415', roughness: .9 });
    for (const [x, z, a, L] of B) {
      const c = new T.QuadraticBezierCurve3(V(x, .07, z), V(x - Math.cos(a) * L * .5, .2, z + Math.sin(a) * L * .5 + .1), V(x - Math.cos(a) * L, .1, z + Math.sin(a) * L));
      scene.add(pose(new T.Mesh(new T.TubeGeometry(c, 16, .016, 5), tige)));
      for (let i = 0; i < n; i++) { const t = entre(.02, 1), p = c.getPoint(t), d = c.getTangent(t), r = entre(0, 6.283), cote = V(0, 1, 0).applyAxisAngle(d, r); o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().multiplyScalar(entre(.5, .95)).add(cote).normalize()); const s = (1.15 - t * .5) * entre(.75, 1.1); o.scale.set(1, s, 1); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k++, col.setHSL(entre(.33, .41), entre(.3, .5), hasard() > .86 ? .55 : entre(.09, .2))); }
    }
    pose(m); m.frustumCulled = false; scene.add(m);
    const boule = (x, z, r, c, ru, me) => { const b = pose(new T.Mesh(new T.SphereGeometry(r, 40, 28), new T.MeshStandardMaterial({ color: c, roughness: ru * .8, metalness: Math.max(me, .72) }))); b.position.set(x, r, z); const h = pose(new T.Mesh(new T.CylinderGeometry(r * .2, r * .22, r * .2, 16), new T.MeshStandardMaterial({ color: '#d9aa55', metalness: 1, roughness: .3 }))); h.position.set(x + r * .62, r * 1.72, z + r * .3); h.lookAt(b.position); h.rotateX(Math.PI / 2); scene.add(b, h); };
    boule(-1.28, 1.62, .27, '#b0142e', .14, .5); boule(-.72, 2.2, .19, '#e8bd66', .22, 1); boule(1.42, 1.72, .24, '#e8bd66', .16, 1); boule(1.02, 2.28, .15, '#b0142e', .14, .5); boule(2.3, .7, .33, '#b0142e', .14, .5); boule(-2.4, .5, .28, '#efe6d8', .22, .6); }

  /* guirlandes floues, poussière d'or, lueur */
  const rond = new T.CanvasTexture(toile(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,.62)'); g.addColorStop(.8, 'rgba(255,255,255,.7)'); g.addColorStop(.91, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
  const flou = new T.CanvasTexture(toile(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
  const lampions = []; for (let i = 0; i < 150; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: rond, color: new T.Color(['#ffb650', '#ffa53f', '#ffcf80', '#ff6a45', '#ffe0ae'][i % 5])  , blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); const f = i % 6, u = (Math.floor(i / 6) + .5) / 25 - .5; s.position.set(u * 24 + entre(-.35, .35), -.5 + f * 1.25 + Math.cos(u * 14 + f * 2.1) * .55 + entre(-.22, .22), -8.5 - (f % 3) * 1.3); s.scale.setScalar(entre(.28, .95)); s.userData = { b: entre(.1, .42), p: entre(0, 6.28), v: entre(.4, 1.5) }; scene.add(s); lampions.push(s); }
  const lueur = new T.Sprite(new T.SpriteMaterial({ map: flou, color: '#ff9a3a', blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); lueur.position.set(0, 1.7, 0); lueur.scale.set(4.6, 4.6, 1); scene.add(lueur);
  const N = 340, pg = new T.BufferGeometry(), pp = new Float32Array(N * 3), pc = new Float32Array(N * 3), grains = []; for (let i = 0; i < N; i++) grains.push(i < 70 ? { x: entre(-4, 4), y: entre(.2, 4.5), z: entre(-3, 3), a: entre(0, 6), v: entre(.04, .14), libre: true } : { a: entre(0, 6.283), r: entre(.1, .95), h: entre(1.3, 4.4), d: entre(0, .9), s: entre(-1.6, 1.6), f: entre(4, 13) });
  pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3)); const poudre = new T.Points(pg, new T.PointsMaterial({ map: flou, size: .13, vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); poudre.frustumCulled = false; scene.add(poudre);

  /* fond peint à la taille de l'écran */
  let finesse = 1, fond; const taille = () => {
    const L = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (!L || !h) return; rendu.setPixelRatio(Math.min(devicePixelRatio, L * h > 9e5 ? 1.5 : 2) * finesse); rendu.setSize(L, h, false); cam.aspect = L / h; cam.updateProjectionMatrix();
    fond?.dispose(); fond = new T.CanvasTexture(toile(256, Math.round(256 * h / L), (x, l, H2) => { const g = x.createLinearGradient(0, 0, 0, H2); g.addColorStop(0, '#1c0c16'); g.addColorStop(.4, '#4a1a22'); g.addColorStop(.65, '#2c1015'); g.addColorStop(1, '#170a0a'); x.fillStyle = g; x.fillRect(0, 0, l, H2); const c = x.createRadialGradient(l / 2, H2 * .42, 0, l / 2, H2 * .42, l * .8); c.addColorStop(0, 'rgba(214,112,48,.42)'); c.addColorStop(1, 'rgba(190,96,40,0)'); x.fillStyle = c; x.fillRect(0, 0, l, H2); })); fond.colorSpace = T.SRGBColorSpace; scene.background = fond; };
  taille(); addEventListener('resize', taille);

  /* mouvement */
  let tNoeud = -1, tCouvercle = -1, t0 = performance.now(), avant = t0, vivant = true, px = 0, py = 0, cx = 0, cy = 0, fini = null;
  const bouge = (e) => { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; }; addEventListener('pointermove', bouge);
  // Appareil lent : on baisse la finesse de l'image plutôt que la fluidité.
  let lentes = 0, vues = 0; const mesurer = (d) => { if (d > .5 || document.hidden) return; vues++; if (d > .03) lentes++; if (vues === 24) { if (lentes > 14 && finesse > .45) { finesse *= .72; taille(); } vues = lentes = 0; } };
  rendu.shadowMap.autoUpdate = false; rendu.shadowMap.needsUpdate = true;
  function image(now) {
    if (!vivant) return; const reel = (now - avant) / 1000, dt = Math.min(.12, reel), t = (now - t0) / 1000; avant = now; mesurer(reel); if (tNoeud >= 0) tNoeud += dt; if (tCouvercle >= 0) tCouvercle += dt;
    cx += (px - cx) * Math.min(1, dt * 3); cy += (py - cy) * Math.min(1, dt * 3);
    const o = tCouvercle < 0 ? 0 : doux(borne(tCouvercle / 2.6));
    const kx = Math.tan(cam.fov * Math.PI / 360), dist = Math.max(4.3 / (2 * kx), 3.7 / (2 * kx * cam.aspect)) * (1 - .1 * o), az = (calme ? 0 : Math.sin(t * .32) * .07) + cx * .2, el = .4 + o * .16 - cy * .07;
    cam.position.set(Math.sin(az) * Math.cos(el) * dist, 1.1 + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist); cam.lookAt(0, 1.2 + o * .42, 0);
    if (tNoeud < 0 && !calme) { const b = t % 5.5, k = b > 4.2 && b < 5.1 ? Math.sin((b - 4.2) * 28) * Math.sin((b - 4.2) / .9 * Math.PI) : 0; paquet.rotation.z = k * .014; ruban.scale.y = 1 + k * .02; } else { paquet.rotation.z = 0; ruban.scale.y = 1; }
    if (tNoeud >= 0) {
      const m = doux(borne(tNoeud / .95)), tire = borne((tNoeud - .62) / .85) ** 2; boucles.forEach((b, i) => { b.morphTargetInfluences[0] = doux(borne((tNoeud - i * .018) / .8)); }); coeur.scale.setScalar(Math.max(.001, 1 - m * 1.15));
      ruban.position.set(tire * 7.5, Y0 + HL + Math.sin(tire * Math.PI) * .5 - tire * .8, tire * 3.2); ruban.rotation.y = tire * .8; ruban.visible = tire < 1;
      cotes.forEach((c, i) => { const s = borne((tNoeud - .55 - i * .05) / .55) ** 2; c.scale.set(1 + s * .1, Math.max(.004, 1 - s), 1 + s * .12); c.visible = s < 1; });
    }
    if (tCouvercle >= 0) {
      const a = doux(borne(tCouvercle / .8)), b = doux(borne((tCouvercle - .45) / 1.25)); couvercle.position.set(-b * 2.75, Y0 + a * .95 - b * .98 * b, -b * .75); couvercle.rotation.set(-a * .16, b * .3, a * .13 + b * .92);
      const l = doux(borne((tCouvercle - .1) / .9)), v = 1 + Math.sin(t * 7) * .04; dedans.intensity = l * 5 * v; lueur.material.opacity = l * .42 * v;
      const e = 1 - (1 - borne((tCouvercle - .85) / 1.7)) ** 3; enveloppe.visible = tCouvercle > .5; enveloppe.position.set(0, .7 + e * 1.62, e * .35); enveloppe.rotation.set(-.12 * e, -paquet.rotation.y * e + (1 - e) * 1.1 + Math.sin(t * 1.2) * .06, Math.sin(t * 1.5) * .03);
      if (tCouvercle > 3.1 && fini) { fini(); fini = null; }
    }
    for (const s of lampions) s.material.opacity = s.userData.b * (.72 + .28 * Math.sin(t * s.userData.v + s.userData.p));
    grains.forEach((g, i) => { let x, y, z, f; if (g.libre) { y = .2 + (g.y + t * g.v) % 4.5; x = g.x + Math.sin(t * .4 + g.a) * .25; z = g.z; f = .22 + .2 * Math.sin(t * 2 + g.a * 5); } else { const u = tCouvercle < 0 ? -1 : borne((tCouvercle - .15 - g.d) / 3.4); if (u <= 0 || u >= 1) { f = 0; x = z = 0; y = -5; } else { const r = g.r * (.5 + u * 2.2), a = g.a + g.s * u * 2.4; x = Math.cos(a) * r; z = Math.sin(a) * r; y = 1.1 + g.h * (1 - (1 - u) ** 2.4) - u * u * .8; f = (1 - u) * (.65 + .35 * Math.sin(t * g.f + g.a)) * 1.5; } } pp[i * 3] = x; pp[i * 3 + 1] = y; pp[i * 3 + 2] = z; pc[i * 3] = f; pc[i * 3 + 1] = f * .66; pc[i * 3 + 2] = f * .24; });
    pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true; if ((tNoeud >= 0 && tNoeud < 2) || (tCouvercle >= 0 && tCouvercle < 4)) rendu.shadowMap.needsUpdate = true; rendu.render(scene, cam); if (!arretImage) requestAnimationFrame(image);
  }
  let arretImage = false; image(t0 + 16);
  return {
    denouer() { tNoeud = 0; }, soulever() { tNoeud = Math.max(tNoeud, 3); tCouvercle = 0; return new Promise((f) => { fini = f; setTimeout(f, 6000); }); },
    figer(n, c, s = 2) { arretImage = true; t0 = performance.now() - s * 1000; avant = t0 + s * 1000; tNoeud = n; tCouvercle = c; image(avant); }, // pour les essais
    pause() { arretImage = true; }, qualite: () => finesse,
    arreter() { vivant = false; removeEventListener('resize', taille); removeEventListener('pointermove', bouge); scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } }); fond?.dispose(); rendu.dispose(); rendu.forceContextLoss(); },
  };
}
