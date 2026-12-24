// Le coffre : tout ce qui est chiffré ou signé passe par ici.
// Les serveurs ne voient que des octets illisibles ; la clé reste dans le lien secret (après le #).
const P = 2n ** 256n - 2n ** 32n - 977n;
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G = [
  0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
  0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n, 1n];
const ZERO = [0n, 1n, 0n];
const mod = (a, m = P) => { const r = a % m; return r < 0n ? r + m : r; };
function puissance(b, e, m) { let r = 1n; b = mod(b, m); while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; }

function double([x, y, z]) {
  if (!z) return ZERO;
  const a = mod(x * x), b = mod(y * y), c = mod(b * b);
  const d = mod(2n * ((x + b) * (x + b) - a - c)), e = 3n * a, f = mod(e * e);
  const x3 = mod(f - 2n * d);
  return [x3, mod(e * (d - x3) - 8n * c), mod(2n * y * z)];
}
function plus(p, q) {
  if (!p[2]) return q; if (!q[2]) return p;
  const z1 = mod(p[2] * p[2]), z2 = mod(q[2] * q[2]);
  const u1 = mod(p[0] * z2), u2 = mod(q[0] * z1);
  const s1 = mod(p[1] * q[2] * z2), s2 = mod(q[1] * p[2] * z1);
  if (u1 === u2) return s1 === s2 ? double(p) : ZERO;
  const h = mod(u2 - u1), r = mod(s2 - s1), h2 = mod(h * h), h3 = mod(h * h2), v = mod(u1 * h2);
  const x3 = mod(r * r - h3 - 2n * v);
  return [x3, mod(r * (v - x3) - s1 * h3), mod(p[2] * q[2] * h)];
}
function fois(p, k) { let r = ZERO; while (k > 0n) { if (k & 1n) r = plus(r, p); p = double(p); k >>= 1n; } return r; }
function affine([x, y, z]) { const i = puissance(z, P - 2n, P), i2 = i * i % P; return [x * i2 % P, y * i2 % P * i % P]; }

export const hex = (o) => Array.from(o, (b) => b.toString(16).padStart(2, '0')).join('');
export const deHex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
const entier = (o) => BigInt('0x' + hex(o));
const octets = (n) => deHex(n.toString(16).padStart(64, '0'));
const coller = (...l) => { const r = new Uint8Array(l.reduce((s, o) => s + o.length, 0)); let i = 0; for (const o of l) { r.set(o, i); i += o.length; } return r; };
const texte = (s) => new TextEncoder().encode(s);
const sha = async (o) => new Uint8Array(await crypto.subtle.digest('SHA-256', o));
async function etiquette(nom, ...l) { const t = await sha(texte(nom)); return sha(coller(t, t, ...l)); }

export const b64 = (o) => { let s = ''; for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(s); };
export const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const b64url = (o) => b64(o).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deB64url = (s) => deB64(s.replace(/-/g, '+').replace(/_/g, '/'));

export function clePublique(prive) { return hex(octets(affine(fois(G, entier(prive)))[0])); }

export async function signer(m, prive, alea = crypto.getRandomValues(new Uint8Array(32))) {
  const d0 = entier(prive), [px, py] = affine(fois(G, d0)), d = py & 1n ? N - d0 : d0, pub = octets(px);
  const t = octets(d ^ entier(await etiquette('BIP0340/aux', alea)));
  const k0 = entier(await etiquette('BIP0340/nonce', t, pub, m)) % N;
  const [rx, ry] = affine(fois(G, k0)), k = ry & 1n ? N - k0 : k0;
  const e = entier(await etiquette('BIP0340/challenge', octets(rx), pub, m)) % N;
  return hex(coller(octets(rx), octets((k + e * d) % N)));
}

// À partir du secret partagé : une clé pour chiffrer, une identité par personne.
export async function ouvrirCoffre(secret) {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits', 'deriveKey']);
  const algo = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: texte('cadeau-noel-2026'), info: texte(info) });
  const bits = async (info, n = 256) => new Uint8Array(await crypto.subtle.deriveBits(algo(info), base, n));
  const cle = await crypto.subtle.deriveKey(algo('messages'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const qui = {};
  for (const r of ['a', 'b']) {
    const prive = octets(entier(await bits('identite-' + r)) % (N - 1n) + 1n);
    qui[r] = { prive, pub: clePublique(prive) };
  }
  return {
    qui,
    async chiffrer(o, contexte) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: texte(contexte) }, cle, o);
      return b64(coller(iv, new Uint8Array(c)));
    },
    async dechiffrer(s, contexte) {
      const o = deB64(s);
      return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.subarray(0, 12), additionalData: texte(contexte) }, cle, o.subarray(12)));
    },
    async signe(role, kind, tags, content, quand = Math.floor(Date.now() / 1000)) {
      const e = { pubkey: qui[role].pub, created_at: quand, kind, tags, content };
      const h = await sha(texte(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
      return { ...e, id: hex(h), sig: await signer(h, qui[role].prive) };
    },
    evenement(role, id, genre, contenu) { return this.signe(role, 30078, [['d', id], ['t', genre]], contenu); },
  };
}
