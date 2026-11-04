// ============================================================
// Sound manager — notifikasi chime via Web Audio API.
// Tanpa file audio eksternal; nada di-sintesis langsung.
// ============================================================

let ctx: AudioContext | null = null;
let enabled = true;

function getCtx(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

export function isSoundEnabled() {
  return enabled;
}

function chime(notes: Array<{ freq: number; at: number; dur: number }>, volume = 0.12) {
  const ac = getCtx();
  if (!ac) return;
  const now = ac.currentTime;

  for (const n of notes) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = n.freq;
    gain.gain.setValueAtTime(0, now + n.at);
    gain.gain.linearRampToValueAtTime(volume, now + n.at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.at + n.dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(now + n.at);
    osc.stop(now + n.at + n.dur + 0.05);
  }
}

/** Task selesai ✅ — dua nada naik yang ceria */
export function playTaskDone() {
  chime([
    { freq: 660, at: 0, dur: 0.15 },
    { freq: 880, at: 0.12, dur: 0.25 },
  ]);
}

/** Menunggu approval ❓ — nada lembut bertanya */
export function playApprovalNeeded() {
  chime([
    { freq: 520, at: 0, dur: 0.18 },
    { freq: 620, at: 0.16, dur: 0.22 },
  ]);
}

/** Task gagal ❌ — nada rendah */
export function playTaskFailed() {
  chime([{ freq: 300, at: 0, dur: 0.3 }], 0.1);
}
