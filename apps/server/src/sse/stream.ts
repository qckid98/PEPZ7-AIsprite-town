import type { ServerEvent } from "@pepz7/shared";

// ============================================================
// SSE hub — kelola koneksi client & broadcast event.
// Tiap event diberi `id:`; klien yang reconnect mengirim
// Last-Event-ID → event yang terlewat diputar ulang dari ring buffer.
// ============================================================

type Subscriber = (data: string) => void;

const subscribers = new Set<Subscriber>();

const RING_SIZE = 2000; // ± ribuan event; selebihnya klien resync via REST
const ring: string[] = [];
let lastId = 0;

export function broadcast(event: ServerEvent) {
  const data = `id: ${++lastId}\ndata: ${JSON.stringify(event)}\n\n`;
  ring.push(data);
  if (ring.length > RING_SIZE) ring.shift();
  for (const sub of subscribers) {
    try {
      sub(data);
    } catch {
      subscribers.delete(sub);
    }
  }
}

export function subscribeSSE(fn: Subscriber) {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

/** Event dengan id > afterId yang masih ada di buffer (frame SSE siap kirim). */
export function replayAfter(afterId: number): string[] {
  if (!Number.isFinite(afterId)) return [];
  // id pertama di ring = lastId - len + 1 → indeks id (afterId + 1) = afterId + len - lastId
  return ring.slice(Math.max(0, afterId + ring.length - lastId));
}
