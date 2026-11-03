import type { ServerEvent } from "@pepz7/shared";

// ============================================================
// SSE hub — kelola koneksi client & broadcast event.
// ============================================================

type Subscriber = (data: string) => void;

const subscribers = new Set<Subscriber>();

export function subscribeSSE(fn: Subscriber) {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

export function broadcast(event: ServerEvent) {
  const data = `data: ${JSON.stringify(event)}\n\n`;
  for (const sub of subscribers) {
    try {
      sub(data);
    } catch {
      subscribers.delete(sub);
    }
  }
}

export function subscriberCount() {
  return subscribers.size;
}
