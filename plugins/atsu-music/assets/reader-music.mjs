/**
 * Atsu Music — Manga reader surface (`reader_controls`)
 *
 * Shows a toggle button on Atsumaru chapters with BGM cues and fades audio
 * in/out across each cue's page range in paged and scroll layouts.
 */

const ACTION_ID = "local.atsu-music:chapter-bgm";
const ATSU_SOURCE_KEY = "backreef.atsumaru:source";
const RUNTIME_SYM = Symbol.for("local.atsu-music:runtime:v1");
const ENABLED_STORAGE_KEY = "local.atsu-music:enabled:v1";
const ID_CACHE_STORAGE_KEY = "local.atsu-music:idCache:v1";
const BGM_CACHE_STORAGE_KEY = "local.atsu-music:bgmCache:v1";

const MAX_CONCURRENT = 4;
const PROVIDER_BREAKER_MS = 20 * 1000;
const TS_BREAKER_MS = 45 * 1000;
const INST_TTL_MS = 5 * 60 * 1000;
const BGM_TTL_MS = 60 * 60 * 1000;
const BGM_PERSIST_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_PERSIST_ENTRIES = 200;
const MAX_BLOB_CACHE = 5;
const PRELOAD_LOOKAHEAD_PAGES = 5;

const FADE_IN_MS = 600;
const FADE_OUT_LEAVE_MS = 450;
const FADE_OUT_TOGGLE_MS = 150;

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

function s(v) {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && isFinite(v)) return String(v);
  return "";
}

function arr(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  for (const k of ["entries", "items", "sources", "links", "installments", "children", "data"]) {
    if (Array.isArray(data[k])) return data[k];
  }
  return [];
}

function decodeValue(value) {
  if (!value || typeof value !== "object" || !value.kind) return value;
  switch (value.kind) {
    case "empty":
      return undefined;
    case "text":
      return value.text;
    case "number":
      return value.number;
    case "boolean":
      return value.boolean;
    case "list":
      return Array.isArray(value.list) ? value.list.map(decodeValue) : [];
    case "object": {
      const out = {};
      const src = value.object && typeof value.object === "object" ? value.object : {};
      for (const k of Object.keys(src)) out[k] = decodeValue(src[k]);
      return out;
    }
    default:
      return value;
  }
}

function decodeInstKey(keyStr) {
  const raw = s(keyStr);
  if (!raw) return null;
  try {
    const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "===".slice((b64.length + 3) % 4);
    const parsed = JSON.parse(atob(padded));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch (_e) {
    return null;
  }
}

function splitPipe(raw) {
  const str = s(raw);
  const idx = str.indexOf("|");
  return idx === -1 ? [str, ""] : [str.slice(0, idx).trim(), str.slice(idx + 1).trim()];
}

function isAtsuKey(val) {
  const low = s(val).toLowerCase();
  return low === ATSU_SOURCE_KEY || low.includes("atsumaru") || low.includes("atsu.moe");
}

function isNonWebKey(val) {
  const low = s(val).toLowerCase();
  if (!low) return true;
  if (low === "local" || low === "files" || low === "library" || low === "none" || low === "offline") return true;
  return (
    low.startsWith("local:") ||
    low.startsWith("file:") ||
    low.startsWith("magnet:") ||
    low.includes("torrent") ||
    low.includes("local-file") ||
    low.includes("localfile")
  );
}

function parseAtsuPageLocator(pageId) {
  const raw = s(pageId);
  if (!raw) return { kind: "unknown", directChapterId: "", baseName: "", sig: "" };

  let baseName = "";
  const clean = raw.split("?")[0].split("#")[0];
  const slashIdx = clean.lastIndexOf("/");
  if (slashIdx !== -1 && slashIdx < clean.length - 1) {
    baseName = clean.slice(slashIdx + 1).toLowerCase();
  }

  if (!/^https?:\/\//i.test(raw)) {
    return { kind: "non-web", directChapterId: "", baseName, sig: "non-web" };
  }

  let u;
  try {
    u = new URL(raw);
  } catch (_e) {
    return { kind: "non-web", directChapterId: "", baseName, sig: "non-web" };
  }

  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
    if (/\/(?:files?|artifacts?|local)\//i.test(u.pathname)) {
      return { kind: "non-web", directChapterId: "", baseName, sig: "non-web" };
    }
    return {
      kind: "unknown",
      directChapterId: "",
      baseName,
      sig: `local-proxy:${u.pathname.replace(/\/[^/]+$/, "")}`,
    };
  }

  if (host.endsWith("atsu.moe") || host.includes("atsumaru")) {
    const m = u.pathname.match(/\/pages\/([^/]+)\//);
    const chId = m && m[1] ? m[1] : "";
    return {
      kind: "atsu",
      directChapterId: chId,
      baseName,
      sig: chId ? `atsu:${chId}` : `atsu:${host}${u.pathname.replace(/\/[^/]+$/, "")}`,
    };
  }

  return { kind: "other-web", directChapterId: "", baseName, sig: `other:${host}${u.pathname.replace(/\/[^/]+$/, "")}` };
}

function getInstNativeId(inst) {
  const dk = decodeInstKey(inst && inst.key);
  return s((dk && dk.nativeId) || (inst && inst.nativeId) || "");
}

function extractAtsuIds(inst, fallbackMangaId) {
  const nid = getInstNativeId(inst);
  const [p0, p1] = splitPipe(nid);
  if (p0 && p1) return { mangaId: p0, chapterId: p1 };
  const mangaId = s((inst && inst.recordId) || fallbackMangaId);
  const chapterId = p1 || p0;
  return { mangaId, chapterId };
}

function extractChapterNum(obj) {
  if (!obj) return "";
  if (obj.number !== undefined && obj.number !== null && obj.number !== "") return s(obj.number);
  if (obj.fields && obj.fields["caye:number"] && obj.fields["caye:number"].number !== undefined) {
    return s(obj.fields["caye:number"].number);
  }
  const m = s(obj.name || obj.title).match(/(?:ch(?:apter)?\.?\s*)(\d+(?:\.\d+)?)/i);
  return m && m[1] ? m[1] : "";
}

function matchInstallment(installments, { chapterId, chapterNum, entry, directChapterId }) {
  if (!Array.isArray(installments) || !installments.length) return null;

  if (directChapterId) {
    const direct = installments.find((x) => {
      if (!x) return false;
      const [, chPart] = splitPipe(getInstNativeId(x));
      return chPart === directChapterId || getInstNativeId(x) === directChapterId;
    });
    if (direct) return direct;
  }

  let candidates = chapterId ? installments.filter((x) => x && s(x.itemId) === chapterId) : [];
  if (!candidates.length && chapterNum !== "") {
    const target = parseFloat(chapterNum);
    candidates = installments.filter((x) => {
      if (!x) return false;
      const n = x.number !== undefined ? x.number : x.chapter;
      if (n === undefined || n === null || n === "") return false;
      return s(n) === chapterNum || (isFinite(target) && parseFloat(s(n)) === target);
    });
  }
  if (!candidates.length) return null;
  if (candidates.length === 1) return candidates[0];

  const entryScan = entry && entry.selected && entry.selected.groups ? s(entry.selected.groups.scanlator) : "";
  if (entryScan) {
    const lowScan = entryScan.toLowerCase();
    const byEntry = candidates.filter((x) => s(x.scanlator).toLowerCase() === lowScan);
    if (byEntry.length) return byEntry[0];
  }
  return candidates[0];
}

function getCurrentSourceEntry(titleSourcesData) {
  if (!titleSourcesData || typeof titleSourcesData !== "object") return { currentKey: "", entry: null };
  const currentKey = s(titleSourcesData.current);
  const entries = Array.isArray(titleSourcesData.entries) ? titleSourcesData.entries : [];
  const entry = currentKey
    ? entries.find((e) => e && (s(e.source) === currentKey || s(e.providerId) === currentKey)) || null
    : null;
  return { currentKey, entry };
}

function loadEnabledPref() {
  try {
    if (typeof localStorage === "undefined") return true;
    const raw = localStorage.getItem(ENABLED_STORAGE_KEY);
    if (raw === "false" || raw === "0") return false;
    return true;
  } catch (_e) {
    return true;
  }
}

function saveEnabledPref(flag) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(ENABLED_STORAGE_KEY, flag ? "true" : "false");
  } catch (_e) {}
}

function base64ToBlobUrl(b64, mime) {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime || "audio/mp4" });
  return URL.createObjectURL(blob);
}

// ---------------------------------------------------------------------------
// Shared runtime (concurrency queue, caches, circuit breakers)
// ---------------------------------------------------------------------------

function loadPersistedMap(storageKey) {
  const map = new Map();
  try {
    if (typeof localStorage === "undefined") return map;
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      for (const k of Object.keys(parsed)) {
        if (parsed[k] && typeof parsed[k] === "object") map.set(k, parsed[k]);
      }
    }
  } catch (_e) {}
  return map;
}

function savePersistedMap(storageKey, map) {
  try {
    if (typeof localStorage === "undefined") return;
    const entries = Array.from(map.entries())
      .sort((a, b) => (Number(b[1] && b[1].ts) || 0) - (Number(a[1] && a[1].ts) || 0))
      .slice(0, MAX_PERSIST_ENTRIES);
    const obj = {};
    for (const [k, v] of entries) obj[k] = v;
    localStorage.setItem(storageKey, JSON.stringify(obj));
  } catch (_e) {}
}

function extractIdsFromLinks(links) {
  let mangaId = "";
  let chapterId = "";
  for (const link of arr(links)) {
    const ref = link && link.ref;
    if (!ref || !isAtsuKey(ref.providerId)) continue;
    const [p0, p1] = splitPipe(ref.nativeId);
    if (p0 && p1) return { mangaId: p0, chapterId: p1 };
    if (p0) {
      const t = s(ref.type).toLowerCase();
      if (t.includes("chapter") || t.includes("installment")) {
        if (!chapterId) chapterId = p0;
      } else {
        if (!mangaId) mangaId = p0;
      }
    }
  }
  return { mangaId, chapterId };
}

function getRuntime() {
  let rt = globalThis[RUNTIME_SYM];
  if (rt) return rt;

  const idCache = loadPersistedMap(ID_CACHE_STORAGE_KEY);
  const bgmPersistCache = loadPersistedMap(BGM_CACHE_STORAGE_KEY);

  let active = 0;
  const queue = [];
  const inFlight = new Map();
  const brokenUntil = new Map();

  const drain = () => {
    while (active < MAX_CONCURRENT && queue.length) {
      const job = queue.shift();
      active++;
      job().finally(() => {
        active--;
        drain();
      });
    }
  };

  rt = {
    installmentsCache: new Map(),
    bgmCache: new Map(),
    bgmInFlight: new Map(),
    blobCache: new Map(),
    blobInFlight: new Map(),
    idCache,
    bgmPersistCache,
    brokenUntil,

    saveIds(keys, mangaId, chapterId) {
      if (!mangaId || !chapterId) return;
      const entry = { mangaId, chapterId, ts: Date.now() };
      for (const k of keys) {
        if (k) idCache.set(k, entry);
      }
      savePersistedMap(ID_CACHE_STORAGE_KEY, idCache);
    },

    getCachedIds(keys) {
      for (const k of keys) {
        if (!k) continue;
        const hit = idCache.get(k);
        if (hit && hit.mangaId && hit.chapterId) return hit;
      }
      return null;
    },

    getPersistedBgm(mangaId, chapterId) {
      const key = `${mangaId}|${chapterId}`;
      const mem = rt.bgmCache.get(key);
      if (mem && Date.now() - mem.fetchedAt < BGM_TTL_MS) return { data: mem.data, needsPageMap: false };
      const disk = bgmPersistCache.get(key);
      if (disk && Date.now() - (Number(disk.ts) || 0) < BGM_PERSIST_TTL_MS) {
        return {
          data: {
            hasBgm: Boolean(disk.hasBgm),
            cues: Array.isArray(disk.cues) ? disk.cues : [],
            pageMap: {},
          },
          needsPageMap: Boolean(disk.hasBgm),
        };
      }
      return null;
    },

    isBroken(key) {
      return (brokenUntil.get(key) || 0) > Date.now();
    },

    queryDedup(bridge, cacheKey, path, { breakerKey, breakerMs = PROVIDER_BREAKER_MS, timeoutMs = 4000 } = {}) {
      if (breakerKey && (brokenUntil.get(breakerKey) || 0) > Date.now()) {
        return Promise.resolve({ ok: false, err: `circuit-open:${breakerKey}` });
      }
      if (inFlight.has(cacheKey)) return inFlight.get(cacheKey);

      const promise = new Promise((resolve) => {
        queue.push(async () => {
          let settled = false;
          const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            if (breakerKey) brokenUntil.set(breakerKey, Date.now() + breakerMs);
            resolve({ ok: false, err: "timeout" });
          }, timeoutMs);

          try {
            const data = await bridge.query(path);
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              if (breakerKey) brokenUntil.delete(breakerKey);
              resolve({ ok: true, data });
            }
          } catch (err) {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve({ ok: false, err: err && err.message ? String(err.message) : String(err) });
            }
          }
        });
        drain();
      }).finally(() => {
        inFlight.delete(cacheKey);
      });

      inFlight.set(cacheKey, promise);
      return promise;
    },

    async getInstallmentsCached(bridge, itemId, sourceKey) {
      const key = `${itemId}:${sourceKey}`;
      const cached = rt.installmentsCache.get(key);
      if (cached && Date.now() - cached.fetchedAt < INST_TTL_MS) {
        return { ok: true, list: cached.list, recordId: cached.recordId };
      }
      const q = await rt.queryDedup(
        bridge,
        `inst:${key}`,
        `/items/${encodeURIComponent(itemId)}/playback-sources/${encodeURIComponent(sourceKey)}/installments`,
        { breakerKey: sourceKey, timeoutMs: 10000 }
      );
      if (!q.ok) return { ok: false, list: [], recordId: "" };
      const list = arr(q.data);
      const recItem = list.find((x) => x && s(x.recordId));
      const recordId = recItem ? s(recItem.recordId) : "";
      rt.installmentsCache.set(key, { list, recordId, fetchedAt: Date.now() });
      return { ok: true, list, recordId };
    },

    fetchChapterBgm(bridge, mangaId, chapterId) {
      const key = `${mangaId}|${chapterId}`;
      const cached = rt.bgmCache.get(key);
      if (cached && Date.now() - cached.fetchedAt < BGM_TTL_MS) {
        return Promise.resolve(cached.data);
      }
      if (rt.bgmInFlight.has(key)) return rt.bgmInFlight.get(key);

      const promise = Promise.resolve(
        bridge.action(ACTION_ID, {
          kind: "object",
          object: {
            mangaId: { kind: "text", text: mangaId },
            chapterId: { kind: "text", text: chapterId },
          },
        })
      )
        .then((res) => {
          const raw = res && res.value !== undefined ? decodeValue(res.value) : decodeValue(res);
          const cues = raw && Array.isArray(raw.cues) ? raw.cues.filter((c) => c && s(c.path)) : [];
          const pageMap = raw && raw.pageMap && typeof raw.pageMap === "object" ? raw.pageMap : {};
          const data = { hasBgm: cues.length > 0, cues, pageMap };
          rt.bgmCache.set(key, { data, fetchedAt: Date.now() });
          rt.bgmPersistCache.set(key, { hasBgm: cues.length > 0, cues, ts: Date.now() });
          savePersistedMap(BGM_CACHE_STORAGE_KEY, rt.bgmPersistCache);
          return data;
        })
        .catch(() => null)
        .finally(() => {
          rt.bgmInFlight.delete(key);
        });

      rt.bgmInFlight.set(key, promise);
      return promise;
    },

    fetchAudioBlobUrl(bridge, cuePath) {
      const path = s(cuePath);
      if (!path) return Promise.reject(new Error("Missing BGM path"));

      const cached = rt.blobCache.get(path);
      if (cached && cached.blobUrl) {
        cached.at = Date.now();
        return Promise.resolve(cached.blobUrl);
      }
      if (rt.blobInFlight.has(path)) return rt.blobInFlight.get(path);

      const promise = Promise.resolve(
        bridge.action(ACTION_ID, {
          kind: "object",
          object: {
            mode: { kind: "text", text: "audio" },
            path: { kind: "text", text: path },
          },
        })
      )
        .then((res) => {
          const raw = res && res.value !== undefined ? decodeValue(res.value) : decodeValue(res);
          const b64 = raw && typeof raw.base64 === "string" ? raw.base64 : "";
          const mime = raw && typeof raw.mime === "string" && raw.mime ? raw.mime : "audio/mp4";
          if (!b64) {
            throw new Error("Empty audio payload returned by action");
          }
          const blobUrl = base64ToBlobUrl(b64, mime);
          if (rt.blobCache.size >= MAX_BLOB_CACHE) {
            let oldestKey = "";
            let oldestAt = Infinity;
            for (const [k, v] of rt.blobCache.entries()) {
              if (v.at < oldestAt) {
                oldestAt = v.at;
                oldestKey = k;
              }
            }
            if (oldestKey) {
              const evicted = rt.blobCache.get(oldestKey);
              rt.blobCache.delete(oldestKey);
              if (evicted && evicted.blobUrl) {
                try {
                  URL.revokeObjectURL(evicted.blobUrl);
                } catch (_e) {}
              }
            }
          }
          rt.blobCache.set(path, { blobUrl, at: Date.now() });
          return blobUrl;
        })
        .finally(() => {
          rt.blobInFlight.delete(path);
        });

      rt.blobInFlight.set(path, promise);
      return promise;
    },
  };

  globalThis[RUNTIME_SYM] = rt;
  return rt;
}

// ---------------------------------------------------------------------------
// Page detection (paged + scroll/webtoon modes)
// ---------------------------------------------------------------------------

function resolveScrollPageIndex(ctx) {
  const rects = ctx && ctx.pageRects;
  if (!Array.isArray(rects) || !rects.length) return -1;

  const vp = ctx.viewportRect;
  const vpTop = vp && typeof vp.y === "number" ? vp.y : 0;
  const vpHeight = vp && typeof vp.height === "number" && vp.height > 0 ? vp.height : (typeof window !== "undefined" ? window.innerHeight : 0);
  if (vpHeight <= 0) {
    const first = rects[0];
    return first && typeof first.pageIndex === "number" ? Math.floor(first.pageIndex) : -1;
  }

  const vpBottom = vpTop + vpHeight;
  const anchorY = vpTop + vpHeight * 0.45;

  let bestOverlap = -1;
  let bestOverlapPage = -1;
  for (const r of rects) {
    if (!r || typeof r.pageIndex !== "number" || typeof r.y !== "number" || typeof r.height !== "number") continue;
    const top = r.y;
    const bottom = r.y + r.height;
    if (anchorY >= top && anchorY <= bottom) {
      return Math.floor(r.pageIndex);
    }
    const overlap = Math.min(bottom, vpBottom) - Math.max(top, vpTop);
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestOverlapPage = Math.floor(r.pageIndex);
    }
  }
  return bestOverlapPage;
}

function resolveCurrentPageIndex(ctx, pageMap, baseName) {
  if (!ctx) return -1;

  if (ctx.mode === "scroll") {
    const scrollIdx = resolveScrollPageIndex(ctx);
    if (scrollIdx >= 0) return scrollIdx;
  }

  if (baseName && pageMap && typeof pageMap[baseName] === "number" && isFinite(pageMap[baseName])) {
    return Math.floor(pageMap[baseName]);
  }

  if (typeof ctx.pageIndex === "number" && isFinite(ctx.pageIndex) && ctx.pageIndex >= 0) {
    return Math.floor(ctx.pageIndex);
  }

  return resolveScrollPageIndex(ctx);
}

function findActiveCue(cues, pageNum) {
  if (!Array.isArray(cues) || !cues.length || pageNum < 0) return null;
  for (const cue of cues) {
    if (cue && pageNum >= cue.startPage && pageNum <= cue.stopPage) {
      return cue;
    }
  }
  return null;
}

function findPreloadCue(cues, pageNum) {
  if (!Array.isArray(cues) || !cues.length) return null;
  if (pageNum < 0) return cues[0];
  for (const cue of cues) {
    if (cue && pageNum >= cue.startPage - PRELOAD_LOOKAHEAD_PAGES && pageNum <= cue.stopPage) {
      return cue;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

function MusicIcon(h, slashed) {
  const children = [
    h("path", { d: "M9 18V5l12-2v13" }),
    h("circle", { cx: 6, cy: 18, r: 3 }),
    h("circle", { cx: 18, cy: 16, r: 3 }),
  ];
  if (slashed) {
    children.push(h("path", { d: "M3 3l18 18" }));
  }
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
    children
  );
}

// ---------------------------------------------------------------------------
// Surface component
// ---------------------------------------------------------------------------

const EMPTY_CHAPTER = { key: "", hasBgm: false, cues: [], pageMap: {} };

export default function surface({ React, ui, bridge }) {
  const h = React.createElement;
  const rt = getRuntime();

  return function ReaderMusicControl({ context: initialContext }) {
    const [ctx, setCtx] = React.useState(initialContext || null);
    const [chapter, setChapter] = React.useState(EMPTY_CHAPTER);
    const [enabled, setEnabled] = React.useState(loadEnabledPref);
    const [blocked, setBlocked] = React.useState(false);
    const [isPlaying, setIsPlaying] = React.useState(false);
    const [audioError, setAudioError] = React.useState("");

    const resolveSeqRef = React.useRef(0);
    const resolvedTargetRef = React.useRef("");
    const playSeqRef = React.useRef(0);
    const audioRef = React.useRef(null);
    const loadedPathRef = React.useRef("");
    const fadeTimerRef = React.useRef(null);

    const stopFade = React.useCallback(() => {
      if (fadeTimerRef.current !== null) {
        clearInterval(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    }, []);

    const ensureAudio = React.useCallback(() => {
      if (!audioRef.current) {
        const el = new Audio();
        el.loop = true;
        el.preload = "auto";
        el.volume = 0;
        el.addEventListener("playing", () => {
          setIsPlaying(true);
          setBlocked(false);
          setAudioError("");
        });
        el.addEventListener("pause", () => {
          setIsPlaying(false);
        });
        el.addEventListener("error", () => {
          setIsPlaying(false);
          const err = el.error;
          const codes = {
            1: "MEDIA_ERR_ABORTED",
            2: "MEDIA_ERR_NETWORK",
            3: "MEDIA_ERR_DECODE",
            4: "MEDIA_ERR_SRC_NOT_SUPPORTED",
          };
          const codeLabel = err && codes[err.code] ? codes[err.code] : `code ${err ? err.code : "unknown"}`;
          const msg = `Audio error (${codeLabel})`;
          setAudioError(msg);
          console.error("[Atsu Music]", msg);
        });
        audioRef.current = el;
      }
      return audioRef.current;
    }, []);

    const fadeVolumeTo = React.useCallback(
      (targetVol, durationMs, onDone) => {
        stopFade();
        const el = audioRef.current;
        if (!el) {
          if (onDone) onDone();
          return;
        }
        const startVol = el.volume;
        const clampedTarget = Math.max(0, Math.min(1, targetVol));
        if (durationMs <= 0 || Math.abs(clampedTarget - startVol) < 0.01) {
          el.volume = clampedTarget;
          if (onDone) onDone();
          return;
        }
        const startAt = Date.now();
        fadeTimerRef.current = setInterval(() => {
          const t = Math.min(1, (Date.now() - startAt) / durationMs);
          el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
          if (t >= 1) {
            stopFade();
            if (onDone) onDone();
          }
        }, 30);
      },
      [stopFade]
    );

    // Keep live context updated via bridge subscription.
    React.useEffect(() => {
      setCtx(initialContext || null);
    }, [initialContext]);

    React.useEffect(() => {
      if (typeof bridge.subscribe !== "function") return undefined;
      return bridge.subscribe((event) => {
        if (event && event.name === "context" && event.payload) setCtx(event.payload);
      });
    }, []);

    React.useEffect(() => {
      return () => {
        stopFade();
        const el = audioRef.current;
        if (el) {
          try {
            el.pause();
            el.removeAttribute("src");
            el.load();
          } catch (_e) {}
          audioRef.current = null;
        }
        loadedPathRef.current = "";
      };
    }, [stopFade]);

    const sessionId = s(ctx && ctx.sessionId);
    const itemId = s(ctx && ctx.itemId);
    const childId = s(ctx && ctx.childId);
    const pageIdHint = s(ctx && ctx.locator && ctx.locator.pageId);
    const parsedLocator = parseAtsuPageLocator(pageIdHint);
    const directChapterId = parsedLocator.directChapterId;
    const targetKey = `${sessionId}|${itemId}|${childId}`;

    // Immediately hide button when switching to a different chapter.
    React.useEffect(() => {
      resolvedTargetRef.current = "";
      setChapter(EMPTY_CHAPTER);
      setBlocked(false);
      setIsPlaying(false);
      setAudioError("");
    }, [targetKey]);

    // Resolve Atsumaru chapter IDs and fetch `readChapter.bgm` once per chapter.
    React.useEffect(() => {
      if (!sessionId && !itemId && !childId) {
        setChapter(EMPTY_CHAPTER);
        return undefined;
      }

      if (resolvedTargetRef.current === targetKey) {
        return undefined;
      }

      if (parsedLocator.kind === "non-web" || parsedLocator.kind === "other-web") {
        resolvedTargetRef.current = targetKey;
        setChapter(EMPTY_CHAPTER);
        return undefined;
      }

      const mySeq = ++resolveSeqRef.current;
      const idCacheKeys = [
        directChapterId ? `atsuCh:${directChapterId}` : "",
        childId ? `child:${childId}` : "",
        itemId && childId ? `itemCh:${itemId}:${childId}` : "",
      ];

      const loadBgmForIds = async (mangaId, chapterId, extraKeys) => {
        if (!mangaId || !chapterId) {
          if (resolveSeqRef.current === mySeq) setChapter(EMPTY_CHAPTER);
          return;
        }
        rt.saveIds(idCacheKeys.concat(extraKeys || []), mangaId, chapterId);
        const key = `${mangaId}|${chapterId}`;
        resolvedTargetRef.current = targetKey;

        const hit = rt.getPersistedBgm(mangaId, chapterId);
        if (hit) {
          if (resolveSeqRef.current === mySeq) {
            setChapter({
              key,
              hasBgm: hit.data.hasBgm,
              cues: hit.data.cues,
              pageMap: hit.data.pageMap || {},
            });
          }
          if (!hit.needsPageMap) return;
        }

        const data = await rt.fetchChapterBgm(bridge, mangaId, chapterId);
        if (resolveSeqRef.current !== mySeq) return;
        if (data && data.hasBgm) {
          setChapter({ key, hasBgm: true, cues: data.cues, pageMap: data.pageMap || {} });
        } else if (!hit) {
          setChapter({ key, hasBgm: false, cues: [], pageMap: {} });
        }
      };

      const cachedIds = rt.getCachedIds(idCacheKeys);
      if (cachedIds) {
        void loadBgmForIds(cachedIds.mangaId, cachedIds.chapterId);
        return () => {
          resolveSeqRef.current++;
        };
      }

      if (itemId && directChapterId && parsedLocator.kind === "atsu") {
        const cachedInst = rt.installmentsCache.get(`${itemId}:${ATSU_SOURCE_KEY}`);
        if (cachedInst && Date.now() - cachedInst.fetchedAt < INST_TTL_MS) {
          const verified = matchInstallment(cachedInst.list, {
            chapterId: childId,
            chapterNum: "",
            entry: null,
            directChapterId,
          });
          if (verified) {
            const ids = extractAtsuIds(verified, cachedInst.recordId);
            if (ids.mangaId && ids.chapterId) {
              void loadBgmForIds(ids.mangaId, ids.chapterId);
              return () => {
                resolveSeqRef.current++;
              };
            }
          }
        }
      }

      // Query local metadata endpoints in parallel before falling back to remote /installments.
      (async () => {
        const primaryItemId = childId || itemId;
        const [sessionQ, initialItemQ, childLinksQ, itemLinksQ] = await Promise.all([
          sessionId
            ? rt.queryDedup(bridge, `session:${sessionId}`, `/sessions/${encodeURIComponent(sessionId)}`, { timeoutMs: 4000 })
            : Promise.resolve({ ok: false }),
          primaryItemId
            ? rt.queryDedup(bridge, `item:${primaryItemId}`, `/items/${encodeURIComponent(primaryItemId)}`, { timeoutMs: 4000 })
            : Promise.resolve({ ok: false }),
          childId
            ? rt.queryDedup(bridge, `links:${childId}`, `/items/${encodeURIComponent(childId)}/links`, { timeoutMs: 3000 })
            : Promise.resolve({ ok: false }),
          itemId && itemId !== childId
            ? rt.queryDedup(bridge, `links:${itemId}`, `/items/${encodeURIComponent(itemId)}/links`, { timeoutMs: 3000 })
            : Promise.resolve({ ok: false }),
        ]);
        if (resolveSeqRef.current !== mySeq) return;

        const session = sessionQ.ok ? sessionQ.data : null;
        let itemMangaId = itemId || s(session && session.itemId);
        let itemChapterId = childId || s(session && (session.childId || session.installmentId));
        let chItem = null;

        if (childId && initialItemQ.ok && initialItemQ.data) {
          chItem = initialItemQ.data;
          if (chItem.parentId && (!itemMangaId || itemMangaId === itemChapterId)) {
            itemMangaId = s(chItem.parentId);
          }
        } else if (!childId && initialItemQ.ok && initialItemQ.data && initialItemQ.data.parentId) {
          chItem = initialItemQ.data;
          itemChapterId = itemId;
          itemMangaId = s(chItem.parentId);
        }

        const childLinkIds = childLinksQ.ok ? extractIdsFromLinks(childLinksQ.data) : { mangaId: "", chapterId: "" };
        const itemLinkIds = itemLinksQ.ok ? extractIdsFromLinks(itemLinksQ.data) : { mangaId: "", chapterId: "" };
        const fastMangaId = childLinkIds.mangaId || itemLinkIds.mangaId;
        const fastChapterId = directChapterId || childLinkIds.chapterId || itemLinkIds.chapterId;

        if (fastMangaId && fastChapterId) {
          await loadBgmForIds(fastMangaId, fastChapterId, [
            itemChapterId ? `child:${itemChapterId}` : "",
            itemMangaId && itemChapterId ? `itemCh:${itemMangaId}:${itemChapterId}` : "",
          ]);
          return;
        }

        let extraMangaId = fastMangaId;
        if (!extraMangaId && itemMangaId && itemMangaId !== itemId) {
          const parentLinksQ = await rt.queryDedup(bridge, `links:${itemMangaId}`, `/items/${encodeURIComponent(itemMangaId)}/links`, { timeoutMs: 3000 });
          if (resolveSeqRef.current !== mySeq) return;
          const pIds = parentLinksQ.ok ? extractIdsFromLinks(parentLinksQ.data) : { mangaId: "", chapterId: "" };
          extraMangaId = pIds.mangaId;
          if (extraMangaId && (directChapterId || pIds.chapterId || childLinkIds.chapterId)) {
            await loadBgmForIds(extraMangaId, directChapterId || childLinkIds.chapterId || pIds.chapterId, [
              itemChapterId ? `child:${itemChapterId}` : "",
            ]);
            return;
          }
        }

        if (itemChapterId) {
          const lateCached = rt.getCachedIds([
            `child:${itemChapterId}`,
            itemMangaId ? `itemCh:${itemMangaId}:${itemChapterId}` : "",
          ]);
          if (lateCached) {
            await loadBgmForIds(lateCached.mangaId, lateCached.chapterId);
            return;
          }
        }

        let sourceKey = parsedLocator.kind === "atsu" || extraMangaId || childLinkIds.chapterId ? ATSU_SOURCE_KEY : "";
        let entry = null;

        if ((!sourceKey || !directChapterId) && itemMangaId && !rt.isBroken("__playback_sources__")) {
          const tsQ = await rt.queryDedup(
            bridge,
            `ts:${itemMangaId}`,
            `/items/${encodeURIComponent(itemMangaId)}/playback-sources`,
            { breakerKey: "__playback_sources__", breakerMs: TS_BREAKER_MS, timeoutMs: 2500 }
          );
          if (resolveSeqRef.current !== mySeq) return;
          if (tsQ.ok && tsQ.data) {
            const picked = getCurrentSourceEntry(tsQ.data);
            if (!picked.currentKey || isNonWebKey(picked.currentKey) || !isAtsuKey(picked.currentKey)) {
              resolvedTargetRef.current = targetKey;
              setChapter(EMPTY_CHAPTER);
              return;
            }
            sourceKey = picked.currentKey;
            entry = picked.entry;
          }
        }

        if (!sourceKey || !isAtsuKey(sourceKey) || !itemMangaId) {
          resolvedTargetRef.current = targetKey;
          setChapter(EMPTY_CHAPTER);
          return;
        }

        const matchId = s(entry && entry.match && entry.match.id);
        if (matchId && directChapterId) {
          await loadBgmForIds(matchId, directChapterId, [
            itemChapterId ? `child:${itemChapterId}` : "",
            `itemCh:${itemMangaId}:${itemChapterId}`,
          ]);
          return;
        }

        const instRes = await rt.getInstallmentsCached(bridge, itemMangaId, sourceKey);
        if (resolveSeqRef.current !== mySeq) return;

        if (itemChapterId && !chItem && itemChapterId !== childId) {
          const chQ = await rt.queryDedup(bridge, `item:${itemChapterId}`, `/items/${encodeURIComponent(itemChapterId)}`, { timeoutMs: 3000 });
          if (resolveSeqRef.current !== mySeq) return;
          chItem = chQ.ok ? chQ.data : null;
        }

        const chapterNum = extractChapterNum(chItem) || extractChapterNum(session);
        const matched = matchInstallment(instRes.list, {
          chapterId: itemChapterId,
          chapterNum,
          entry,
          directChapterId,
        });

        if (!matched) {
          resolvedTargetRef.current = targetKey;
          setChapter(EMPTY_CHAPTER);
          return;
        }

        const ids = extractAtsuIds(matched, instRes.recordId || matchId);
        await loadBgmForIds(ids.mangaId, ids.chapterId, [
          itemChapterId ? `child:${itemChapterId}` : "",
          `itemCh:${itemMangaId}:${itemChapterId}`,
        ]);
      })().catch(() => {
        if (resolveSeqRef.current === mySeq) setChapter(EMPTY_CHAPTER);
      });

      return () => {
        resolveSeqRef.current++;
      };
    }, [targetKey, directChapterId, parsedLocator.kind]);

    const currentPage = resolveCurrentPageIndex(ctx, chapter.pageMap, parsedLocator.baseName);
    const activeCue = chapter.hasBgm ? findActiveCue(chapter.cues, currentPage) : null;
    const preloadCue = chapter.hasBgm && enabled ? findPreloadCue(chapter.cues, currentPage) : null;

    const activeCuePath = activeCue ? activeCue.path : "";
    const preloadCuePath = preloadCue ? preloadCue.path : "";

    const playLoadedAudio = React.useCallback(
      (el) => {
        const playPromise = el.play();
        if (playPromise && typeof playPromise.then === "function") {
          playPromise
            .then(() => {
              setIsPlaying(true);
              setBlocked(false);
              setAudioError("");
              fadeVolumeTo(1, FADE_IN_MS);
            })
            .catch((err) => {
              setIsPlaying(false);
              const name = err && err.name ? String(err.name) : "";
              const msg = err && err.message ? String(err.message) : String(err || "play failed");
              if (name === "NotAllowedError") {
                setBlocked(true);
                return;
              }
              if (name === "AbortError") {
                return;
              }
              console.error("[Atsu Music] play() rejected:", name, msg);
              setAudioError(`${name ? `${name}: ` : ""}${msg}`);
            });
        } else {
          setIsPlaying(true);
          setBlocked(false);
          fadeVolumeTo(1, FADE_IN_MS);
        }
      },
      [fadeVolumeTo]
    );

    const attemptPlay = React.useCallback(
      (cuePath) => {
        if (!cuePath) return;
        const mySeq = ++playSeqRef.current;
        const el = ensureAudio();

        if (loadedPathRef.current === cuePath && el.src) {
          playLoadedAudio(el);
          return;
        }

        setAudioError("");
        rt.fetchAudioBlobUrl(bridge, cuePath)
          .then((blobUrl) => {
            if (playSeqRef.current !== mySeq) return;
            const audio = ensureAudio();
            if (loadedPathRef.current !== cuePath || audio.src !== blobUrl) {
              loadedPathRef.current = cuePath;
              audio.src = blobUrl;
              audio.currentTime = 0;
              audio.volume = 0;
            }
            playLoadedAudio(audio);
          })
          .catch((err) => {
            if (playSeqRef.current !== mySeq) return;
            const msg = err && err.message ? String(err.message) : String(err || "Failed to load audio");
            console.error("[Atsu Music] audio action failed:", msg);
            setAudioError(msg);
          });
      },
      [bridge, ensureAudio, playLoadedAudio, rt]
    );

    // Preload upcoming track when close to startPage (never interrupts active playback).
    React.useEffect(() => {
      if (!chapter.hasBgm || !enabled || !preloadCuePath) return;
      if (activeCuePath) return;
      if (rt.blobCache.has(preloadCuePath)) return;
      rt.fetchAudioBlobUrl(bridge, preloadCuePath).catch(() => {});
    }, [chapter.hasBgm, enabled, preloadCuePath, activeCuePath, bridge, rt]);

    // Stop and clear audio when switching to a chapter without BGM.
    React.useEffect(() => {
      if (!chapter.hasBgm) {
        playSeqRef.current++;
        setBlocked(false);
        setIsPlaying(false);
        setAudioError("");
        stopFade();
        const el = audioRef.current;
        if (el) {
          try {
            el.pause();
            el.removeAttribute("src");
            el.load();
          } catch (_e) {}
        }
        loadedPathRef.current = "";
      }
    }, [chapter.key, chapter.hasBgm, stopFade]);

    // Start or fade out playback based on `enabled` and `activeCuePath`.
    React.useEffect(() => {
      if (!chapter.hasBgm) return;

      if (enabled && activeCuePath) {
        attemptPlay(activeCuePath);
      } else {
        playSeqRef.current++;
        setBlocked(false);
        const el = audioRef.current;
        if (el && !el.paused) {
          const fadeMs = enabled ? FADE_OUT_LEAVE_MS : FADE_OUT_TOGGLE_MS;
          fadeVolumeTo(0, fadeMs, () => {
            try {
              el.pause();
            } catch (_e) {}
          });
        } else {
          stopFade();
        }
      }
    }, [chapter.hasBgm, chapter.key, enabled, activeCuePath, attemptPlay, fadeVolumeTo, stopFade]);

    // If browser blocked autoplay, retry on the user's next interaction in the reader.
    React.useEffect(() => {
      if (!blocked || !enabled || !activeCuePath || typeof document === "undefined") return undefined;
      const onGesture = () => {
        attemptPlay(activeCuePath);
      };
      document.addEventListener("pointerdown", onGesture, { once: true, capture: true });
      document.addEventListener("keydown", onGesture, { once: true, capture: true });
      return () => {
        document.removeEventListener("pointerdown", onGesture, { capture: true });
        document.removeEventListener("keydown", onGesture, { capture: true });
      };
    }, [blocked, enabled, activeCuePath, attemptPlay]);

    if (!chapter.hasBgm) return null;

    const firstStartPage = chapter.cues[0] ? chapter.cues[0].startPage + 1 : 1;

    let title;
    if (!enabled) {
      title = "Atsu Music: Off (click to turn on)";
    } else if (audioError && activeCuePath) {
      title = `Atsu Music: Error — ${audioError} (click to retry)`;
    } else if (blocked && activeCuePath) {
      title = "Atsu Music: Click to allow playback";
    } else if (activeCuePath && isPlaying) {
      title = "Atsu Music: Playing (click to turn off)";
    } else if (activeCuePath) {
      title = "Atsu Music: Loading track... (click to turn off)";
    } else {
      title = `Atsu Music: On (starts at page ${firstStartPage}, click to turn off)`;
    }

    function handleClick() {
      if (enabled && activeCuePath && (blocked || audioError)) {
        if (audioError) {
          rt.blobCache.delete(activeCuePath);
          loadedPathRef.current = "";
          setAudioError("");
        }
        attemptPlay(activeCuePath);
        return;
      }
      const next = !enabled;
      saveEnabledPref(next);
      setEnabled(next);
    }

    let cls = "";
    if (!enabled) cls = "opacity-50";
    else if (audioError && activeCuePath) cls = "text-destructive";
    else if (blocked && activeCuePath) cls = "animate-pulse";

    return h(
      ui.Button,
      {
        type: "button",
        size: "icon",
        variant: "ghost",
        title,
        "aria-label": title,
        "aria-pressed": enabled,
        className: cls || undefined,
        onClick: handleClick,
      },
      MusicIcon(h, !enabled)
    );
  };
}
