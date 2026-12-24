// Messages vocaux : le son du micro est tassé (ADPCM, 8 Ko par seconde), puis relu en WAV, que tous les appareils savent lire.
const PAS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const SAUT = [-1, -1, -1, -1, 2, 4, 6, 8], TAUX = 16000;
function avance(e, c) { const p = PAS[e.i]; let d = p >> 3; if (c & 4) d += p; if (c & 2) d += p >> 1; if (c & 1) d += p >> 2; e.v = Math.max(-32768, Math.min(32767, e.v + (c & 8 ? -d : d))); e.i = Math.max(0, Math.min(88, e.i + SAUT[c & 7])); }
function tasser(f) { const o = new Uint8Array(Math.ceil(f.length / 2)), e = { v: 0, i: 0 }; for (let k = 0; k < f.length; k++) { let d = Math.max(-1, Math.min(1, f[k])) * 32767 - e.v, c = 0, p = PAS[e.i]; if (d < 0) { c = 8; d = -d; } if (d >= p) { c |= 4; d -= p; } p >>= 1; if (d >= p) { c |= 2; d -= p; } p >>= 1; if (d >= p) c |= 1; avance(e, c); o[k >> 1] |= k & 1 ? c << 4 : c; } return o; }
function enWav(o, n, taux) { const b = new ArrayBuffer(44 + n * 2), d = new DataView(b), e = { v: 0, i: 0 }, mot = (p, s) => { for (let k = 0; k < 4; k++) d.setUint8(p + k, s.charCodeAt(k)); }; mot(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); mot(8, 'WAVE'); mot(12, 'fmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, taux, true); d.setUint32(28, taux * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); mot(36, 'data'); d.setUint32(40, n * 2, true); for (let k = 0; k < n; k++) { avance(e, k & 1 ? o[k >> 1] >> 4 : o[k >> 1] & 15); d.setInt16(44 + k * 2, e.v, true); } return b; }
export const adresseAudio = (o, v) => URL.createObjectURL(v.f === 'aac' ? new Blob([o], { type: 'audio/mp4' }) : new Blob([enWav(o, v.n, v.taux)], { type: 'audio/wav' }));
const lisser = (l) => Array.from({ length: 42 }, (_, k) => Math.max(...l.slice(Math.floor(k * l.length / 42), Math.max(Math.floor((k + 1) * l.length / 42), Math.floor(k * l.length / 42) + 1)), 0));
const enOndes = (l) => { const m = Math.max(.02, ...l); return l.map((x) => Math.round(x / m * 9)).join(''); };
async function en16k(son) { const n = Math.max(1, Math.round(son.duration * TAUX)), h = new OfflineAudioContext(1, n, TAUX), s = h.createBufferSource(); s.buffer = son; s.connect(h.destination); s.start(); return (await h.startRendering()).getChannelData(0); }
export async function enregistrer(contexte, surNiveau) {
  const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  if (contexte.state !== 'running') await contexte.resume().catch(() => {});
  const source = contexte.createMediaStreamSource(flux), ana = contexte.createAnalyser(), muet = contexte.createGain(), tampon = new Float32Array(1024), blocs = [], direct = [], bouts = []; ana.fftSize = 1024; muet.gain.value = 0; source.connect(ana); muet.connect(contexte.destination);
  let noeud = null, r = null, total = 0; const debut = Date.now();
  try { await contexte.audioWorklet.addModule('micro.js'); noeud = new AudioWorkletNode(contexte, 'micro'); noeud.port.onmessage = (e) => { blocs.push(e.data); total += e.data.length; }; source.connect(noeud); noeud.connect(muet); } catch { noeud = null; }
  try { r = new MediaRecorder(flux); r.ondataavailable = (e) => e.data.size && bouts.push(e.data); r.start(); } catch { r = null; } // roue de secours
  const suivi = setInterval(() => { ana.getFloatTimeDomainData(tampon); const n = Math.min(1, Math.sqrt(tampon.reduce((s, x) => s + x * x, 0) / 1024) * 5); direct.push(n); surNiveau(n); }, 90);
  const couper = async () => { clearInterval(suivi); if (r && r.state !== 'inactive') await new Promise((f) => { r.onstop = f; r.stop(); }); flux.getTracks().forEach((t) => t.stop()); source.disconnect(); noeud?.disconnect(); muet.disconnect(); };
  return { annuler: couper, async arreter() {
    const attendu = (Date.now() - debut) / 1000; await couper(); let son = null, brut = null;
    if (total / contexte.sampleRate > attendu * .7) { son = contexte.createBuffer(1, total, contexte.sampleRate); const c = son.getChannelData(0); let i = 0; for (const b of blocs) { c.set(b, i); i += b.length; } }
    else if (r) { brut = await new Blob(bouts).arrayBuffer(); son = await new Promise((ok) => contexte.decodeAudioData(brut.slice(0), ok, () => ok(null))); }
    if (!son) { if (!/mp4/.test(r?.mimeType || '')) throw new Error('micro'); return { octets: new Uint8Array(brut), infos: { f: 'aac', duree: +attendu.toFixed(1), ondes: enOndes(lisser(direct)) } }; }
    const f = await en16k(son), pas = f.length / 42;
    return { octets: tasser(f), infos: { f: 'adpcm', taux: TAUX, n: f.length, duree: +son.duration.toFixed(1), ondes: enOndes(Array.from({ length: 42 }, (_, k) => { let m = 0; for (let i = Math.floor(k * pas); i < Math.floor((k + 1) * pas); i++) m = Math.max(m, Math.abs(f[i])); return m; })) } };
  } };
}
