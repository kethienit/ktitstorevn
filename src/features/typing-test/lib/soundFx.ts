let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

/** Tạo tiếng click phím cơ nhẹ nhàng bằng Web Audio API (không cần file âm thanh ngoài) */
export function playKeyClick(isError = false) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = isError ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(isError ? 190 : 520 + Math.random() * 80, now);
  osc.frequency.exponentialRampToValueAtTime(isError ? 110 : 180, now + 0.025);

  gain.gain.setValueAtTime(isError ? 0.045 : 0.04, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.032);
}
