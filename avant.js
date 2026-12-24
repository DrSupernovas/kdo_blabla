// iPhone : l'icône de l'écran d'accueil a sa propre mémoire. Sans « start_url », elle garde l'adresse complète, donc la clé.
if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
  document.getElementById('manifeste').href = 'manifest-iphone.webmanifest';
// Un fichier s'est perdu en route : on recharge, deux fois au plus.
addEventListener('error', function (e) {
  if (!e.target || e.target.tagName !== 'SCRIPT') return;
  var n = 0; try { n = +sessionStorage.getItem('relances') || 0; sessionStorage.setItem('relances', n + 1); } catch (x) { n = 9; }
  if (n < 2) { setTimeout(function () { location.reload(); }, 700 * (n + 1)); return; }
  try { sessionStorage.removeItem('relances'); } catch (x) {}
  var p = document.createElement('p'); p.style.cssText = 'padding:20vh 1.5rem;text-align:center'; p.textContent = "La page n'arrive pas à s'ouvrir. Vérifie Internet, puis recharge-la."; document.body.append(p);
}, true);
