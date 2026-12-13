/* Âm thanh tự sinh bằng WebAudio — không cần file âm thanh nào.
 * Tắt/bật lưu trong localStorage ("dtn.mute").
 */
const SFX = (() => {
  let ctx = null;
  let muted = localStorage.getItem("dtn.mute") === "1";

  function ac() {
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone({ freq = 440, to = null, dur = 0.12, type = "square", gain = 0.07, delay = 0 }) {
    if (muted) return;
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.16, gain = 0.09, delay = 0 }) {
    if (muted) return;
    const c = ac();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    }
    const src = c.createBufferSource();
    const env = c.createGain();
    env.gain.value = gain;
    src.buffer = buf;
    src.connect(env).connect(c.destination);
    src.start(c.currentTime + delay);
  }

  return {
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem("dtn.mute", muted ? "1" : "0");
      if (!muted) tone({ freq: 660, dur: 0.08, type: "sine", gain: 0.05 });
      return muted;
    },
    swing() { noise({ dur: 0.1, gain: 0.05 }); tone({ freq: 720, to: 260, dur: 0.11, type: "sawtooth", gain: 0.04 }); },
    hit() { noise({ dur: 0.14, gain: 0.1 }); tone({ freq: 180, to: 60, dur: 0.16, type: "square", gain: 0.07 }); },
    hurt() { tone({ freq: 220, to: 70, dur: 0.3, type: "sawtooth", gain: 0.09 }); noise({ dur: 0.2, gain: 0.07 }); },
    boss() { tone({ freq: 90, dur: 0.5, type: "sawtooth", gain: 0.08 }); tone({ freq: 120, dur: 0.5, type: "square", gain: 0.05, delay: 0.06 }); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.16, type: "triangle", gain: 0.07, delay: i * 0.09 })); },
    lose() { [392, 330, 262].forEach((f, i) => tone({ freq: f, dur: 0.2, type: "sine", gain: 0.07, delay: i * 0.12 })); },
    tick() { tone({ freq: 880, dur: 0.05, type: "square", gain: 0.03 }); },
  };
})();
