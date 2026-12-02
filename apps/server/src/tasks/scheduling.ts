// ============================================================
// Seleksi task berikutnya (murni, tanpa DB — dicek di scripts/selfcheck.ts).
// Agen berbeda boleh paralel; agen yang sama tetap serial
// (satu sprite, satu pekerjaan).
// ============================================================

/** Indeks task antre pertama yang agennya sedang tidak sibuk; -1 bila tidak ada. */
export function pickNextIndex(
  queue: readonly string[],
  agentOf: (id: string) => string | null,
  active: ReadonlySet<string>
): number {
  return queue.findIndex((id) => {
    const agent = agentOf(id);
    return agent !== null && !active.has(agent);
  });
}
