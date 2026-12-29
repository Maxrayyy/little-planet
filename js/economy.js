// 数值规则：签到奖励、地块等级、每日上限。数值都来自 content.js。

import { content } from './content.js';
import { dayKey, shiftDay } from './store.js';
import { state } from './state.js';

export const plotDef = (id) => content.plots.find((p) => p.id === id);
export const plotLevel = (id, save = state.save) => save.plots[id] || 0;
export const planetLevel = (save = state.save) =>
  content.plots.reduce((n, p) => n + (save.plots[p.id] || 0), 0);
export const maxPlanetLevel = () => content.plots.reduce((n, p) => n + p.levels.length, 0);

/** 地块当前等级对应的参数（没建就是 undefined） */
export const plotParams = (id, save = state.save) => plotDef(id)?.levels[plotLevel(id, save) - 1];

/** 明天来签到的话，是连续第几天 */
export function nextStreak(save = state.save) {
  const today = dayKey();
  return save.checkIn.last === shiftDay(today, -1) ? save.checkIn.streak + 1 : 1;
}

export function checkInReward(streak) {
  const table = content.economy.checkIn;
  return table[Math.min(Math.max(streak, 1), table.length) - 1];
}

export const harvestAmount = (save = state.save) => plotParams('garden', save)?.harvest || 0;
export const notesPerDay = (save = state.save) => plotParams('scope', save)?.notes || 0;
export const gachaRate = (save = state.save) => plotParams('gacha', save)?.stickerRate || 0;

/** 翻牌今天已经赚了多少 */
export function matchEarnedToday(save = state.save) {
  return save.match.date === dayKey() ? save.match.earned : 0;
}

/** 抓大鹅今天已经赚了多少 */
export function gooseEarnedToday(save = state.save) {
  return save.goose.date === dayKey() ? save.goose.earned : 0;
}

/** 翻牌今天还能赚多少 */
export function matchLeft(save = state.save) {
  return Math.max(0, content.economy.matchDailyCap - matchEarnedToday(save));
}
