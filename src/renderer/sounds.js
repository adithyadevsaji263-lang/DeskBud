/**
 * Synthesizes gentle, playful Web Audio API sound effects for Bloop without external audio assets.
 */
class SoundEffects {
  constructor() {
    this.ctx = null;
  }

  _getContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freqStart, freqEnd, duration, delay = 0, type = 'sine', gainPeak = 0.08) {
    const ctx = this._getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPop() {
    this._tone(260, 560, 0.14, 0, 'sine', 0.07);
  }

  playWaterGlug() {
    this._tone(280, 520, 0.11, 0, 'sine', 0.075);
    this._tone(340, 640, 0.11, 0.13, 'sine', 0.075);
    this._tone(420, 780, 0.14, 0.26, 'sine', 0.08);
  }

  playStandAlert() {
    this._tone(523.25, 523.25, 0.14, 0, 'triangle', 0.07);
    this._tone(659.25, 659.25, 0.14, 0.15, 'triangle', 0.07);
    this._tone(783.99, 783.99, 0.24, 0.3, 'triangle', 0.08);
  }

  playBreakDone() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._tone(freq, freq, 0.22, idx * 0.1, 'triangle', 0.08);
    });
  }
}

window.BloopSounds = new SoundEffects();

