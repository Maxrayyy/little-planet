// 存档：读写 localStorage、校验、导出、导入。
// 存档结构变了就加 SAVE_VERSION，并在 normalize 里补默认值，不要直接删旧字段。

const KEY = 'lp.save';
const BAK = 'lp.save.bak';
export const SAVE_VERSION = 4;

const pad = (n) => String(n).padStart(2, '0');
const isPlain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const int = (v, min, max, fallback) => (Number.isInteger(v) && v >= min && v <= max ? v : fallback);

/** 本地日期的 key，形如 2026-12-29。用本地时区，避免跨时区差一天。 */
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return Number.isNaN(d.getTime()) || d.getMonth() !== +m[2] - 1 ? null : d;
}

export function shiftDay(key, delta) {
  const d = parseDay(key) || new Date();
  d.setDate(d.getDate() + delta);
  return dayKey(d);
}

/** fromKey 到 toKey 相差几天；fromKey 当天算第 1 天。 */
export function daysBetween(fromKey, toKey = dayKey()) {
  const a = parseDay(fromKey);
  const b = parseDay(toKey);
  if (!a || !b) return null;
  return Math.round((b - a) / 86400000) + 1;
}

const dayStr = (v) => (typeof v === 'string' && parseDay(v) ? v : '');

function countMap(o, max) {
  const out = {};
  if (isPlain(o)) {
    for (const [k, v] of Object.entries(o)) {
      const n = int(v, 0, max, null);
      if (n !== null) out[k] = n;
    }
  }
  return out;
}

export function defaultSave() {
  return {
    v: SAVE_VERSION,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    coins: 0,
    checkIn: { last: '', streak: 0 },
    togetherSince: null,
    hints: { install: true },
    settings: { sound: true },

    plots: {}, // 地块 id → 等级
    harvest: { last: '' }, // 花园上次收获的日期
    note: { last: '' }, // 观星台上次看星语的日期
    letters: { read: {} }, // 已拆开的信：key → 拆开的时间
    stickers: {}, // 贴纸 id → 抽到的个数
    match: { date: '', earned: 0, wins: 0 }, // 翻牌：当天已赚、累计通关
    goose: { level: 1, date: '', earned: 0, wins: 0 }, // 抓大鹅：关卡、当天已赚、累计通关
    gacha: { pulls: 0 },
  };
}

/** 校验并补全一份存档。结构不对就拒绝，不猜。 */
export function normalize(raw) {
  if (!isPlain(raw)) return { ok: false, error: '不是有效的存档' };
  if (!Number.isInteger(raw.v)) return { ok: false, error: '缺少版本号' };
  if (raw.v > SAVE_VERSION) return { ok: false, error: '这个存档来自更新的版本，先更新游戏再导入' };
  if (raw.v < 1) return { ok: false, error: '存档版本无效' };

  const d = defaultSave();
  const s = { ...d, ...raw };
  s.v = SAVE_VERSION;

  s.coins = int(s.coins, 0, 1e9, d.coins);

  if (!isPlain(s.checkIn)) s.checkIn = { ...d.checkIn };
  s.checkIn.last = dayStr(s.checkIn.last);
  s.checkIn.streak = int(s.checkIn.streak, 0, 1e6, 0);

  s.togetherSince = typeof s.togetherSince === 'string' && parseDay(s.togetherSince) ? s.togetherSince : null;

  if (!isPlain(s.hints)) s.hints = {};
  for (const k of Object.keys(d.hints)) {
    if (typeof s.hints[k] !== 'boolean') s.hints[k] = d.hints[k];
  }

  s.settings = { sound: raw.settings?.sound !== false };

  s.plots = {};
  if (isPlain(raw.plots)) {
    for (const [k, v] of Object.entries(raw.plots)) s.plots[k] = int(v, 0, 9, 0);
  }
  s.harvest = { last: dayStr(raw.harvest?.last) };
  s.note = { last: dayStr(raw.note?.last) };

  s.letters = { read: {} };
  if (isPlain(raw.letters?.read)) {
    for (const [k, v] of Object.entries(raw.letters.read)) {
      if (Number.isFinite(v)) s.letters.read[k] = v;
    }
  }
  s.stickers = countMap(raw.stickers, 1e6);
  s.match = {
    date: dayStr(raw.match?.date),
    earned: int(raw.match?.earned, 0, 1e6, 0),
    wins: int(raw.match?.wins, 0, 1e6, 0),
  };
  s.goose = {
    level: int(raw.goose?.level, 1, 9999, 1),
    date: dayStr(raw.goose?.date),
    earned: int(raw.goose?.earned, 0, 1e6, 0),
    wins: int(raw.goose?.wins, 0, 1e6, 0),
  };
  s.gacha = { pulls: int(raw.gacha?.pulls, 0, 1e6, 0) };

  if (!Number.isFinite(s.createdAt)) s.createdAt = d.createdAt;
  if (!Number.isFinite(s.updatedAt)) s.updatedAt = d.updatedAt;
  return { ok: true, save: s };
}

export function loadSave() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
  } catch (e) {
    return { save: defaultSave(), fresh: true, broken: true, error: '浏览器不让读写本地存储' };
  }
  if (!text) return { save: defaultSave(), fresh: true };
  try {
    const r = normalize(JSON.parse(text));
    if (r.ok) return { save: r.save, fresh: false };
    throw new Error(r.error);
  } catch (e) {
    // 存档读不出来：先把原文留一份，别直接覆盖，方便以后捞回来。
    try { localStorage.setItem(BAK, text); } catch (_) { /* 备份失败也没办法 */ }
    return { save: defaultSave(), fresh: true, broken: true, error: e.message };
  }
}

export function persist(save) {
  save.updatedAt = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.name === 'QuotaExceededError' ? '手机存储空间不够' : e.message };
  }
}

export function sizeOf(save) {
  return new TextEncoder().encode(JSON.stringify(save)).length;
}

/** 导入或清空前，把当前这份存档留一份，错了可以撤销。传的就是页面上正在用的存档。 */
export function backup(current) {
  try {
    localStorage.setItem(BAK, JSON.stringify(current || defaultSave()));
    return true;
  } catch (_) {
    return false;
  }
}

export function restoreBackup() {
  try {
    const text = localStorage.getItem(BAK);
    if (!text) return { ok: false, error: '没有可以撤销的备份' };
    const r = normalize(JSON.parse(text));
    if (!r.ok) return r;
    persist(r.save);
    return r;
  } catch (e) {
    return { ok: false, error: '备份读不出来' };
  }
}

export function exportText(save) {
  return JSON.stringify({ app: 'little-planet', exportedAt: new Date().toISOString(), save }, null, 2);
}

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64decode(code) {
  const bin = atob(code);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** 存档码：一份存档压成一段文字，文件导不出去时用。 */
export function toCode(save) {
  return 'LP1.' + b64encode(JSON.stringify(save));
}

/** 接受三种输入：存档码、导出的 JSON 文件内容、裸的存档对象。 */
export function parseImport(text) {
  const t = (text || '').trim();
  if (!t) return { ok: false, error: '内容是空的' };
  const isCode = t.startsWith('LP1.');
  try {
    const json = isCode ? b64decode(t.slice(4).replace(/\s+/g, '')) : t;
    const raw = JSON.parse(json);
    return normalize(raw && raw.save ? raw.save : raw);
  } catch (e) {
    return { ok: false, error: isCode ? '存档码不完整，可能没复制全' : '这不是小星球的存档' };
  }
}
