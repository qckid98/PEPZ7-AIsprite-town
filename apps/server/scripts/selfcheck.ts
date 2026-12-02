// Self-check logika murni server (tanpa framework):
//   pnpm --filter @pepz7/server run selfcheck
import assert from "node:assert/strict";
import OpenAI from "openai";
import { isBlockedHost } from "../src/agents/tools/readUrl.js";
import { isRetriable, retryDelayMs } from "../src/llm/openai.js";
import { pickNextIndex } from "../src/tasks/scheduling.js";
import { preview } from "../src/tasks/runner.js";
import { broadcast, replayAfter } from "../src/sse/stream.js";

// ---- readUrl: blok alamat lokal/privat, loloskan host publik ----
for (const host of [
  "localhost",
  "api.localhost",
  "0.0.0.0",
  "127.0.0.1",
  "10.1.2.3",
  "192.168.1.1",
  "172.16.0.1",
  "172.31.255.255",
  "169.254.169.254",
  "[::1]",
  "::",
  "::ffff:127.0.0.1",
  "fd00::1",
  "fe80::1",
  "metadata.google.internal",
]) {
  assert.equal(isBlockedHost(host), true, `harus diblok: ${host}`);
}
for (const host of ["example.com", "110.0.0.1", "172.32.0.1", "172.15.0.1", "8.8.8.8", "cdn.example.com"]) {
  assert.equal(isBlockedHost(host), false, `harus lolos: ${host}`);
}

// ---- withRetry: hanya error sementara yang di-retry ----
const apiErr = (status: number) => new OpenAI.APIError(status, {}, "msg", undefined);
assert.equal(isRetriable(apiErr(401)), false, "401 permanen");
assert.equal(isRetriable(apiErr(400)), false, "400 permanen");
assert.equal(isRetriable(apiErr(404)), false, "404 permanen");
assert.equal(isRetriable(apiErr(429)), true, "429 sementara");
assert.equal(isRetriable(apiErr(500)), true, "5xx sementara");
assert.equal(isRetriable(apiErr(503)), true, "5xx sementara");
assert.equal(isRetriable(new OpenAI.APIConnectionError({ cause: new Error("ECONNRESET") })), true, "jaringan");
assert.equal(isRetriable(new SyntaxError("Unexpected token <")), true, "respons proxy rusak");

// ---- retryDelayMs: Retry-After dipatuhi; tanpa header → full jitter dalam [0, min(cap, 1.5s·2^(n-1))] ----
const withHdr = (h: Record<string, string>) => new OpenAI.APIError(429, {}, "rate limited", new Headers(h));
assert.equal(retryDelayMs(withHdr({ "retry-after": "7" }), 1), 7000, "Retry-After detik");
assert.equal(retryDelayMs(withHdr({ "retry-after-ms": "2500" }), 3), 2500, "retry-after-ms");
for (const [attempt, max] of [[1, 1500], [3, 6000], [6, 30000]] as const) {
  const d = retryDelayMs(apiErr(503), attempt);
  assert.ok(d >= 0 && d <= max, `jitter attempt ${attempt} di luar [0, ${max}]: ${d}`);
}

// ---- pickNextIndex: agen sibuk dilewati, agen lain jalan; FIFO bila semua bebas ----
const agentOf = (id: string) => (({ t1: "a", t2: "b", t3: "a", t4: "c" }) as Record<string, string>)[id] ?? null;
assert.equal(pickNextIndex(["t1", "t2", "t3"], agentOf, new Set(["a"])), 1, "a sibuk → t2 (b)");
assert.equal(pickNextIndex(["t1", "t3"], agentOf, new Set(["a"])), -1, "semua milik a yang sibuk");
assert.equal(pickNextIndex(["t1", "t2"], agentOf, new Set()), 0, "FIFO");
assert.equal(pickNextIndex(["t1", "gone"], agentOf, new Set(["a"])), -1, "row DB hilang → tidak blokir");

// ---- SSE replay: hanya event setelah Last-Event-ID; ring terbatas; id rusak/lebih baru → kosong ----
assert.deepEqual(replayAfter(0), [], "belum ada event");
broadcast({ type: "server_info", aiConfigured: true });
broadcast({ type: "server_info", aiConfigured: false });
const all = replayAfter(0);
assert.equal(all.length, 2);
assert.ok(all[0].startsWith("id: 1\ndata: "), all[0]);
assert.equal(replayAfter(1).length, 1, "hanya event setelah id 1");
assert.deepEqual(replayAfter(99), [], "klien lebih baru dari server (restart)");
assert.deepEqual(replayAfter(Number("abc")), [], "Last-Event-ID rusak");
for (let i = 0; i < 2001; i++) broadcast({ type: "routine_deleted", id: String(i) }); // ring = id 4..2003
assert.equal(replayAfter(3).length, 2000, "ring dibatasi 2000 event");
assert.equal(replayAfter(4).length, 1999);
assert.equal(replayAfter(2003).length, 0, "tidak ada yang terlewat");

// ---- preview bubble live: baris terakhir, ringkas dari belakang ----
assert.equal(preview("Hello world\nSecond line\n"), "✍️ Second line");
assert.equal(preview(`${"x".repeat(100)} END`), `✍️ …${"x".repeat(66)} END`);

console.log("selfcheck OK");
