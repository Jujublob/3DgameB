// Sons procéduraux (WebAudio) : ambiance par astre, pas, saut, réacteur, voyage, interface.
// Aucun fichier audio : tout est synthétisé (bruit filtré + oscillateurs).

// Profils d'ambiance par astre : [fréquence du filtre (Hz), type, gain, Q]
const AMBIENCE = {
  earth: { freq: 420, type: 'lowpass', gain: 0.055, q: 0.6, hum: 0.004, mod: 0.35 },
  moon: { freq: 1800, type: 'highpass', gain: 0.006, q: 0.5, hum: 0.02, mod: 0.05 },
  mercury: { freq: 1600, type: 'highpass', gain: 0.006, q: 0.5, hum: 0.022, mod: 0.05 },
  venus: { freq: 140, type: 'lowpass', gain: 0.11, q: 1.2, hum: 0.012, mod: 0.25 },
  mars: { freq: 240, type: 'bandpass', gain: 0.075, q: 0.7, hum: 0.006, mod: 0.45 },
  jupiter: { freq: 90, type: 'lowpass', gain: 0.11, q: 1.5, hum: 0.01, mod: 0.2 },
  saturn: { freq: 70, type: 'lowpass', gain: 0.1, q: 1.5, hum: 0.01, mod: 0.15 },
  uranus: { freq: 300, type: 'bandpass', gain: 0.05, q: 4.0, hum: 0.01, mod: 0.3 },
  neptune: { freq: 380, type: 'bandpass', gain: 0.085, q: 3.0, hum: 0.012, mod: 0.6 },
  pluto: { freq: 1500, type: 'highpass', gain: 0.005, q: 0.5, hum: 0.02, mod: 0.04 },
};

// Bruit de pas par surface : [fréquence, Q, gain, couleur]
const STEPS = {
  earth: [900, 0.8, 0.11, 'lowpass'],
  moon: [2300, 1.0, 0.09, 'bandpass'],
  mercury: [1900, 1.0, 0.09, 'bandpass'],
  venus: [520, 0.7, 0.14, 'lowpass'],
  mars: [1300, 0.9, 0.11, 'bandpass'],
  pluto: [2900, 1.4, 0.08, 'bandpass'],
};

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.bodyId = 'earth';
    this.amb = null;
    this.hum = null;
    this.engine = null;
    this.travelNodes = null;
    this.ready = false;
  }

  /** À appeler sur un geste utilisateur (clic « Jouer »). */
  init() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(ctx.destination);
    this.noiseBuf = this._makeNoise(4);
    this.ready = true;
    this._buildAmbience();
  }

  _makeNoise(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // bruit plus doux que du bruit blanc pur
      d[i] = last * 1.6;
    }
    return buf;
  }

  _noiseSource(rate = 1) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    src.playbackRate.value = rate;
    return src;
  }

  _buildAmbience() {
    const ctx = this.ctx;
    // couche de vent / poussière / gaz
    const src = this._noiseSource(1);
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.13;
    lfoGain.gain.value = 0;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filt).connect(gain).connect(this.master);
    src.start();
    lfo.start();
    this.amb = { src, filt, gain, lfo, lfoGain, baseGain: 0 };

    // bourdonnement de combinaison (astronaute)
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 57;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 190;
    const hg = ctx.createGain();
    hg.gain.value = 0;
    osc.connect(lp).connect(hg).connect(this.master);
    osc.start();
    this.hum = { osc, hg };
    this._applyAmbience(0.01);
  }

  _applyAmbience(ramp = 1.2) {
    if (!this.amb) return;
    const p = AMBIENCE[this.bodyId] || AMBIENCE.earth;
    const t = this.ctx.currentTime;
    this.amb.filt.type = p.type;
    this.amb.filt.frequency.setTargetAtTime(p.freq, t, ramp * 0.4);
    this.amb.filt.Q.setTargetAtTime(p.q, t, ramp * 0.4);
    this.amb.gain.gain.setTargetAtTime(p.gain, t, ramp * 0.4);
    this.amb.lfoGain.gain.setTargetAtTime(p.gain * p.mod, t, ramp * 0.4);
    this.hum.hg.gain.setTargetAtTime(p.hum, t, ramp * 0.4);
    this.amb.baseGain = p.gain;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setWorld(id) {
    this.bodyId = id;
    if (this.ready) this._applyAmbience(1.0);
  }

  // ------------------------------------------------------------ briques de base
  _tone({ freq = 440, to = null, dur = 0.15, type = 'sine', vol = 0.14, delay = 0 }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  _burst({ dur = 0.1, freq = 900, type = 'bandpass', q = 1, vol = 0.12, rate = 1, sweepTo = null, delay = 0 }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = this._noiseSource(rate);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(20, sweepTo), t0 + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0, Math.random() * 3);
    src.stop(t0 + dur + 0.05);
  }

  // ------------------------------------------------------------ interface
  ui() { this._tone({ freq: 720, dur: 0.07, type: 'triangle', vol: 0.08 }); }
  openMap() {
    this._tone({ freq: 440, to: 660, dur: 0.16, type: 'sine', vol: 0.1 });
    this._tone({ freq: 880, dur: 0.2, type: 'sine', vol: 0.05, delay: 0.08 });
  }
  closeMap() { this._tone({ freq: 660, to: 420, dur: 0.14, type: 'sine', vol: 0.08 }); }
  select() {
    this._tone({ freq: 620, dur: 0.09, type: 'triangle', vol: 0.11 });
    this._tone({ freq: 930, dur: 0.16, type: 'triangle', vol: 0.11, delay: 0.09 });
  }
  countdownBeep(last = false) {
    this._tone({ freq: last ? 880 : 660, dur: last ? 0.4 : 0.14, type: 'square', vol: last ? 0.13 : 0.1 });
  }
  arrive() {
    this._tone({ freq: 523, dur: 0.3, type: 'sine', vol: 0.11 });
    this._tone({ freq: 784, dur: 0.45, type: 'sine', vol: 0.1, delay: 0.14 });
    this._tone({ freq: 1046, dur: 0.5, type: 'sine', vol: 0.07, delay: 0.28 });
  }

  // ------------------------------------------------------------ joueur
  step(sprint = false) {
    if (!this.ready) return;
    const p = STEPS[this.bodyId] || STEPS.earth;
    const deck = this.bodyId === 'jupiter' || this.bodyId === 'saturn' || this.bodyId === 'uranus' || this.bodyId === 'neptune';
    if (deck) {
      // pas sur une plateforme métallique
      this._burst({ dur: 0.09, freq: 420, type: 'bandpass', q: 2.5, vol: 0.09, rate: 1.4 });
      this._tone({ freq: 150 + Math.random() * 30, to: 90, dur: 0.1, type: 'triangle', vol: 0.09 });
      return;
    }
    this._burst({
      dur: sprint ? 0.075 : 0.1,
      freq: p[0] * (0.85 + Math.random() * 0.3) * (sprint ? 1.15 : 1),
      type: p[3], q: p[1], vol: p[2] * (sprint ? 1.15 : 1), rate: 0.8 + Math.random() * 0.4,
    });
    if (this.bodyId === 'earth') {
      // herbe : petit froissement
      this._burst({ dur: 0.14, freq: 3200, type: 'highpass', q: 0.5, vol: 0.03, rate: 1.2 });
    }
  }

  jump() {
    this._burst({ dur: 0.16, freq: 380, type: 'bandpass', q: 1.2, vol: 0.07, sweepTo: 950, rate: 1 });
    this._tone({ freq: 210, to: 300, dur: 0.12, type: 'sine', vol: 0.05 });
  }

  land(strength = 1) {
    const g = Math.min(1, 0.5 + strength * 0.5);
    this._burst({ dur: 0.12, freq: 280, type: 'lowpass', q: 0.8, vol: 0.12 * g, rate: 0.6 });
    this._tone({ freq: 110, to: 48, dur: 0.16, type: 'sine', vol: 0.16 * g });
  }

  // ------------------------------------------------------------ fusée
  startRumble() {
    if (!this.ready || this.engine) return;
    const ctx = this.ctx;
    const src = this._noiseSource(0.55);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 150;
    lp.Q.value = 1.2;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.24, t + 3.6);
    src.connect(lp).connect(g).connect(this.master);
    src.start();
    // grondement grave
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(46, t);
    osc.frequency.linearRampToValueAtTime(62, t + 3.5);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.2, t + 0.6);
    const olp = ctx.createBiquadFilter();
    olp.type = 'lowpass';
    olp.frequency.value = 180;
    osc.connect(olp).connect(og).connect(this.master);
    osc.start();
    this.engine = { src, g, osc, og, lp };
  }

  stopRumble(fade = 1.4) {
    if (!this.ready || !this.engine) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const e = this.engine;
    for (const [node, g] of [[e.src, e.g], [e.osc, e.og]]) {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
      try { node.stop(t + fade + 0.1); } catch { /* déjà arrêté */ }
    }
    this.engine = null;
  }

  /** Atterrissage : réacteur qui ralentit puis contact. */
  landing(dur = 5) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this._noiseSource(0.6);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    lp.frequency.exponentialRampToValueAtTime(130, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.34, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.12, t + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
    src.connect(lp).connect(g).connect(this.master);
    src.start();
    src.stop(t + dur + 0.7);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(74, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + dur);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.16, t + 0.3);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
    const olp = ctx.createBiquadFilter();
    olp.type = 'lowpass';
    olp.frequency.value = 200;
    osc.connect(olp).connect(og).connect(this.master);
    osc.start();
    osc.stop(t + dur + 0.5);
    this._burst({ dur: 0.3, freq: 160, type: 'lowpass', q: 0.7, vol: 0.3, rate: 0.5, delay: dur });
  }

  /** Voyage interplanétaire : souffle du moteur, nappe spatiale. */
  startTravel(dur = 7) {
    if (!this.ready) return;
    this.stopTravel(0.1);
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this._noiseSource(0.8);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, t);
    bp.frequency.linearRampToValueAtTime(180, t + dur);
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
    src.connect(bp).connect(g).connect(this.master);
    src.start();
    src.stop(t + dur + 0.7);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(62, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + dur);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.07, t + 1.0);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
    osc.connect(og).connect(this.master);
    osc.start();
    osc.stop(t + dur + 0.6);
    this.travelNodes = { src, g, osc, og };
  }

  stopTravel(fade = 0.4) {
    if (!this.ready || !this.travelNodes) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = this.travelNodes;
    for (const [node, g] of [[n.src, n.g], [n.osc, n.og]]) {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
      try { node.stop(t + fade + 0.1); } catch { /* déjà arrêté */ }
    }
    this.travelNodes = null;
  }

  /** Séparation d'étage : détonation sourde et souffle. */
  staging() {
    if (!this.ready) return;
    this._burst({ dur: 0.7, freq: 240, type: 'bandpass', q: 0.8, vol: 0.3, rate: 0.6 });
    this._tone({ freq: 96, to: 48, dur: 0.5, type: 'triangle', vol: 0.16 });
  }

  /** Explosion / rentrée ratée. */
  boom() {
    if (!this.ready) return;
    this._burst({ dur: 1.3, freq: 130, type: 'lowpass', q: 0.6, vol: 0.5, rate: 0.4 });
    this._tone({ freq: 72, to: 24, dur: 1.1, type: 'sawtooth', vol: 0.28 });
  }

  /** Alerte combinaison (bips d'alarme). */
  alarm() {
    if (!this.ready) return;
    for (let i = 0; i < 4; i++) {
      this._tone({ freq: 880, dur: 0.11, type: 'square', vol: 0.1, delay: i * 0.24 });
      this._tone({ freq: 620, dur: 0.11, type: 'square', vol: 0.1, delay: i * 0.24 + 0.12 });
    }
  }
}
