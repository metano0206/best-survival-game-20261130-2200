// All sound is synthesised with WebAudio — no audio files, no network.
export function makeAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    crackleTimer: 0,
  };

  audio.ensure = () => {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
    } catch {
      audio.ctx = null;
    }
  };

  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (!audio.ctx || audio.muted) return;
    const t0 = audio.ctx.currentTime + delay;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq, type = 'bandpass', delay = 0) {
    if (!audio.ctx || audio.muted) return;
    const t0 = audio.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(audio.master);
    src.start(t0);
  }

  // Named effects, one per game event.
  audio.chop = () => { noiseBurst(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.35, 70); };
  audio.stoneHit = () => { noiseBurst(0.07, 0.45, 2400, 'highpass'); tone(220, 0.06, 'square', 0.12, 140); };
  audio.pickup = () => { tone(520, 0.09, 'sine', 0.3, 780); tone(780, 0.1, 'sine', 0.22, 1040, 0.06); };
  audio.eat = () => { noiseBurst(0.08, 0.35, 500, 'lowpass'); tone(300, 0.1, 'sine', 0.25, 180, 0.08); };
  audio.hurt = () => { tone(180, 0.22, 'sawtooth', 0.3, 70); noiseBurst(0.12, 0.25, 300, 'lowpass'); };
  audio.growl = () => { tone(85, 0.5, 'sawtooth', 0.22, 55); tone(60, 0.5, 'square', 0.1, 45, 0.05); };
  audio.wolfDie = () => { tone(320, 0.3, 'sawtooth', 0.25, 60); noiseBurst(0.2, 0.3, 700); };
  audio.build = () => { noiseBurst(0.12, 0.5, 700); tone(110, 0.14, 'triangle', 0.4, 60); tone(165, 0.12, 'triangle', 0.25, 90, 0.1); };
  audio.cook = () => { tone(440, 0.1, 'sine', 0.25, 660); tone(660, 0.12, 'sine', 0.2, 880, 0.09); };
  audio.fireStart = () => { noiseBurst(0.4, 0.35, 1800, 'highpass'); tone(90, 0.4, 'sawtooth', 0.15, 180); };
  audio.click = () => { tone(700, 0.05, 'sine', 0.2, 900); };
  audio.dayChime = () => { tone(523, 0.25, 'sine', 0.25); tone(659, 0.25, 'sine', 0.25, null, 0.18); tone(784, 0.4, 'sine', 0.25, null, 0.36); };
  audio.nightDrone = () => { tone(110, 0.9, 'sine', 0.2, 98); tone(165, 0.9, 'triangle', 0.12, 147, 0.1); };
  audio.victory = () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'sine', 0.28, null, i * 0.16));
  };
  audio.gameOver = () => {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.25, null, i * 0.2));
  };

  // A soft crackle while the player stands near a lit campfire.
  audio.crackle = (dt, nearFire) => {
    if (!audio.ctx || audio.muted) return;
    audio.crackleTimer -= dt;
    if (nearFire && audio.crackleTimer <= 0) {
      audio.crackleTimer = 0.12 + Math.random() * 0.3;
      noiseBurst(0.05, 0.08 + Math.random() * 0.1, 2500 + Math.random() * 2000, 'bandpass');
    }
  };

  return audio;
}
