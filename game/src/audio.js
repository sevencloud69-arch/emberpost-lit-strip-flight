// Synthesised WebAudio: radial engine hum tied to throttle, wind rush tied to
// speed, and little postal chimes for rings, deliveries and the moving beacon.
// No audio files; everything is oscillators and filtered noise.
export function createAudio() {
  let ctx = null;
  let engineOsc = null, engineGain = null, windGain = null, muted = false;

  function ensureStarted() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    // Wind: looping filtered noise buffer.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass"; windFilter.frequency.value = 700; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  return {
    start: ensureStarted,
    toggleMute() { muted = !muted; return muted; },
    update(flight, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const engineLevel = muted || !flying || flight.engineOut ? 0 : 0.015 + flight.throttle * 0.05;
      engineGain.gain.setTargetAtTime(engineLevel, t, 0.12);
      engineOsc.frequency.setTargetAtTime(52 + flight.throttle * 88, t, 0.12);
      const windLevel = muted || !flying ? 0 : Math.min(0.07, flight.speed / 1600);
      windGain.gain.setTargetAtTime(windLevel, t, 0.2);
    },
    ring() { tone(880, 0.35, "sine", 0.16, 1320); tone(1320, 0.4, "sine", 0.1); },
    delivered() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.32, "triangle", 0.18), i * 110)); },
    beaconMoved() { tone(392, 0.3, "triangle", 0.14, 330); },
    touchdownSilk() { tone(196, 0.25, "sine", 0.16, 147); },
    thud() { tone(82, 0.4, "sine", 0.3, 44); },
    stallHorn() { tone(740, 0.18, "square", 0.045); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.5, "triangle", 0.2), i * 150)); },
  };
}
