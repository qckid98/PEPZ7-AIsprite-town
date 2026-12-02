import { useEffect } from "react";
import type { AgentInfo } from "@pepz7/shared";
import { OfficeScene } from "../engine/OfficeScene";
import { useOfficeStore } from "../store/officeStore";
import { api } from "../lib/api";
import { reconcileAgents } from "../lib/sse";

// ============================================================
// useOffice — mount PixiJS scene + fetch agen.
// StrictMode double-mount diatasi dengan guard module-level:
// init & fetch hanya jalan sekali per sesi halaman.
// ============================================================

let bootStarted = false;

export function useOffice(hostRef: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!hostRef.current || bootStarted) return;
    bootStarted = true;

    void boot(hostRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

async function boot(host: HTMLDivElement) {
  try {
    // Init Pixi & fetch agen paralel (bukan waterfall) — spawn begitu keduanya siap
    const [scene, agents] = await Promise.all([OfficeScene.acquire(host), fetchAgentsWithRetry()]);
    const office = useOfficeStore.getState();
    office.setScene(scene);
    office.setAgents(agents);
    scene.spawnAgents(agents);
    console.info(`[office] ${agents.length} agen di-spawn ✅`);

    try {
      const tasks = await api.tasks();
      office.setTasks(tasks);
      // Reload halaman saat task berjalan → agen langsung "working" (bukan idle di meja)
      reconcileAgents(tasks);
    } catch {
      /* abaikan */
    }
  } catch (err) {
    console.error("[office] init gagal:", err);
    bootStarted = false; // izinkan coba lagi kalau init benar-benar gagal
  }
}

async function fetchAgentsWithRetry(attempt = 1): Promise<AgentInfo[]> {
  try {
    return await api.agents();
  } catch (err) {
    if (attempt <= 8) {
      console.warn(`[office] fetch agen gagal (${attempt}/8), coba lagi...`);
      await new Promise((r) => setTimeout(r, 1500));
      return fetchAgentsWithRetry(attempt + 1);
    }
    console.error("[office] fetch agen gagal total:", err);
    throw err;
  }
}

