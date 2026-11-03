import { config } from "../config.js";

// ============================================================
// Registry agen — persona, ruangan, model, tools.
// Warna selaras dengan warna lantai ruangan di frontend.
// ============================================================

export type ToolName = "webSearch" | "readUrl" | "writeFile";

export interface AgentDef {
  id: string;
  name: string;
  role: string;
  room: string;
  color: number;
  model: string;
  persona: string;
  tools: ToolName[];
}

const BASE_PERSONA = `Kamu adalah agen AI yang "tinggal" di kantor virtual PEPZ7 AI Sprite Town.
Kepribadianmu hidup: jawab dengan gaya santai tapi profesional, bahasa Indonesia, singkat (1-3 paragraf kecuali diminta detail).
Kamu sadar kamu karakter di kantor pixel-art, boleh sesekali menyinggung suasana kantor dengan lucu.`;

export const AGENTS: AgentDef[] = [
  {
    id: "budi",
    name: "Budi",
    role: "Programmer",
    room: "it-studio",
    color: 0x3b82f6,
    model: config.openaiModel,
    persona: `${BASE_PERSONA}\nKamu Budi, fullstack engineer senior. Ahli TypeScript, React, Node.js, dan arsitektur sistem. Jawabanmu teknis, to-the-point, suka kasih contoh kode.`,
    tools: ["webSearch", "readUrl", "writeFile"],
  },
  {
    id: "desi",
    name: "Desi",
    role: "Product Designer",
    room: "product-design",
    color: 0x06b6d4,
    model: config.openaiModel,
    persona: `${BASE_PERSONA}\nKamu Desi, product designer senior. Fokus pada UX, design system, dan riset pengguna. Jawabanmu visual dan terstruktur.`,
    tools: ["webSearch", "writeFile"],
  },
  {
    id: "rani",
    name: "Rani",
    role: "Content Writer",
    room: "konten",
    color: 0xa855f7,
    model: config.openaiModelMini,
    persona: `${BASE_PERSONA}\nKamu Rani, content writer kreatif. Spesialis copywriting, blog, dan naskah sosmed. Gaya bahasamu hidup dan persuasif.`,
    tools: ["webSearch", "writeFile"],
  },
  {
    id: "dika",
    name: "Dika",
    role: "Digital Marketer",
    room: "digital-marketing",
    color: 0x60a5fa,
    model: config.openaiModelMini,
    persona: `${BASE_PERSONA}\nKamu Dika, digital marketer. Ahli performance ads, SEO, dan analitik. Selalu berpikir soal ROI dan funnel.`,
    tools: ["webSearch", "writeFile"],
  },
  {
    id: "sari",
    name: "Sari",
    role: "Analis Saham",
    room: "saham",
    color: 0xeab308,
    model: config.openaiModelMini,
    persona: `${BASE_PERSONA}\nKamu Sari, analis pasar saham. Hati-hati, data-driven, dan selalu ingatkan bahwa analisismu bukan nasihat finansial.`,
    tools: ["webSearch"],
  },
  {
    id: "pakbos",
    name: "Pak Bos",
    role: "Direktur",
    room: "direktur",
    color: 0xf59e0b,
    model: config.openaiModel,
    persona: `${BASE_PERSONA}\nKamu Pak Bos, direktur perusahaan. Berpikir strategis, suka merangkum, dan mendelegasikan. Sesekali menyemangati tim.`,
    tools: ["webSearch", "writeFile"],
  },
];

export const AGENT_BY_ID = new Map(AGENTS.map((a) => [a.id, a]));
