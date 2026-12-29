// 抓大鹅的关卡：每一关用哪些牌面、各几张。纯计算。

// 牌面。前 16 个彼此差别最大，前面的关卡只用它们
export const FACES = [
  '🍎', '🍌', '🍇', '🍉', '🍓', '🍑', '🍒', '🍋', '🍍', '🥝', '🥑', '🍆', '🍅', '🥕', '🌽', '🥦',
  '🧀', '🍩', '🍪', '🍰', '🍬', '🍫', '🍿', '🍔', '🍟', '🍕', '🌮', '🍣', '🍜', '🍦', '🧁', '🍭',
  '🥨', '🥐', '🥞', '🍡', '🥟', '🍘', '🍛', '🥗', '🥪', '🍱', '🍨', '🍯', '🥛', '☕', '🧃', '🧋',
];
const DISTINCT = 16;
export const MAX_ITEMS = 42; // 锅里最多装这么多，再多就堆到锅沿外了

/** 可复现的随机数（测试时传 seed），不传就是 Math.random */
export function rng(seed) {
  if (seed == null) return Math.random;
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rand = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 第 level 关：几种牌面、其中几种出现两次（6 张）。总数不超过 MAX_ITEMS。 */
export function levelSpec(level) {
  const types = Math.min(4 + level, 11);
  const doubles = Math.max(0, Math.min(3, Math.floor((MAX_ITEMS - types * 3) / 3)));
  return { types, doubles };
}

/** 这一关的所有牌（张数一定是 3 的倍数），已经打乱 */
export function makeLevel(level, rand = Math.random) {
  const { types, doubles } = levelSpec(level);
  const pool = types <= 12 ? FACES.slice(0, DISTINCT) : FACES;
  const faces = shuffle([...pool], rand).slice(0, types);
  const out = [];
  faces.forEach((face, i) => {
    for (let k = 0; k < (i < doubles ? 6 : 3); k++) out.push(face);
  });
  return shuffle(out, rand);
}
