// Les à-côtés : fonds d'écran, vocaux, réactions, emojis, dessin, album, recherche, vider.
const THEMES = [ // nom, couleur d'accent, bandeau, bulles
  ['etoiles', 'Étoiles dorées', '#7d1128', '#5e0d1e,#8c1630', '#9c1833,#761026'], ['guirlandes', 'Guirlandes', '#8a2f1d', '#3b121b,#8a3420', '#a8442a,#7d2718'],
  ['aurore', 'Aurore boréale', '#0d5a5a', '#071a2e,#0f5862', '#14706c,#0b4a55'], ['foret', 'Forêt enneigée', '#2c4d5f', '#1f3a49,#47707f', '#3b6b7c,#284a5b'],
  ['montagnes', 'Montagnes', '#2f4c70', '#1e3654,#4a6a92', '#45648a,#2b4767'], ['mer', 'Coucher de soleil', '#6b2f62', '#2b2a5e,#a3446f', '#a8436b,#6b2f62'],
  ['lavande', 'Lavande', '#5b3a94', '#3f2a72,#7d56bd', '#7a55b8,#57378f'], ['petales', 'Cerisier', '#a83262', '#8a2450,#c94f7d', '#bb4573,#98305c'],
];
const EMOJIS = '😀 😂 🤣 😊 😍 😘 🥰 🤗 😉 😎 🤔 😮 😢 😭 😴 🤒 🥳 😇 🙄 😅 👍 👏 🙏 💪 👋 🤞 ❤️ 💕 💐 🌹 🌸 🌻 ☀️ 🌈 ❄️ ⛄ 🎄 🎁 🎅 ⭐ ✨ 🎉 🎂 🍰 🍫 ☕ 🍷 🍽️ 🐶 🐱 🐦 🦋 🏠 🚗 ✈️ 📞 📷 🎵'.split(' ');
const REACTIONS = '❤️ 😘 🥰 😂 😮 😢 👍 👏 🙏 🤗 💪 🎉 🌹 ☀️ ☕ 🎂 🎁 🎄'.split(' ');

export function brancherPlus(x) {
  const { $, el } = x, bouton = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
  document.querySelectorAll('[data-fermer]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
  document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }));

  /* réactions et actions sur un message */
  function actions(m) {
    const d = $('actions'), mien = m.de === x.moi(), faire = (f) => () => { d.close(); f(); }, l = [];
    d.querySelector('.reactions').replaceChildren(...REACTIONS.map((e) => { const b = bouton(e, faire(() => x.reagir(m, e))); b.setAttribute('aria-pressed', String(x.annexes.get(`reaction:${m.d}:${x.moi()}`)?.emoji === e)); return b; }));
    l.push(bouton('Répondre', faire(() => x.repondre(m))));
    if (m.type === 'texte') l.push(bouton('Copier', faire(() => navigator.clipboard.writeText(x.texteDe(m)).catch(() => {}))));
    if (mien && m.type === 'texte') l.push(bouton('Modifier', faire(() => x.repondre(m, true))));
    for (const [t, f] of x.extras.actions(m)) l.push(bouton(t, faire(f)));
    if (mien) l.push(bouton('Supprimer pour tout le monde', () => { d.close(); if (confirm("Supprimer ce message des deux côtés ? Tu ne pourras pas l'annuler.")) x.supprimer(m); }, 'danger'));
    d.querySelector('.liste').replaceChildren(...l); d.showModal();
  }

  /* photo, dessin, emojis */
  $('ajouter').querySelector('.emojis').replaceChildren(...EMOJIS.map((e) => bouton(e, () => { const c = x.champ, i = c.selectionStart ?? c.value.length; c.value = c.value.slice(0, i) + e + c.value.slice(c.selectionEnd ?? i); c.selectionStart = c.selectionEnd = i + e.length; x.ajuster(); })));
  $('plus').onclick = () => $('ajouter').showModal(); addEventListener('resize', () => x.ajuster());
  $('ajouter').querySelector('.tuiles').onclick = (e) => { const q = e.target.dataset.plus; if (!q) return; $('ajouter').close(); if (q === 'photo') $('fichier').click(); else if (q === 'appareil') $('appareil').click(); else if (q === 'dessin') ouvrirDessin(); else x.extras.creer(q); };
  for (const id of ['fichier', 'appareil']) $(id).onchange = async (e) => { const f = [...e.target.files].slice(0, 10); e.target.value = ''; for (const p of f) await x.envoyerPhoto(p); };

  const toile = $('dessin').querySelector('canvas'), c = toile.getContext('2d'); let traits = [], trait = null, couleur = '#7d1128', gros = 10;
  function peindre() { c.fillStyle = '#fffdf8'; c.fillRect(0, 0, 900, 900); c.lineCap = c.lineJoin = 'round'; for (const t of traits) { c.strokeStyle = t.c; c.lineWidth = t.l; c.beginPath(); t.p.forEach(([a, b], i) => { if (!i) { c.moveTo(a, b); c.lineTo(a + .1, b); } else { const [u, v] = t.p[i - 1]; c.quadraticCurveTo(u, v, (u + a) / 2, (v + b) / 2); } }); c.stroke(); } }
  const point = (e) => { const r = toile.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 900, (e.clientY - r.top) / r.height * 900]; };
  toile.onpointerdown = (e) => { try { toile.setPointerCapture(e.pointerId); } catch {} trait = { c: couleur, l: gros, p: [point(e)] }; traits.push(trait); peindre(); };
  toile.onpointermove = (e) => { if (trait) { trait.p.push(point(e)); peindre(); } }; toile.onpointerup = toile.onpointercancel = () => { trait = null; };
  const outils = $('dessin').querySelector('.outils'), NOMS = { '#7d1128': 'Rouge', '#e08a1e': 'Orange', '#e9b93a': 'Jaune', '#2f7a4f': 'Vert', '#2b62a8': 'Bleu', '#8a4fa8': 'Violet', '#2b2024': 'Noir', '#fffdf8': 'Gomme' };
  const choisir = (g) => (e) => { g(); e.currentTarget.parentElement.querySelectorAll(`.${e.currentTarget.className}`).forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); };
  for (const [k, n] of Object.entries(NOMS)) { const b = bouton('', null, 'pastille'); b.onclick = choisir(() => { couleur = k; }); if (n === 'Gomme') b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 15 14 5l6 6-9 9H8l-4-5ZM9 10l6 6"/></svg>'; else b.style.background = k; b.setAttribute('aria-label', n); b.title = n; b.setAttribute('aria-pressed', String(k === couleur)); outils.append(b); }
  for (const [l, n] of [[5, 'Trait fin'], [10, 'Trait moyen'], [26, 'Trait épais']]) { const b = bouton('', null, 'epaisseur'), i = el('i'); i.style.cssText = `width:${6 + l * .7}px;height:${6 + l * .7}px`; b.append(i); b.onclick = choisir(() => { gros = l; }); b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', String(l === gros)); outils.append(b); }
  function ouvrirDessin() { traits = []; peindre(); $('dessin').showModal(); }
  $('dessin').querySelector('.rangee').onclick = (e) => { const a = e.target.dataset.dessin; if (a === 'retour') { traits.pop(); peindre(); } if (a === 'envoyer' && traits.length) toile.toBlob((b) => { $('dessin').close(); x.envoyerPhoto(b); }, 'image/png'); };

  /* message vocal */
  let prise = null, chrono;
  const finVocal = () => { clearInterval(chrono); $('vocal').hidden = true; $('ecrire').hidden = false; prise = null; };
  $('micro').onclick = async () => {
    if (prise) return; x.silence(); const a = x.contexte(), barres = $('vocal-ondes'); if (!navigator.mediaDevices?.getUserMedia || !a) return x.informer('Pas possible ici', ["Ce navigateur ne sait pas enregistrer. Essaie avec Chrome, Edge ou Safari."]);
    try { prise = await x.enregistrer(a, (n) => { const i = el('i'); i.style.height = 12 + n * 88 + '%'; barres.append(i); while (barres.children.length > 60) barres.firstChild.remove(); }); }
    catch { prise = null; return x.informer("Le micro n'est pas autorisé", ["Autorise le micro pour cette page dans les réglages de l'appareil, puis réessaie."]); }
    barres.replaceChildren(); $('ecrire').hidden = true; $('vocal').hidden = false; const t0 = Date.now(); $('vocal-temps').textContent = '0:00';
    chrono = setInterval(() => { const s = (Date.now() - t0) / 1000; $('vocal-temps').textContent = x.duree(s); if (s >= 120) $('vocal-oui').click(); }, 250);
  };
  $('vocal-non').onclick = async () => { const p = prise; finVocal(); await p?.annuler(); };
  $('vocal-oui').onclick = async () => { const p = prise; if (!p) return; finVocal(); try { const v = await p.arreter(); if (v.infos.duree < .6) return x.informer('Trop court', ['Appuie sur le micro, parle, puis touche la flèche pour envoyer.']); await x.envoyerVoix(v); } catch { x.informer("Le vocal n'est pas parti", ["L'enregistrement n'a pas marché. Réessaie."]); } };

  /* fonds d'écran */
  function appliquer() {
    const p = x.pref(), id = p.lire('theme') || 'etoiles', photo = id === 'photo' && p.lire('photo-fond'), t = THEMES.find((k) => k[0] === id) || THEMES[0], s = document.documentElement.style, m = $('messagerie');
    s.setProperty('--sapin', t[2]); s.setProperty('--tete', `linear-gradient(100deg,${t[3]})`); s.setProperty('--moi', `linear-gradient(150deg,${t[4]})`);
    m.classList.toggle('image', !!photo || t[0] !== 'etoiles'); s.setProperty('--fond', photo ? `url("${photo}")` : t[0] === 'etoiles' ? 'none' : `url("fonds/${t[0]}.webp")`);
    document.documentElement.style.fontSize = { petit: '17px', grand: '23px' }[p.lire('taille')] || '';
    document.querySelector('meta[name=theme-color]').content = t[3].split(',')[0];
  }
  function ouvrirFonds() {
    const p = x.pref(), g = $('fonds').querySelector('.grille'), actuel = () => p.lire('theme') || 'etoiles', marquer = () => g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === actuel())));
    const carte = (id, nom, fond) => { const b = bouton('', () => { if (id === 'photo') return $('fond-photo').click(); p.ecrire('theme', id); appliquer(); marquer(); }, 'fond'), i = el('i'); i.style.background = fond; b.append(i, el('span', '', nom)); b.dataset.id = id; return b; };
    g.replaceChildren(...THEMES.map((t) => carte(t[0], t[1], t[0] === 'etoiles' ? 'radial-gradient(circle at 30% 30%,#c8973f 0 3px,transparent 4px),radial-gradient(circle at 70% 62%,#c8973f 0 3px,transparent 4px),#fdf7f4' : `url(fonds/${t[0]}-mini.webp) center/cover`)), carte('photo', 'Ma photo', p.lire('photo-fond') ? `url("${p.lire('photo-fond')}") center/cover` : 'linear-gradient(#fff,#fff) center/38% 3px no-repeat,linear-gradient(#fff,#fff) center/3px 24% no-repeat,linear-gradient(135deg,#c9a38f,#9a6f2c)'));
    marquer(); if (!$('fonds').open) $('fonds').showModal();
  }
  $('fond-photo').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const i = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1300 / Math.max(i.width, i.height)), t = document.createElement('canvas'); t.width = i.width * k; t.height = i.height * k; t.getContext('2d').drawImage(i, 0, 0, t.width, t.height); x.pref().ecrire('photo-fond', t.toDataURL('image/jpeg', .72)); if (!x.pref().lire('photo-fond')) throw 0; x.pref().ecrire('theme', 'photo'); appliquer(); ouvrirFonds(); }
    catch { x.informer('Photo impossible à lire', ['Essaie avec une autre photo.']); }
  };

  /* album, recherche, vider */
  const tries = () => [...x.messages.values()].filter((m) => !x.efface(m)).sort((a, b) => b.quand - a.quand);
  function ouvrirAlbum() {
    const l = tries().filter((m) => m.type === 'photo'), g = $('album').querySelector('.grille');
    g.replaceChildren(...(l.length ? l.map((m) => { const b = bouton('', null, 'vignette'); b.setAttribute('aria-label', `Photo du ${x.jour(m.quand)}`); x.chargerPhoto(m).then((u) => { const i = el('img'); i.alt = ''; i.src = u; b.append(i); b.onclick = () => x.voirPhoto(u); }).catch(() => {}); return b; }) : [el('p', '', "Pas encore de photo. La première que vous enverrez s'affichera ici.")])); $('album').showModal();
  }
  const simple = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), cherche = $('chercher').querySelector('input'); let combien = 40;
  function trouver() { const q = simple(cherche.value.trim()), tout = q.length < 2 ? [] : tries().filter((m) => simple(x.resume(m)).includes(q)), l = tout.slice(0, combien); $('chercher').querySelector('.liste').replaceChildren(...(l.length ? l.map((m) => { const b = bouton('', () => { $('chercher').close(); x.allerA(m.d); }); b.append(el('b', '', x.resume(m).slice(0, 120)), el('span', '', `${m.de === x.moi() ? 'Toi' : x.nom()}, ${x.jour(m.quand).toLowerCase()} à ${x.heure(m.quand)}`)); return b; }) : q.length < 2 ? [] : [el('p', '', 'Aucun message avec ce mot.')]), ...(tout.length > combien ? [bouton(`Voir la suite (encore ${tout.length - combien})`, () => { combien += 40; trouver(); }, 'suite')] : [])); }
  cherche.oninput = () => { combien = 40; trouver(); };
  $('vider').querySelectorAll('[data-vider]').forEach((b) => { b.onclick = async () => { const q = b.dataset.vider; if (q === 'deux' && !confirm('Tout effacer des deux côtés, pour toujours ?')) return; $('vider').close(); x.silence(); await x.vider(q); }; });

  const TAILLES = { petit: 'Petit', normal: 'Normal', grand: 'Grand' };
  return {
    actions, appliquer,
    preparerMenu() { $('menu-taille').textContent = TAILLES[x.pref().lire('taille') || 'normal'] + '. Touche pour changer.'; },
    menu(a) {
      if (a === 'fond') ouvrirFonds(); if (a === 'album') ouvrirAlbum(); if (a === 'vider') $('vider').showModal();
      if (a === 'chercher') { cherche.value = ''; cherche.oninput(); $('chercher').showModal(); cherche.focus(); }
      if (a === 'taille') { const l = Object.keys(TAILLES), n = l[(l.indexOf(x.pref().lire('taille') || 'normal') + 1) % 3]; x.pref().ecrire('taille', n); appliquer(); x.ajuster(); this.preparerMenu(); $('menu').showModal(); }
    },
  };
}
