/**
 * Better Manga Reader — `reader_controls` chapter picker.
 *
 * Read-only chapter list anchored under the reader top bar.
 */

const BRIDGE_SORT_KEY = "chapters-sort:v1";
const CHAPTERS_SORT_EVENT = "bmr:chapters-sort-changed";
const CACHE_TTL_MS = 60 * 1000;
const CHILDREN_PAGE_LIMIT = 200;
const MAX_CHILDREN_PAGES = 50;
const SEARCH_DEBOUNCE_THRESHOLD = 200;
const SEARCH_DEBOUNCE_MS = 60;
const PANEL_WIDTH = 368;
const PANEL_MARGIN = 16;
const PANEL_GAP = 10;
const PANEL_BOTTOM_CLEARANCE = 72;

export const styles = `
[data-bmr-chapters-panel] {
  position: fixed;
  z-index: 60;
  display: flex;
  flex-direction: column;
  width: min(368px, calc(100vw - 32px));
  max-height: min(760px, calc(100vh - 130px));
  padding: 0;
  margin: 0;
  overflow: hidden;
  border-radius: calc(var(--radius, 12px) + 4px);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.14));
  background: var(--popover, #141416);
  color: var(--popover-foreground, #f4f4f5);
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.52), 0 2px 10px rgba(0, 0, 0, 0.3);
  font-family: inherit;
  box-sizing: border-box;
  transform-origin: top right;
  animation: bmrChaptersIn 130ms cubic-bezier(0.16, 1, 0.3, 1);
}

@media (prefers-reduced-motion: reduce) {
  [data-bmr-chapters-panel] {
    animation: none;
  }
}

@keyframes bmrChaptersIn {
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

[data-bmr-chapters-header] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 12px 12px 16px;
  border-bottom: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  flex: 0 0 auto;
}

[data-bmr-chapters-title-wrap] {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

[data-bmr-chapters-title] {
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--popover-foreground, var(--foreground, #f4f4f5));
  white-space: nowrap;
}

[data-bmr-chapters-count] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  min-width: 22px;
  padding: 0 7px;
  border-radius: 9999px;
  background: var(--muted, rgba(255, 255, 255, 0.1));
  color: var(--muted-foreground, rgba(255, 255, 255, 0.72));
  font-size: 11.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

[data-bmr-chapters-header-actions] {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}

[data-bmr-chapters-icon-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.7));
  cursor: pointer;
  transition: background-color 110ms ease, color 110ms ease;
}

[data-bmr-chapters-icon-btn]:hover:not(:disabled) {
  background: var(--muted, rgba(255, 255, 255, 0.12));
  color: var(--foreground, #f4f4f5);
}

[data-bmr-chapters-icon-btn]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: -1px;
}

[data-bmr-chapters-icon-btn]:disabled {
  opacity: 0.4;
  cursor: default;
}

[data-bmr-chapters-icon-btn] svg {
  width: 15px;
  height: 15px;
  pointer-events: none;
}

[data-bmr-chapters-search-wrap] {
  position: relative;
  display: flex;
  align-items: center;
  padding: 10px 12px 8px 12px;
  flex: 0 0 auto;
}

[data-bmr-chapters-search-icon] {
  position: absolute;
  left: 23px;
  width: 15px;
  height: 15px;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.52));
  pointer-events: none;
}

[data-bmr-chapters-search] {
  width: 100%;
  height: 36px;
  padding: 0 32px 0 34px;
  margin: 0;
  border-radius: 10px;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.14));
  background: var(--background, rgba(0, 0, 0, 0.24));
  color: var(--foreground, #f4f4f5);
  font-family: inherit;
  font-size: 13px;
  line-height: 1;
  outline: none;
  box-sizing: border-box;
  transition: border-color 120ms ease;
}

[data-bmr-chapters-search]::placeholder {
  color: var(--muted-foreground, rgba(255, 255, 255, 0.48));
}

[data-bmr-chapters-search]:focus {
  border-color: var(--ring, rgba(255, 255, 255, 0.5));
}

[data-bmr-chapters-search-clear] {
  position: absolute;
  right: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.6));
  cursor: pointer;
}

[data-bmr-chapters-search-clear]:hover {
  background: var(--muted, rgba(255, 255, 255, 0.12));
  color: var(--foreground, #f4f4f5);
}

[data-bmr-chapters-list] {
  flex: 1 1 auto;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px 8px 8px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  scrollbar-width: thin;
  scrollbar-color: rgba(160, 160, 170, 0.35) transparent;
}

[data-bmr-chapters-row] {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 9px 12px 9px 14px;
  margin: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--popover-foreground, var(--foreground, #f4f4f5));
  font-family: inherit;
  font-size: 13.5px;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
  box-sizing: border-box;
  transition: background-color 100ms ease, color 100ms ease, opacity 100ms ease;
}

[data-bmr-chapters-row]:hover:not(:disabled) {
  background: var(--accent, var(--muted, rgba(255, 255, 255, 0.08)));
  color: var(--accent-foreground, var(--foreground, #f4f4f5));
}

[data-bmr-chapters-row]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: -2px;
}

[data-bmr-chapters-row][data-active="true"] {
  background: color-mix(in srgb, var(--primary, #f4f4f5) 14%, transparent);
  color: var(--foreground, #f4f4f5);
  font-weight: 600;
}

[data-bmr-chapters-row][data-active="true"]::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 7px;
  bottom: 7px;
  width: 3px;
  border-radius: 9999px;
  background: var(--primary, #f4f4f5);
}

[data-bmr-chapters-row][data-read="true"]:not([data-active="true"]) {
  color: var(--muted-foreground, rgba(255, 255, 255, 0.56));
}

[data-bmr-chapters-row]:disabled {
  opacity: 0.6;
  cursor: progress;
}

[data-bmr-chapters-row-text] {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1 1 auto;
}

[data-bmr-chapters-row-main] {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

[data-bmr-chapters-row-num] {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

[data-bmr-chapters-row-title] {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 400;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.6));
}

[data-bmr-chapters-row][data-active="true"] [data-bmr-chapters-row-title] {
  color: var(--foreground, #f4f4f5);
  opacity: 0.82;
}

[data-bmr-chapters-row-meta] {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 0 0 auto;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.58));
}

[data-bmr-chapters-row-meta] svg {
  width: 13px;
  height: 13px;
}

[data-bmr-chapters-state] {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px 16px;
  text-align: center;
  font-size: 12.5px;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.62));
}

[data-bmr-chapters-error] {
  padding: 7px 12px;
  border-top: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  font-size: 11.5px;
  line-height: 1.35;
  color: #f87171;
  background: rgba(239, 68, 68, 0.08);
  flex: 0 0 auto;
}

[data-bmr-chapters-spinner] {
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  border: 2px solid var(--muted, rgba(255, 255, 255, 0.22));
  border-top-color: var(--foreground, #f4f4f5);
  animation: bmrChaptersSpin 650ms linear infinite;
  box-sizing: border-box;
  flex: 0 0 auto;
}

@keyframes bmrChaptersSpin {
  to {
    transform: rotate(360deg);
  }
}

[data-bmr-chapters-btn][data-open="true"] {
  background: var(--accent, var(--muted, rgba(255, 255, 255, 0.12)));
}
`;

// ── Utilities ────────────────────────────────────────────────────────────────

function s(v) {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return "";
}

function readSortPref(storage) {
  if (!storage || typeof storage.get !== "function") return Promise.resolve("desc");
  return Promise.resolve(storage.get(BRIDGE_SORT_KEY))
    .then((raw) => (raw && raw.kind === "text" && raw.text === "asc" ? "asc" : "desc"))
    .catch(() => "desc");
}

function saveSortPref(storage, order) {
  if (!storage || typeof storage.set !== "function") return;
  Promise.resolve(
    storage.set(BRIDGE_SORT_KEY, { kind: "text", text: order === "asc" ? "asc" : "desc" })
  ).catch(() => {});
}

function extractArray(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  for (const k of ["items", "children", "installments", "entries", "data"]) {
    if (Array.isArray(data[k])) return data[k];
  }
  return [];
}

function parseNumber(raw) {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const cleaned = String(raw).trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function formatChapterNum(num) {
  if (num === null || !Number.isFinite(num)) return "";
  return Number.isInteger(num) ? String(num) : String(num).replace(/\.?0+$/, "");
}

function extractChapterNum(obj) {
  if (!obj || typeof obj !== "object") return null;
  const direct = parseNumber(obj.number ?? obj.chapter);
  if (direct !== null) return direct;
  const fieldNum = parseNumber(obj.fields?.["caye:number"]?.number);
  if (fieldNum !== null) return fieldNum;
  const absNum = parseNumber(obj.fields?.["caye:absolute"]?.number);
  if (absNum !== null) return absNum;
  const name = s(obj.name || obj.title);
  const m = name.match(/\b(?:ch(?:apter)?\.?\s*|#)(\d+(?:\.\d+)?)\b/i);
  if (m && m[1]) return parseNumber(m[1]);
  return null;
}

function extractVolumeNum(obj) {
  if (!obj || typeof obj !== "object") return null;
  const direct = parseNumber(obj.volume ?? obj.season);
  if (direct !== null) return direct;
  const volField = parseNumber(obj.fields?.["caye:volume"]?.number);
  if (volField !== null) return volField;
  const seasonField = parseNumber(obj.fields?.["caye:season"]?.number);
  if (seasonField !== null) return seasonField;
  return null;
}

function isRedundantTitle(title, numStr) {
  if (!title) return true;
  if (!numStr) return false;
  const norm = title.toLowerCase().replace(/\s+/g, " ").trim();
  const escaped = numStr.replace(".", "\\.");
  const re = new RegExp(`^(?:chapter|ch\\.?|episode|ep\\.?|c|#)?\\s*0*${escaped}(?:\\s*[:\\-–—]?\\s*)?$`, "i");
  return re.test(norm);
}

function extractTitle(obj, numStr) {
  const raw = s(obj.name || obj.title);
  if (!raw) return "";
  if (isRedundantTitle(raw, numStr)) return "";
  if (numStr) {
    const escaped = numStr.replace(".", "\\.");
    const stripped = raw
      .replace(
        new RegExp(`^(?:vol(?:ume)?\\.?\\s*\\d+\\s+)?(?:chapter|ch\\.?|episode|ep\\.?)\\s*0*${escaped}\\s*[:\\-–—]\\s*`, "i"),
        ""
      )
      .trim();
    if (stripped && !isRedundantTitle(stripped, numStr)) return stripped;
  }
  return raw;
}

function isTruthyCompleted(val) {
  if (val === true) return true;
  if (typeof val === "string") return val.trim().length > 0;
  if (typeof val === "number") return Number.isFinite(val) && val > 0;
  return false;
}

function extractReadState(obj) {
  const p = obj.personal || obj.personalState || null;
  const status = s(p?.status || obj.status || obj.state).toLowerCase();
  const repeats = parseNumber(
    p?.repeats ?? p?.plays ?? p?.readCount ?? obj.repeats ?? obj.plays ?? obj.readCount
  );
  const isRead = Boolean(
    obj.read === true ||
      obj.isRead === true ||
      obj.finished === true ||
      isTruthyCompleted(obj.completed) ||
      isTruthyCompleted(obj.completedAt) ||
      isTruthyCompleted(obj.finishedAt) ||
      p?.read === true ||
      p?.finished === true ||
      isTruthyCompleted(p?.completed) ||
      isTruthyCompleted(p?.completedAt) ||
      isTruthyCompleted(p?.lastCompletedAt) ||
      isTruthyCompleted(p?.finishedAt) ||
      (repeats !== null && repeats > 0) ||
      status === "completed" ||
      status === "read" ||
      status === "finished" ||
      status === "done"
  );
  if (isRead) return { isRead: true, progressText: "" };

  const curPage = parseNumber(p?.page ?? p?.position ?? obj.page ?? obj.position);
  const totalPages = parseNumber(
    p?.pageCount ?? p?.duration ?? obj.pageCount ?? obj.pagesCount ?? obj.duration
  );
  if (curPage !== null && curPage > 0 && totalPages !== null && totalPages > 0) {
    const shownPage = Math.min(Math.round(curPage), Math.round(totalPages));
    if (shownPage >= Math.round(totalPages)) return { isRead: true, progressText: "" };
    return { isRead: false, progressText: `${shownPage}/${Math.round(totalPages)}` };
  }
  const rawPct = parseNumber(p?.progress ?? obj.progress);
  if (rawPct !== null && rawPct > 0) {
    const pct = rawPct > 1 ? rawPct / 100 : rawPct;
    if (pct >= 0.95) return { isRead: true, progressText: "" };
    return { isRead: false, progressText: `${Math.round(pct * 100)}%` };
  }
  return { isRead: false, progressText: "" };
}

function normScanlator(raw) {
  return s(raw)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeChildItem(raw, index) {
  const itemId = s(raw?.itemId || raw?.id);
  if (!itemId) return null;
  const number = extractChapterNum(raw);
  const numStr = formatChapterNum(number);
  const volume = extractVolumeNum(raw);
  const primaryLabel = numStr ? `Ch. ${numStr}` : s(raw.name || raw.title) || `Chapter ${index + 1}`;
  const subtitle = numStr ? extractTitle(raw, numStr) : "";
  const { isRead, progressText } = extractReadState(raw);
  return {
    id: itemId,
    itemId,
    number,
    numStr,
    volume,
    primaryLabel,
    subtitle,
    isRead,
    progressText,
    index,
    searchText: `${primaryLabel} ${numStr} ${subtitle} ${s(raw.name || raw.title)}`.toLowerCase(),
  };
}

function sortChapters(chapters, order) {
  const mult = order === "asc" ? 1 : -1;
  return chapters.slice().sort((a, b) => {
    const aHasNum = a.number !== null;
    const bHasNum = b.number !== null;
    if (aHasNum && bHasNum) {
      if (a.number !== b.number) return (a.number - b.number) * mult;
      const aVol = a.volume ?? 0;
      const bVol = b.volume ?? 0;
      if (aVol !== bVol) return (aVol - bVol) * mult;
      return (a.index - b.index) * mult;
    }
    if (aHasNum !== bHasNum) return aHasNum ? -1 : 1;
    return (a.index - b.index) * mult;
  });
}

function createIdempotencyKey(prefix) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function readApiError(res, fallback) {
  if (res.status === 401) return "Sign in required";
  if (res.status === 403) return "Permission denied";
  try {
    const body = await res.json();
    if (body && typeof body.message === "string" && body.message.trim()) {
      return body.message.trim();
    }
  } catch {
    // Ignore non-JSON error bodies.
  }
  return fallback;
}

async function queryJson(bridge, path, params) {
  if (bridge && typeof bridge.query === "function") {
    try {
      const data = params ? await bridge.query(path, params) : await bridge.query(path);
      return { ok: true, data };
    } catch (err) {
      const code = s(err?.code).toLowerCase();
      const status = Number(err?.status);
      if (code === "denied" || status === 401 || status === 403 || status === 404) {
        return { ok: false, status: Number.isFinite(status) ? status : 0 };
      }
      // Fall back to direct same-origin GET for trusted surfaces on other bridge errors.
    }
  }
  try {
    const url = new URL(`/api${path}`, window.location.origin);
    if (params && typeof params === "object") {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
      }
    }
    const res = await fetch(url.toString(), {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, data: await res.json() };
  } catch {
    return { ok: false, status: 0 };
  }
}

function replacePathSegment(pathname, target, replacement) {
  if (!target || !replacement) return "";
  const encodedTarget = encodeURIComponent(target);
  const encodedReplacement = encodeURIComponent(replacement);
  const segs = pathname.split("/");
  let changed = false;
  const next = segs.map((seg) => {
    if (seg === encodedTarget || seg === target) {
      changed = true;
      return encodedReplacement;
    }
    return seg;
  });
  return changed ? next.join("/") : "";
}

function navigateInApp(bridge, nextUrl) {
  if (bridge && typeof bridge.navigate === "function") {
    try {
      bridge.navigate(nextUrl);
      return;
    } catch {
      // Fall through to History API.
    }
  }
  try {
    window.history.pushState(null, "", nextUrl);
    window.dispatchEvent(new PopStateEvent("popstate"));
  } catch {
    window.location.assign(nextUrl);
  }
}

// ── Shared Runtime Cache ─────────────────────────────────────────────────────

const RUNTIME_KEY = "__bmrChaptersRuntime";

function getRuntime() {
  if (!window[RUNTIME_KEY]) {
    window[RUNTIME_KEY] = {
      chaptersCache: new Map(), // mangaId -> { chapters, fetchedAt }
    };
  }
  return window[RUNTIME_KEY];
}

async function fetchAllChildren(bridge, mangaId) {
  const seenIds = new Set();
  const seenCursors = new Set();
  const collected = [];
  let cursor = "";
  let isFirstPage = true;
  let pageCount = 0;

  while (pageCount < MAX_CHILDREN_PAGES) {
    pageCount += 1;
    const params = { limit: CHILDREN_PAGE_LIMIT };
    if (cursor) params.cursor = cursor;
    const res = await queryJson(bridge, `/items/${encodeURIComponent(mangaId)}/children`, params);
    if (!res.ok) {
      if (isFirstPage) return { ok: false, chapters: [] };
      break;
    }
    isFirstPage = false;
    const rows = extractArray(res.data);
    for (const row of rows) {
      const normalized = normalizeChildItem(row, collected.length);
      if (!normalized || seenIds.has(normalized.id)) continue;
      seenIds.add(normalized.id);
      collected.push(normalized);
    }
    const nextCursor = s(
      res.data?.page?.nextCursor ??
        res.data?.nextCursor ??
        res.data?.cursor ??
        res.data?.pagination?.nextCursor
    );
    if (!nextCursor || nextCursor === cursor || seenCursors.has(nextCursor) || rows.length === 0) {
      break;
    }
    seenCursors.add(nextCursor);
    cursor = nextCursor;
  }

  return { ok: true, chapters: collected };
}

/** Fallback when `/items/{mangaId}/children` is empty; reads only the active source. */
async function fetchActiveSourceInstallmentsFallback(bridge, mangaId, activeChapterId, activeChapterNum) {
  const tsRes = await queryJson(bridge, `/items/${encodeURIComponent(mangaId)}/playback-sources`);
  if (!tsRes.ok || !tsRes.data) return [];
  const currentKey = s(tsRes.data.current);
  if (!currentKey) return [];

  const instRes = await queryJson(
    bridge,
    `/items/${encodeURIComponent(mangaId)}/playback-sources/${encodeURIComponent(currentKey)}/installments`
  );
  if (!instRes.ok) return [];
  const rows = extractArray(instRes.data).filter((r) => r && s(r.itemId));
  if (rows.length === 0) return [];

  // Infer active scanlator so multi-group titles only list one entry per chapter.
  let activeScan = "";
  if (activeChapterId) {
    const match = rows.find((r) => s(r.itemId) === activeChapterId);
    if (match) activeScan = normScanlator(match.scanlator);
  }
  if (!activeScan && activeChapterNum !== null) {
    const match = rows.find((r) => {
      const n = parseNumber(r.number ?? r.chapter);
      return n !== null && n === activeChapterNum;
    });
    if (match) activeScan = normScanlator(match.scanlator);
  }

  const byChapterKey = new Map();
  for (let i = 0; i < rows.length; i += 1) {
    const raw = rows[i];
    const itemId = s(raw.itemId);
    if (!itemId) continue;
    const scan = normScanlator(raw.scanlator);
    if (activeScan && scan && scan !== activeScan) continue;

    const normalized = normalizeChildItem(raw, i);
    if (!normalized) continue;
    const dedupeKey = normalized.numStr ? `num:${normalized.volume ?? 0}:${normalized.numStr}` : `id:${normalized.id}`;
    if (!byChapterKey.has(dedupeKey) || normalized.id === activeChapterId) {
      byChapterKey.set(dedupeKey, normalized);
    }
  }
  return Array.from(byChapterKey.values());
}

// ── SVG Icon Helpers ─────────────────────────────────────────────────────────

function createSvgEl(paths, size = 16, strokeWidth = 1.9, viewBox = "0 0 24 24") {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", String(strokeWidth));
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const spec of paths) {
    const el = document.createElementNS(ns, spec.tag || "path");
    for (const [k, v] of Object.entries(spec)) {
      if (k !== "tag") el.setAttribute(k, String(v));
    }
    svg.appendChild(el);
  }
  return svg;
}

function ListIcon(h) {
  return h(
    "svg",
    {
      width: 18,
      height: 18,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      className: "shrink-0",
      style: { width: "18px", height: "18px" },
    },
    h("line", { x1: 8, y1: 6, x2: 21, y2: 6 }),
    h("line", { x1: 8, y1: 12, x2: 21, y2: 12 }),
    h("line", { x1: 8, y1: 18, x2: 21, y2: 18 }),
    h("line", { x1: 3, y1: 6, x2: 3.01, y2: 6 }),
    h("line", { x1: 3, y1: 12, x2: 3.01, y2: 12 }),
    h("line", { x1: 3, y1: 18, x2: 3.01, y2: 18 })
  );
}

// ── Component ────────────────────────────────────────────────────────────────

export default function surface({ React, ui, bridge }) {
  const h = React.createElement;
  const rt = getRuntime();

  return function ReaderChaptersControl({ context: initialContext }) {
    const [ctx, setCtx] = React.useState(initialContext || null);
    const [open, setOpen] = React.useState(false);

    const btnRef = React.useRef(null);
    const panelRef = React.useRef(null);
    const stateRef = React.useRef({
      mangaId: "",
      chapterId: "",
      chapterNum: null,
      sessionId: "",
      deviceId: "",
      chapters: [],
      loading: false,
      loadError: "",
      actionError: "",
      openingId: "",
      query: "",
      sortOrder: "desc",
    });
    const loadSeqRef = React.useRef(0);
    const didScrollActiveRef = React.useRef(false);

    React.useEffect(() => {
      let alive = true;
      readSortPref(bridge?.storage).then((order) => {
        if (!alive) return;
        stateRef.current.sortOrder = order;
        renderPanelRef.current();
      });
      const onSortChanged = (event) => {
        const order = event?.detail === "asc" ? "asc" : "desc";
        stateRef.current.sortOrder = order;
        didScrollActiveRef.current = false;
        renderPanelRef.current();
      };
      window.addEventListener(CHAPTERS_SORT_EVENT, onSortChanged);
      return () => {
        alive = false;
        window.removeEventListener(CHAPTERS_SORT_EVENT, onSortChanged);
      };
    }, [bridge?.storage]);

    React.useEffect(() => {
      setCtx(initialContext || null);
    }, [initialContext]);

    React.useEffect(() => {
      if (typeof bridge?.subscribe !== "function") return undefined;
      return bridge.subscribe((event) => {
        if (event && event.name === "context" && event.payload) {
          setCtx(event.payload);
        }
      });
    }, []);

    const sessionId = s(ctx && ctx.sessionId);
    const itemId = s(ctx && ctx.itemId);
    const childId = s(ctx && ctx.childId);
    const hasReaderTarget = Boolean(sessionId || itemId || childId);

    const closePanel = React.useCallback(() => {
      setOpen(false);
    }, []);

    const positionPanel = React.useCallback(() => {
      const panel = panelRef.current;
      const btn = btnRef.current;
      if (!panel || !btn) return;
      const br = btn.getBoundingClientRect();
      if (br.width === 0 && br.height === 0) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pw = Math.min(PANEL_WIDTH, vw - PANEL_MARGIN * 2);

      // Align right edge with the reader bar's right column.
      const bar = btn.closest('[data-slot="reader-bar"]');
      const barRect = bar ? bar.getBoundingClientRect() : null;
      const anchorRight =
        barRect && barRect.right > br.right ? barRect.right - PANEL_MARGIN : br.right;

      let left = anchorRight - pw;
      if (left < PANEL_MARGIN) left = PANEL_MARGIN;
      if (left + pw > vw - PANEL_MARGIN) left = Math.max(PANEL_MARGIN, vw - PANEL_MARGIN - pw);

      const top = Math.min(vh - 220, Math.max(PANEL_MARGIN, br.bottom + PANEL_GAP));
      const maxHeight = Math.max(240, Math.min(760, vh - top - PANEL_BOTTOM_CLEARANCE));

      panel.style.left = `${Math.round(left)}px`;
      panel.style.top = `${Math.round(top)}px`;
      panel.style.maxHeight = `${Math.round(maxHeight)}px`;
    }, []);

    const openChapter = React.useCallback(
      async (chapter) => {
        const st = stateRef.current;
        if (!chapter || !chapter.itemId || st.openingId) return;
        if (chapter.itemId === st.chapterId) {
          closePanel();
          return;
        }

        st.openingId = chapter.itemId;
        st.actionError = "";
        renderPanelRef.current();

        const targetId = chapter.itemId;
        const { pathname, search, hash } = window.location;
        const currentSessionId = st.sessionId || sessionId;
        const currentChapterId = st.chapterId || childId;

        const fail = (message) => {
          st.openingId = "";
          st.actionError = message;
          renderPanelRef.current();
          if (bridge?.toast) {
            bridge.toast({ message, tone: "error" }).catch(() => {});
          }
        };

        try {
          // 1. Path carries the chapter item ID directly.
          if (currentChapterId && currentChapterId !== currentSessionId) {
            const replaced = replacePathSegment(pathname, currentChapterId, targetId);
            if (replaced) {
              st.openingId = "";
              closePanel();
              navigateInApp(bridge, `${replaced}${search}${hash}`);
              return;
            }
          }

          // 2. Query string carries the chapter ID.
          if (currentChapterId && search) {
            const params = new URLSearchParams(search);
            for (const key of ["chapter", "child", "childId", "installment", "item"]) {
              if (params.get(key) === currentChapterId) {
                params.set(key, targetId);
                st.openingId = "";
                closePanel();
                navigateInApp(bridge, `${pathname}?${params.toString()}${hash}`);
                return;
              }
            }
          }

          // 3. Session URL: start a new reading session for the selected chapter.
          const body = { itemId: targetId, resume: false };
          let deviceId = st.deviceId;
          if (!deviceId && currentSessionId) {
            const sessQ = await queryJson(bridge, `/sessions/${encodeURIComponent(currentSessionId)}`);
            if (sessQ.ok) {
              deviceId = s(sessQ.data?.deviceId || sessQ.data?.device?.id);
              if (deviceId) st.deviceId = deviceId;
            }
          }
          if (deviceId) body.deviceId = deviceId;

          const res = await fetch("/api/sessions", {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
              "X-Caye-Request": "1",
              "Idempotency-Key": createIdempotencyKey("bmr-chapter"),
            },
            body: JSON.stringify(body),
          });
          if (!res.ok) {
            fail(await readApiError(res, "Could not open chapter"));
            return;
          }
          const created = await res.json();
          const newSessionId = s(created?.id || created?.sessionId);
          if (!newSessionId) {
            fail("Server returned no session ID");
            return;
          }

          let nextPath = "";
          if (currentSessionId) {
            nextPath = replacePathSegment(pathname, currentSessionId, newSessionId);
          }
          if (!nextPath) {
            const prefix = pathname.toLowerCase().startsWith("/reader") ? "/reader" : "/read";
            nextPath = `${prefix}/${encodeURIComponent(newSessionId)}`;
          }

          st.openingId = "";
          closePanel();
          navigateInApp(bridge, `${nextPath}${search}${hash}`);
        } catch {
          fail("Could not open chapter");
        }
      },
      [bridge, childId, closePanel, sessionId]
    );

    const loadChapters = React.useCallback(
      async (forceRefresh = false) => {
        const mySeq = ++loadSeqRef.current;
        const st = stateRef.current;
        st.sessionId = sessionId;
        st.loading = true;
        st.loadError = "";
        st.actionError = "";
        renderPanelRef.current();

        try {
          // Fast path: serve immediately from fresh cache when series and chapter IDs are already known.
          if (!forceRefresh && itemId && childId) {
            const fastCached = rt.chaptersCache.get(itemId);
            if (
              fastCached &&
              Date.now() - fastCached.fetchedAt < CACHE_TTL_MS &&
              fastCached.chapters.some((c) => c.id === childId)
            ) {
              st.mangaId = itemId;
              st.chapterId = childId;
              st.chapters = fastCached.chapters;
              st.loading = false;
              renderPanelRef.current();
              return;
            }
          }

          const primaryId = childId || itemId;
          const [sessionQ, itemQ] = await Promise.all([
            sessionId
              ? queryJson(bridge, `/sessions/${encodeURIComponent(sessionId)}`)
              : Promise.resolve({ ok: false }),
            primaryId
              ? queryJson(bridge, `/items/${encodeURIComponent(primaryId)}`)
              : Promise.resolve({ ok: false }),
          ]);
          if (loadSeqRef.current !== mySeq) return;

          const sessionData = sessionQ.ok ? sessionQ.data : null;
          const itemData = itemQ.ok ? itemQ.data : null;

          const deviceId = s(sessionData?.deviceId || sessionData?.device?.id);
          if (deviceId) st.deviceId = deviceId;

          let mangaId = itemId || s(sessionData?.itemId);
          let chapterId = childId || s(sessionData?.childId || sessionData?.installmentId);
          let chapterNum = null;

          if (childId && itemData) {
            chapterNum = extractChapterNum(itemData);
            if (itemData.parentId && (!mangaId || mangaId === chapterId)) {
              mangaId = s(itemData.parentId);
            }
          } else if (!childId && itemData && itemData.parentId) {
            chapterId = s(itemData.id || itemId);
            mangaId = s(itemData.parentId);
            chapterNum = extractChapterNum(itemData);
          } else if (sessionData) {
            chapterNum = extractChapterNum(sessionData);
          }

          st.mangaId = mangaId;
          st.chapterId = chapterId;
          st.chapterNum = chapterNum;

          if (!mangaId) {
            st.chapters = [];
            st.loading = false;
            st.loadError = "Could not determine series ID";
            renderPanelRef.current();
            return;
          }

          const cached = !forceRefresh ? rt.chaptersCache.get(mangaId) : null;
          const cacheValid =
            cached &&
            Date.now() - cached.fetchedAt < CACHE_TTL_MS &&
            (!chapterId || cached.chapters.some((c) => c.id === chapterId));

          if (cacheValid) {
            st.chapters = cached.chapters;
            st.loading = false;
            renderPanelRef.current();
            return;
          }

          const childrenRes = await fetchAllChildren(bridge, mangaId);
          if (loadSeqRef.current !== mySeq) return;

          let list = childrenRes.chapters;
          if (list.length === 0) {
            list = await fetchActiveSourceInstallmentsFallback(bridge, mangaId, chapterId, chapterNum);
            if (loadSeqRef.current !== mySeq) return;
          }

          if (!childrenRes.ok && list.length === 0) {
            st.chapters = [];
            st.loading = false;
            st.loadError = "Could not load chapter list";
            renderPanelRef.current();
            return;
          }

          rt.chaptersCache.set(mangaId, { chapters: list, fetchedAt: Date.now() });
          st.chapters = list;
          st.loading = false;
          renderPanelRef.current();
        } catch {
          if (loadSeqRef.current !== mySeq) return;
          st.loading = false;
          st.loadError = "Could not load chapter list";
          renderPanelRef.current();
        }
      },
      [bridge, childId, itemId, rt, sessionId]
    );

    const renderPanel = React.useCallback(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const st = stateRef.current;

      const listEl = panel.querySelector("[data-bmr-chapters-list]");
      const countEl = panel.querySelector("[data-bmr-chapters-count]");
      const searchWrap = panel.querySelector("[data-bmr-chapters-search-wrap]");
      const searchInput = panel.querySelector("[data-bmr-chapters-search]");
      const clearBtn = panel.querySelector("[data-bmr-chapters-search-clear]");
      const sortBtn = panel.querySelector("[data-bmr-chapters-sort]");
      const errorEl = panel.querySelector("[data-bmr-chapters-error]");

      if (countEl) {
        countEl.textContent = st.chapters.length > 0 ? String(st.chapters.length) : "0";
        countEl.hidden = st.loading && st.chapters.length === 0;
      }

      if (sortBtn) {
        const isAsc = st.sortOrder === "asc";
        sortBtn.title = isAsc ? "Sort newest first" : "Sort oldest first";
        sortBtn.setAttribute("aria-label", sortBtn.title);
        sortBtn.replaceChildren(
          createSvgEl(
            isAsc
              ? [
                  { tag: "path", d: "M11 5h10" },
                  { tag: "path", d: "M11 9h7" },
                  { tag: "path", d: "M11 13h4" },
                  { tag: "path", d: "M3 17l3 3 3-3" },
                  { tag: "path", d: "M6 18V4" },
                ]
              : [
                  { tag: "path", d: "M11 5h4" },
                  { tag: "path", d: "M11 9h7" },
                  { tag: "path", d: "M11 13h10" },
                  { tag: "path", d: "M3 7l3-3 3 3" },
                  { tag: "path", d: "M6 4v14" },
                ],
            15,
            2
          )
        );
      }

      if (searchWrap) {
        searchWrap.hidden = st.chapters.length <= 10;
      }
      if (searchInput && searchInput.value !== st.query) {
        searchInput.value = st.query;
      }
      if (clearBtn) {
        clearBtn.hidden = !st.query;
      }

      if (errorEl) {
        errorEl.hidden = !st.actionError;
        errorEl.textContent = st.actionError || "";
      }

      if (!listEl) return;

      if (st.loading && st.chapters.length === 0) {
        const wrap = document.createElement("div");
        wrap.setAttribute("data-bmr-chapters-state", "");
        const spin = document.createElement("div");
        spin.setAttribute("data-bmr-chapters-spinner", "");
        const text = document.createElement("span");
        text.textContent = "Loading chapters…";
        wrap.appendChild(spin);
        wrap.appendChild(text);
        listEl.replaceChildren(wrap);
        return;
      }

      if (st.loadError && st.chapters.length === 0) {
        const wrap = document.createElement("div");
        wrap.setAttribute("data-bmr-chapters-state", "");
        const text = document.createElement("span");
        text.textContent = st.loadError;
        const retry = document.createElement("button");
        retry.type = "button";
        retry.setAttribute("data-bmr-chapters-icon-btn", "");
        retry.style.width = "auto";
        retry.style.padding = "0 12px";
        retry.style.fontSize = "12px";
        retry.textContent = "Retry";
        retry.addEventListener("click", () => {
          void loadChapters(true);
        });
        wrap.appendChild(text);
        wrap.appendChild(retry);
        listEl.replaceChildren(wrap);
        return;
      }

      const sorted = sortChapters(st.chapters, st.sortOrder);
      const q = st.query.trim().toLowerCase();
      const filtered = q ? sorted.filter((c) => c.searchText.includes(q)) : sorted;

      if (filtered.length === 0) {
        const wrap = document.createElement("div");
        wrap.setAttribute("data-bmr-chapters-state", "");
        wrap.textContent = q ? "No matching chapters" : "No chapters found";
        listEl.replaceChildren(wrap);
        return;
      }

      const frag = document.createDocumentFragment();
      let activeRow = null;

      for (const ch of filtered) {
        const isActive = Boolean(
          (st.chapterId && ch.id === st.chapterId) ||
            (!st.chapterId && st.chapterNum !== null && ch.number === st.chapterNum)
        );
        const isOpening = st.openingId === ch.id;

        const row = document.createElement("button");
        row.type = "button";
        row.setAttribute("data-bmr-chapters-row", "");
        row.setAttribute("data-chapter-id", ch.id);
        if (isActive) {
          row.setAttribute("data-active", "true");
          row.setAttribute("aria-current", "true");
          activeRow = row;
        }
        if (ch.isRead) {
          row.setAttribute("data-read", "true");
        }
        if (st.openingId) {
          row.disabled = true;
        }

        const textWrap = document.createElement("span");
        textWrap.setAttribute("data-bmr-chapters-row-text", "");

        const main = document.createElement("span");
        main.setAttribute("data-bmr-chapters-row-main", "");

        const numEl = document.createElement("span");
        numEl.setAttribute("data-bmr-chapters-row-num", "");
        numEl.textContent = ch.primaryLabel;
        main.appendChild(numEl);
        textWrap.appendChild(main);

        if (ch.subtitle) {
          const titleEl = document.createElement("span");
          titleEl.setAttribute("data-bmr-chapters-row-title", "");
          titleEl.textContent = ch.subtitle;
          textWrap.appendChild(titleEl);
        }

        row.appendChild(textWrap);

        const meta = document.createElement("span");
        meta.setAttribute("data-bmr-chapters-row-meta", "");

        if (isOpening) {
          const spin = document.createElement("span");
          spin.setAttribute("data-bmr-chapters-spinner", "");
          meta.appendChild(spin);
        } else if (ch.isRead) {
          meta.title = "Read";
          meta.appendChild(createSvgEl([{ tag: "polyline", points: "20 6 9 17 4 12" }], 13, 2.4));
        } else if (ch.progressText) {
          meta.textContent = ch.progressText;
        }

        if (meta.childNodes.length > 0) {
          row.appendChild(meta);
        }

        row.addEventListener("click", () => {
          void openChapter(ch);
        });
        frag.appendChild(row);
      }

      listEl.replaceChildren(frag);

      if (activeRow && !didScrollActiveRef.current && !q) {
        didScrollActiveRef.current = true;
        window.requestAnimationFrame(() => {
          try {
            activeRow.scrollIntoView({ block: "center" });
          } catch {
            // Ignore scroll failures.
          }
        });
      }
    }, [loadChapters, openChapter]);

    const renderPanelRef = React.useRef(renderPanel);
    renderPanelRef.current = renderPanel;

    // Close panel when switching chapters or leaving the reader.
    React.useEffect(() => {
      stateRef.current.actionError = "";
      stateRef.current.openingId = "";
      setOpen(false);
    }, [sessionId, itemId, childId]);

    // Render on document.body to escape reader-bar backdrop-filter/overflow.
    React.useEffect(() => {
      if (!open) return undefined;

      didScrollActiveRef.current = false;
      stateRef.current.query = "";
      stateRef.current.actionError = "";

      const panel = document.createElement("div");
      panel.setAttribute("data-bmr-chapters-panel", "");
      panel.setAttribute("data-slot", "popover-content");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", "Chapters");

      // Header
      const header = document.createElement("div");
      header.setAttribute("data-bmr-chapters-header", "");

      const titleWrap = document.createElement("div");
      titleWrap.setAttribute("data-bmr-chapters-title-wrap", "");
      const titleEl = document.createElement("span");
      titleEl.setAttribute("data-bmr-chapters-title", "");
      titleEl.textContent = "Chapters";
      const countEl = document.createElement("span");
      countEl.setAttribute("data-bmr-chapters-count", "");
      titleWrap.appendChild(titleEl);
      titleWrap.appendChild(countEl);

      const headerActions = document.createElement("div");
      headerActions.setAttribute("data-bmr-chapters-header-actions", "");

      const sortBtn = document.createElement("button");
      sortBtn.type = "button";
      sortBtn.setAttribute("data-bmr-chapters-icon-btn", "");
      sortBtn.setAttribute("data-bmr-chapters-sort", "");
      sortBtn.addEventListener("click", () => {
        const next = stateRef.current.sortOrder === "asc" ? "desc" : "asc";
        stateRef.current.sortOrder = next;
        saveSortPref(bridge?.storage, next);
        didScrollActiveRef.current = false;
        renderPanelRef.current();
      });

      const refreshBtn = document.createElement("button");
      refreshBtn.type = "button";
      refreshBtn.setAttribute("data-bmr-chapters-icon-btn", "");
      refreshBtn.title = "Refresh chapters";
      refreshBtn.setAttribute("aria-label", "Refresh chapters");
      refreshBtn.appendChild(
        createSvgEl(
          [
            { tag: "path", d: "M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" },
            { tag: "path", d: "M3 3v5h5" },
            { tag: "path", d: "M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" },
            { tag: "path", d: "M16 16h5v5" },
          ],
          14,
          2
        )
      );
      refreshBtn.addEventListener("click", () => {
        didScrollActiveRef.current = false;
        void loadChapters(true);
      });

      headerActions.appendChild(sortBtn);
      headerActions.appendChild(refreshBtn);
      header.appendChild(titleWrap);
      header.appendChild(headerActions);

      // Search input
      const searchWrap = document.createElement("div");
      searchWrap.setAttribute("data-bmr-chapters-search-wrap", "");
      searchWrap.hidden = true;

      const searchIcon = createSvgEl(
        [
          { tag: "circle", cx: 11, cy: 11, r: 8 },
          { tag: "line", x1: 21, y1: 21, x2: 16.65, y2: 16.65 },
        ],
        14,
        2
      );
      searchIcon.setAttribute("data-bmr-chapters-search-icon", "");

      const searchInput = document.createElement("input");
      searchInput.type = "text";
      searchInput.placeholder = "Filter chapters…";
      searchInput.setAttribute("data-bmr-chapters-search", "");
      searchInput.setAttribute("aria-label", "Filter chapters");
      let searchDebounceTimer = 0;
      const clearSearchDebounce = () => {
        if (searchDebounceTimer) {
          window.clearTimeout(searchDebounceTimer);
          searchDebounceTimer = 0;
        }
      };
      searchInput.addEventListener("input", () => {
        stateRef.current.query = searchInput.value;
        if (stateRef.current.chapters.length > SEARCH_DEBOUNCE_THRESHOLD) {
          clearSearchDebounce();
          searchDebounceTimer = window.setTimeout(() => {
            searchDebounceTimer = 0;
            renderPanelRef.current();
          }, SEARCH_DEBOUNCE_MS);
        } else {
          renderPanelRef.current();
        }
      });
      searchInput.addEventListener("keydown", (event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          clearSearchDebounce();
          if (searchInput.value) {
            stateRef.current.query = "";
            searchInput.value = "";
            renderPanelRef.current();
          } else {
            closePanel();
          }
          return;
        }
        if (event.key === "Enter") {
          clearSearchDebounce();
          const st = stateRef.current;
          const q = st.query.trim().toLowerCase();
          if (!q) return;
          const matches = sortChapters(st.chapters, st.sortOrder).filter((c) =>
            c.searchText.includes(q)
          );
          if (matches.length === 1) {
            void openChapter(matches[0]);
          }
        }
      });

      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.setAttribute("data-bmr-chapters-search-clear", "");
      clearBtn.setAttribute("aria-label", "Clear filter");
      clearBtn.hidden = true;
      clearBtn.appendChild(
        createSvgEl(
          [
            { tag: "line", x1: 18, y1: 6, x2: 6, y2: 18 },
            { tag: "line", x1: 6, y1: 6, x2: 18, y2: 18 },
          ],
          12,
          2.2
        )
      );
      clearBtn.addEventListener("click", () => {
        clearSearchDebounce();
        stateRef.current.query = "";
        searchInput.value = "";
        renderPanelRef.current();
        searchInput.focus();
      });

      searchWrap.appendChild(searchIcon);
      searchWrap.appendChild(searchInput);
      searchWrap.appendChild(clearBtn);

      // List body & inline error bar
      const listEl = document.createElement("div");
      listEl.setAttribute("data-bmr-chapters-list", "");
      listEl.setAttribute("role", "list");

      const errorEl = document.createElement("div");
      errorEl.setAttribute("data-bmr-chapters-error", "");
      errorEl.setAttribute("role", "alert");
      errorEl.hidden = true;

      panel.appendChild(header);
      panel.appendChild(searchWrap);
      panel.appendChild(listEl);
      panel.appendChild(errorEl);

      // Prevent reader shortcuts from firing while interacting inside the panel.
      panel.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          closePanel();
        }
      });

      document.body.appendChild(panel);
      panelRef.current = panel;
      positionPanel();
      renderPanelRef.current();
      void loadChapters(false);

      const onPointerDown = (event) => {
        const target = event.target;
        if (!(target instanceof Node)) return;
        if (panel.contains(target)) return;
        if (btnRef.current && btnRef.current.contains(target)) return;
        closePanel();
      };
      const onKeyDown = (event) => {
        if (event.key === "Escape") {
          if (event.target === searchInput && searchInput.value) {
            return;
          }
          closePanel();
          if (btnRef.current) btnRef.current.focus();
        }
      };
      let posRaf = 0;
      const onViewportChange = (event) => {
        if (event?.type === "scroll" && event.target instanceof Node && panel.contains(event.target)) {
          return;
        }
        if (posRaf) return;
        posRaf = window.requestAnimationFrame(() => {
          posRaf = 0;
          positionPanel();
        });
      };

      document.addEventListener("pointerdown", onPointerDown, true);
      document.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("resize", onViewportChange);
      window.addEventListener("scroll", onViewportChange, true);

      return () => {
        clearSearchDebounce();
        if (posRaf) {
          window.cancelAnimationFrame(posRaf);
          posRaf = 0;
        }
        document.removeEventListener("pointerdown", onPointerDown, true);
        document.removeEventListener("keydown", onKeyDown, true);
        window.removeEventListener("resize", onViewportChange);
        window.removeEventListener("scroll", onViewportChange, true);
        panel.remove();
        panelRef.current = null;
      };
    }, [open, closePanel, loadChapters, openChapter, positionPanel]);

    if (!hasReaderTarget) return null;

    return h(
      ui.Button,
      {
        ref: btnRef,
        type: "button",
        size: "icon",
        variant: "ghost",
        title: "Chapters",
        "aria-label": "Chapters",
        "aria-expanded": open,
        "aria-haspopup": "dialog",
        "data-bmr-chapters-btn": "",
        "data-open": open ? "true" : "false",
        onClick: (event) => {
          event.stopPropagation();
          if (event.currentTarget instanceof HTMLElement) {
            btnRef.current = event.currentTarget;
          }
          setOpen((prev) => !prev);
        },
      },
      ListIcon(h)
    );
  };
}
