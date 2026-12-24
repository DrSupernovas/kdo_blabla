// Les petits plus : profil, épingler, garder, listes, sondages, dates, message à ouvrir plus tard, fichiers, lecture à voix haute.
import { PORTRAITS, deBase } from './portraits.js';
const HUMEURS = ['😊 Contente', '🎄 En mode Noël', '☕ En pause', '😴 Fatiguée', '🤒 Malade', '🏃 Occupée', '🚗 Sur la route', '❤️ Pense à toi'];
const GROS = 3e6;

export function brancherExtras(x) {
  const { $, el, annexes } = x, bouton = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
  const annexe = (type, m, r) => annexes.get(`${type}:${m.d}:${r}`), deux = (type, m) => ['a', 'b'].map((r) => annexe(type, m, r)).filter(Boolean).sort((u, v) => v.quand - u.quand);
  const tous = () => [...x.messages.values()].filter((m) => !x.efface(m)).sort((u, v) => u.quand - v.quand), qui = (r) => (r === x.moi() ? 'Toi' : x.nom());
  const leJour = (q) => new Date(q).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(' 1 ', ' 1er '), ferme = (m) => m.type === 'surprise' && Date.now() < m.ouvre;

  /* une petite fenêtre à remplir */
  function demander(titre, champs, fait, ok = 'Envoyer') {
    const d = $('remplir'), f = d.querySelector('form'), entrees = {}; d.querySelector('h2').textContent = titre;
    f.replaceChildren(...champs.map((c) => { const l = el('label', '', c.nom), i = document.createElement(c.long ? 'textarea' : 'input'); if (c.long) i.rows = 4; else i.type = c.genre || 'text'; i.placeholder = c.indice || ''; i.value = c.valeur || ''; i.maxLength = c.long ? 2000 : 120; i.required = !c.facultatif; entrees[c.id] = i; l.append(i); return l; }));
    const e = el('button', 'plein', ok); e.type = 'submit'; f.append(e); f.onsubmit = (ev) => { ev.preventDefault(); const v = Object.fromEntries(Object.entries(entrees).map(([k, i]) => [k, i.value.trim()])), souci = fait(v); if (souci) { entrees[souci[0]].setCustomValidity(souci[1]); entrees[souci[0]].reportValidity(); entrees[souci[0]].oninput = (z) => z.target.setCustomValidity(''); } else d.close(); };
    d.showModal(); f.querySelector('input,textarea').focus();
  }
  const demain = () => { const d = new Date(Date.now() + 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }, lignes = (t) => [...new Set(t.split('\n').map((l) => l.trim().slice(0, 120)).filter(Boolean))].slice(0, 30), moment = (v) => new Date(`${v.jour}T${v.heure || '12:00'}`).getTime();

  const CREER = {
    liste: () => demander('Une liste à cocher ensemble', [{ id: 'titre', nom: 'Son nom', indice: 'Courses, cadeaux…' }, { id: 'choses', nom: 'Une chose par ligne', long: true }], (v) => { const l = lignes(v.choses); if (!l.length) return ['choses', 'Écris au moins une chose.']; x.envoyer({ type: 'liste', titre: v.titre, liste: l }); }),
    sondage: () => demander('Une question à choix', [{ id: 'titre', nom: 'Ta question', indice: 'On mange quoi dimanche ?' }, { id: 'choix', nom: 'Une réponse par ligne', long: true }], (v) => { const l = lignes(v.choix); if (l.length < 2) return ['choix', 'Il faut au moins deux réponses, une par ligne.']; x.envoyer({ type: 'sondage', titre: v.titre, choix: l.slice(0, 8) }); }),
    date: () => demander('Une date à ne pas oublier', [{ id: 'titre', nom: 'Quoi ?', indice: 'Repas de famille' }, { id: 'jour', nom: 'Le jour', genre: 'date', valeur: demain() }, { id: 'heure', nom: "L'heure (si tu veux)", genre: 'time', facultatif: true }], (v) => { const q = moment(v); if (!q) return ['jour', 'Choisis un jour.']; x.envoyer({ type: 'date', titre: v.titre, le: q, heure: !!v.heure }); }),
    surprise: () => demander('Un message à ouvrir plus tard', [{ id: 'texte', nom: 'Ton message', long: true }, { id: 'jour', nom: "Elle pourra l'ouvrir le", genre: 'date', valeur: demain() }, { id: 'heure', nom: 'À partir de', genre: 'time', valeur: '08:00' }], (v) => { const q = moment(v); if (!(q > Date.now())) return ['jour', 'Choisis un moment qui n\'est pas encore passé.']; x.envoyer({ type: 'surprise', texte: v.texte, ouvre: q }); }),
    fichier: () => $('piece').click(),
  };
  $('piece').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > GROS) return x.informer('Fichier trop lourd', ['Il doit faire moins de 3 Mo. Pour une photo, passe plutôt par le bouton Photo.']); if (!f.size) return x.informer('Fichier vide', ['Il n\'y a rien dedans.']);
    x.occupe(`Envoi de « ${f.name.slice(0, 40)} »…`); try { const morceaux = await x.decouper(new Uint8Array(await f.arrayBuffer())); await x.envoyer({ type: 'fichier', fichier: { nom: f.name.slice(-90), taille: f.size, morceaux } }); } catch { x.informer("Le fichier n'est pas parti", ['Réessaie dans un instant.']); } x.occupe('');
  };

  /* ce qui s'affiche dans le fil */
  const etatListe = (m) => { const c = deux('coche', m); return [...m.liste.map((t, i) => ({ id: 'n' + i, t })), ...c.flatMap((k) => k.ajouts || []).sort((u, v) => (u.id < v.id ? -1 : 1))].map((o) => ({ ...o, fait: !!c.map((k) => k.etats?.[o.id]).filter(Boolean).sort((u, v) => v[1] - u[1])[0]?.[0] })); };
  const changer = (m, f) => { const a = annexe('coche', m, x.moi()), o = { etats: { ...a?.etats }, ajouts: [...(a?.ajouts || [])] }; f(o); return x.annexer('coche', m, o); };
  const dans = (q) => { const n = Math.round((new Date(q).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return n < 0 ? 'Passé' : n === 0 ? "C'est aujourd'hui !" : n === 1 ? "C'est demain !" : `Dans ${n} jours`; };
  const poids = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1000))} ko` : `${(n / 1e6).toFixed(1).replace('.', ',')} Mo`);
  const DESSINS = {
    liste(b, m) {
      const l = etatListe(m); b.append(el('b', 'titre', m.titre), el('span', 'sous', `${l.filter((o) => o.fait).length} sur ${l.length}`));
      for (const o of l) { const c = bouton(o.t, () => changer(m, (k) => { k.etats[o.id] = [o.fait ? 0 : 1, Date.now()]; }), 'case'); c.setAttribute('role', 'checkbox'); c.setAttribute('aria-checked', String(o.fait)); b.append(c); }
      b.append(bouton('+ Ajouter', () => demander('Ajouter à la liste', [{ id: 't', nom: 'Quoi ?' }], (v) => { changer(m, (k) => { k.ajouts.push({ id: `z${Date.now()}${x.moi()}`, t: v.t }); }); }, 'Ajouter'), 'ajout'));
    },
    sondage(b, m) {
      const v = ['a', 'b'].map((r) => [r, annexe('vote', m, r)?.choix]); b.append(el('b', 'titre', m.titre));
      m.choix.forEach((t, i) => { const pour = v.filter(([, c]) => c === i).map(([r]) => r), c = bouton('', () => x.annexer('vote', m, { choix: pour.includes(x.moi()) ? -1 : i }), 'choix'); c.append(el('span', '', t), el('small', '', pour.map(qui).sort((u) => (u === 'Toi' ? -1 : 1)).join(' et '))); c.style.setProperty('--n', pour.length / 2); c.setAttribute('aria-pressed', String(pour.includes(x.moi()))); b.append(c); });
    },
    date(b, m) { const d = new Date(m.le), c = el('span', 'calendrier'); c.append(el('i', '', d.toLocaleDateString('fr-FR', { month: 'short' })), el('b', '', String(d.getDate()))); const t = el('span', 'quoi'); t.append(el('b', '', m.titre), el('span', '', leJour(m.le) + (m.heure ? ` à ${x.heure(m.le)}` : '')), el('em', '', dans(m.le))); b.classList.add('rendezvous'); b.append(c, t); },
    surprise(b, m) {
      if (!ferme(m)) { b.append(el('span', 'sous', `🎁 Écrit le ${leJour(m.quand)}`), el('span', 'dit', m.texte)); return; }
      b.classList.add('scelle'); b.append(el('b', 'titre', '🎁 Pas encore !'), el('span', 'sous', `${m.de === x.moi() ? "Elle pourra l'ouvrir" : 'À ouvrir'} le ${leJour(m.ouvre)} à ${x.heure(m.ouvre)}`)); if (m.de === x.moi()) b.append(el('span', 'dit', m.texte));
    },
    fichier(b, m) { const f = m.fichier, c = bouton('', async () => { const s = c.querySelector('small'); s.textContent = 'Il arrive…'; try { const u = URL.createObjectURL(new Blob([await x.chargerOctets(m)], { type: 'application/octet-stream' })); enregistrer(u, f.nom); s.textContent = 'Enregistré'; } catch { s.textContent = 'Pas arrivé. Touche pour réessayer.'; } }, 'piece'); c.append(el('span', '', f.nom), el('small', '', `${poids(f.taille)}. Touche pour l'enregistrer.`)); b.append(c); },
  };
  const enregistrer = (u, nom) => { const a = el('a'); a.href = u; a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); };
  setInterval(() => { for (const m of x.messages.values()) if (m.type === 'surprise' && m.ouvre <= Date.now() && m.ouvre > Date.now() - 3e4) { x.refaire(m.d); if (m.de !== x.moi()) x.fete('bravo'); } }, 15000);

  /* épingler, garder, lire à voix haute */
  const epingle = () => tous().map((m) => [m, deux('pin', m)[0]]).filter(([, p]) => p?.oui).sort((u, v) => v[1].quand - u[1].quand)[0]?.[0];
  function bandeau() { const m = epingle(), b = $('epingle'); b.hidden = !m; if (m) { const [t, f] = b.querySelectorAll('button'), s = '📌 ' + x.resume(m); if (t.textContent !== s) t.textContent = s; t.onclick = () => x.allerA(m.d); f.onclick = () => x.annexer('pin', m, { oui: 0 }); } }
  const garde = (m) => !!annexe('favori', m, x.moi())?.oui, voix = window.speechSynthesis;
  function lire(t) { voix.cancel(); const p = new SpeechSynthesisUtterance(t.replace(/\p{Extended_Pictographic}|\uFE0F/gu, '')); p.lang = 'fr-FR'; p.rate = .95; const v = voix.getVoices().find((k) => k.lang.startsWith('fr')); if (v) p.voice = v; voix.speak(p); }
  function actions(m) {
    const l = [], t = m.type === 'texte' ? x.texteDe(m) : m.type === 'surprise' && !ferme(m) ? m.texte : '', pin = epingle()?.d === m.d;
    if (t && voix) l.push([voix.speaking ? 'Arrêter la lecture' : 'Lire à voix haute', () => (voix.speaking ? voix.cancel() : lire(t))]);
    l.push([garde(m) ? 'Ne plus garder' : 'Garder ce message', () => x.annexer('favori', m, { oui: garde(m) ? 0 : 1 })], [pin ? "Enlever l'épingle" : 'Épingler en haut', () => x.annexer('pin', m, { oui: pin ? 0 : 1 })]); return l;
  }

  /* les listes du menu */
  function montrerListe(titre, l, vide) { const d = $('feuilleter'); d.querySelector('h2').textContent = titre; d.querySelector('.liste').replaceChildren(...(l.length ? l.map(([m, sous, nom]) => { const b = bouton('', () => { d.close(); x.allerA(m.d); }); b.append(el('b', '', (nom || x.resume(m)).slice(0, 140)), el('span', '', sous)); return b; }) : [el('p', '', vide)])); d.showModal(); }
  function sauver() { const t = tous().map((m) => `[${new Date(m.quand).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}] ${qui(m.de)} : ${x.resume(m)}`).join('\r\n'); enregistrer(URL.createObjectURL(new Blob(['\uFEFF' + t], { type: 'text/plain' })), `Nos messages ${new Date().toLocaleDateString('fr-CA')}.txt`); }
  function menu(a) {
    if (a === 'profil') ouvrirProfil(); if (a === 'sauver') sauver();
    if (a === 'gardes') montrerListe('Messages gardés', tous().filter(garde).reverse().map((m) => [m, `${qui(m.de)}, ${x.jour(m.quand).toLowerCase()}`]), 'Touche un message, puis « Garder ce message ». Tu le retrouveras ici.');
    if (a === 'dates') montrerListe('Nos dates', tous().filter((m) => m.type === 'date' && m.le > Date.now() - 864e5).sort((u, v) => u.le - v.le).map((m) => [m, `${leJour(m.le)}. ${dans(m.le)}`, m.titre]), 'Pas encore de date. Touche le +, puis « Date ».');
  }

  /* photo de profil et humeur */
  const profil = (r) => x.profils[r] || {}; let essai = null;
  function visage(n, r) { const p = profil(r).photo; n.style.backgroundImage = `url("${p && /^data:image\/jpeg;base64,[\w+/=]+$/.test(p) ? p : deBase(r)}")`; n.textContent = ''; }
  function entete() { visage($('visage'), x.moi() === 'a' ? 'b' : 'a'); }
  $('visage').onclick = () => { const p = profil(x.moi() === 'a' ? 'b' : 'a').photo; if (p) x.voirPhoto(p); };
  const publier = (o) => x.fabriquer('l', { ...profil(x.moi()), ...o, t: Date.now() }, 'profil-' + x.moi());
  function ouvrirProfil() {
    const d = $('profil'), h = d.querySelector('.humeurs'), c = d.querySelector('input[type=text]'), n = d.querySelector('.visage'); visage(n, x.moi()); c.value = profil(x.moi()).humeur || ''; essai = null;
    d.querySelector('.portraits').replaceChildren(...PORTRAITS.map((p) => { const b = bouton('', () => dessin(p, b).catch(() => {})); b.style.backgroundImage = `url("${p.image}")`; b.title = p.nom; b.setAttribute('aria-label', p.nom); return b; }));
    h.replaceChildren(...HUMEURS.map((t) => bouton(t, () => { c.value = t; }))); d.querySelector('[data-photo]').onclick = () => $('ma-photo').click(); d.querySelector('[data-ok]').onclick = async () => { d.close(); await publier({ humeur: c.value.trim().slice(0, 40), ...(essai && { photo: essai }) }); }; d.showModal();
  }
  function prendre(i) { // on garde le carré du milieu, en tout petit
    const c = Math.min(i.width, i.height), t = document.createElement('canvas'); t.width = t.height = 256; t.getContext('2d').drawImage(i, (i.width - c) / 2, (i.height - c) / 2, c, c, 0, 0, 256, 256); for (const q of [.8, .65, .5, .35]) { essai = t.toDataURL('image/jpeg', q); if (essai.length < 36000) break; } const n = $('profil').querySelector('.visage'); n.style.backgroundImage = `url("${essai}")`;
  }
  async function dessin(p, b) { const i = new Image(256, 256); i.src = p.image; await i.decode(); prendre(i); for (const v of b.parentNode.children) v.setAttribute('aria-pressed', v === b); }
  $('ma-photo').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { prendre(await createImageBitmap(f, { imageOrientation: 'from-image' })); for (const v of $('profil').querySelector('.portraits').children) v.setAttribute('aria-pressed', false); }
    catch { x.informer('Photo impossible à lire', ['Essaie avec une autre photo.']); }
  };

  return {
    rendre(m) { const f = DESSINS[m.type]; if (!f) return null; const b = el('div', `bulle carte ${m.type}`); f(b, m); return b; },
    resume(m) { return { liste: () => `Liste : ${m.titre}`, sondage: () => `Question : ${m.titre}`, date: () => `${m.titre}, le ${leJour(m.le)}`, surprise: () => (ferme(m) ? 'Un message à ouvrir plus tard' : m.texte), fichier: () => `Fichier : ${m.fichier.nom}` }[m.type]?.(); },
    creer: (q) => CREER[q]?.(), actions, menu, bandeau, entete, humeur: () => profil(x.moi() === 'a' ? 'b' : 'a').humeur || '', garde,
  };
}
