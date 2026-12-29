import { DEBRIS_SIM_ITEMS, evaluateDebrisSnapshot } from './debrisSimulation';

/**
 * Pure Web Audio synthesizer dedicated strictly to the Debris Simulation.
 * Produces zero-dependency, realistic:
 * - Atmospheric reentry plasma roar/whoosh (continuous, dynamically modulated)
 * - Vacuum satellite collision metallic hull-thump + shrapnel crackle (distinct from air blasts)
 * - Earth surface kinetic detonation (sub-bass seismic boom + layered fiery roar + debris crackle)
 */
export class DebrisAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private reentrySource: AudioBufferSourceNode | null = null;
  private reentryFilter: BiquadFilterNode | null = null;
  private reentryGain: GainNode | null = null;
  private enabled = false;
  private lastSimSec = 0;
  private firedSatHits = new Set<string>();
  private firedEarthHits = new Set<string>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();

      const master = this.ctx.createGain();
      master.gain.value = this.enabled ? 0.78 : 0;
      master.connect(this.ctx.destination);
      this.masterGain = master;

      // Build 3-second brown/white blended noise buffer for rich organic explosions & fire roar
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 3.0);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        brown = (brown + 0.045 * white) / 1.045;
        data[i] = Math.max(-1, Math.min(1, brown * 2.6 + white * 0.34));
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private ensureReentryLoop(ctx: AudioContext): void {
    if (this.reentrySource || !this.noiseBuffer || !this.masterGain) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();

    this.reentrySource = src;
    this.reentryFilter = filter;
    this.reentryGain = gain;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      this.ensureReentryLoop(ctx);
      if (this.masterGain) {
        const now = ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.78, now, 0.04);
      }
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.03);
      if (this.reentryGain) {
        this.reentryGain.gain.cancelScheduledValues(now);
        this.reentryGain.gain.setTargetAtTime(0, now, 0.03);
      }
    }
  }

  public reset(simSec = 0): void {
    this.lastSimSec = simSec;
    this.firedSatHits.clear();
    this.firedEarthHits.clear();
    if (this.ctx && this.reentryGain) {
      const now = this.ctx.currentTime;
      this.reentryGain.gain.cancelScheduledValues(now);
      this.reentryGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  /**
   * Synchronizes real-time sound cues strictly with the simulation clock.
   * Passing `active = false` or `simSpeed === 0` immediately fades out ambient fire roar.
   */
  public update(simSec: number, simSpeed: number, active: boolean): void {
    // Re-arm triggers when replaying or scrubbing backward
    if (simSec + 0.15 < this.lastSimSec) {
      this.firedSatHits.clear();
      this.firedEarthHits.clear();
    }

    if (!active || !this.enabled || !this.ctx || !this.masterGain || simSpeed <= 0) {
      this.lastSimSec = simSec;
      if (this.ctx && this.reentryGain) {
        const now = this.ctx.currentTime;
        this.reentryGain.gain.setTargetAtTime(0, now, 0.06);
      }
      return;
    }

    if (this.ctx.state === 'suspended') {
      this.lastSimSec = simSec;
      return;
    }

    this.ensureReentryLoop(this.ctx);

    let maxEntryDepth = 0;
    const prev = this.lastSimSec;

    for (const item of DEBRIS_SIM_ITEMS) {
      // 1. Vacuum satellite hypervelocity hull impact (tight metallic thump + crackle)
      if (
        item.hitsSatellite &&
        item.satHitSec !== null &&
        !this.firedSatHits.has(item.id) &&
        prev < item.satHitSec &&
        simSec >= item.satHitSec
      ) {
        this.firedSatHits.add(item.id);
        this.playSatelliteImpact(simSpeed);
      }

      // 2. Earth surface kinetic fiery explosion (sub-bass boom + billowing roar + debris crackle)
      if (
        !this.firedEarthHits.has(item.id) &&
        prev < item.impactSec &&
        simSec >= item.impactSec
      ) {
        this.firedEarthHits.add(item.id);
        this.playEarthExplosion(simSpeed);
      }

      // 3. Track deepest fragment currently burning through the upper atmosphere
      const snap = evaluateDebrisSnapshot(item, simSec);
      if (snap.inAtmosphere) {
        const span = Math.max(0.15, item.impactSec - snap.entrySec);
        const depth = Math.min(1, Math.max(0, (simSec - snap.entrySec) / span));
        if (depth > maxEntryDepth) maxEntryDepth = depth;
      }
    }

    // Modulate continuous fiery atmospheric reentry roar
    if (this.reentryGain && this.reentryFilter) {
      const now = this.ctx.currentTime;
      const targetVol = maxEntryDepth > 0 ? (0.09 + maxEntryDepth * 0.22) * Math.min(1.2, 0.65 + simSpeed * 0.3) : 0;
      const targetFreq = 260 + maxEntryDepth * 520;
      this.reentryGain.gain.setTargetAtTime(targetVol, now, 0.08);
      this.reentryFilter.frequency.setTargetAtTime(targetFreq, now, 0.09);
    }

    this.lastSimSec = simSec;
  }

  /**
   * Short, sharp structure-borne metallic collision thump + crisp high-frequency shrapnel ping
   * representing a hypervelocity impact in vacuum (no atmospheric boom).
   */
  private playSatelliteImpact(simSpeed: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const speedScale = Math.max(0.65, Math.min(1.35, 0.8 + simSpeed * 0.18));

    // Tight metallic hull punch
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210 * speedScale, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.46, now + 0.008);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(oscGain);
    oscGain.connect(master);
    osc.start(now);
    osc.stop(now + 0.3);

    // Crisp metallic shrapnel burst (bandpass noise, short decay — zero lingering rumble)
    const burst = ctx.createBufferSource();
    burst.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, now);
    bp.frequency.exponentialRampToValueAtTime(620, now + 0.26);
    bp.Q.value = 1.6;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.38, now + 0.006);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    burst.connect(bp);
    bp.connect(nGain);
    nGain.connect(master);
    burst.start(now);
    burst.stop(now + 0.38);

    // Subtle high-frequency metallic ring harmonic
    const ping = ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1240, now);
    ping.frequency.exponentialRampToValueAtTime(840, now + 0.19);
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.001, now);
    pGain.gain.linearRampToValueAtTime(0.11, now + 0.005);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    ping.connect(pGain);
    pGain.connect(master);
    ping.start(now);
    ping.stop(now + 0.26);
  }

  /**
   * Deep layered atmospheric kinetic detonation:
   * - Sub-bass shockwave boom
   * - Low-pass fiery detonation roar tail
   * - Scattered ember/ejecta crackle pops
   */
  private playEarthExplosion(simSpeed: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const tailScale = Math.max(0.65, Math.min(1.4, 1.15 / Math.max(0.6, Math.sqrt(simSpeed))));

    // 1. Sub-bass seismic shockwave thump
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(112, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.72 * tailScale);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.85, now + 0.014);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05 * tailScale);

    sub.connect(subGain);
    subGain.connect(master);
    sub.start(now);
    sub.stop(now + 1.1 * tailScale);

    // 2. Massive fiery roar (sweeping low-pass noise blast)
    const roar = ctx.createBufferSource();
    roar.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 0.65 * tailScale);
    lp.frequency.exponentialRampToValueAtTime(110, now + 2.55 * tailScale);
    lp.Q.value = 0.7;

    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.001, now);
    rGain.gain.linearRampToValueAtTime(0.72, now + 0.016);
    rGain.gain.exponentialRampToValueAtTime(0.28, now + 0.45 * tailScale);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 2.65 * tailScale);

    roar.connect(lp);
    lp.connect(rGain);
    rGain.connect(master);
    roar.start(now);
    roar.stop(now + 2.75 * tailScale);

    // 3. Fiery crisp crackle bursts as incandescent ejecta scatters
    for (let i = 0; i < 4; i++) {
      const delay = 0.08 + i * (0.14 + Math.random() * 0.09) * tailScale;
      const pop = ctx.createBufferSource();
      pop.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 900 + Math.random() * 1400;
      hp.Q.value = 2.0;

      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.001, now + delay);
      pGain.gain.linearRampToValueAtTime(0.14, now + delay + 0.006);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.16);

      pop.connect(hp);
      hp.connect(pGain);
      pGain.connect(master);
      pop.start(now + delay);
      pop.stop(now + delay + 0.2);
    }
  }

  public dispose(): void {
    if (this.reentrySource) {
      try {
        this.reentrySource.stop();
      } catch {
        // Ignore already-stopped nodes
      }
      this.reentrySource.disconnect();
      this.reentrySource = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.reentryFilter = null;
    this.reentryGain = null;
    this.noiseBuffer = null;
  }
}
