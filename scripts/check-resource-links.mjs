import { readFile } from "node:fs/promises";
import { paperLinks } from "./paper-links.mjs";

const input = new URL("../catalog/works.jsonl", import.meta.url);
const papers = (await readFile(input, "utf8")).trim().split("\n").map(JSON.parse);
const targets = new Map();
for (const work of papers) {
  for (const item of paperLinks(work)) {
    if (item.role !== "code" && item.role !== "project") continue;
    const entry = targets.get(item.url) ?? { ...item, works: [] };
    entry.works.push(work.id);
    targets.set(item.url, entry);
  }
}

async function probe(item) {
  try {
    let response;
    try {
      response = await fetch(item.url, { method: "HEAD", signal: AbortSignal.timeout(4500) });
    } catch { /* Retry once with GET below. */ }
    if (!response?.ok) {
      response = await fetch(item.url, {
        headers: { range: "bytes=0-1023" },
        signal: AbortSignal.timeout(8000),
      });
      await response.body?.cancel();
    }
    const final = new URL(response.url);
    const landing = /\/(?:login|sign_in|signin)(?:\/|$)/i.test(final.pathname);
    const status = response.ok && !landing ? "reachable"
      : response.status === 404 || response.status === 410 || landing ? "unavailable"
        : "unconfirmed";
    return { ...item, status, http: response.status, final: response.url };
  } catch (error) {
    return { ...item, status: "unconfirmed", error: error.cause?.code || error.code || error.name };
  }
}

const queue = [...targets.values()];
let next = 0;
const results = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < queue.length) {
    const item = queue[next++];
    results.push(await probe(item));
  }
}));
const total = Object.fromEntries(["reachable", "unavailable", "unconfirmed"].map((status) => [
  status, results.filter((result) => result.status === status).length,
]));
console.log(JSON.stringify({ total, problems: results.filter((result) => result.status !== "reachable") }, null, 2));
// Treat failed verification as a review item, not proof of a dead link.
if (total.unavailable || total.unconfirmed) process.exitCode = 1;
