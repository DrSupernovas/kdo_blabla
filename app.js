import { ouvrirCoffre, b64, deB64, b64url, deB64url } from './coffre.js';
import { enregistrer, adresseAudio } from './voix.js';
import { brancherPlus } from './plus.js';
import { brancherExtras } from './extras.js';

const RELAIS = ['wss://relay.primal.net', 'wss://nos.lol', 'wss://relay.snort.social', 'wss://offchain.pub', 'wss://nostr.bitcoiner.social'];
const PAGE = 200, MORCEAU = 45000;

const $ = (id) => document.getElementById(id);
const enc = (o) => new TextEncoder().encode(JSON.stringify(o));
const dec = (o) => JSON.parse(new TextDecoder().decode(o));
const nouvelId = () => b64url(crypto.getRandomValues(new Uint8Array(12)));
const dormir = (ms) => new Promise((f) => setTimeout(f, ms));
const iphone = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let moi, elle, coffre, base, pref, luElle = 0, luMoi = 0, montres = PAGE;
let videMoi = 0, videDeux = 0, presence = 0, ecrit = 0, vue = 0, reponse = null;
const profils = { a: null, b: null }; let reprise = null, ouvertA = 0, vuBas = 0;
const limite = () => Math.max(videMoi, videDeux), annexes = new Map();
const messages = new Map(), connus = new Map(), recus = new Set(), noeuds = new Map(), relais = [];

/* ---------- la clé, dans le lien ---------- */
const lireLien = (s) => { const m = /(?:#|^)([ab])\.([A-Za-z0-9_-]{43})\s*$/.exec(s.trim()); return m && { role: m[1], secret: m[2] }; };
const garder = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const reprendre = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

/* ---------- rien ne s'ouvre avant Noël ---------- */
const NOEL = new Date(2026, 11, 25), ESSAI = '867800a746cf9ffe'; // le lien d'essai, lui, marche tout de suite
function attendreNoel() {
  if (Date.now() >= NOEL || coffre.qui.a.pub.startsWith(ESSAI) || pref.lire('ouvert')) return;
  const p = $('pas-encore'), boite = $('boite'), refus = ['Pas touche !', 'Encore un peu de patience…', "J'ai dit pas encore !", 'Le 25, promis.']; let n = 0;
  p.hidden = false; document.title = 'Pas encore !';
  boite.onclick = () => { $('refus').textContent = refus[n++ % refus.length]; boite.classList.remove('secoue'); void boite.offsetWidth; boite.classList.add('secoue'); };
  return new Promise((ok) => {
    const compter = () => {
      const s = Math.ceil((NOEL - Date.now()) / 1000);
      if (s <= 0) { clearInterval(minuteur); p.hidden = true; ok(); return; }
      const j = Math.floor(s / 86400), parts = [[Math.floor(s / 3600) % 24, 'h'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 's']];
      $('rebours').textContent = (j ? `${j} j ` : '') + parts.map(([v, m]) => `${String(v).padStart(2, '0')} ${m}`).join(' ');
    };
    const minuteur = setInterval(compter, 500); compter();
  });
}

async function demarrer() {
  try { sessionStorage.removeItem('relances'); } catch {}
  const lien = lireLien(location.hash) || lireLien(reprendre('cle') || '');
  if (!lien) return demanderLien();
  $('sans-cle').hidden = true;
  garder('cle', `${lien.role}.${lien.secret}`);
  if (!iphone) history.replaceState(null, '', location.pathname);
  moi = lien.role; elle = moi === 'a' ? 'b' : 'a';
  coffre = await ouvrirCoffre(deB64url(lien.secret));
  const nomBase = `cadeau-${moi}-${coffre.qui.a.pub.slice(0, 10)}`;
  pref = { lire: (k) => reprendre(`${nomBase}.${k}`), ecrire: (k, v) => garder(`${nomBase}.${k}`, v) };
  await attendreNoel();
  base = await ouvrirBase(nomBase);
  navigator.storage?.persist?.().catch(() => {});
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  for (const e of await base.tout()) { if (e.recu) recus.add(e.id); await ranger(e, false); }
  RELAIS.forEach((u) => relais.push(new Relais(u)));
  if (iphone && installee) pref.ecrire('ouvert', '1'); // l'icône a sa propre mémoire : pas de deuxième déballage
  if (pref.lire('ouvert')) montrerMessagerie(); else montrerCadeau();
}
function demanderLien() {
  $('sans-cle').hidden = false;
  $('coller').onsubmit = (e) => {
    e.preventDefault();
    const l = lireLien($('lien').value);
    if (!l) { $('lien-faux').textContent = "Ce lien n'est pas complet. Copie-le en entier, jusqu'au dernier caractère."; return; }
    garder('cle', `${l.role}.${l.secret}`); demarrer();
  };
}

/* ---------- mémoire de l'appareil ---------- */
function ouvrirBase(nom) {
  return new Promise((ok) => {
    const secours = new Map(); // navigation privée : on garde juste le temps de la visite
    const plan = { tout: async () => [...secours.values()].filter((e) => genre(e) !== 'p'), lire: async (id) => secours.get(id), mettre: async (e) => { secours.set(e.id, e); }, effacer: async (id) => { secours.delete(id); } };
    let r; try { r = indexedDB.open(nom, 1); } catch { return ok(plan); }
    r.onerror = () => ok(plan);
    r.onupgradeneeded = () => r.result.createObjectStore('ev', { keyPath: 'id' }).createIndex('genre', 'genre');
    r.onsuccess = () => {
      const db = r.result;
      const faire = (mode, f) => new Promise((o, k) => { const q = f(db.transaction('ev', mode).objectStore('ev')); q.onsuccess = () => o(q.result); q.onerror = () => k(q.error); });
      ok({
        tout: () => faire('readonly', (s) => s.index('genre').getAll(IDBKeyRange.bound('l', 'm'))),
        lire: (id) => faire('readonly', (s) => s.get(id)),
        mettre: (e) => faire('readwrite', (s) => s.put({ ...e, genre: genre(e) })).catch(() => {}),
        effacer: (id) => faire('readwrite', (s) => s.delete(id)).catch(() => {}),
      });
    };
  });
}
const marque = (e, k) => (e.tags.find((t) => t[0] === k) || [])[1];
const genre = (e) => marque(e, 't');
const envoyable = ({ id, pubkey, created_at, kind, tags, content, sig }) => ({ id, pubkey, created_at, kind, tags, content, sig });

/* ---------- ranger un message reçu, envoyé ou relu ---------- */
async function ranger(ev, neuf = true) {
  if (connus.has(ev.id)) return false;
  const de = ev.pubkey === coffre.qui.a.pub ? 'a' : ev.pubkey === coffre.qui.b.pub ? 'b' : null;
  const d = marque(ev, 'd'), g = genre(ev);
  if (!de || !d || ev.kind !== 30078) return false;
  let clair; try { clair = await coffre.dechiffrer(ev.content, `${de}:${d}:${g}`); } catch { return false; }
  if (connus.has(ev.id)) return false;
  if (g === 'p') { if (neuf) await base.mettre(ev); return true; }
  const o = dec(clair);
  connus.set(ev.id, ev);
  if (g === 'l' && d.startsWith('vide-')) { if (o.pour === 'deux') videDeux = Math.max(videDeux, o.avant); else if (de === moi) videMoi = Math.max(videMoi, o.avant); purger(); }
  else if (g === 'l' && d === 'profil-' + de) { if (!profils[de] || profils[de].t < o.t) profils[de] = o; extras.entete(); etat(); }
  else if (g === 'l') { if (de === elle) { luElle = Math.max(luElle, o.jusqu); vue = Math.max(vue, o.t || 0); } else luMoi = Math.max(luMoi, o.jusqu); }
  else if (g === 'm') {
    if (o.quand <= limite()) { base.effacer(ev.id); return false; }
    if (o.cible) { const k = `${o.type}:${o.cible}:${de}`, v = annexes.get(k); if (!v || v.quand < o.quand) annexes.set(k, { ...o, d, de, ev }); noeuds.delete(o.cible); if (de === elle && neuf) { ecrit = 0; if (o.type === 'reaction' && o.emoji && Date.now() - o.quand < 12e4 && !$('messagerie').hidden && !document.hidden) { jouer('ding', .3); envol(o.emoji); } } }
    else {
      messages.set(d, { ...o, d, de, ev }); if (de === elle) { vue = Math.max(vue, o.quand); if (neuf) ecrit = 0; }
      if (neuf && de === elle && Date.now() - o.quand < 12e4 && !$('messagerie').hidden) { jouer('ding', .5); if (document.hidden) alerter(); else if (o.type !== 'surprise') fete(o.texte); }
    }
  }
  if (neuf) await base.mettre(ev);
  dessiner();
  return true;
}
const morceauxDe = (m) => m.photo?.morceaux || m.voix?.morceaux || m.fichier?.morceaux || [];
function purger() {
  for (const table of [messages, annexes]) for (const [k, m] of table) if (m.quand <= limite()) { table.delete(k); noeuds.delete(k); [m.ev.id, ...morceauxDe(m)].forEach((id) => base.effacer(id)); }
}
async function oublier(liste) { // on demande aux serveurs d'effacer leurs copies
  for (const r of ['a', 'b']) {
    const ids = liste.filter((m) => m.de === r).flatMap((m) => [m.ev.id, ...morceauxDe(m)]);
    for (let i = 0; i < ids.length; i += 80) { const e = await coffre.signe(r, 5, [...ids.slice(i, i + 80).map((id) => ['e', id]), ['k', '30078']], ''); relais.forEach((x) => x.envoyer(e)); await dormir(150); }
  }
}
async function vider(pour) { const tout = [...messages.values(), ...annexes.values()]; await fabriquer('l', { avant: Date.now(), pour }, `vide-${pour}-${moi}`); if (pour === 'deux') await oublier(tout); }
const annexer = (type, m, o = {}) => fabriquer('m', { v: 1, quand: Date.now(), type, cible: m.d, ...o }, `${type[0]}-${m.d}`);
const reagir = (m, emoji) => { const enlever = annexes.get(`reaction:${m.d}:${moi}`)?.emoji === emoji; if (!enlever) envol(emoji); return annexer('reaction', m, { emoji: enlever ? '' : emoji }); };
async function supprimer(m) { await annexer('efface', m); await oublier([m]); }
const efface = (m) => annexes.has(`efface:${m.d}:${m.de}`), texteDe = (m) => annexes.get(`modif:${m.d}:${m.de}`)?.texte ?? m.texte ?? '';
const resume = (m) => efface(m) ? 'Message supprimé' : m.type === 'photo' ? 'Photo' : m.type === 'voix' ? 'Message vocal' : m.type === 'coeur' ? 'Un gros bisou' : extras.resume(m) ?? texteDe(m);

/* ---------- « En ligne », « Écrit… » : des signaux que les serveurs ne gardent pas ---------- */
let dernierSignal = 0;
async function emettre(e) { if (!coffre || !relais.some((r) => r.ouvert)) return; const s = await coffre.signe(moi, 20078, [], await coffre.chiffrer(enc({ e }), `${moi}:e`)); relais.forEach((r) => r.envoyer(s)); }
async function signal(s) {
  if (s.pubkey !== coffre.qui[elle].pub || Math.abs(Date.now() / 1000 - s.created_at) > 60 || s.created_at * 1000 < dernierSignal - 1000) return;
  let o; try { o = dec(await coffre.dechiffrer(s.content, `${elle}:e`)); } catch { return; }
  dernierSignal = s.created_at * 1000; presence = o.e === 'parti' ? 0 : Date.now(); ecrit = o.e === 'ecrit' ? Date.now() + 5000 : o.e === 'parti' ? 0 : ecrit; vue = Math.max(vue, dernierSignal); etat();
}
setInterval(() => { if (!document.hidden && !$('messagerie').hidden) emettre('la'); }, 20000); setInterval(() => etat(), 2500);

async function fabriquer(g, o, id = nouvelId(), brut = false) {
  const ev = await coffre.evenement(moi, id, g, await coffre.chiffrer(brut ? o : enc(o), `${moi}:${id}:${g}`));
  await ranger(ev);
  relais.forEach((r) => r.envoyer(ev));
  return ev;
}
async function envoyer(o) {
  montres = Math.max(montres, PAGE); collerEnBas = true; if (reponse) { o.rep = { d: reponse.d, de: reponse.de, court: resume(reponse).slice(0, 90) }; repondre(null); } if (o.type !== 'surprise') fete(o.texte);
  await fabriquer('m', { v: 1, quand: Date.now(), ...o });
}

/* ---------- les serveurs : cinq copies, pour que rien ne se perde ---------- */
class Relais {
  constructor(url) { this.url = url; this.essais = 0; this.connecter(); }
  get ouvert() { return this.ws?.readyState === 1; }
  filtre(plus) { return { kinds: [30078], authors: [coffre.qui.a.pub, coffre.qui.b.pub], '#t': ['m', 'l'], limit: 300, ...plus }; }
  connecter() {
    if (this.ws && this.ws.readyState < 2) return;
    clearTimeout(this.minuteur);
    let ws; try { ws = this.ws = new WebSocket(this.url); } catch { return; }
    this.vus = new Set(); this.pile = Promise.resolve();
    ws.onopen = () => { this.essais = 0; this.nb = 0; this.ancien = Infinity; this.dire('REQ', 'v', this.filtre()); this.dire('REQ', 'e', { kinds: [20078], authors: [coffre.qui[elle].pub], since: Math.floor(Date.now() / 1000) - 20 }); etat(); clearTimeout(Relais.salut); Relais.salut = setTimeout(() => !document.hidden && !$('messagerie').hidden && emettre('la'), 600); };
    ws.onclose = () => { this.minuteur = setTimeout(() => this.connecter(), Math.min(60000, 1500 * 2 ** this.essais++)); etat(); };
    ws.onmessage = (m) => { let d; try { d = JSON.parse(m.data); } catch { return; } this.pile = this.pile.then(() => this.entendre(d)).catch(() => {}); };
  }
  dire(...l) { if (this.ouvert) this.ws.send(JSON.stringify(l)); }
  envoyer(ev) { this.dire('EVENT', envoyable(ev)); }
  async entendre([quoi, a, b]) {
    if (quoi === 'EVENT' && b.kind === 20078) return signal(b);
    if (quoi === 'EVENT') {
      if (genre(b) !== 'p') { this.vus.add(b.id); this.nb++; this.ancien = Math.min(this.ancien, b.created_at); if (!recus.has(b.id)) confirmer(b.id); }
      if (await ranger(b)) this.neufs = (this.neufs || 0) + 1;
      attentes.forEach((f) => f());
    } else if (quoi === 'OK' && b) confirmer(a);
    else if (quoi === 'EOSE' && (a === 'v' || a === 'p')) {
      if (a === 'p') this.dire('CLOSE', 'p');
      const encore = this.nb > 0 && this.neufs > 0; this.neufs = 0;
      if (encore && this.nb >= 50) { this.nb = 0; this.dire('REQ', 'p', this.filtre({ until: this.ancien })); }
      else this.completer();
    }
  }
  // Ce serveur a oublié un message (ou n'était pas là) : on le lui redonne.
  async completer() {
    const manque = [...connus.values()].filter((e) => !this.vus.has(e.id) && genre(e) === 'm' && (e.created_at + 1) * 1000 > limite() && !(messages.get(marque(e, 'd')) && efface(messages.get(marque(e, 'd')))) && (e.created_at >= this.ancien || !recus.has(e.id) || this.ancien === Infinity)).slice(-60);
    for (const e of manque) {
      const m = messages.get(marque(e, 'd'));
      for (const id of m ? morceauxDe(m) : []) { const p = await base.lire(id); if (p) { this.envoyer(p); await dormir(250); } }
      this.envoyer(e); this.vus.add(e.id); await dormir(200);
    }
  }
}
function confirmer(id) {
  if (recus.has(id)) return;
  recus.add(id);
  const e = connus.get(id); if (e) { base.mettre({ ...e, recu: 1 }); dessiner(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) emettre('parti'); else if (!$('messagerie').hidden) { emettre('la'); reprendreLecture(); dessiner(); } });
const reveiller = () => { if (!document.hidden) { if (!$('messagerie').hidden) document.title = 'Blablagerie'; relais.forEach((r) => { r.essais = 0; r.connecter(); }); marquerLu(); } };
document.addEventListener('visibilitychange', reveiller); addEventListener('online', reveiller); addEventListener('focus', reveiller); addEventListener('offline', () => etat());

/* ---------- photos ---------- */
const attentes = new Set(), adresses = new Map();
async function envoyerPhoto(fichier) {
  let img; try { img = await createImageBitmap(fichier, { imageOrientation: 'from-image' }); } catch { return informer('Photo impossible à lire', ["Essaie avec une autre photo, ou une capture d'écran de celle-ci."]); }
  let blob;
  for (const [cote, q] of [[1280, .74], [1100, .66], [900, .6], [720, .5]]) {
    const k = Math.min(1, cote / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    blob = await new Promise((f) => c.toBlob(f, 'image/jpeg', q)); blob.l = c.width; blob.h = c.height;
    if (blob.size < 180000) break;
  }
  const morceaux = await decouper(new Uint8Array(await blob.arrayBuffer()));
  await envoyer({ type: 'photo', photo: { morceaux, l: blob.l, h: blob.h } });
}
async function chargerOctets(m) {
  const morceaux = morceauxDe(m), manque = async () => { const l = []; for (const id of morceaux) if (!await base.lire(id)) l.push(id); return l; };
  let l = await manque();
  if (l.length) {
    const sub = 'c' + nouvelId();
    for (let essai = 0; essai < 3 && l.length; essai++) {
      relais.forEach((r) => r.dire('REQ', sub, { ids: l }));
      await new Promise((fin) => { const f = async () => { if (!(await manque()).length) { attentes.delete(f); fin(); } }; attentes.add(f); setTimeout(() => { attentes.delete(f); fin(); }, 7000); });
      l = await manque();
    }
    relais.forEach((r) => r.dire('CLOSE', sub));
    if (l.length) throw new Error('incomplet');
  }
  const bouts = [];
  for (const id of morceaux) { const e = await base.lire(id); bouts.push(await coffre.dechiffrer(e.content, `${m.de}:${marque(e, 'd')}:p`)); }
  const o = new Uint8Array(bouts.reduce((n, b) => n + b.length, 0)); let i = 0; for (const b of bouts) { o.set(b, i); i += b.length; } return o;
}
async function chargerPhoto(m) { if (!adresses.has(m.d)) adresses.set(m.d, URL.createObjectURL(new Blob([await chargerOctets(m)], { type: 'image/jpeg' }))); return adresses.get(m.d); }
async function decouper(o) { const l = []; for (let i = 0; i < o.length; i += MORCEAU) { l.push((await fabriquer('p', o.subarray(i, i + MORCEAU), nouvelId(), true)).id); await dormir(60); } return l; }
async function envoyerVoix({ octets, infos }) { await envoyer({ type: 'voix', voix: { ...infos, morceaux: await decouper(octets) } }); }

/* ---------- affichage du fil ---------- */
const COEUR = '<svg viewBox="0 0 24 24"><path d="M12 20C8 16 3.500 13 3.500 8.800A4.400 4.400 0 0 1 12 7.200a4.400 4.400 0 0 1 8.500 1.600C20.500 13 16 16 12 20Z"/></svg>';
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt) e.textContent = txt; return e; };
const heure = (q) => new Date(q).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', '\u00a0h\u00a0');
function jour(q) {
  const d = new Date(q), n = new Date(), ecart = Math.round((new Date(n).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  if (ecart === 0) return "Aujourd'hui"; if (ecart === 1) return 'Hier';
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== n.getFullYear() && { year: 'numeric' }) });
  return s[0].toUpperCase() + s.slice(1);
}
const duree = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lecteur = new Audio(); let enCours = null;
function vocal(m) {
  const b = el('div', 'bulle voix'), go = el('button', 'lire'), ondes = el('span', 'ondes'), t = el('span', 'duree', duree(m.voix.duree)), vite = el('button', 'vite', '×1'); go.type = vite.type = 'button'; vite.setAttribute('aria-label', 'Vitesse de lecture');
  const montrer = (joue) => { go.innerHTML = joue ? '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7Z"/></svg>'; go.setAttribute('aria-label', joue ? 'Pause' : 'Écouter'); }; montrer(false);
  for (const h of m.voix.ondes) { const i = el('i'); i.style.height = 14 + h * 9.5 + '%'; ondes.append(i); }
  const avancer = () => { const p = lecteur.currentTime / m.voix.duree; [...ondes.children].forEach((i, k, l) => i.classList.toggle('lu', k / l.length < p)); t.textContent = duree(lecteur.currentTime || m.voix.duree); };
  const moiMeme = { fin() { montrer(false); lecteur.ontimeupdate = null; [...ondes.children].forEach((i) => i.classList.remove('lu')); t.textContent = duree(m.voix.duree); } };
  go.onclick = async () => {
    if (enCours === moiMeme) { if (lecteur.paused) { lecteur.play(); montrer(true); } else { lecteur.pause(); montrer(false); } return; }
    enCours?.fin(); enCours = moiMeme; t.textContent = '…';
    try { if (!adresses.has(m.d)) adresses.set(m.d, adresseAudio(await chargerOctets(m), m.voix)); if (enCours !== moiMeme) return; lecteur.src = adresses.get(m.d); lecteur.playbackRate = +vite.textContent.slice(1).replace(',', '.'); lecteur.ontimeupdate = avancer; lecteur.onended = () => { moiMeme.fin(); enCours = null; }; await lecteur.play(); lecteur.playbackRate = +vite.textContent.slice(1).replace(',', '.'); montrer(true); }
    catch { moiMeme.fin(); t.textContent = 'Réessaie'; enCours = null; }
  };
  vite.onclick = () => { vite.textContent = { '×1': '×1,5', '×1,5': '×2', '×2': '×1' }[vite.textContent]; if (enCours === moiMeme) lecteur.playbackRate = +vite.textContent.slice(1).replace(',', '.'); };
  b.append(go, ondes, t, vite); return b;
}
const QUE_EMOJI = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*){1,4}$/u;
function bulle(m) {
  const li = el('li', m.de === moi ? 'moi' : 'elle'), parti = efface(m); li.dataset.d = m.d;
  if (parti) li.append(el('div', 'bulle parti', 'Message supprimé'));
  else if (m.type === 'coeur') { const g = el('span', 'gros'); g.setAttribute('role', 'img'); g.setAttribute('aria-label', 'Un gros bisou'); g.innerHTML = COEUR; li.append(g); }
  else if (m.type === 'voix') li.append(vocal(m));
  else if (m.type === 'photo') {
    const b = el('button', 'cadre'); b.type = 'button'; b.setAttribute('aria-label', 'Voir la photo en grand');
    const charger = () => {
      const s = el('span', '', 'La photo arrive…'); s.style.aspectRatio = `${m.photo.l} / ${m.photo.h}`; b.replaceChildren(s); b.onclick = null;
      chargerPhoto(m).then((u) => { const i = el('img'); i.alt = 'Photo'; i.src = u; i.style.aspectRatio = `${m.photo.l} / ${m.photo.h}`; b.replaceChildren(i); b.onclick = () => voirPhoto(u); })
        .catch(() => { s.textContent = "La photo n'est pas arrivée. Touche pour réessayer."; b.onclick = charger; });
    };
    charger(); li.append(b);
  } else if (extras.rendre(m)) li.append(extras.rendre(m));
  else {
    const t = String(texteDe(m)), b = el('div', !m.rep && QUE_EMOJI.test(t) ? 'geant' : 'bulle');
    t.split(/(https?:\/\/[^\s]+)/).forEach((x, i) => { if (i % 2) { const a = el('a', '', x); a.href = x; a.target = '_blank'; a.rel = 'noopener noreferrer'; b.append(a); } else b.append(x); });
    li.append(b);
  }
  if (m.rep && !parti) { const q = el('button', 'cite'); q.type = 'button'; q.append(el('b', '', m.rep.de === moi ? 'Toi' : nomDelle()), el('span', '', m.rep.court)); q.onclick = () => allerA(m.rep.d); li.prepend(q); }
  if (!parti) {
    const r = ['a', 'b'].map((x) => annexes.get(`reaction:${m.d}:${x}`)?.emoji).filter(Boolean); if (r.length) { const p = el('button', 'reaction', r[0] === r[1] ? `${r[0]} 2` : r.join('')); p.type = 'button'; p.onclick = () => ouvrirActions(m); li.append(p); }
    let doigt; const cible = li.firstElementChild.classList.contains('cite') ? li.children[1] : li.firstElementChild, annuler = () => clearTimeout(doigt);
    cible.oncontextmenu = (e) => { e.preventDefault(); ouvrirActions(m); }; cible.onpointerdown = (e) => { if (e.pointerType !== 'mouse') doigt = setTimeout(() => { cible.dataset.long = 1; ouvrirActions(m); }, 480); }; cible.onpointerup = cible.onpointercancel = cible.onpointermove = annuler;
    cible.addEventListener('click', (e) => { if (cible.dataset.long) { delete cible.dataset.long; e.stopPropagation(); e.preventDefault(); return; } if (!e.target.closest('a,button')) ouvrirActions(m); }, true);
  }
  if (!parti && extras.garde(m)) li.append(el('span', 'garde', '★'));
  li.append(el('span', 'heure')); return li;
}
function voirPhoto(u) { $('grande').querySelector('img').src = u; $('grande').querySelector('a').href = u; $('grande').showModal(); }
function allerA(d) {
  const tous = [...messages.values()].sort((x, y) => x.quand - y.quand), k = tous.findIndex((m) => m.d === d); if (k < 0) return;
  montres = Math.max(montres, tous.length - k + 5); vraiDessin(); const n = noeuds.get(d); n.scrollIntoView({ block: 'center' }); n.classList.add('trouve'); setTimeout(() => n.classList.remove('trouve'), 1800);
}
let prevu = false, collerEnBas = true;
function dessiner() { if (!prevu) { prevu = true; setTimeout(() => { prevu = false; vraiDessin(); }, 30); } }
function vraiDessin() {
  if ($('messagerie').hidden) return;
  const fil = $('fil'), bas = collerEnBas || fil.scrollHeight - fil.scrollTop - fil.clientHeight < 120;
  const tous = [...messages.values()].sort((x, y) => x.quand - y.quand || (x.d < y.d ? -1 : 1)), liste = tous.slice(-montres);
  const dernier = tous.findLast((m) => m.de === moi), suite = []; let j = ''; const neuf = reprise !== null && !(dernier?.quand > ouvertA) && tous.find((m) => m.de === elle && m.quand > reprise && m.quand < ouvertA);
  for (const m of liste) {
    const jj = jour(m.quand); if (jj !== j) { j = jj; suite.push(el('li', 'jour', jj)); }
    if (m === neuf) suite.push(el('li', 'neuf', 'Nouveaux messages'));
    let n = noeuds.get(m.d); if (!n) { n = bulle(m); noeuds.set(m.d, n); }
    const h = n.lastChild, attente = m.de === moi && !recus.has(m.ev.id);
    const t = heure(m.quand) + (annexes.has(`modif:${m.d}:${m.de}`) && !efface(m) ? ' · Modifié' : '') + (attente ? ' · Pas encore parti' : m === dernier ? (luElle >= m.quand ? ' · Lu' : ' · Envoyé') : '');
    if (h.textContent !== t) h.textContent = t; h.classList.toggle('attente', attente && Date.now() - m.quand > 4000);
    suite.push(n);
  }
  if (!tous.length) suite.push(el('li', 'vide', limite() || luElle ? 'Aucun message pour le moment.' : "Écris le premier message. Il l'attendra au chaud jusqu'à ce qu'elle ouvre son cadeau."));
  const ol = $('liste'); suite.forEach((n, i) => { if (ol.children[i] !== n) ol.insertBefore(n, ol.children[i] || null); }); while (ol.children.length > suite.length) ol.lastChild.remove();
  $('plus-ancien').hidden = tous.length <= montres;
  if (bas) { fil.scrollTop = fil.scrollHeight; collerEnBas = false; }
  marquerLu(); extras.bandeau(); fleche();
}
function fleche() { // on lit plus haut : un bouton pour redescendre, avec le nombre de nouveaux
  const f = $('fil'), loin = f.scrollHeight - f.scrollTop - f.clientHeight, b = $('descendre'); if (loin < 160) vuBas = Date.now(); const n = [...messages.values()].filter((m) => m.de === elle && m.quand > vuBas).length;
  b.hidden = loin < 260; b.classList.toggle('compte', !!n); b.dataset.n = n || ''; b.setAttribute('aria-label', n ? `Descendre, ${n} nouveau${n > 1 ? 'x' : ''}` : 'Descendre');
}
$('fil').addEventListener('scroll', fleche, { passive: true }); $('descendre').onclick = () => $('fil').scrollTo({ top: $('fil').scrollHeight, behavior: 'smooth' });
const reprendreLecture = () => { reprise = luMoi; ouvertA = Date.now(); };
$('plus-ancien').onclick = () => { const f = $('fil'), avant = f.scrollHeight; montres += PAGE; vraiDessin(); f.scrollTop += f.scrollHeight - avant; };
$('liste').addEventListener('load', () => { const f = $('fil'); if (f.scrollHeight - f.scrollTop - f.clientHeight < 500) f.scrollTop = f.scrollHeight; }, true);

let minuteurLu, bisouVu = Date.now();
function marquerLu() {
  if ($('messagerie').hidden || document.hidden) return;
  const d = Math.max(0, ...[...messages.values()].filter((m) => m.de === elle).map((m) => m.quand));
  const b = [...messages.values()].findLast((m) => m.de === elle && m.type === 'coeur' && m.quand > luMoi && m.quand > bisouVu - 6048e5);
  if (b && b.quand !== bisouVu) { bisouVu = b.quand; bisous(); }
  if (d > luMoi) { luMoi = d; clearTimeout(minuteurLu); minuteurLu = setTimeout(() => fabriquer('l', { jusqu: d, t: Date.now() }, 'lu-' + moi), 700); }
}
function etat() {
  const n = relais.filter((r) => r.ouvert).length;
  const quand = vue && (jour(vue) === "Aujourd'hui" ? `Vue à ${heure(vue)}` : `Vue ${jour(vue).toLowerCase()}`);
  const s = !n ? (navigator.onLine === false ? "Pas d'Internet. Tes messages partiront après." : 'Connexion…') : ecrit > Date.now() ? 'Écrit…' : Date.now() - presence < 45000 ? 'En ligne' : quand || '';
  const e = extras.humeur() && n ? [s, extras.humeur()].filter(Boolean).join(' · ') : s; if ($('etat').textContent !== e) $('etat').textContent = e;
}
function bisous() {
  for (let i = 0; i < 16; i++) {
    const t = document.createElement('template'); t.innerHTML = COEUR; const s = t.content.firstChild, w = 24 + Math.random() * 46;
    s.style.cssText = `left:${Math.random() * 94}%;width:${w}px;height:${w}px;--d:${2.2 + Math.random() * 1.8}s;--x:${Math.random() * 120 - 60}px;--r:${Math.random() * 60 - 30}deg;animation-delay:${Math.random() * .7}s`;
    $('bisous').append(s); setTimeout(() => s.remove(), 5000);
  }
}
function envol(emoji) { // une réaction s'envole, chez l'une puis chez l'autre
  for (let i = 0; i < 12; i++) { const s = el('span', 'vole', emoji); s.style.cssText = `left:${Math.random() * 92}%;font-size:${22 + Math.random() * 30}px;--d:${2.2 + Math.random() * 1.8}s;--x:${Math.random() * 120 - 60}px;--r:${Math.random() * 60 - 30}deg;animation-delay:${Math.random() * .6}s`; $('bisous').append(s); setTimeout(() => s.remove(), 5000); }
}
function fete(t) { // quelques mots magiques
  if (!t) return; if (/je t.aime|bisou|❤|😘/i.test(t)) return bisous();
  const p = /no[eë]l|neige|🎄|⛄|❄/i.test(t) ? ['❄️', '✨', '❄️'] : /anniversaire|bravo|bonne ann[ée]e|f[ée]licitations|🎉/i.test(t) ? ['🎉', '🎈', '✨', '🎊'] : null; if (!p) return;
  for (let i = 0; i < 26; i++) { const s = el('span', 'tombe', p[i % p.length]); s.style.cssText = `left:${Math.random() * 96}%;font-size:${16 + Math.random() * 26}px;--d:${3 + Math.random() * 2.5}s;--x:${Math.random() * 140 - 70}px;--r:${Math.random() * 360}deg;animation-delay:${Math.random() * 1.2}s`; $('bisous').append(s); setTimeout(() => s.remove(), 7500); }
}

/* ---------- écrire ---------- */
const champ = $('texte');
function ajuster() { champ.style.height = 'auto'; champ.style.height = champ.scrollHeight + 4 + 'px'; const v = !!champ.value.trim(); $('envoyer').hidden = !v; $('micro').hidden = v; pref?.ecrire('brouillon', champ.value); }
let dernierEcrit = 0, aModifier = null;
champ.oninput = () => { ajuster(); if (champ.value && Date.now() - dernierEcrit > 2500) { dernierEcrit = Date.now(); emettre('ecrit'); } };
function repondre(m, modifier = false) { reponse = modifier ? null : m; aModifier = modifier ? m : null; $('reponse').hidden = !m; if (m) { $('reponse').querySelector('p').textContent = (modifier ? 'Modifier : ' : `Réponse à ${m.de === moi ? 'toi' : nomDelle()} : `) + resume(m); if (modifier) { champ.value = texteDe(m); ajuster(); } champ.focus(); } }
$('reponse').querySelector('button').onclick = () => { if (aModifier) { champ.value = ''; ajuster(); } repondre(null); };
champ.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('ecrire').requestSubmit(); } };
$('ecrire').onsubmit = (e) => { e.preventDefault(); const t = champ.value.trim(); if (!t) return; champ.value = ''; ajuster(); champ.focus(); if (aModifier) { const m = aModifier; repondre(null); annexer('modif', m, { texte: t }); } else envoyer({ type: 'texte', texte: t }); };
const taille = () => { document.documentElement.style.setProperty('--haut', visualViewport.height + 'px'); if (document.activeElement === champ) { scrollTo(0, 0); $('fil').scrollTop = $('fil').scrollHeight; } };
if (window.visualViewport) { visualViewport.addEventListener('resize', taille); taille(); }

/* ---------- réglages et notifications ---------- */
const nomDelle = () => pref.lire('nom') || (moi === 'a' ? 'Maman' : 'Ma fille');
// Les alertes marchent quand la page est ouverte, même cachée derrière une autre : donc sur ordinateur seulement.
const ordi = matchMedia('(pointer:fine)').matches && !iphone;
const peutPrevenir = () => ordi && 'Notification' in window && 'serviceWorker' in navigator;
const previent = () => peutPrevenir() && pref.lire('prevenue') === '1' && Notification.permission === 'granted';
async function alerter() {
  document.title = '● Nouveau message';
  if (previent()) (await navigator.serviceWorker.ready).showNotification('Un message pour toi', { body: `« ${nomDelle()} » t'a écrit.`, icon: 'icone-192.png', tag: 'message', renotify: true }).catch(() => {});
}
function informer(titre, lignes, etapes) {
  $('info').querySelector('h2').textContent = titre;
  const d = $('info').querySelector('div'); d.replaceChildren(...lignes.map((l) => el('p', '', l)));
  if (etapes) { const ol = el('ol'); etapes.forEach((l) => ol.append(el('li', '', l))); d.append(ol); }
  $('info').showModal();
}
$('info').querySelector('button').onclick = () => $('info').close(); $('grande').querySelector('button').onclick = () => $('grande').close();
function aideEcran() {
  if (installee) return informer("C'est déjà fait", ["Tu l'as ouverte depuis son icône."]);
  if (iphone) return informer("Mettre l'icône sur l'iPhone", [/CriOS/.test(navigator.userAgent) ? 'Dans Chrome :' : 'Dans Safari :'], [/CriOS/.test(navigator.userAgent) ? "Touche le bouton Partager (le carré avec une flèche vers le haut), en haut à droite, au bout de l'adresse." : "Touche le bouton Partager (le carré avec une flèche vers le haut). S'il n'est pas là, regarde dans les trois points.", "Descends dans la liste et choisis « Sur l'écran d'accueil » (ou « Ajouter à l'écran d'accueil »).", 'Touche « Ajouter ».', "Ouvre la messagerie avec sa nouvelle icône. Si elle demande ta clé, colle ton lien secret une seule fois."]);
  informer("Mettre l'icône sur ton écran", ['Dans ton navigateur (Chrome ou Edge) :'], ['Ouvre le menu, avec les trois points en haut à droite.', "Choisis « Ajouter à l'écran d'accueil » sur un téléphone, ou « Installer » sur un ordinateur.", 'Confirme.']);
}
async function prevenir() {
  if (await Notification.requestPermission() !== 'granted') return informer('Les notifications sont bloquées', ["Autorise-les pour cette page dans les réglages du navigateur, puis réessaie."]);
  pref.ecrire('prevenue', '1'); conseiller();
  informer("C'est bon", [`Tu seras prévenue quand « ${nomDelle()} » t'écrit, tant que la messagerie reste ouverte sur cet ordinateur.`]);
}
function conseiller() {
  const non = +(pref.lire('conseil') || 0) > Date.now(), utile = !non && (ordi ? peutPrevenir() && !previent() && Notification.permission !== 'denied' : !installee);
  $('conseil').hidden = !utile; if (!utile) return;
  $('conseil').querySelector('p').textContent = ordi ? "Tu veux être prévenue quand elle t'écrit ?" : "Mets l'icône sur ton écran pour retrouver la messagerie facilement.";
  $('conseil-oui').textContent = ordi ? 'Me prévenir' : 'Montre-moi'; $('conseil-oui').onclick = ordi ? prevenir : aideEcran;
}
$('conseil-non').onclick = () => { pref.ecrire('conseil', Date.now() + 3 * 864e5); $('conseil').hidden = true; };
$('ouvrir-menu').onclick = () => { plus.preparerMenu(); $('menu').querySelector('[data-action=prevenir]').hidden = !peutPrevenir(); $('menu-prevenir').textContent = previent() ? 'Activé sur cet ordinateur' : "Quand la messagerie est ouverte sur l'ordinateur"; $('menu').showModal(); };
$('menu').onclick = async (e) => {
  const a = e.target.closest('[data-action]')?.dataset.action; if (!a) return; $('menu').close();
  plus.menu(a); extras.menu(a);
  if (a === 'prevenir') prevenir();
  if (a === 'ecran') aideEcran();
  if (a === 'nom') { const n = prompt('Comment tu veux l\'appeler ?', nomDelle()); if (n?.trim()) { pref.ecrire('nom', n.trim().slice(0, 40)); $('nom').textContent = nomDelle(); extras.entete(); noeuds.clear(); dessiner(); } }
  if (a === 'appareil') { const l = `${location.origin}${location.pathname}#${reprendre('cle')}`; try { await navigator.clipboard.writeText(l); informer('Lien copié', ['Envoie-le-toi, puis ouvre-le sur ton autre appareil. Tes messages y seront aussi.', 'Garde-le secret : il ouvre toute la conversation.']); } catch { prompt('Copie ce lien :', l); } }
  if (a === 'revoir') montrerCadeau();
};

function montrerMessagerie() {
  $('cadeau').hidden = $('lettre').hidden = true; $('messagerie').hidden = false; document.title = 'Blablagerie'; reprendreLecture(); extras.entete(); plus.appliquer(); emettre('la');
  $('nom').textContent = nomDelle(); champ.value = pref.lire('brouillon') || ''; ajuster(); etat(); conseiller(); collerEnBas = true; vraiDessin();
}

/* ---------- le son ---------- */
const son = { sorties: {}, muet: reprendre('muet') === '1' };
for (const n of ['musique', 'ruban', 'tombe', 'dechire1', 'dechire2', 'dechire3', 'dechire4', 'froisse', 'couvercle', 'pose', 'lettre', 'deplie', 'ding']) son[n] = fetch(`sons/${n}.m4a`).then((r) => r.arrayBuffer()).catch(() => null);
function reveillerSon() { // il faut un vrai toucher pour avoir le droit de jouer un son
  if (!son.a) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; son.a = new A(); son.general = son.a.createGain(); son.general.gain.value = son.muet ? 0 : 1; son.general.connect(son.a.destination); }
  if (son.a.state !== 'running') son.a.resume().catch(() => {});
}
function enBoucle(b, queue = 4.8) { // le début repart pendant que la dernière note s'éteint
  const n = b.length, q = Math.round(queue * b.sampleRate), P = n - q, c = son.a.createBuffer(b.numberOfChannels, n, b.sampleRate);
  for (let v = 0; v < b.numberOfChannels; v++) { const x = b.getChannelData(v), y = c.getChannelData(v); y.set(x); for (let i = 0; i < q; i++) y[P + i] += x[i]; }
  return [c, queue, b.duration];
}
async function jouer(nom, volume = 1, dans = 0, vitesse = 1) {
  if (!son.a) return; const debut = son.a.currentTime + dans;
  try {
    const o = await son[nom]; if (!o) return; if (!(o instanceof AudioBuffer)) son[nom] = new Promise((ok, ko) => son.a.decodeAudioData(o, ok, ko));
    const s = son.a.createBufferSource(), g = son.a.createGain(), b = await son[nom]; if (nom === 'musique') { [s.buffer, s.loopStart, s.loopEnd] = enBoucle(b); s.loop = true; } else s.buffer = b; s.playbackRate.value = vitesse; g.gain.value = volume; s.connect(g).connect(son.general); s.start(Math.max(debut, son.a.currentTime)); son.sorties[nom] = { s, g, volume };
  } catch (e) { console.warn('son', nom, e); }
}
document.addEventListener('visibilitychange', () => { const o = son.sorties.musique; o?.g.gain.setTargetAtTime(document.hidden ? 0 : o.volume, son.a.currentTime, .15); }); // page cachée : la musique se tait
function baisser(nom, duree) { const o = son.sorties[nom]; if (!o) return; const t = son.a.currentTime; o.g.gain.setValueAtTime(o.g.gain.value, t); o.g.gain.linearRampToValueAtTime(0, t + duree); o.s.stop(t + duree + .1); delete son.sorties[nom]; }
const montrerSon = () => $('son').setAttribute('aria-pressed', String(!son.muet)); montrerSon();
$('son').onclick = () => { son.muet = !son.muet; garder('muet', son.muet ? '1' : '0'); montrerSon(); reveillerSon(); son.general?.gain.setTargetAtTime(son.muet ? 0 : 1, son.a.currentTime, .05); };
for (const e of ['pointerdown', 'pointerup', 'click']) addEventListener(e, reveillerSon);

/* ---------- le cadeau ---------- */
let scene = null;
async function montrerCadeau() {
  const c = $('cadeau'); $('messagerie').hidden = true; $('lettre').hidden = true; c.className = 'charge'; c.hidden = false; document.title = "Un cadeau t'attend";
  $('pour').textContent = moi === 'a' ? 'Pour Maman' : 'Pour Mamie'; $('consigne').textContent = '';
  const neuf = $('scene').cloneNode(); $('scene').replaceWith(neuf); // une toile propre à chaque ouverture
  const lettre = await lireLettre(); await dormir(60);
  try { scene = await (await import('./scene3d.js')).creerScene(neuf); } catch { scene = null; }
  ecrireLettre($('lettre-titre'), lettre.titre); ecrireLettre($('lettre-texte'), lettre.texte); $('lettre').className = scene ? 'feuille' : '';
  const voirLettre = () => { $('lettre').hidden = false; $('entrer').focus({ preventScroll: true }); };
  if (scene) { // le doigt tire le ruban, déchire le papier, ouvre la boîte
    c.className = 'trois-d'; $('paquet').onclick = null;
    let musique = false; scene.jouer({ zone: $('paquet'), consigne: (t) => { $('consigne').textContent = t; }, lettre: imprimerLettre, sortie: () => c.classList.add('sortie'), fini: () => { scene.pause(); voirLettre(); setTimeout(() => scene?.sansLettre(), 900); }, son: (n, v, vitesse = 1, dans = 0) => { reveillerSon(); jouer(n, v, dans, vitesse); if (!musique) { musique = true; jouer('musique', .55, 2.2); } } });
    return;
  }
  const arreter = neige(); c.className = 'attend'; $('consigne').textContent = 'Tire sur le nœud'; let etape = 0; // appareil sans 3D
  $('paquet').onclick = async () => {
    reveillerSon();
    if (etape === 0) { etape = 1; $('consigne').textContent = ''; jouer('ruban', .8); jouer('musique', .9, 1.1); c.className = 'defait'; await dormir(1700); $('consigne').textContent = 'Soulève le couvercle'; etape = 2; }
    else if (etape === 2) { etape = 3; $('consigne').textContent = ''; jouer('couvercle', .75); c.className = 'defait ouvert'; arreter.fete(); await dormir(2600); arreter(); c.hidden = true; voirLettre(); }
  };
}
$('entrer').onclick = () => { pref.ecrire('ouvert', '1'); baisser('musique', 4); scene?.arreter(); scene = null; montrerMessagerie(); };
const ecrireLettre = (e, t) => e.replaceChildren(...t.split(/~~(.+?)~~/).map((m, i) => (i % 2 ? el('s', '', m) : m)).filter((m) => m !== '')); // ~~mot~~ : barré au stylo
function imprimerLettre() { // la même lettre que sur la page, en image, pour la feuille pliée
  const S = $('lettre'), A = S.querySelector('article'); S.style.visibility = 'hidden'; S.hidden = false; S.scrollTop = 0; const r = A.getBoundingClientRect(), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), lignes = [], zone = document.createRange();
  for (const e of [$('lettre-titre'), $('lettre-texte')]) { const st = getComputedStyle(e), police = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`, noeuds2 = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n, ligne = null; while ((n = noeuds2.nextNode())) { let i = 0; ligne = null; const barre = n.parentNode !== e; for (const car of n.data) { zone.setStart(n, i); zone.setEnd(n, i += car.length); const b = zone.getClientRects()[0]; if (!b || !b.width) continue; if (!ligne || Math.abs(b.top - ligne.y) > 4) lignes.push(ligne = { t: '', x: b.left - r.left, y: b.top, haut: b.top - r.top, h: b.height, barre, police, couleur: st.color }); ligne.t += car; ligne.fin = b.right - r.left; } } }
  S.hidden = true; S.style.visibility = ''; const k = Math.min(3, 2048 / Math.max(r.width, r.height)), image = document.createElement('canvas'), x = image.getContext('2d'), L = r.width, H = r.height; image.width = Math.round(L * k); image.height = Math.round(H * k); x.scale(k, k);
  const an = 160 * Math.PI / 180, d = (Math.abs(L * Math.sin(an)) + Math.abs(H * Math.cos(an))) / 2, g = x.createLinearGradient(L / 2 - Math.sin(an) * d, H / 2 + Math.cos(an) * d, L / 2 + Math.sin(an) * d, H / 2 - Math.cos(an) * d); g.addColorStop(0, '#fdf6e6'); g.addColorStop(1, '#f3e4c8'); x.fillStyle = g; x.fillRect(0, 0, L, H);
  const h = x.createRadialGradient(L * .25, H * .12, 0, L * .25, H * .12, Math.hypot(L * .75, H * .88) * .6); h.addColorStop(0, '#fffdf6'); h.addColorStop(1, '#fffdf600'); x.fillStyle = h; x.fillRect(0, 0, L, H);
  const b = .7 * rem; x.lineWidth = 1; x.strokeStyle = '#c8973f'; x.strokeRect(b + .5, b + .5, L - 2 * b - 1, H - 2 * b - 1); x.strokeStyle = '#c8973f66'; x.strokeRect(b + 4.5, b + 4.5, L - 2 * b - 9, H - 2 * b - 9);
  for (const l of lignes) { x.font = l.police; x.fillStyle = l.couleur; x.fillText(l.t, l.x, l.haut + x.measureText(l.t).fontBoundingBoxAscent); if (l.barre) for (const a of [-2.2, 1.3]) { const L2 = l.fin - l.x + 6; x.save(); x.translate((l.x + l.fin) / 2, l.haut + l.h * .56); x.rotate(a * Math.PI / 180); x.fillRect(-L2 / 2, -.9, L2, 1.8); x.restore(); } }
  return { image, l: L, h: H, x: r.left + L / 2, y: r.top + H / 2 };
}
async function lireLettre() {
  try {
    const l = (await (await fetch('lettres.json')).json())[coffre.qui.a.pub.slice(0, 16)][moi];
    return dec(await coffre.dechiffrer(l, `lettre:${moi}`));
  } catch { return { titre: 'Joyeux Noël', texte: 'Dans ce paquet, il y a une messagerie rien que pour vous.' }; }
}
function neige() {
  const cv = $('neige'), x = cv.getContext('2d'), calme = matchMedia('(prefers-reduced-motion:reduce)').matches; let vivant = true, papiers = [], L, H, avant = performance.now();
  const flocons = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3.2, v: .025 + Math.random() * .05, p: Math.random() * 7 }));
  const mesurer = () => { const k = Math.min(2, devicePixelRatio); L = cv.clientWidth; H = cv.clientHeight; cv.width = L * k; cv.height = H * k; x.setTransform(k, 0, 0, k, 0, 0); };
  mesurer(); addEventListener('resize', mesurer);
  const tour = (t) => {
    if (!vivant) return; const dt = Math.min(.05, (t - avant) / 1000); avant = t; x.clearRect(0, 0, L, H); x.fillStyle = '#fff';
    for (const f of flocons) { if (!calme) { f.y += f.v * dt * 1.6; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); } } x.globalAlpha = .55 + f.r / 9; x.beginPath(); x.arc((f.x + Math.sin(t / 1600 + f.p) * .012) * L, f.y * H, f.r, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    for (const p of papiers) { p.vy += 620 * dt; p.vx *= 1 - dt; p.vy *= 1 - 1.1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.cos(p.a * 2.3)); x.fillStyle = p.c; x.fillRect(-p.t, -p.t / 2.4, p.t * 2, p.t / 1.2); x.restore(); }
    papiers = papiers.filter((p) => p.y < H + 40); requestAnimationFrame(tour);
  };
  requestAnimationFrame(tour);
  const fin = () => { vivant = false; removeEventListener('resize', mesurer); };
  fin.fete = () => { if (!calme) for (let i = 0; i < 110; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 1.7, v = 420 + Math.random() * 620; papiers.push({ x: L / 2, y: H * .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 6, va: Math.random() * 12 - 6, t: 4 + Math.random() * 6, c: ['#b5213f', '#1f5b4c', '#fbf5e8', '#e9b949', '#e0526c'][i % 5] }); } };
  return fin;
}

const occupe = (t) => { $('occupe').textContent = t; $('occupe').hidden = !t; };
const extras = brancherExtras({ $, el, messages, annexes, profils, resume, texteDe, efface, annexer, allerA, voirPhoto, chargerOctets, decouper, envoyer, fabriquer, informer, occupe, ajuster, champ, jour, heure, fete, refaire: (d) => { noeuds.delete(d); dessiner(); }, moi: () => moi, nom: () => nomDelle() });
const plus = brancherPlus({ extras, $, el, messages, annexes, resume, texteDe, efface, reagir, supprimer, vider, repondre, allerA, voirPhoto, chargerPhoto, envoyerPhoto, envoyerVoix, enregistrer, informer, duree, dessiner, ajuster, champ, jour, heure, moi: () => moi, nom: () => nomDelle(), pref: () => pref, contexte: () => { reveillerSon(); return son.a; }, silence: () => lecteur.pause() });
const ouvrirActions = plus.actions;
addEventListener('hashchange', () => { if (lireLien(location.hash)) location.reload(); });
demarrer();
