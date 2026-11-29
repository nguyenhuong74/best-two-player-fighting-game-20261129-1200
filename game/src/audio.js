// All sound is synthesised with WebAudio: no audio files, no network. A short
// oscillator blip or a burst of filtered noise per event, so a jab snaps, a heavy
// thuds, a block clinks and a KO booms. Created lazily on the first user gesture,
// because browsers will not start audio before one.

export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context !== null) return context;
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    const length = Math.floor(context.sampleRate * 0.25);
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    return context;
  }

  /** Resume the context from a gesture; safe to call any time. */
  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') void ctx.resume();
  }

  function tone({ type, from, to, seconds, gain, when = 0 }) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const start = ctx.currentTime + when;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    envelope.gain.setValueAtTime(gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(envelope).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  function noise({ seconds, gain, frequency, when = 0 }) {
    const ctx = ensure();
    if (ctx === null || muted || noiseBuffer === null) return;
    const start = ctx.currentTime + when;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(envelope).connect(ctx.destination);
    source.start(start);
    source.stop(start + seconds + 0.02);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    jab() {
      tone({ type: 'square', from: 220, to: 90, seconds: 0.07, gain: 0.16 });
      noise({ seconds: 0.05, gain: 0.1, frequency: 3200 });
    },
    heavy() {
      tone({ type: 'sawtooth', from: 140, to: 45, seconds: 0.16, gain: 0.24 });
      noise({ seconds: 0.12, gain: 0.18, frequency: 1400 });
    },
    special() {
      tone({ type: 'sawtooth', from: 90, to: 28, seconds: 0.3, gain: 0.3 });
      noise({ seconds: 0.25, gain: 0.22, frequency: 900 });
      tone({ type: 'sine', from: 520, to: 1040, seconds: 0.18, gain: 0.08, when: 0.02 });
    },
    block() {
      tone({ type: 'triangle', from: 1180, to: 900, seconds: 0.06, gain: 0.12 });
      tone({ type: 'square', from: 2400, to: 1800, seconds: 0.04, gain: 0.05 });
    },
    jump() {
      tone({ type: 'sine', from: 280, to: 520, seconds: 0.09, gain: 0.07 });
    },
    land() {
      noise({ seconds: 0.06, gain: 0.08, frequency: 500 });
    },
    bell() {
      tone({ type: 'sine', from: 880, to: 872, seconds: 0.5, gain: 0.16 });
      tone({ type: 'sine', from: 1318, to: 1300, seconds: 0.35, gain: 0.08, when: 0.02 });
    },
    ko() {
      tone({ type: 'sawtooth', from: 70, to: 24, seconds: 0.6, gain: 0.32 });
      noise({ seconds: 0.5, gain: 0.26, frequency: 600 });
      tone({ type: 'sine', from: 180, to: 40, seconds: 0.5, gain: 0.2, when: 0.05 });
    },
    roundWin() {
      tone({ type: 'sine', from: 523, to: 523, seconds: 0.14, gain: 0.12 });
      tone({ type: 'sine', from: 659, to: 659, seconds: 0.14, gain: 0.12, when: 0.13 });
      tone({ type: 'sine', from: 784, to: 784, seconds: 0.28, gain: 0.14, when: 0.26 });
    },
  };
}
