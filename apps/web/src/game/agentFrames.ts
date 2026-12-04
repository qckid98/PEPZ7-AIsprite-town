// ============================================================
// agentFrames — logika murni slicing strip agen → frame walk.
// Terpisah dari agentTextures.ts (yang butuh Pixi) agar bisa di-assert
// di selfcheck Node tanpa dependensi renderer.
// ============================================================

export const AGENT_WALK_FRAMES = 3;

/** Rect (dalam px) tiap frame dari strip horizontal `stripWidth`×`stripHeight`. */
export function agentFrameRects(
  stripWidth: number,
  stripHeight: number,
): { x: number; y: number; w: number; h: number }[] {
  const fw = stripWidth / AGENT_WALK_FRAMES;
  return Array.from({ length: AGENT_WALK_FRAMES }, (_, f) => ({
    x: f * fw,
    y: 0,
    w: fw,
    h: stripHeight,
  }));
}
