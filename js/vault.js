// 暗号锁：私密内容（信、星语、称呼、照片）用暗号加密成 content.private.enc。
// 浏览器里用暗号派生密钥解密；没有暗号的人拿到文件也只看到乱码。
// 文件格式：'LPP1' + 盐(16) + IV(12) + AES-GCM 密文（明文是一段 JSON）。

const MAGIC = 'LPP1';
const ITERATIONS = 600000;
const KEY_STORE = 'lp.key';

let bundled = false;
let photoData = {}; // 照片 id → { mime, data(base64) }
const photoUrls = new Map();

const b64 = {
  enc(bytes) {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  },
  dec(str) {
    const s = atob(str);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  },
};

async function deriveKey(code, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    true,
    ['decrypt'],
  );
}

async function decrypt(bundle, key) {
  const bytes = new Uint8Array(bundle);
  if (new TextDecoder().decode(bytes.subarray(0, 4)) !== MAGIC) throw new Error('不是小星球的私密包');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(20, 32) }, key, bytes.subarray(32));
  return JSON.parse(new TextDecoder().decode(plain));
}

export function setBundled(v) {
  bundled = !!v;
}

export function hasBundle() {
  return bundled;
}

/** 去拿加密包。没有这个文件（开发模式）返回 null。 */
export async function fetchBundle() {
  try {
    const res = await fetch('content.private.enc');
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return buf.byteLength > 44 ? buf : null;
  } catch (e) {
    return null;
  }
}

/** 用暗号开锁。成功返回 { ok: true, data, key }，key 存起来下次就不用再输。 */
export async function unlockWithCode(code, bundle) {
  try {
    const key = await deriveKey(code, new Uint8Array(bundle).subarray(4, 20));
    const data = await decrypt(bundle, key);
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key));
    return { ok: true, data, key: b64.enc(raw) };
  } catch (e) {
    return { ok: false };
  }
}

/** 用上次存下来的密钥开锁。包换了暗号的话会失败。 */
export async function unlockWithKey(keyB64, bundle) {
  try {
    const key = await crypto.subtle.importKey('raw', b64.dec(keyB64), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    return { ok: true, data: await decrypt(bundle, key) };
  } catch (e) {
    return { ok: false };
  }
}

export function rememberKey(keyB64) {
  try {
    localStorage.setItem(KEY_STORE, keyB64);
  } catch (e) { /* 存不了就每次都输暗号 */ }
}

export function rememberedKey() {
  try {
    return localStorage.getItem(KEY_STORE);
  } catch (e) {
    return null;
  }
}

export function forgetKey() {
  try {
    localStorage.removeItem(KEY_STORE);
  } catch (e) { /* 没有就算了 */ }
}

/** 解密成功后，把私密内容盖到公开配置上 */
export function applyPrivate(content, data) {
  for (const k of ['herName', 'myName', 'togetherSince', 'memories', 'surprises', 'notes']) {
    if (data[k] !== undefined) content[k] = data[k];
  }
  photoData = data.photos || {};
  content.matchPhotos = data.matchPhotos || [];
}

/** 照片 id → 能直接放进 <img> 的地址。没有这张照片返回 null。 */
export function photoURL(id) {
  if (!id || !photoData[id]) return null;
  if (!photoUrls.has(id)) {
    const { mime, data } = photoData[id];
    photoUrls.set(id, URL.createObjectURL(new Blob([b64.dec(data)], { type: mime || 'image/jpeg' })));
  }
  return photoUrls.get(id);
}
