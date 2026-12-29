// 扭蛋机：花金币抽贴纸。

import { content } from './content.js';
import { state } from './state.js';
import { gachaRate } from './economy.js';

const COINS_BACK = 20;

/** 扭一次。成功返回 { ok: true, kind: 'sticker' | 'coins', ... }，金币不够返回 { ok: false, error }。 */
export function pull() {
  const save = state.save;
  const cost = content.economy.gachaCost;
  if (save.coins < cost) return { ok: false, error: '金币不够' };

  save.coins -= cost;
  save.gacha.pulls++;

  if (Math.random() < gachaRate()) {
    const sticker = content.stickers[Math.floor(Math.random() * content.stickers.length)];
    const had = save.stickers[sticker.id] || 0;
    save.stickers[sticker.id] = had + 1;
    return { ok: true, kind: 'sticker', sticker, isNew: had === 0 };
  }
  save.coins += COINS_BACK;
  return { ok: true, kind: 'coins', amount: COINS_BACK };
}

export function collectedCount(save = state.save) {
  return content.stickers.filter((s) => save.stickers[s.id] > 0).length;
}
