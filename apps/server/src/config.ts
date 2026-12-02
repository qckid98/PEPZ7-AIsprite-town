import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(serverRoot, "..", "..");

// Load .env dari root repo dulu, lalu apps/server/.env (override jika ada)
dotenv.config({ path: path.join(repoRoot, ".env") });
dotenv.config({ path: path.join(serverRoot, ".env"), override: true });

export const config = {
  port: Number(process.env.PORT ?? 8787) || 8787,
  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  openaiBaseUrl: process.env.OPENAI_BASE_URL ?? "", // kosong = api.openai.com
  openaiModel: process.env.OPENAI_MODEL ?? "gpt-4o",
  openaiModelMini: process.env.OPENAI_MODEL_MINI ?? "gpt-4o-mini",
  wigoloBaseUrl: process.env.WIGOLO_BASE_URL ?? "http://127.0.0.1:3333",
  // Task berjalan paralel antar agen, maksimal sebanyak ini (batasi tekanan ke provider)
  maxConcurrentTasks: Number(process.env.MAX_CONCURRENT_TASKS ?? 3) || 3,
  serverRoot,
  get dbPath() {
    return path.join(this.serverRoot, "data", "pepz7.db");
  },
  get outputDir() {
    return path.join(this.serverRoot, "output");
  },
};

export const aiConfigured = () => config.openaiApiKey.length > 0;
