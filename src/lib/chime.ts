/**
 * One soft bell when the countdown ends. It is booked ahead on the audio clock, because browsers slow
 * ordinary timers down in a tab nobody is looking at. After a reload nothing can sound until a press.
 */
let ctx: AudioContext | null = null;
let booked: OscillatorNode[] = [];

export function cancelChime() {
  booked.forEach((o) => o.stop());
  booked = [];
}

export function bookChime(inMs: number) {
  cancelChime();
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const at = ctx.currentTime + inMs / 1000;
    booked = [523.25, 784].map((pitch, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.frequency.value = pitch;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(i ? 0.05 : 0.12, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 2.4);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(at);
      osc.stop(at + 2.5);
      return osc;
    });
  } catch {
    // no sound on this device: the clock still shows the end
  }
}
