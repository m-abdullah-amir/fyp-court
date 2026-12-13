// Room sound, made with the Web Audio API (no audio files). Off by default; the audio context is
// created or resumed only from a click or key press, as browsers require.
//   whoosh: a speaker takes over the room
//   thud:   the verdict stamp lands
//   tick:   quiet ticks while the score counts up

let ctx = null;
let enabled = false;

function context() {
  if (!ctx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  }
  return ctx;
}

function envelope(gain, at, peak, attack, release) {
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + release);
}

export const sound = {
  supported: () => Boolean(window.AudioContext || window.webkitAudioContext),
  isOn: () => enabled,

  /** Call from a user gesture. */
  async enable() {
    const c = context();
    if (!c) return false;
    if (c.state === 'suspended') await c.resume();
    enabled = true;
    return true;
  },

  disable() {
    enabled = false;
  },

  /** Soft whoosh: filtered noise sweeping upwards. */
  whoosh() {
    if (!enabled || !ctx) return;
    const at = ctx.currentTime;
    const length = 0.7;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(320, at);
    filter.frequency.exponentialRampToValueAtTime(1400, at + length);
    const gain = ctx.createGain();
    envelope(gain, at, 0.09, 0.18, 0.5);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(at);
    noise.stop(at + length);
  },

  /** Low thud: a short falling sine. */
  thud() {
    if (!enabled || !ctx) return;
    const at = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, at);
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.3);
    const gain = ctx.createGain();
    envelope(gain, at, 0.5, 0.008, 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.4);
  },

  /** Quiet tick. */
  tick() {
    if (!enabled || !ctx) return;
    const at = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900, at);
    const gain = ctx.createGain();
    envelope(gain, at, 0.035, 0.002, 0.03);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.05);
  },
};
