import { connectSSE } from "../lib/sse";
import { useEffect } from "react";

// Guard module-level: SSE hanya connect sekali per sesi halaman,
// tahan terhadap StrictMode double-mount dan tidak pernah ditutup
// sampai halaman ditutup.
let started = false;

export function useSSE() {
  useEffect(() => {
    if (started) return;
    started = true;
    connectSSE();
  }, []);
}
