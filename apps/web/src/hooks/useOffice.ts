import { useEffect } from "react";
import { OfficeScene } from "../engine/OfficeScene";
import { useOfficeStore } from "../store/officeStore";
import { api } from "../lib/api";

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
    const scene = await OfficeScene.acquire(host);
    useOfficeStore.getState().setScene(scene);
    await fetchAgentsWithRetry(scene);
  } catch (err) {
    console.error("[office] init gagal:", err);
    bootStarted = false; // izinkan coba lagi kalau init benar-benar gagal
  }
}

async function fetchAgentsWithRetry(scene: OfficeScene, attempt = 1): Promise<void> {
  try {
    const agents = await api.agents();
    useOfficeStore.getState().setAgents(agents);
    scene.spawnAgents(agents);
    console.info(`[office] ${agents.length} agen di-spawn ✅`);

    try {
      const tasks = await api.tasks();
      useOfficeStore.getState().setTasks(tasks);
    } catch {
      /* abaikan */
    }
  } catch (err) {
    if (attempt <= 8) {
      console.warn(`[office] fetch agen gagal (${attempt}/8), coba lagi...`);
      await new Promise((r) => setTimeout(r, 1500));
      return fetchAgentsWithRetry(scene, attempt + 1);
    }
    console.error("[office] fetch agen gagal total:", err);
    bootStarted = false;
  }
}

