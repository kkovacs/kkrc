#!/usr/bin/env bun
/**
 * Opencode Go — Privacy / ZDR Retriever
 *
 * Fetches model metadata (ZDR flag, token prices, monthly usage tier) from
 * the public models API, and the docs page only for the Privacy footnotes.
 *
 * Prints one concise table per model with ZDR status, tier, token prices,
 * Artificial Analysis (index score, $/task, Go-adjusted $/task), and a STATUS
 * column that is either OK or a compact list of failed filters.
 *
 * Usage:
 *   ./other/opencode-status.ts
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { gunzipSync } from "node:zlib";

const DOCS_URL = "https://opencode.ai/docs/console/go/";
const MODELS_URL = "https://opencode.ai/inference/go/v1/models";

// ─── Terminal colors ───────────────────────────────────────────────────────

const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  black: "\x1b[30m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  orange: "\x1b[38;5;208m",
  red: "\x1b[31m",
  bgRed: "\x1b[41m",
  cyan: "\x1b[36m",
};

function paint(color: string, text: string): string {
  return `${color}${text}${C.reset}`;
}

function stripAnsi(s: string): string {
  return s.replace(/\x1b\[[0-9;]*m/g, "");
}

function visibleLen(s: string): number {
  return stripAnsi(s).length;
}

function pad(s: string, width: number, align: "left" | "right" = "left"): string {
  const len = visibleLen(s);
  if (len >= width) return s;
  const spaces = " ".repeat(width - len);
  return align === "left" ? s + spaces : spaces + s;
}

function printTable(
  headers: string[],
  aligns: ("left" | "right")[],
  rows: string[][],
): void {
  const widths = headers.map((h, i) =>
    Math.max(visibleLen(h), ...rows.map((r) => visibleLen(r[i])))
  );
  console.log(headers.map((h, i) => paint(C.bold, pad(h, widths[i], aligns[i]))).join("  "));
  console.log(widths.map((w) => "-".repeat(w)).join("  "));
  for (const row of rows) {
    console.log(row.map((cell, i) => pad(cell, widths[i], aligns[i])).join("  "));
  }
}

// ─── HTML helpers ────────────────────────────────────────────────────────────

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function stripTags(s: string): string {
  return decodeEntities(s.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

// ─── Fetch & parse ─────────────────────────────────────────────────────────

async function fetchDocsHtml(): Promise<string> {
  const res = await fetch(DOCS_URL, {
    headers: {
      "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36",
      "Accept": "text/html",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${DOCS_URL}`);
  return res.text();
}

// Footnotes are the <ul> immediately after the Privacy table.
function extractPrivacyNotes(html: string): string[] {
  const anchor = html.indexOf('<h2 id="privacy"');
  if (anchor === -1) throw new Error("Could not locate the Privacy section (#privacy)");

  const section = html.slice(anchor);
  const tableEnd = section.indexOf("</table>");
  if (tableEnd === -1) throw new Error("Could not locate the Privacy table");

  const afterTable = section.slice(tableEnd);
  const ulMatch = afterTable.match(/<ul>([\s\S]*?)<\/ul>/);
  const notes: string[] = [];
  if (ulMatch) {
    for (const li of ulMatch[1].matchAll(/<li>([\s\S]*?)<\/li>/g)) {
      const text = stripTags(li[1]);
      if (text) notes.push(text);
    }
  }
  return notes;
}

interface ApiCacheWrite {
  // Either a flat $/M price or time-bucketed e.g. { "30m": 0.25, "12h": 0.5 }.
  [key: string]: number | undefined;
}

interface ApiModel {
  id: string;
  name: string;
  cost: {
    text: {
      input: { price: number; cache?: { read?: number; write?: number | ApiCacheWrite } };
      output: { price: number };
    };
  };
  go: {
    monthly_usage: { go?: number | null } | null;
    training: boolean;
    zdr: boolean;
  } | null;
}

async function fetchModels(): Promise<ApiModel[]> {
  const res = await fetch(MODELS_URL, { headers: { "Accept": "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${MODELS_URL}`);
  const json = await res.json();
  return json.data as ApiModel[];
}

// Collapse time-bucketed cache-write prices to the long-lived ("12h") one.
function cacheWritePrice(cw: number | ApiCacheWrite | undefined): number | null {
  if (cw == null) return null;
  if (typeof cw === "number") return cw;
  return cw["12h"] ?? Object.values(cw).find((v) => v != null) ?? null;
}

// The pricing table is followed by DeepSeek peak/off-peak + vision notes
// (<p><strong>DeepSeek ...</strong> ...</p>). Privacy DeepSeek note lives in a
// <li>, so the <p> prefix keeps this scoped to pricing notes.
function extractUsageNotes(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<p><strong>DeepSeek[\s\S]*?<\/p>/g)) {
    const note = stripTags(m[0]);
    if (note) out.push(note);
  }
  return out;
}

function isZDR(m: ApiModel): boolean {
  // ZDR = provider's zero-retention flag AND no training on your data.
  return !!m.go && m.go.zdr && !m.go.training;
}

function priceColor(n: number): string {
  if (n >= 10) return C.black + C.bgRed;
  if (n >= 5) return C.red;
  if (n >= 2) return C.orange;
  if (n >= 1) return C.yellow;
  return C.green;
}

// AA Intelligence Index bands — higher is better, so the price palette is reversed.
function scoreColor(n: number): string {
  if (n >= 50) return C.green + C.bold;
  if (n >= 40) return C.green;
  if (n >= 30) return C.yellow;
  if (n >= 20) return C.orange;
  return C.red;
}

function formatPrice(n: number | null | undefined): string {
  return n != null ? paint(priceColor(n), n.toFixed(3)) : "-";
}

function tierColor(n: number): string {
  if (n >= 60) return C.green;
  if (n >= 30) return C.yellow;
  return C.orange;
}

function formatStatus(r: ModelRec, filters: Filter[]): string {
  const failing = filters.filter((f) => !f.test(r));
  if (failing.length === 0) return paint(C.green, "OK");
  return failing.map((f) => paint(f.color, f.label)).join(", ");
}

/// ─── Artificial Analysis (daily cached) ─────────────────────────────────────

const AA_PAGE_URL = "https://artificialanalysis.ai/models?cost=intelligence-vs-cost-per-task";
const AA_CACHE_PATH = join(process.env.HOME ?? ".", ".cache", "opencode-status", "aa-models.json");
const AA_CACHE_TTL_MS = 24 * 3600 * 1000;

// OpenCode id → AA slug where plain normalisation doesn't line up.
// (-fast variants borrow the base model's AA data: same underlying model.)
const AA_ALIASES: Record<string, string> = {
  "hy4": "tencent-hy4",
  "hy4-flash": "tencent-hy4-flash",
  "deepseek-v4.1-flash-fast": "deepseek-v4-1-flash",
  "kimi-k3.1-pro-fast": "kimi-k3-1-pro",
};

interface AaRecord {
  slug: string;
  score: number | null;
  costPerTask: number | null;
  inputTokensPerTask: number | null;
  outputTokensPerTask: number | null;
}

interface AaCache {
  fetchedAt: string;
  indexVersion: string | null;
  models: AaRecord[];
}

interface AaIndex {
  bySlug: Map<string, AaRecord>;
  byNorm: Map<string, AaRecord>;
}

function normKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function decodeManifest(path: string, keyHex: string): Promise<any> {
  const res = await fetch(`https://artificialanalysis.ai${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} from AA manifest ${path}`);
  const ct = new Uint8Array(await res.arrayBuffer());
  const keyBytes = new Uint8Array((keyHex.match(/../g) ?? []).map((h) => parseInt(h, 16)));
  // AA manifest crypto: AES-GCM with the hex key, IV = sha256(key)[:12], gzip payload.
  const iv = new Uint8Array(await crypto.subtle.digest("SHA-256", keyBytes)).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, ct);
  return JSON.parse(gunzipSync(new Uint8Array(plain)).toString("utf8"));
}

async function fetchAaData(): Promise<AaCache> {
  const res = await fetch(AA_PAGE_URL, {
    headers: {
      "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36",
      "Accept": "text/html",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${AA_PAGE_URL}`);
  const html = await res.text();

  // Next.js RSC flight payload = concatenated self.__next_f.push string literals.
  const rsc = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/gs)]
    .map((m) => JSON.parse(m[1]) as string)
    .join("");

  const ver = rsc.match(/Artificial Analysis Intelligence Index v([0-9.]+)/);
  const indexVersion = ver ? `v${ver[1]}` : null;

  const manifests = [...rsc.matchAll(/"manifest":\{"path":"([^"]+)","key":"([^"]+)"\}/g)];
  if (manifests.length === 0) throw new Error("AA page: no data manifests in payload");

  for (const [, path, keyHex] of manifests) {
    const data = await decodeManifest(path, keyHex);
    if (!Array.isArray(data?.models)) continue; // skip the non-models manifest
    const models: AaRecord[] = data.models.map((m: any) => ({
      slug: m.slug,
      score: m.intelligenceIndex ?? null,
      costPerTask: m.intelligenceIndexCostPerTask?.cost?.total ?? null,
      inputTokensPerTask: m.intelligenceIndexInputTokensPerTask ?? null,
      outputTokensPerTask: m.intelligenceIndexOutputTokensPerTask?.output ?? null,
    }));
    return { fetchedAt: new Date().toISOString(), indexVersion, models };
  }
  throw new Error("AA page: no models manifest found");
}

async function loadAaData(): Promise<AaCache | null> {
  let cached: AaCache | null = null;
  try {
    cached = JSON.parse(await readFile(AA_CACHE_PATH, "utf8")) as AaCache;
    if (Date.now() - Date.parse(cached.fetchedAt) < AA_CACHE_TTL_MS) return cached;
  } catch {
    // no or invalid cache — fall through to fetch
  }

  try {
    const fresh = await fetchAaData();
    await mkdir(dirname(AA_CACHE_PATH), { recursive: true });
    await writeFile(AA_CACHE_PATH, JSON.stringify(fresh));
    return fresh;
  } catch (err) {
    if (cached) {
      console.error(`Warning: failed to refresh AA data (${err}); using cached copy.`);
      return cached;
    }
    console.error(`Warning: failed to fetch AA data (${err}); AA columns will be empty.`);
    return null;
  }
}

function buildAaIndex(aa: AaCache | null): AaIndex {
  const bySlug = new Map<string, AaRecord>();
  const byNorm = new Map<string, AaRecord>();
  for (const r of aa?.models ?? []) {
    bySlug.set(r.slug, r);
    const k = normKey(r.slug);
    if (!byNorm.has(k)) byNorm.set(k, r);
  }
  return { bySlug, byNorm };
}

function findAa(id: string, idx: AaIndex): AaRecord | null {
  const alias = AA_ALIASES[id];
  if (alias) return idx.bySlug.get(alias) ?? null;
  return idx.byNorm.get(normKey(id)) ?? null;
}

// ─── Main ───────────────────────────────────────────────────────────────────

interface ModelRec {
  id: string;
  aa: AaRecord | null;
  zdr: boolean;
  usage: number | null; // monthly usage tier ($) for the base Go plan
  cachedRead: number | null;
  cachedWrite: number | null;
  input: number | null;
  output: number | null;
}

interface Filter {
  label: string; // e.g. "ZDR", "$60"
  color: string; // color used for the failing tag in STATUS
  test: (r: ModelRec) => boolean;
}

async function main() {
  const [models, html, aa] = await Promise.all([fetchModels(), fetchDocsHtml(), loadAaData()]);
  const notes = extractPrivacyNotes(html);

  if (models.length === 0) {
    throw new Error("Models API returned zero models");
  }

  const aaIdx = buildAaIndex(aa);
  const recs: ModelRec[] = models.map((m) => ({
    id: m.id,
    aa: findAa(m.id, aaIdx),
    zdr: isZDR(m),
    usage: m.go?.monthly_usage?.go ?? null,
    cachedRead: m.cost.text.input.cache?.read ?? null,
    cachedWrite: cacheWritePrice(m.cost.text.input.cache?.write),
    input: m.cost.text.input.price ?? null,
    output: m.cost.text.output.price ?? null,
  }));

  // Add filters here as new dimensions arrive.
  const filters: Filter[] = [
    { label: "ZDR", color: C.red, test: (r) => r.zdr }, // blocking
    { label: "$$", color: C.yellow, test: (r) => r.usage === null || r.usage >= 30 }, // sub-$30 only
  ];

  // Blended price: 90% cache read (input price when no cache read) + 7% input
  // + 3% output per M tokens (same as models-dev.py's effective_price).
  function effectivePrice(r: ModelRec): number {
    const cr = r.cachedRead ?? r.input ?? 0;
    return 0.9 * cr + 0.07 * (r.input ?? 0) + 0.03 * (r.output ?? 0);
  }
  function lowerCmp(a: string, b: string): number {
    const la = a.toLowerCase(), lb = b.toLowerCase();
    return la < lb ? -1 : la > lb ? 1 : 0;
  }
  // Primary sort: models with an AA score first (score desc); the rest by
  // blended price desc.
  recs.sort((a, b) => {
    const sa = a.aa?.score ?? null;
    const sb = b.aa?.score ?? null;
    if ((sa != null) !== (sb != null)) return sa != null ? -1 : 1;
    if (sa != null && sb != null && sa !== sb) return sb - sa;
    return effectivePrice(b) - effectivePrice(a) || lowerCmp(b.id, a.id);
  });

  // AA $/t ÷ Go allowance multiplier (monthly tier ÷ $10 Go plan price).
  function aaAdjustedCost(r: ModelRec): number | null {
    if (r.aa?.costPerTask == null || r.usage == null || r.usage <= 0) return null;
    return r.aa.costPerTask / (r.usage / 10);
  }

  function formatUsd(n: number | null): string {
    if (n == null) return "-";
    if (Math.abs(n) >= 1) return `$${n.toFixed(2)}`;
    if (Math.abs(n) >= 0.01) return `$${n.toFixed(3)}`;
    return `$${n.toFixed(4)}`;
  }

  function formatUsdColored(n: number | null): string {
    if (n == null) return "-";
    return paint(priceColor(n), formatUsd(n));
  }

  function aaScoreCell(r: ModelRec): string {
    if (r.aa?.score != null) return paint(scoreColor(r.aa.score), r.aa.score.toFixed(1));
    return "-";
  }

  const headers = ["OPENCODE-GO MODEL", "cacheRd", "cacheWr", "in", "out", "Blend", "ZDR", "TIER", "AA", "AA $/t", "AA$/t*", "STATUS"];
  const aligns: ("left" | "right")[] = ["left", "right", "right", "right", "right", "right", "left", "right", "right", "right", "right", "left"];

  const tableRows = recs.map((r) => {
    const ok = filters.every((f) => f.test(r));
    return [
      ok ? paint(C.bold, r.id) : r.id,
      formatPrice(r.cachedRead),
      formatPrice(r.cachedWrite),
      formatPrice(r.input),
      formatPrice(r.output),
      formatPrice(effectivePrice(r)), // blended price before the tier adjustment
      paint(r.zdr ? C.green : C.red, r.zdr ? "yes" : "no"),
      r.usage !== null ? paint(tierColor(r.usage), `$${r.usage}`) : "-",
      aaScoreCell(r),
      formatUsdColored(r.aa?.costPerTask ?? null),
      formatUsdColored(aaAdjustedCost(r)),
      formatStatus(r, filters),
    ];
  });

  const allNotes = [...notes, ...extractUsageNotes(html)];

  console.log("");
  if (allNotes.length > 0) {
    console.log(paint(`${C.cyan}${C.bold}`, "NOTES:"));
    for (const note of allNotes) {
      console.log(`${paint(C.dim, "•")} ${note}`);
    }
    console.log("");
  }

  printTable(headers, aligns, tableRows);

  if (aa) {
    console.log("");
    console.log(paint(C.dim, `* AA$/t* = AA $/t ÷ Go allowance multiplier (monthly tier ÷ $10 Go plan). AA Intelligence Index${aa.indexVersion ? " " + aa.indexVersion : ""}, data ${aa.fetchedAt.slice(0, 10)}.`));
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
