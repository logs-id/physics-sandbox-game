// Tiny synthesized sound effects with WebAudio — no audio files, nothing to
// load. Created on the first user gesture; the mute toggle persists.

export function createAudio() {
  let ctx = null;
  let enabled = true;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.25;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function blip(freq, dur, type, gain, slideTo) {
    if (!enabled || !ensure()) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      g.gain.setValueAtTime(gain, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(g);
      g.connect(master);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch { /* audio is best-effort */ }
  }

  function noise(dur, gain, cutoff) {
    if (!enabled || !ensure()) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start();
    } catch { /* audio is best-effort */ }
  }

  return {
    unlock() { ensure(); },
    setEnabled(value) { enabled = value; },
    isEnabled() { return enabled; },
    place() { blip(320, 0.08, 'triangle', 0.5, 240); },
    boom() { noise(0.7, 0.9, 900); blip(90, 0.5, 'sine', 0.9, 30); },
    hit(strength) { noise(0.08, Math.min(0.4, strength / 1200), 500); },
    milestone() { blip(523, 0.12, 'sine', 0.5); setTimeout(() => blip(784, 0.18, 'sine', 0.5), 110); },
    complete() {
      blip(523, 0.14, 'sine', 0.5);
      setTimeout(() => blip(659, 0.14, 'sine', 0.5), 130);
      setTimeout(() => blip(784, 0.26, 'sine', 0.6), 260);
    },
  };
}
