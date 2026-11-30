export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  unlock(): void {
    if (typeof globalThis.AudioContext === "undefined") return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.18;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
    } catch {
      // blocked or unavailable
    }
  }

  pop(): void {
    this.unlock();
    if (!this.ctx || !this.master) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, t0);
      osc.frequency.exponentialRampToValueAtTime(220, t0 + 0.08);
      g.gain.setValueAtTime(0.5, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    } catch {
      // ignore
    }
  }

  thud(): void {
    this.unlock();
    if (!this.ctx || !this.master) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(120, t0);
      osc.frequency.exponentialRampToValueAtTime(40, t0 + 0.15);
      g.gain.setValueAtTime(0.7, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.22);
    } catch {
      // ignore
    }
  }

  note(freq: number, dur = 0.15): void {
    this.unlock();
    if (!this.ctx || !this.master) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.4, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // ignore
    }
  }

  setDrone(amount: number): void {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const a = amount < 0 ? 0 : amount > 1 ? 1 : amount;
    try {
      if (!this.droneOsc) {
        this.droneOsc = this.ctx.createOscillator();
        this.droneGain = this.ctx.createGain();
        this.droneOsc.type = "sawtooth";
        this.droneOsc.frequency.value = 55;
        this.droneOsc.connect(this.droneGain);
        this.droneGain.connect(this.master);
        this.droneOsc.start();
      }
      if (this.droneGain) this.droneGain.gain.value = a * 0.35;
    } catch {
      // ignore
    }
  }

  dispose(): void {
    try {
      this.droneOsc?.stop();
    } catch {
      // ignore
    }
    this.droneOsc = null;
    this.droneGain = null;
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }
}