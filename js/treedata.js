/**
 * treedata.js — loads the family tree data for map.html.
 * Same format and decoding as viewer.html: data/family_tree.enc (rolling
 * XOR + base64, written by the private repo's encode_tree.py), falling back
 * to plain data/family_tree.json for local development.
 */
const TREE_DECODE_KEY = 137;   // must match encode_tree.py DEFAULT_KEY

function treeXorDecode(b64, key) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  const k = key & 0xFF;
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) ^ ((k * 31 + i * 17) & 0xFF);
  return new TextDecoder().decode(out);
}

async function loadTreeData() {
  const attempts = [
    { url: 'data/family_tree.enc', encoded: true },
    { url: 'data/family_tree.json', encoded: false },
  ];
  for (const { url, encoded } of attempts) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) continue;
      let data;
      if (encoded) {
        const env = await res.json();
        if (env.v !== 1 || (env.k & 0xFF) !== (TREE_DECODE_KEY & 0xFF)) continue;
        const str = treeXorDecode(env.d, TREE_DECODE_KEY);
        if (new TextEncoder().encode(str).length !== env.n) continue;   // integrity check
        data = JSON.parse(str);
      } else {
        data = await res.json();
      }
      const nodes = data.nodes || data.people || [];
      nodes.forEach(n => { n.id = n.id || n.node_id; });
      return { nodes, edges: data.links || data.edges || [], paths: data.paths };
    } catch (e) {
      console.warn(`Could not load ${url}:`, e.message);
    }
  }
  return { nodes: [], edges: [] };
}

// ── Private details (passphrase-encrypted) ───────────────────
// data/family_private.enc holds full dates, maiden names, town-level places
// and notes, encrypted by the private repo's encode_tree.py with AES-256-GCM
// (key from the family passphrase via PBKDF2-SHA256). Decrypted here with
// the browser's built-in Web Crypto. The derived key — never the passphrase —
// is kept in sessionStorage so the tree and map stay unlocked until the tab
// is closed.
const PRIVATE_URL = 'data/family_private.enc';
const UNLOCK_STORE = 'bft-unlock-v2';
let privateEnvelope;   // undefined = not fetched, null = no private file

async function fetchPrivateEnvelope() {
  if (privateEnvelope !== undefined) return privateEnvelope;
  try {
    const r = await fetch(PRIVATE_URL, { cache: 'no-cache' });
    privateEnvelope = r.ok ? await r.json() : null;
    if (privateEnvelope && privateEnvelope.v !== 2) privateEnvelope = null;
  } catch (e) { privateEnvelope = null; }
  return privateEnvelope;
}
const b64ToBytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bytesToB64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));

async function decryptPrivate(env, rawKey) {
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(env.iv), additionalData: new TextEncoder().encode(env.aad || '') },
    key, b64ToBytes(env.ct));
  return JSON.parse(new TextDecoder().decode(plain));
}

// Passphrase → private data ({ people: { id: {...} } }). Throws on a wrong passphrase.
async function unlockWithPassphrase(passphrase) {
  const env = await fetchPrivateEnvelope();
  if (!env) throw new Error('no-private-file');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveBits']);
  const raw = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: b64ToBytes(env.salt), iterations: env.iter }, base, 256);
  let data;
  try { data = await decryptPrivate(env, raw); }
  catch (e) { throw new Error('wrong-passphrase'); }
  try { sessionStorage.setItem(UNLOCK_STORE, JSON.stringify({ salt: env.salt, key: bytesToB64(raw) })); } catch (e) { /* storage blocked */ }
  return data;
}

// Already unlocked earlier in this tab? Returns the private data or null.
async function unlockFromSession() {
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(UNLOCK_STORE) || 'null'); } catch (e) { saved = null; }
  if (!saved) return null;
  const env = await fetchPrivateEnvelope();
  if (!env || env.salt !== saved.salt) { lockSession(); return null; }   // file re-encrypted since
  try { return await decryptPrivate(env, b64ToBytes(saved.key)); }
  catch (e) { lockSession(); return null; }
}

function lockSession() { try { sessionStorage.removeItem(UNLOCK_STORE); } catch (e) { /* ignore */ } }

// Merge private details into the loaded people
function applyPrivate(nodes, data) {
  const people = (data && data.people) || {};
  nodes.forEach(n => {
    const p = people[n.id];
    if (!p) return;
    const { geo, ...rest } = p;
    Object.assign(n, rest);
    if (geo) n.geo = Object.assign({}, n.geo || {}, geo);
    n._unlocked = true;
  });
}

// ── Photos (passphrase-only) ─────────────────────────────────
// data/photos/<id>.bin = 12-byte IV + AES-256-GCM ciphertext of a small JPEG.
// The key arrives inside the decrypted private data (photo_key), so photos
// can only be seen after unlocking. Decrypted photos are cached as blob URLs.
let photoKey = null;
const photoCache = new Map();

async function setPhotoKey(data) {
  photoKey = null;
  if (data && data.photo_key) {
    photoKey = await crypto.subtle.importKey('raw', b64ToBytes(data.photo_key), 'AES-GCM', false, ['decrypt']);
  }
}

// Photo id → object URL for an <img>, or null if it can't be shown
async function loadPhoto(id) {
  if (!photoKey || !id || !/^[0-9a-f]{8,64}$/.test(id)) return null;
  if (photoCache.has(id)) return photoCache.get(id);
  const job = (async () => {
    try {
      const r = await fetch(`data/photos/${id}.bin`);
      if (!r.ok) return null;
      const buf = new Uint8Array(await r.arrayBuffer());
      const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: buf.slice(0, 12), additionalData: new TextEncoder().encode(id) }, photoKey, buf.slice(12));
      return URL.createObjectURL(new Blob([plain], { type: 'image/jpeg' }));
    } catch (e) { return null; }
  })();
  photoCache.set(id, job);
  return job;
}
