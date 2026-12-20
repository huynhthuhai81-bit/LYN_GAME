// Web Audio API Mystic Sound Engine (Zero external assets, cleanly stoppable)
class MysticSoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('lyn_sound_muted') === 'true';
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(val) {
    this.muted = !!val;
    localStorage.setItem('lyn_sound_muted', String(this.muted));
  }

  tone(freq, dur = 0.14, type = 'sine', gainVal = 0.12, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  shuffle() {
    [280, 360, 310, 420, 390].forEach((f, i) => this.tone(f, 0.07, 'triangle', 0.08, i * 0.045));
  }

  flip() {
    this.tone(330, 0.12, 'sine', 0.1, 0);
    this.tone(587.33, 0.18, 'triangle', 0.11, 0.06);
  }

  tick() {
    this.tone(820, 0.04, 'sine', 0.04, 0);
  }

  timeout() {
    this.tone(392, 0.22, 'sawtooth', 0.08, 0);
    this.tone(311.13, 0.35, 'sawtooth', 0.08, 0.2);
  }

  reveal() {
    this.tone(523.25, 0.15, 'triangle', 0.11, 0);
    this.tone(659.25, 0.18, 'triangle', 0.11, 0.08);
    this.tone(1046.5, 0.28, 'sine', 0.12, 0.16);
  }

  victory() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.tone(f, 0.26, 'triangle', 0.11, i * 0.09);
    });
  }
}

export const soundEngine = new MysticSoundEngine();
