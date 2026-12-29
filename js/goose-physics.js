// 抓大鹅的物理：一堆圆球堆在锅里。纯计算，不碰 DOM，Node 里也能跑（测试用）。

// 场景的逻辑尺寸。xmin/xmax/ymax 是锅内壁，corner 是锅底圆角半径
export const SCENE = { W: 340, H: 330, xmin: 36, xmax: 304, ymax: 298, corner: 54 };
export const R = 19; // 每个球的半径

const G = 1500; // 重力（逻辑像素/秒²）
const MAX_V = 620; // 限速，防止穿模
const ITER = 6; // 每一步做几轮碰撞修正
const DAMP = 0.985; // 每一步的速度保留比例
const STILL_V = 7; // 速度低于它算静止
const STILL_STEPS = 24; // 连续静止这么多步，整个世界才算睡着

export function createWorld() {
  return { items: [], still: 0, asleep: false };
}

export function wake(world) {
  world.asleep = false;
  world.still = 0;
}

export function addBody(world, id, type, x, y, vx = 0, vy = 0) {
  world.items.push({ id, type, x, y, vx, vy, r: R });
  wake(world);
}

export function removeBody(world, id) {
  const i = world.items.findIndex((b) => b.id === id);
  if (i < 0) return null;
  wake(world);
  return world.items.splice(i, 1)[0];
}

/** 推进一步。返回世界是否已经睡着（所有球都不动了）。 */
export function step(world, dt) {
  const items = world.items;
  const n = items.length;
  if (world.asleep) return true;
  if (!n) {
    world.asleep = true;
    return true;
  }

  // 先按速度猜下一步落在哪（重力只加在速度上）
  for (const b of items) {
    b.px = b.x;
    b.py = b.y;
    b.vy += G * dt;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > MAX_V) {
      b.vx *= MAX_V / sp;
      b.vy *= MAX_V / sp;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }

  for (let it = 0; it < ITER; it++) {
    for (let i = 0; i < n; i++) {
      const a = items[i];
      for (let j = i + 1; j < n; j++) {
        const b = items[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2);
        let nx = 1;
        let ny = 0;
        if (d > 1e-6) {
          nx = dx / d;
          ny = dy / d;
        }
        const push = (min - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
    for (const b of items) confine(b);
  }

  // 速度按「这一步实际挪了多少」重新算。挤不动的球自然就停下来了，不会攒一身假速度
  let maxV = 0;
  for (const b of items) {
    b.vx = ((b.x - b.px) / dt) * DAMP;
    b.vy = ((b.y - b.py) / dt) * DAMP;
    maxV = Math.max(maxV, Math.hypot(b.vx, b.vy));
  }
  if (maxV < STILL_V) {
    if (++world.still >= STILL_STEPS) {
      world.asleep = true;
      for (const b of items) {
        b.vx = 0;
        b.vy = 0;
      }
    }
  } else {
    world.still = 0;
  }
  return world.asleep;
}

/** 别让球穿出锅：左右壁、锅底、锅底两个圆角 */
function confine(b) {
  const { xmin, xmax, ymax, corner } = SCENE;
  const r = b.r;
  if (b.x < xmin + r) {
    b.x = xmin + r;
    if (b.vx < 0) b.vx = 0;
  } else if (b.x > xmax - r) {
    b.x = xmax - r;
    if (b.vx > 0) b.vx = 0;
  }
  if (b.y > ymax - r) {
    b.y = ymax - r;
    if (b.vy > 0) b.vy = 0;
  }
  for (let side = -1; side <= 1; side += 2) {
    const cx = side < 0 ? xmin + corner : xmax - corner;
    const cy = ymax - corner;
    if ((side < 0 ? b.x < cx : b.x > cx) && b.y > cy) {
      const dx = b.x - cx;
      const dy = b.y - cy;
      const d = Math.hypot(dx, dy);
      const lim = corner - r;
      if (d > lim && d > 1e-6) {
        const nx = dx / d;
        const ny = dy / d;
        b.x = cx + nx * lim;
        b.y = cy + ny * lim;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) {
          b.vx -= nx * vn;
          b.vy -= ny * vn;
        }
      }
    }
  }
}

/** 上面有没有别的球压着。没有就能点。 */
export function isFree(world, a) {
  const reach = a.r * 1.7;
  const touch = (a.r + a.r + 3) ** 2;
  for (const b of world.items) {
    if (b === a) continue;
    const dy = a.y - b.y;
    if (dy <= a.r * 0.7) continue; // b 没有明显在 a 上方
    const dx = Math.abs(b.x - a.x);
    if (dx > reach) continue;
    if (dx * dx + dy * dy > touch) continue; // 没挨着
    return false;
  }
  return true;
}

/** 最高的那一层大概在多高（给「还剩多少」之类的提示用） */
export function topY(world) {
  let top = Infinity;
  for (const b of world.items) top = Math.min(top, b.y - b.r);
  return top;
}
