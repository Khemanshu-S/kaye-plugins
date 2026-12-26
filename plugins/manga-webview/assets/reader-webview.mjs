/**
 * Manga Webview — Manga reader surface (`reader_controls`)
 *
 * Adds a compact globe button to the reader top bar that opens the active
 * chapter on its source website in an external browser. Hides for local
 * files, torrents, and unsupported reader sources.
 *
 * Standalone Blob ES module; shares caches and circuit breakers with
 * `item-webview.mjs` via a global singleton.
 */

const ACTION_ID = "local.manga-webview:resolve-webview";
const RUNTIME_SYM = Symbol.for("local.manga-webview:runtime:v1");
const LAST_SEEN_KEY = "local.manga-webview:lastSeen:v1";

const MAX_CONCURRENT = 2; // Avoid starving Caye UI requests.
const PROVIDER_BREAKER_MS = 20 * 1000;
const TS_BREAKER_MS = 45 * 1000;
const INST_TTL_MS = 5 * 60 * 1000;
const SETTINGS_TTL_MS = 60 * 1000;
const MAX_LAST_SEEN = 200;

const NON_WEB_ORIGINS = { torrent: true, file: true, artifact: true, local: true, library: true, disk: true };
const NON_WEB_KEYWORDS = [
  "torrent", "magnet", "nyaa", "qbittorrent", "transmission", "deluge",
  "rtorrent", "aria2", "debrid", "real-debrid", "alldebrid", "torbox",
  "local-file", "localfile", "local_file", "filesystem", "cbz", "cbr"
];
const DIRECT_MEDIA_RE = /\.(?:jpe?g|png|webp|gif|avif|bmp|svg|cbz|cbr|cb7|zip|rar|7z|pdf|epub|torrent|mkv|mp4|webm|m3u8)(?:[?#]|$)/i;

// ---------------------------------------------------------------------------
// Supported source registry (chapter URLs & CDN matchers)
// ---------------------------------------------------------------------------

const SOURCES = [
  {
    key: "backreef.atsumaru:source",
    name: "Atsumaru",
    match: ["atsumaru", "atsu.moe"],
    cdn: /atsu\.moe|atsumaru/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      let mId = s(mangaId);
      let cId = "";
      const nid = s(nativeId);
      if (nid.includes("|")) {
        const parts = nid.split("|");
        if (parts[0]) mId = parts[0].trim();
        if (parts[1]) cId = parts[1].trim();
      }
      if (mId && cId && cId !== mId) return `https://atsu.moe/read/${encSeg(mId)}/${encSeg(cId)}`;
      if (fallbackToSeries && mId) return `https://atsu.moe/manga/${encSeg(mId)}`;
      return "";
    },
  },
  {
    key: "backreef.weebcentral:source",
    name: "WeebCentral",
    match: ["weebcentral", "weeb-central", "weeb central"],
    cdn: /weebcentral|planeptune|compsci88|lowee\.us|leanbox\.us|lastation\.us|mangasee/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const cId = s(nativeId).replace(/^\/+/, "");
      if (cId && cId !== s(mangaId)) {
        if (/^chapters\//i.test(cId)) return `https://weebcentral.com/${encSeg(cId)}`;
        if (!/^series\//i.test(cId)) return `https://weebcentral.com/chapters/${encSeg(cId)}`;
      }
      if (fallbackToSeries && mangaId) {
        const m = s(mangaId).replace(/^\/+/, "");
        return /^series\//i.test(m) ? `https://weebcentral.com/${encSeg(m)}` : `https://weebcentral.com/series/${encSeg(m)}`;
      }
      return "";
    },
  },
  {
    key: "backreef.fanfox:source",
    name: "FanFox",
    match: ["fanfox"],
    cdn: /fanfox/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId).replace(/^\/+/, "");
      if (nid && nid !== s(mangaId)) return `https://${encPathWithQuery(nid)}`;
      if (fallbackToSeries && mangaId) return `https://m.fanfox.net/manga/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}`;
      return "";
    },
  },
  {
    key: "backreef.komiku:source",
    name: "Komiku",
    match: ["komiku"],
    cdn: /komiku|mangaku\.top/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId).replace(/^\/+|\/+$/g, "");
      if (nid && nid !== s(mangaId)) return `https://komiku.org/${encSeg(nid)}/`;
      if (fallbackToSeries && mangaId) return `https://komiku.org/manga/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}/`;
      return "";
    },
  },
  {
    key: "backreef.kuramanga:source",
    name: "KuraManga",
    match: ["kuramanga"],
    cdn: /kuramanga/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId).replace(/^\/+|\/+$/g, "");
      if (nid && nid !== s(mangaId)) return `https://kuramanga.com/${encSeg(nid)}`;
      if (fallbackToSeries && mangaId) return `https://kuramanga.com/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}`;
      return "";
    },
  },
  {
    key: "backreef.mangaball:source",
    name: "MangaBall",
    match: ["mangaball"],
    cdn: /mangaball|poke-black-and-white\.net/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const cId = s(nativeId);
      if (cId && cId !== s(mangaId)) return `https://mangaball.net/chapter-detail/${encodeURIComponent(cId)}`;
      if (fallbackToSeries && mangaId) return `https://mangaball.net/title-detail/${encodeURIComponent(s(mangaId))}`;
      return "";
    },
  },
  {
    key: "backreef.mangabuddy:source",
    name: "MangaBuddy",
    match: ["mangabuddy", "mangak.io"],
    cdn: /mangak\.io|mangabuddy/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId).replace(/^\/+/, "");
      if (nid && nid !== s(mangaId)) return `https://mangak.io/${encSeg(nid)}`;
      if (fallbackToSeries && mangaId) {
        const hashId = s(mangaId).split(":::")[0].trim();
        return hashId ? `https://mangak.io/titles/${encodeURIComponent(hashId)}` : "";
      }
      return "";
    },
  },
  {
    key: "backreef.mangafire:source",
    name: "MangaFire",
    match: ["mangafire"],
    cdn: /mangafire/i,
    // Fall back to the series page; reader route cannot be derived from chapter ID.
    chapterUrl: ({ mangaId, fallbackToSeries }) => {
      if (fallbackToSeries && mangaId) return `https://mangafire.to/title/${encodeURIComponent(s(mangaId))}`;
      return "";
    },
  },
  {
    key: "backreef.mangaflix:source",
    name: "MangaFlix",
    match: ["mangaflix"],
    cdn: /mangaflix/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const cId = s(nativeId);
      if (cId && cId !== s(mangaId)) return `https://mangaflix.net/chapter/${encodeURIComponent(cId)}`;
      if (fallbackToSeries && mangaId) return `https://mangaflix.net/manga/${encodeURIComponent(s(mangaId))}`;
      return "";
    },
  },
  {
    key: "backreef.mangafreak:source",
    name: "MangaFreak",
    match: ["mangafreak"],
    cdn: /mangafreak/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId).replace(/^\/+/, "");
      if (nid && nid !== s(mangaId)) return `https://ww3.mangafreak.me/${encSeg(nid)}`;
      if (fallbackToSeries && mangaId) return `https://ww3.mangafreak.me/Manga/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}`;
      return "";
    },
  },
  {
    key: "backreef.mangakatana:source",
    name: "MangaKatana",
    match: ["mangakatana"],
    cdn: /mangakatana/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId).replace(/^\/+/, "");
      if (nid && nid !== s(mangaId)) return `https://mangakatana.com/manga/${encSeg(nid)}`;
      if (fallbackToSeries && mangaId) return `https://mangakatana.com/manga/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}`;
      return "";
    },
  },
  {
    key: "backreef.mangalib:source",
    name: "MangaLib",
    match: ["mangalib"],
    cdn: /mangalib|imglib\.info|cdnrulib\.link|cdnlibs\.org/i,
    chapterUrl: ({ mangaId, nativeId, chapterNumber, fallbackToSeries }) => {
      const nid = s(nativeId);
      const qIdx = nid.indexOf("?");
      if (qIdx !== -1) {
        const pathPart = nid.slice(0, qIdx).replace(/\/chapter$/i, "").replace(/^\/+|\/+$/g, "");
        const slug = pathPart || s(mangaId);
        const params = new URLSearchParams(nid.slice(qIdx + 1));
        const vol = s(params.get("volume")) || "1";
        const num = s(params.get("number")) || s(chapterNumber);
        const bid = s(params.get("branch_id"));
        if (slug && num !== "") {
          return `https://mangalib.org/ru/${encSeg(slug)}/read/v${encodeURIComponent(vol)}/c${encodeURIComponent(num)}${bid ? `?branch_id=${encodeURIComponent(bid)}` : ""}`;
        }
      }
      if (fallbackToSeries && mangaId) return `https://mangalib.org/ru/manga/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}`;
      return "";
    },
  },
  {
    key: "backreef.mangapill:source",
    name: "Mangapill",
    match: ["mangapill"],
    cdn: /mangapill|readdetectiveconan\.com/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId);
      if (nid && nid !== s(mangaId)) return `https://mangapill.com/chapters/${encSeg(nid.replace(/\$/g, "/"))}`;
      if (fallbackToSeries && mangaId) return `https://mangapill.com/manga/${encSeg(s(mangaId).replace(/\$/g, "/"))}`;
      return "";
    },
  },
  {
    key: "backreef.mangas-origines:source",
    name: "Mangas Origines",
    match: ["mangas-origines", "mangas origines", "mangasorigines"],
    cdn: /mangas-origines/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId).replace(/^\/+|\/+$/g, "");
      if (nid && nid !== s(mangaId)) return `https://mangas-origines.fr/oeuvre/${encSeg(nid)}/`;
      if (fallbackToSeries && mangaId) return `https://mangas-origines.fr/oeuvre/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}/`;
      return "";
    },
  },
  {
    key: "backreef.mangataro:source",
    name: "MangaTaro",
    match: ["mangataro"],
    cdn: /mangataro/i,
    chapterUrl: ({ mangaId, nativeId, chapterNumber, fallbackToSeries }) => {
      const slug = splitPipe(mangaId)[1];
      const cId = s(nativeId);
      const chNum = s(chapterNumber);
      if (slug && cId && cId !== s(mangaId) && chNum) {
        return `https://mangataro.org/read/${encSeg(slug)}/ch${encodeURIComponent(chNum)}-${encodeURIComponent(cId)}`;
      }
      if (fallbackToSeries && slug) return `https://mangataro.org/manga/${encSeg(slug)}`;
      return "";
    },
  },
  {
    key: "backreef.mangaunion:source",
    name: "MangaUnion",
    match: ["mangaunion"],
    cdn: /mangaunion|cdn\.budgethosting\.online/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const [slug, num] = splitPipe(nativeId);
      if (slug && num) return `https://mangaunion.com/manga/${encSeg(slug)}/${encodeURIComponent(num)}`;
      if (fallbackToSeries && mangaId) return `https://mangaunion.com/manga/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}`;
      return "";
    },
  },
  {
    key: "backreef.mynimekumanga:source",
    name: "MyNimeKu (Manga)",
    match: ["mynimekumanga", "mynimeku"],
    cdn: /mynimeku/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId).replace(/^\/+|\/+$/g, "");
      if (nid && nid !== s(mangaId)) return `https://www.mynimeku.com/${encSeg(nid)}/`;
      if (fallbackToSeries && mangaId) return `https://www.mynimeku.com/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}/`;
      return "";
    },
  },
  {
    key: "backreef.nihonkuni:source",
    name: "NihonKuni",
    match: ["nihonkuni"],
    cdn: /nihonkuni/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId);
      if (nid && nid !== s(mangaId)) return `https://nihonkuni.com/${encPathWithQuery(nid)}`;
      if (fallbackToSeries && mangaId) return `https://nihonkuni.com/${encPathWithQuery(mangaId)}`;
      return "";
    },
  },
  {
    key: "backreef.zazaza:source",
    name: "ZazaZa",
    match: ["zazaza"],
    cdn: /zazaza/i,
    chapterUrl: ({ mangaId, nativeId, fallbackToSeries }) => {
      const nid = s(nativeId).replace(/^\/+/, "");
      if (nid && nid !== s(mangaId)) return `https://b.zazaza.me/${encPathWithQuery(nid)}${nid.includes("?") ? "&" : "?"}mtr=true`;
      if (fallbackToSeries && mangaId) return `https://b.zazaza.me/${encSeg(s(mangaId).replace(/^\/+|\/+$/g, ""))}`;
      return "";
    },
  },
];

function findSource(hay) {
  const low = s(hay).toLowerCase();
  if (!low) return null;
  for (const src of SOURCES) {
    if (src.key === low || src.match.some((m) => low.includes(m))) return src;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Small utility helpers
// ---------------------------------------------------------------------------

function s(v) {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && isFinite(v)) return String(v);
  return "";
}

function normSlug(v) {
  return s(v)
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9\u00c0-\u024f\u1e00-\u1eff-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function arr(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  for (const k of ["entries", "items", "sources", "links", "installments", "children", "data"]) {
    if (Array.isArray(data[k])) return data[k];
  }
  return [];
}

function encSeg(str) {
  return String(str || "").replace(/^\/+/, "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
}

function encPathWithQuery(raw) {
  const str = s(raw).replace(/^\/+/, "");
  const qIdx = str.indexOf("?");
  return qIdx === -1 ? encSeg(str) : encSeg(str.slice(0, qIdx)) + str.slice(qIdx);
}

function splitPipe(raw) {
  const str = s(raw);
  const idx = str.indexOf("|");
  return idx === -1 ? [str, ""] : [str.slice(0, idx).trim(), str.slice(idx + 1).trim()];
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

function decodeValue(value) {
  if (!value || typeof value !== "object" || !value.kind) return value;
  if (value.kind === "text") return value.text;
  if (value.kind === "boolean") return value.boolean;
  if (value.kind === "number") return value.number;
  if (value.kind === "object" && value.object) {
    const out = {};
    for (const k of Object.keys(value.object)) out[k] = decodeValue(value.object[k]);
    return out;
  }
  return undefined;
}

/** Returns true when `bridge.open` rejected only because the user dismissed Caye's link prompt. */
function isCancelError(err) {
  if (!err) return true;
  const code = String(err.code || err.name || "").toLowerCase();
  const msg = String(typeof err === "string" ? err : (err.message || err.error || "")).toLowerCase();
  return (
    code === "cancelled" ||
    code === "canceled" ||
    code === "abort" ||
    code === "aborted" ||
    code === "dismissed" ||
    msg.includes("cancel") ||
    msg.includes("abort") ||
    msg.includes("dismiss") ||
    msg.includes("closed") ||
    msg.includes("declin") ||
    msg.includes("denied") ||
    msg.includes("not opened") ||
    msg.includes("link was not")
  );
}

function isLocalOrNonWebKey(val) {
  const t = s(val).toLowerCase();
  if (!t) return true;
  if (t === "local" || t === "files" || t === "library" || t === "none" || t === "offline") return true;
  if (t.startsWith("local:") || t.startsWith("local ") || t.startsWith("file:") || t.startsWith("magnet:")) return true;
  if (t.includes("local library") || t.includes("my library") || t.includes("this device") || t.includes("on disk")) return true;
  if (NON_WEB_ORIGINS[t]) return true;
  return NON_WEB_KEYWORDS.some((k) => t.includes(k));
}

function isMangaDexKey(val) {
  return s(val).toLowerCase().includes("mangadex");
}

function isNonWebObj(obj) {
  if (!obj || typeof obj !== "object") return false;
  const origin = s(obj.origin || obj.sourceType || obj.delivery || obj.kind).toLowerCase();
  if (NON_WEB_ORIGINS[origin]) return true;
  if (obj.torrent && typeof obj.torrent === "object") return true;
  if (typeof obj.magnet === "string" && obj.magnet.trim()) return true;
  if (obj.local === true || obj.isLocal === true || obj.isTorrent === true) return true;
  const hint = s(obj.providerId || obj.source || obj.sourceId || obj.name);
  if (hint && isLocalOrNonWebKey(hint)) return true;
  if (obj.ref && (isLocalOrNonWebKey(obj.ref.providerId) || s(obj.ref.nativeId).toLowerCase().startsWith("magnet:"))) return true;
  return false;
}

function isValidWebUrl(raw) {
  const u = s(raw);
  if (!u || u.length > 2048 || !/^https?:\/\/[^/]+/i.test(u)) return false;
  if (/^https?:\/\/[^/]*@/i.test(u)) return false;
  return !DIRECT_MEDIA_RE.test(u);
}

// ---------------------------------------------------------------------------
// Shared global runtime (semaphore, circuit breakers, caches, localStorage)
// ---------------------------------------------------------------------------

function getRuntime() {
  let rt = globalThis[RUNTIME_SYM];
  if (rt) return rt;

  const lastSeen = new Map();
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(LAST_SEEN_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        for (const k of Object.keys(parsed)) {
          if (parsed[k] && typeof parsed[k] === "object") lastSeen.set(k, parsed[k]);
        }
      }
    }
  } catch (_e) {}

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

  function persistLastSeen() {
    try {
      if (typeof localStorage === "undefined") return;
      const entries = Array.from(lastSeen.entries())
        .sort((a, b) => (Number(b[1] && b[1].ts) || 0) - (Number(a[1] && a[1].ts) || 0))
        .slice(0, MAX_LAST_SEEN);
      const obj = {};
      for (const [k, v] of entries) obj[k] = v;
      localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(obj));
    } catch (_e) {}
  }

  rt = {
    childrenCache: new Map(),
    installmentsCache: new Map(),
    lastSeen,
    settings: {},
    settingsFetchedAt: 0,
    brokenUntil,

    isBroken(key) {
      return (brokenUntil.get(key) || 0) > Date.now();
    },

    clearBreaker(key) {
      if (key) brokenUntil.delete(key);
      else brokenUntil.clear();
    },

    /** Persists per-item, per-source metadata (`${itemId}:${sourceKey}`) plus the active source key. */
    saveLastSeen(itemId, sourceKey, patch) {
      if (!itemId || !patch || typeof patch !== "object") return;
      const sk = s(sourceKey || patch.sourceKey);
      if (sk) lastSeen.set(`__active__:${itemId}`, { sourceKey: sk, ts: Date.now() });
      if (!sk || sk === "local") {
        persistLastSeen();
        return;
      }
      const key = `${itemId}:${sk}`;
      const prev = lastSeen.get(key) || {};
      lastSeen.set(key, Object.assign({}, prev, patch, { sourceKey: sk, ts: Date.now() }));
      persistLastSeen();
    },

    getLastSeen(itemId, sourceKey) {
      if (!itemId) return null;
      if (sourceKey) return lastSeen.get(`${itemId}:${sourceKey}`) || null;
      const active = lastSeen.get(`__active__:${itemId}`);
      if (!active || !active.sourceKey) return null;
      if (active.sourceKey === "local") return { sourceKey: "local" };
      return lastSeen.get(`${itemId}:${active.sourceKey}`) || { sourceKey: active.sourceKey };
    },

    /**
     * Runs a read-only `bridge.query` through a max-2 concurrency queue with
     * single-flight deduplication and a per-key timeout circuit breaker.
     */
    queryDedup(bridge, cacheKey, path, { params, breakerKey, breakerMs = PROVIDER_BREAKER_MS, timeoutMs = 4000 } = {}) {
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
            const data = params ? await bridge.query(path, params) : await bridge.query(path);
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

    getSettings(bridge) {
      const now = Date.now();
      if (now - rt.settingsFetchedAt < SETTINGS_TTL_MS) return rt.settings;
      rt.settingsFetchedAt = now;
      Promise.race([
        bridge.action(ACTION_ID, {
          kind: "object",
          object: { mode: { kind: "text", text: "settings" } },
        }),
        new Promise((res) => setTimeout(() => res(null), 1200)),
      ])
        .then((res) => {
          const val = res && res.value ? decodeValue(res.value) : decodeValue(res);
          if (val && typeof val === "object") rt.settings = val;
        })
        .catch(() => {});
      return rt.settings;
    },
  };

  globalThis[RUNTIME_SYM] = rt;
  return rt;
}

// ---------------------------------------------------------------------------
// Locator parsing & URL construction
// ---------------------------------------------------------------------------

/**
 * Classifies the active reader `pageId` into a source hint and a page-turn-stable
 * `signature` so turning pages within the same chapter does not re-trigger fetches.
 */
function parsePageLocator(pageId) {
  const raw = s(pageId);
  if (!raw) return { kind: "unknown", sourceKey: "", directChapterId: "", signature: "" };
  if (!/^https?:\/\//i.test(raw)) return { kind: "non-web", sourceKey: "", directChapterId: "", signature: "non-web" };

  let u;
  try {
    u = new URL(raw);
  } catch (_e) {
    return { kind: "non-web", sourceKey: "", directChapterId: "", signature: "non-web" };
  }

  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
    // Only treat explicit local file/artifact paths as non-web; API-proxied online pages defer to session metadata.
    if (/\/(?:files?|artifacts?|local)\//i.test(u.pathname)) {
      return { kind: "non-web", sourceKey: "", directChapterId: "", signature: "non-web" };
    }
    return { kind: "unknown", sourceKey: "", directChapterId: "", signature: `local-proxy:${u.pathname.replace(/\/[^/]+$/, "")}` };
  }

  // MangaDex reader button is disabled; the main manga page button remains active.
  if (host.includes("mangadex")) {
    return { kind: "unsupported-reader", sourceKey: "backreef.mangadex:source", directChapterId: "", signature: "mangadex-hidden" };
  }

  const atsu = (host.endsWith("atsu.moe") || host.includes("atsumaru")) && u.pathname.match(/\/pages\/([^/]+)\//);
  if (atsu && atsu[1]) {
    return {
      kind: "web",
      sourceKey: "backreef.atsumaru:source",
      directChapterId: atsu[1],
      signature: `atsu:${atsu[1]}`,
    };
  }

  const dirPath = u.pathname.replace(/\/[^/]+$/, "");
  const fullForMatch = `${host}${u.pathname}`;
  for (const src of SOURCES) {
    if (src.cdn && src.cdn.test(fullForMatch)) {
      return { kind: "web", sourceKey: src.key, directChapterId: "", signature: `${src.key}:${host}${dirPath}` };
    }
  }

  return { kind: "unknown-web", sourceKey: "", directChapterId: "", signature: `${host}${dirPath}` };
}

function parseCustomRules(raw) {
  const rules = [];
  const text = s(raw);
  if (!text) return rules;
  for (const part of text.split(/[;\n]+/)) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const match = trimmed.slice(0, eq).trim().toLowerCase();
    const template = trimmed.slice(eq + 1).trim();
    if (match && template) rules.push({ match, template });
  }
  return rules;
}

function applyTemplate(template, vars) {
  if (!template) return "";
  const out = template.replace(/\{(mangaId|chapterId|chapterNumber|nativeId|seriesId)\}/g, (_m, k) => {
    return encSeg(k === "seriesId" ? vars.mangaId || "" : vars[k] || "");
  });
  if (/\{(?:mangaId|chapterId|chapterNumber|nativeId|seriesId)\}/.test(out)) return "";
  return isValidWebUrl(out) ? out : "";
}

function extractDirectUrl(obj) {
  if (!obj || typeof obj !== "object") return "";
  for (const k of ["webUrl", "pageUrl", "sourceUrl", "chapterUrl", "externalUrl", "siteUrl", "href", "url", "permalink", "canonicalUrl"]) {
    if (isValidWebUrl(obj[k])) return s(obj[k]);
  }
  return "";
}

function getSourceName(providerId, name) {
  const src = findSource(s(providerId) + " " + s(name));
  if (src) return src.name;
  if (s(name)) return s(name);
  if (s(providerId)) {
    const parts = s(providerId).split(/[:.]/);
    return parts[parts.length - 1] || s(providerId);
  }
  return "source";
}

function extractChapterIdPart(nativeId) {
  const nid = s(nativeId);
  if (!nid) return "";
  if (nid.includes("|")) {
    const parts = nid.split("|");
    return (parts[1] || parts[0] || "").trim();
  }
  return nid;
}

function buildChapterUrl({ providerId, name, mangaId, nativeId, chapterNumber, directUrl, settings, fallbackToSeries }) {
  if (isValidWebUrl(directUrl)) return directUrl;
  if (isValidWebUrl(nativeId)) return nativeId;

  const hay = (s(providerId) + " " + s(name)).toLowerCase();
  const vars = { mangaId: s(mangaId), chapterId: extractChapterIdPart(nativeId), chapterNumber: s(chapterNumber), nativeId: s(nativeId) };

  for (const rule of parseCustomRules(settings && settings.customTemplates)) {
    if (hay.includes(rule.match)) {
      const u = applyTemplate(rule.template, vars);
      if (u) return u;
    }
  }

  const src = findSource(hay);
  return src ? src.chapterUrl({ mangaId, nativeId, chapterNumber, fallbackToSeries }) : "";
}

// ---------------------------------------------------------------------------
// Installment matching
// ---------------------------------------------------------------------------

function extractChapterNum(obj) {
  if (!obj) return "";
  if (obj.number !== undefined && obj.number !== null && obj.number !== "") return s(obj.number);
  if (obj.fields && obj.fields["caye:number"] && obj.fields["caye:number"].number !== undefined) {
    return s(obj.fields["caye:number"].number);
  }
  const m = s(obj.name || obj.title).match(/(?:ch(?:apter)?\.?\s*)(\d+(?:\.\d+)?)/i);
  return m && m[1] ? m[1] : "";
}

function getInstNativeId(inst) {
  const dk = decodeInstKey(inst && inst.key);
  return s((dk && dk.nativeId) || (inst && inst.nativeId) || "");
}

function scanMatches(inst, wantSlug) {
  const want = normSlug(wantSlug);
  if (!want) return false;
  const dk = decodeInstKey(inst && inst.key);
  const rawScope = s((dk && dk.scope) || "").toLowerCase();
  const instScan = normSlug(inst.scanlator || "");
  return (instScan && instScan === want) || (rawScope && (rawScope === want || rawScope.endsWith(":" + want)));
}

function matchInstallment(installments, { chapterId, chapterNum, entry, savedPrefs, directChapterId }) {
  if (!Array.isArray(installments) || !installments.length) return null;

  // Only trust CDN chapter IDs that exist in installments (some titles use internal CDN IDs).
  if (directChapterId) {
    const direct = installments.find((x) => x && extractChapterIdPart(getInstNativeId(x)) === directChapterId);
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

  // Prefer the active scanlator picked on the main page over Caye's potentially stale server default.
  if (savedPrefs && savedPrefs.scanlator) {
    const bySaved = candidates.filter((x) => scanMatches(x, savedPrefs.scanlator));
    if (bySaved.length) return bySaved[0];
  }
  const entryScan = entry && entry.selected && entry.selected.groups ? s(entry.selected.groups.scanlator) : "";
  if (entryScan) {
    const byEntry = candidates.filter((x) => scanMatches(x, entryScan));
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

async function getInstallmentsCached(rt, bridge, itemId, sourceKey) {
  const key = `${itemId}:${sourceKey}`;
  const cached = rt.installmentsCache.get(key);
  if (cached && (Date.now() - cached.fetchedAt) < INST_TTL_MS) {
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
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const END_BTN_ATTR = "data-mw-end-btn";
const END_HEADING_RE = /^End of\s+\S/i;
const PREV_PAGE_RE = /^Previous page$/i;
const BACK_TO_RE = /^Back to\s+\S/i;

function normText(el) {
  return el && el.textContent ? el.textContent.replace(/\s+/g, " ").trim() : "";
}

function hasEndHeading(container) {
  const nodes = container.querySelectorAll("h1, h2, h3, h4, p, div, span");
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    if (el.hasAttribute(END_BTN_ATTR)) continue;
    const isHeading = el.tagName === "H1" || el.tagName === "H2" || el.tagName === "H3" || el.tagName === "H4" || el.tagName === "P";
    if (!isHeading && el.children.length > 0) continue;
    const txt = normText(el);
    if (txt && txt.length <= 120 && END_HEADING_RE.test(txt)) return true;
  }
  return false;
}

function findEndOfChapterCard() {
  if (typeof document === "undefined") return null;
  const scopes = document.querySelectorAll(
    '[data-slot="reader-shell"], [data-region="reader"], [role="dialog"], [data-slot="dialog-content"]'
  );
  for (let i = 0; i < scopes.length; i++) {
    const scope = scopes[i];
    const controls = scope.querySelectorAll("button, a");
    for (let j = 0; j < controls.length; j++) {
      const el = controls[j];
      if (el.hasAttribute(END_BTN_ATTR)) continue;
      const txt = normText(el);
      if (!PREV_PAGE_RE.test(txt) && !BACK_TO_RE.test(txt)) continue;
      let card = el.parentElement;
      let depth = 0;
      while (card && card !== document.body && card !== document.documentElement && depth < 5) {
        if (hasEndHeading(card)) {
          const cardControls = card.querySelectorAll("button, a");
          let prevBtn = null;
          let backBtn = null;
          for (let k = 0; k < cardControls.length; k++) {
            const c = cardControls[k];
            if (c.hasAttribute(END_BTN_ATTR)) continue;
            const ct = normText(c);
            if (!prevBtn && c.tagName === "BUTTON" && PREV_PAGE_RE.test(ct)) prevBtn = c;
            else if (!backBtn && BACK_TO_RE.test(ct)) backBtn = c;
          }
          if (prevBtn || backBtn) return { card, prevBtn, backBtn };
        }
        if (card === scope) break;
        card = card.parentElement;
        depth++;
      }
    }
  }
  return null;
}

function findInsertionTarget(card, prevBtn, backBtn) {
  if (prevBtn && backBtn) {
    if (prevBtn.parentElement === backBtn.parentElement) {
      return { ref: prevBtn, where: "afterend" };
    }
    const ancestors = new Set();
    let cur = backBtn.parentElement;
    while (cur && cur !== card.parentElement) {
      ancestors.add(cur);
      cur = cur.parentElement;
    }
    let child = prevBtn;
    while (child.parentElement && child.parentElement !== card.parentElement) {
      if (ancestors.has(child.parentElement)) {
        return { ref: child, where: "afterend" };
      }
      child = child.parentElement;
    }
  }
  if (prevBtn) return { ref: prevBtn, where: "afterend" };
  if (backBtn) return { ref: backBtn, where: "beforebegin" };
  return null;
}

function removeEndButtons() {
  if (typeof document === "undefined") return;
  const stale = document.querySelectorAll(`[${END_BTN_ATTR}="1"]`);
  for (let i = 0; i < stale.length; i++) stale[i].remove();
}

function GlobeIcon(h) {
  return h(
    "svg",
    {
      width: 18, height: 18, viewBox: "0 0 24 24", fill: "none",
      stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
      "aria-hidden": "true", className: "shrink-0",
      style: { width: "18px", height: "18px" },
    },
    h("circle", { cx: 12, cy: 12, r: 10 }),
    h("path", { d: "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" }),
    h("path", { d: "M2 12h20" })
  );
}

const HIDDEN_STATE = { visible: false, url: "", sourceKey: "", sourceName: "", chapterLabel: "", scanLabel: "" };

export default function surface({ React, ui, bridge }) {
  const h = React.createElement;
  const rt = getRuntime();

  return function ReaderWebviewControl({ context: initialContext }) {
    const [ctx, setCtx] = React.useState(initialContext || null);
    const [state, setState] = React.useState(HIDDEN_STATE);
    const seqRef = React.useRef(0); // Discards stale async resolutions.
    const prevSourceKeyRef = React.useRef("");

    React.useEffect(() => {
      setCtx(initialContext || null);
    }, [initialContext]);

    React.useEffect(() => {
      if (typeof bridge.subscribe !== "function") return undefined;
      return bridge.subscribe((event) => {
        if (event && event.name === "context" && event.payload) setCtx(event.payload);
      });
    }, []);

    const sessionId = s(ctx && ctx.sessionId);
    const itemId = s(ctx && ctx.itemId);
    const childId = s(ctx && ctx.childId);
    const pageIdHint = s(ctx && ctx.locator && ctx.locator.pageId);
    const parsedLocator = parsePageLocator(pageIdHint);
    const locSig = parsedLocator.signature;

    React.useEffect(() => {
      const mySeq = ++seqRef.current;

      if (!sessionId && !itemId && !childId) {
        setState(HIDDEN_STATE);
        return undefined;
      }

      if (parsedLocator.kind === "non-web") {
        prevSourceKeyRef.current = "local";
        setState(HIDDEN_STATE);
        if (itemId) rt.saveLastSeen(itemId, "local", { sourceKey: "local", url: "", recordId: "" });
        return undefined;
      }

      if (parsedLocator.kind === "unsupported-reader") {
        prevSourceKeyRef.current = parsedLocator.sourceKey;
        setState(HIDDEN_STATE);
        return undefined;
      }

      // Clear stale URL immediately when switching sources.
      if (parsedLocator.sourceKey && prevSourceKeyRef.current && parsedLocator.sourceKey !== prevSourceKeyRef.current) {
        setState(HIDDEN_STATE);
      }

      const settings = rt.getSettings(bridge);

      // Use cached installments to resolve Atsumaru immediately when the CDN ID matches.
      if (itemId && parsedLocator.directChapterId && parsedLocator.sourceKey === "backreef.atsumaru:source") {
        const cachedInst = rt.installmentsCache.get(`${itemId}:${parsedLocator.sourceKey}`);
        if (cachedInst && (Date.now() - cachedInst.fetchedAt) < INST_TTL_MS) {
          const verified = cachedInst.list.find(
            (x) => x && extractChapterIdPart(getInstNativeId(x)) === parsedLocator.directChapterId
          );
          if (verified) {
            const nativeId = getInstNativeId(verified);
            const recId = s(verified.recordId || cachedInst.recordId);
            const fastUrl = buildChapterUrl({
              providerId: parsedLocator.sourceKey, name: "Atsumaru", mangaId: recId, nativeId,
              chapterNumber: s(verified.number), directUrl: extractDirectUrl(verified), settings, fallbackToSeries: false,
            });
            if (fastUrl && isValidWebUrl(fastUrl)) {
              prevSourceKeyRef.current = parsedLocator.sourceKey;
              setState({
                visible: true,
                url: fastUrl,
                sourceKey: parsedLocator.sourceKey,
                sourceName: "Atsumaru",
                chapterLabel: verified.number !== undefined ? `Ch. ${verified.number}` : "",
                scanLabel: s(verified.scanlator),
              });
              rt.saveLastSeen(itemId, parsedLocator.sourceKey, {
                recordId: recId,
                chapterId: childId,
                chapterNum: verified.number !== undefined ? s(verified.number) : "",
                scanlator: s(verified.scanlator),
                url: fastUrl,
              });
              return undefined;
            }
          }
        }
      }

      (async () => {
        const [sessionQ, initialItemQ] = await Promise.all([
          sessionId
            ? rt.queryDedup(bridge, `session:${sessionId}`, `/sessions/${encodeURIComponent(sessionId)}`, { timeoutMs: 4000 })
            : Promise.resolve({ ok: false }),
          childId
            ? rt.queryDedup(bridge, `item:${childId}`, `/items/${encodeURIComponent(childId)}`, { timeoutMs: 4000 })
            : (itemId
              ? rt.queryDedup(bridge, `item:${itemId}`, `/items/${encodeURIComponent(itemId)}`, { timeoutMs: 4000 })
              : Promise.resolve({ ok: false })),
        ]);
        if (seqRef.current !== mySeq) return;

        const session = sessionQ.ok ? sessionQ.data : null;
        let mangaId = itemId || s(session && session.itemId);
        let chapterId = childId || s(session && (session.childId || session.installmentId));
        let chapter = null;

        if (childId && initialItemQ.ok && initialItemQ.data) {
          chapter = initialItemQ.data;
          if (chapter.parentId && (!mangaId || mangaId === chapterId)) mangaId = s(chapter.parentId);
        } else if (!childId && initialItemQ.ok && initialItemQ.data && initialItemQ.data.parentId) {
          chapter = initialItemQ.data;
          chapterId = itemId;
          mangaId = s(chapter.parentId);
        } else if (chapterId && chapterId !== childId) {
          const chQ = await rt.queryDedup(bridge, `item:${chapterId}`, `/items/${encodeURIComponent(chapterId)}`, { timeoutMs: 4000 });
          if (seqRef.current !== mySeq) return;
          chapter = chQ.ok ? chQ.data : null;
          if (chapter && chapter.parentId && (!mangaId || mangaId === chapterId)) mangaId = s(chapter.parentId);
        }

        if (session && (isNonWebObj(session) || (session.source && isNonWebObj(session.source)))) {
          prevSourceKeyRef.current = "local";
          setState(HIDDEN_STATE);
          if (mangaId) rt.saveLastSeen(mangaId, "local", { sourceKey: "local", url: "", recordId: "" });
          return;
        }

        let currentKey = parsedLocator.sourceKey;
        let entry = null;

        // Consult /playback-sources when the CDN host didn't identify the source or we need `entry.selected`.
        if ((!currentKey || !parsedLocator.directChapterId) && mangaId && !rt.isBroken("__playback_sources__")) {
          const tsQ = await rt.queryDedup(
            bridge,
            `ts:${mangaId}`,
            `/items/${encodeURIComponent(mangaId)}/playback-sources`,
            { breakerKey: "__playback_sources__", breakerMs: TS_BREAKER_MS, timeoutMs: 2500 }
          );
          if (seqRef.current !== mySeq) return;
          if (tsQ.ok && tsQ.data) {
            const picked = getCurrentSourceEntry(tsQ.data);
            if (!picked.currentKey || isLocalOrNonWebKey(picked.currentKey) || (picked.entry && isNonWebObj(picked.entry))) {
              prevSourceKeyRef.current = "local";
              setState(HIDDEN_STATE);
              rt.saveLastSeen(mangaId, "local", { sourceKey: "local", url: "", recordId: "" });
              return;
            }
            if (isMangaDexKey(picked.currentKey)) {
              prevSourceKeyRef.current = picked.currentKey;
              setState(HIDDEN_STATE);
              return;
            }
            if (!currentKey || currentKey === picked.currentKey) {
              currentKey = picked.currentKey;
              entry = picked.entry;
            }
          }
        }

        // Prefer the active source chosen on the main page over stale chapter identity links.
        if (!currentKey && mangaId) {
          const savedActive = rt.getLastSeen(mangaId);
          if (savedActive && savedActive.sourceKey) {
            if (isLocalOrNonWebKey(savedActive.sourceKey)) {
              prevSourceKeyRef.current = "local";
              setState(HIDDEN_STATE);
              return;
            }
            if (isMangaDexKey(savedActive.sourceKey)) {
              prevSourceKeyRef.current = savedActive.sourceKey;
              setState(HIDDEN_STATE);
              return;
            }
            currentKey = s(savedActive.sourceKey);
          }
        }

        if (!currentKey && chapterId) {
          const chLinksQ = await rt.queryDedup(bridge, `links:${chapterId}`, `/items/${encodeURIComponent(chapterId)}/links`, { timeoutMs: 3000 });
          if (seqRef.current !== mySeq) return;
          const webLink = (chLinksQ.ok ? arr(chLinksQ.data) : []).find((l) => l && l.ref && !isLocalOrNonWebKey(l.ref.providerId));
          if (webLink && webLink.ref) currentKey = s(webLink.ref.providerId);
        }

        if (!currentKey || !mangaId || isMangaDexKey(currentKey)) {
          setState(HIDDEN_STATE);
          return;
        }

        if (!entry) {
          entry = { source: currentKey, providerId: currentKey, name: getSourceName(currentKey, ""), match: {}, selected: {} };
        }

        const providerId = s(entry.providerId || currentKey);
        const sourceName = getSourceName(providerId, entry.name);
        const mangaIdOnSource = s(entry.match && entry.match.id);
        const chapterNum = extractChapterNum(chapter) || extractChapterNum(session);

        const instRes = await getInstallmentsCached(rt, bridge, mangaId, currentKey);
        if (seqRef.current !== mySeq) return;

        const savedPrefs = rt.getLastSeen(mangaId, currentKey);
        const matched = matchInstallment(instRes.list, {
          chapterId,
          chapterNum,
          entry,
          savedPrefs,
          directChapterId: parsedLocator.directChapterId,
        });

        let finalMangaId = instRes.recordId || mangaIdOnSource || (savedPrefs ? s(savedPrefs.recordId) : "");
        let finalChapterLabel = chapterNum ? `Ch. ${chapterNum}` : "";
        let finalScanLabel = "";
        let finalUrl = "";

        if (matched) {
          const nativeId = getInstNativeId(matched);
          finalMangaId = s(matched.recordId || finalMangaId);
          finalChapterLabel = chapterNum ? `Ch. ${chapterNum}` : (matched.number !== undefined ? `Ch. ${matched.number}` : "");
          finalScanLabel = s(matched.scanlator);
          finalUrl = buildChapterUrl({
            providerId, name: sourceName, mangaId: finalMangaId, nativeId,
            chapterNumber: chapterNum || s(matched.number),
            directUrl: extractDirectUrl(matched), settings, fallbackToSeries: true,
          });
        } else {
          finalUrl = buildChapterUrl({
            providerId, name: sourceName, mangaId: finalMangaId, nativeId: "",
            chapterNumber: "", directUrl: "", settings, fallbackToSeries: true,
          });
        }

        if (finalUrl && isValidWebUrl(finalUrl)) {
          prevSourceKeyRef.current = currentKey;
          setState({
            visible: true,
            url: finalUrl,
            sourceKey: currentKey,
            sourceName,
            chapterLabel: finalChapterLabel,
            scanLabel: finalScanLabel,
          });
          const patch = {
            recordId: finalMangaId,
            chapterId,
            chapterNum: chapterNum || (matched && matched.number !== undefined ? s(matched.number) : ""),
            url: finalUrl,
          };
          if (parsedLocator.directChapterId && matched && extractChapterIdPart(getInstNativeId(matched)) === parsedLocator.directChapterId) {
            patch.scanlator = s(matched.scanlator);
          }
          rt.saveLastSeen(mangaId, currentKey, patch);
        } else {
          setState(HIDDEN_STATE);
        }
      })().catch(() => {
        if (seqRef.current === mySeq) setState(HIDDEN_STATE);
      });

      return () => {
        seqRef.current++;
      };
    }, [sessionId, itemId, childId, locSig]);

    const parts = [];
    if (state.chapterLabel) parts.push(state.chapterLabel);
    parts.push(`on ${state.sourceName}`);
    const label = `Open ${parts.join(" ")}${state.scanLabel ? ` (${state.scanLabel})` : ""}`;
    const endLabel = `Open ${parts.join(" ")}`;

    function handleClick() {
      Promise.resolve(bridge.open(state.url)).catch((err) => {
        if (isCancelError(err)) return;
        const msg = err && err.message ? String(err.message) : String(err);
        if (bridge.toast) {
          bridge.toast({ message: `Could not open ${state.sourceName}: ${msg}`, tone: "error" }).catch(() => {});
        }
      });
    }

    const handleClickRef = React.useRef(handleClick);
    handleClickRef.current = handleClick;

    React.useEffect(() => {
      if (typeof document === "undefined" || typeof MutationObserver === "undefined") return undefined;
      if (!state.visible || !state.url) {
        removeEndButtons();
        return undefined;
      }

      let rafId = 0;
      const sync = () => {
        const found = findEndOfChapterCard();
        if (!found) {
          removeEndButtons();
          return;
        }
        const { card, prevBtn, backBtn } = found;
        const stale = document.querySelectorAll(`[${END_BTN_ATTR}="1"]`);
        let existing = null;
        for (let i = 0; i < stale.length; i++) {
          if (card.contains(stale[i]) && !existing) existing = stale[i];
          else stale[i].remove();
        }

        const title = `${label}\n${state.url}`;
        if (existing) {
          if (existing.dataset.mwUrl !== state.url || existing.dataset.mwLabel !== label) {
            existing.title = title;
            existing.setAttribute("aria-label", label);
            existing.dataset.mwUrl = state.url;
            existing.dataset.mwLabel = label;
            existing.textContent = endLabel;
          }
          return;
        }

        const target = findInsertionTarget(card, prevBtn, backBtn);
        if (!target) return;

        const styleRef = prevBtn || backBtn;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute(END_BTN_ATTR, "1");
        btn.className = styleRef.className;
        btn.title = title;
        btn.setAttribute("aria-label", label);
        btn.dataset.mwUrl = state.url;
        btn.dataset.mwLabel = label;
        btn.textContent = endLabel;

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          handleClickRef.current();
        });

        target.ref.insertAdjacentElement(target.where, btn);
      };

      const schedule = () => {
        if (rafId) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          sync();
        });
      };

      sync();
      const observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });

      return () => {
        observer.disconnect();
        if (rafId) window.cancelAnimationFrame(rafId);
        removeEndButtons();
      };
    }, [state.visible, state.url, label, endLabel]);

    if (!state.visible || !state.url) return null;

    return h(
      ui.Button,
      {
        type: "button",
        size: "icon",
        variant: "ghost",
        title: `${label}\n${state.url}`,
        "aria-label": label,
        onClick: handleClick,
      },
      GlobeIcon(h)
    );
  };
}
