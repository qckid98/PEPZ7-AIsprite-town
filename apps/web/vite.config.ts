import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        // Pakai 127.0.0.1 eksplisit: hindari mismatch IPv6 (::1) vs IPv4
        target: "http://127.0.0.1:8787",
        changeOrigin: true,
        ws: false,
        // Jangan langsung gagal jika backend sementara down (auto-reload)
        configure: (proxy) => {
          proxy.on("error", (err, _req, res) => {
            console.warn("[proxy] backend tidak terjangkau (mungkin sedang restart):", (err as Error).message);
            // Untuk request biasa, kirim 503 agar fetch tidak hang
            if (res && "writeHead" in res && !res.headersSent) {
              (res as import("node:http").ServerResponse).writeHead(503, {
                "Content-Type": "application/json",
              });
              (res as import("node:http").ServerResponse).end(
                JSON.stringify({ error: "backend tidak tersedia" })
              );
            }
          });
        },
      },
    },
  },
});
