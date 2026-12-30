// 音效：全部用 Web Audio 现场合成，不用音频文件，离线也有。
// iPhone 上要先有一次点击才能出声，所以只在点东西的时候调用 play()。

let ctx = null;
let enabled = true;

export function setSound(on) {
  enabled = !!on;
}

function tone(type, f0, f1, at, dur, vol = 0.1) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  if (f1) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

const SOUNDS = {
  tap: () => tone('sine', 520, 720, 0, 0.07, 0.08),
  pop: () => {
    tone('triangle', 660, 0, 0, 0.08, 0.1);
    tone('triangle', 880, 0, 0.07, 0.1, 0.1);
  },
  coin: () => {
    tone('square', 988, 0, 0, 0.07, 0.04);
    tone('square', 1319, 0, 0.07, 0.16, 0.04);
  },
  open: () => tone('sine', 440, 660, 0, 0.14, 0.09),
  build: () => {
    tone('triangle', 523, 0, 0, 0.09, 0.09);
    tone('triangle', 784, 0, 0.08, 0.09, 0.09);
    tone('triangle', 1047, 0, 0.16, 0.16, 0.09);
  },
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, 0, i * 0.1, 0.16, 0.1));
  },
  lose: () => {
    [392, 311, 262].forEach((f, i) => tone('triangle', f, 0, i * 0.15, 0.2, 0.09));
  },
  nope: () => tone('sine', 170, 120, 0, 0.1, 0.12),
};

export function play(name) {
  if (!enabled || !SOUNDS[name]) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    SOUNDS[name]();
  } catch (e) {
    /* 这个浏览器出不了声就算了，不影响玩 */
  }
}
