/**
 * Manga Webview — Main manga page surface (`item_details`)
 *
 * Adds an "Open on <Source>" button below the synopsis on manga pages and
 * Quick View modals. Opens the series page in an external browser for
 * supported web sources (or custom URL templates) and hides itself for
 * local library and torrent sources.
 *
 * Standalone Blob ES module; shares caches and circuit breakers with
 * `reader-webview.mjs` via a global singleton.
 */

const ACTION_ID = "local.manga-webview:resolve-webview";
const RUNTIME_SYM = Symbol.for("local.manga-webview:runtime:v1");
const LAST_SEEN_KEY = "local.manga-webview:lastSeen:v1";

const MAX_CONCURRENT = 2; // Avoid starving Caye UI requests.
const PROVIDER_BREAKER_MS = 20 * 1000;
const TS_BREAKER_MS = 45 * 1000;
const INST_TTL_MS = 5 * 60 * 1000;
const CHILDREN_TTL_MS = 90 * 1000;
const SETTINGS_TTL_MS = 60 * 1000;
const MAX_LAST_SEEN = 200;
const MAX_CHILDREN_PAGES = 3;

const NON_WEB_ORIGINS = { torrent: true, file: true, artifact: true, local: true, library: true, disk: true };
const NON_WEB_KEYWORDS = [
  "torrent", "magnet", "nyaa", "qbittorrent", "transmission", "deluge",
  "rtorrent", "aria2", "debrid", "real-debrid", "alldebrid", "torbox",
  "local-file", "localfile", "local_file", "filesystem", "cbz", "cbr"
];
const DIRECT_MEDIA_RE = /\.(?:jpe?g|png|webp|gif|avif|bmp|svg|cbz|cbr|cb7|zip|rar|7z|pdf|epub|torrent|mkv|mp4|webm|m3u8)(?:[?#]|$)/i;

// ---------------------------------------------------------------------------
// Supported source registry (series URLs & CDN matchers)
// ---------------------------------------------------------------------------

const SOURCES = [
  {
    key: "backreef.atsumaru:source",
    name: "Atsumaru",
    match: ["atsumaru", "atsu.moe"],
    cdn: /atsu\.moe|atsumaru/i,
    seriesUrl: (mId) => `https://atsu.moe/manga/${encSeg(mId)}`,
  },
  {
    key: "backreef.weebcentral:source",
    name: "WeebCentral",
    match: ["weebcentral", "weeb-central", "weeb central"],
    cdn: /weebcentral|planeptune|compsci88|lowee\.us|leanbox\.us|lastation\.us|mangasee/i,
    seriesUrl: (mId) => {
      const m = mId.replace(/^\/+/, "");
      return /^series\//i.test(m) ? `https://weebcentral.com/${encSeg(m)}` : `https://weebcentral.com/series/${encSeg(m)}`;
    },
  },
  {
    key: "backreef.fanfox:source",
    name: "FanFox",
    match: ["fanfox"],
    cdn: /fanfox/i,
    seriesUrl: (mId) => `https://m.fanfox.net/manga/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}`,
  },
  {
    key: "backreef.komiku:source",
    name: "Komiku",
    match: ["komiku"],
    cdn: /komiku|mangaku\.top/i,
    seriesUrl: (mId) => `https://komiku.org/manga/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}/`,
  },
  {
    key: "backreef.kuramanga:source",
    name: "KuraManga",
    match: ["kuramanga"],
    cdn: /kuramanga/i,
    seriesUrl: (mId) => `https://kuramanga.com/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}`,
  },
  {
    key: "backreef.mangaball:source",
    name: "MangaBall",
    match: ["mangaball"],
    cdn: /mangaball|poke-black-and-white\.net/i,
    seriesUrl: (mId) => `https://mangaball.net/title-detail/${encodeURIComponent(mId)}`,
  },
  {
    key: "backreef.mangabuddy:source",
    name: "MangaBuddy",
    match: ["mangabuddy", "mangak.io"],
    cdn: /mangak\.io|mangabuddy/i,
    seriesUrl: (mId, extra) => {
      const instPath = s(extra && extra.sampleChapterNativeId).replace(/^\/+/, "");
      const m = instPath.match(/^(titles\/[^/]+)\//i);
      if (m && m[1]) return `https://mangak.io/${encSeg(m[1])}`;
      const hashId = mId.split(":::")[0].trim();
      return hashId ? `https://mangak.io/titles/${encodeURIComponent(hashId)}` : "";
    },
  },
  {
    key: "backreef.mangafire:source",
    name: "MangaFire",
    match: ["mangafire"],
    cdn: /mangafire/i,
    seriesUrl: (mId) => `https://mangafire.to/title/${encodeURIComponent(mId)}`,
  },
  {
    key: "backreef.mangaflix:source",
    name: "MangaFlix",
    match: ["mangaflix"],
    cdn: /mangaflix/i,
    seriesUrl: (mId) => `https://mangaflix.net/manga/${encodeURIComponent(mId)}`,
  },
  {
    key: "backreef.mangafreak:source",
    name: "MangaFreak",
    match: ["mangafreak"],
    cdn: /mangafreak/i,
    seriesUrl: (mId) => `https://ww3.mangafreak.me/Manga/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}`,
  },
  {
    key: "backreef.mangakatana:source",
    name: "MangaKatana",
    match: ["mangakatana"],
    cdn: /mangakatana/i,
    seriesUrl: (mId) => `https://mangakatana.com/manga/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}`,
  },
  {
    key: "backreef.mangalib:source",
    name: "MangaLib",
    match: ["mangalib"],
    cdn: /mangalib|imglib\.info|cdnrulib\.link|cdnlibs\.org/i,
    seriesUrl: (mId) => `https://mangalib.org/ru/manga/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}`,
  },
  {
    key: "backreef.mangapill:source",
    name: "Mangapill",
    match: ["mangapill"],
    cdn: /mangapill|readdetectiveconan\.com/i,
    seriesUrl: (mId) => `https://mangapill.com/manga/${encSeg(mId.replace(/\$/g, "/"))}`,
  },
  {
    key: "backreef.mangas-origines:source",
    name: "Mangas Origines",
    match: ["mangas-origines", "mangas origines", "mangasorigines"],
    cdn: /mangas-origines/i,
    seriesUrl: (mId) => `https://mangas-origines.fr/oeuvre/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}/`,
  },
  {
    key: "backreef.mangataro:source",
    name: "MangaTaro",
    match: ["mangataro"],
    cdn: /mangataro/i,
    seriesUrl: (mId) => {
      const slug = splitPipe(mId)[1];
      return slug ? `https://mangataro.org/manga/${encSeg(slug)}` : "";
    },
  },
  {
    key: "backreef.mangaunion:source",
    name: "MangaUnion",
    match: ["mangaunion"],
    cdn: /mangaunion|cdn\.budgethosting\.online/i,
    seriesUrl: (mId) => `https://mangaunion.com/manga/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}`,
  },
  {
    key: "backreef.mynimekumanga:source",
    name: "MyNimeKu (Manga)",
    match: ["mynimekumanga", "mynimeku"],
    cdn: /mynimeku/i,
    seriesUrl: (mId) => `https://www.mynimeku.com/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}/`,
  },
  {
    key: "backreef.nihonkuni:source",
    name: "NihonKuni",
    match: ["nihonkuni"],
    cdn: /nihonkuni/i,
    seriesUrl: (mId) => `https://nihonkuni.com/${encPathWithQuery(mId)}`,
  },
  {
    key: "backreef.zazaza:source",
    name: "ZazaZa",
    match: ["zazaza"],
    cdn: /zazaza/i,
    seriesUrl: (mId) => `https://b.zazaza.me/${encSeg(mId.replace(/^\/+|\/+$/g, ""))}`,
  },
  {
    key: "backreef.mangadex:source",
    name: "MangaDex",
    match: ["mangadex", "manga dex"],
    cdn: /mangadex/i,
    seriesUrl: (mId) => `https://mangadex.org/title/${encSeg(mId)}`,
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

function isNonWebObj(obj) {
  if (!obj || typeof obj !== "object") return false;
  const origin = s(obj.origin || obj.sourceType || obj.delivery || obj.kind).toLowerCase();
  if (NON_WEB_ORIGINS[origin]) return true;
  if (obj.torrent && typeof obj.torrent === "object") return true;
  if (typeof obj.magnet === "string" && obj.magnet.trim()) return true;
  if (obj.local === true || obj.isLocal === true || obj.isTorrent === true) return true;
  const hint = s(obj.providerId || obj.source || obj.sourceId || obj.name);
  return Boolean(hint && isLocalOrNonWebKey(hint));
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
// Source naming & series URL construction
// ---------------------------------------------------------------------------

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

function applyTemplate(template, mangaId) {
  if (!template || !mangaId) return "";
  const out = template.replace(/\{(mangaId|seriesId)\}/g, () => encSeg(mangaId));
  if (/\{(?:mangaId|chapterId|chapterNumber|nativeId|seriesId)\}/.test(out)) return "";
  return isValidWebUrl(out) ? out : "";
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

function sniffSourceFromPageId(pageId) {
  const low = s(pageId).toLowerCase();
  if (!low || !/^https?:\/\//i.test(low)) return "";
  for (const src of SOURCES) {
    if (src.cdn && src.cdn.test(low)) return src.key;
  }
  return "";
}

function buildSeriesUrl({ providerId, name, mangaId, settings, extra }) {
  const mId = s(mangaId);
  if (!mId) return "";
  if (isValidWebUrl(mId)) return mId;

  const hay = (s(providerId) + " " + s(name)).toLowerCase();
  for (const rule of parseCustomRules(settings && settings.customTemplates)) {
    if (hay.includes(rule.match)) {
      const u = applyTemplate(rule.template, mId);
      if (u) return u;
    }
  }

  const src = findSource(hay);
  return src ? src.seriesUrl(mId, extra) : "";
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

// ---------------------------------------------------------------------------
// Scoped DOM detection (three-state: web | non-web | absent)
// ---------------------------------------------------------------------------

/** Confines DOM queries to the current modal or page so background titles never bleed through. */
function getScopeRoot(containerEl) {
  if (typeof document === "undefined") return null;
  if (containerEl && containerEl.closest) {
    const boundary = containerEl.closest("[role='dialog'], [aria-modal='true'], [data-radix-dialog-content], main");
    if (boundary) return boundary;
  }
  return document.body || null;
}

function cleanControlText(el) {
  if (!el) return "";
  const raw = (el.getAttribute && el.getAttribute("aria-label")) || el.innerText || el.textContent || "";
  return s(raw)
    .replace(/\s+/g, " ")
    .replace(/[▾▼▸►⌄]+/g, "")
    .replace(/\s*\(\d+\)\s*$/, "")
    .trim();
}

function detectDomSource(containerEl) {
  const root = getScopeRoot(containerEl);
  if (!root) return { kind: "absent", root: null, toolbarEl: null };

  const selector = "button, [role='combobox'], [aria-haspopup='menu'], [aria-haspopup='listbox']";
  const matchRe = /(?:read|watch|play|stream|source)\s+from\s+([^\r\n]+)/i;

  for (const btn of root.querySelectorAll(selector)) {
    if (!btn || (containerEl && containerEl.contains(btn))) continue;
    // Ignore open dropdown portal menus.
    if (btn.closest && btn.closest("[role='option'], [role='menuitem'], [role='listbox']")) continue;
    const text = cleanControlText(btn);
    if (!text || text.length > 100) continue;
    const m = text.match(matchRe);
    if (!m || !m[1]) continue;

    const label = m[1].trim();
    if (!label) continue;
    const low = label.toLowerCase();
    const toolbarEl = (btn.parentElement && btn.parentElement.parentElement) || btn.parentElement || root;

    if (isLocalOrNonWebKey(low)) return { kind: "non-web", name: label, root, toolbarEl };
    const matched = findSource(low);
    if (matched) {
      return { kind: "web", sourceKey: matched.key, name: matched.name, root, toolbarEl };
    }
    return { kind: "web", sourceKey: "", name: label, root, toolbarEl };
  }

  return { kind: "absent", root, toolbarEl: null };
}

/** Reads the active scanlator dropdown text when it matches a known installment group. */
function detectDomScanlator(installments, containerEl, toolbarEl) {
  if (!Array.isArray(installments) || !installments.length) return "";
  const searchRoot = toolbarEl || getScopeRoot(containerEl);
  if (!searchRoot) return "";

  const known = new Set();
  for (const inst of installments) {
    if (!inst) continue;
    const sc = normSlug(inst.scanlator);
    if (sc) known.add(sc);
    const dk = decodeInstKey(inst.key);
    const rawScope = s((dk && dk.scope) || "").toLowerCase();
    const parts = rawScope.split(":");
    const scopeScan = normSlug(parts.length > 1 ? parts.slice(1).join(":") : rawScope);
    if (scopeScan) known.add(scopeScan);
  }
  if (!known.size) return "";

  const selector = "button, [role='combobox'], [aria-haspopup='listbox'], [aria-haspopup='menu']";
  for (const btn of searchRoot.querySelectorAll(selector)) {
    if (!btn || (containerEl && containerEl.contains(btn))) continue;
    if (btn.closest && btn.closest("[role='option'], [role='menuitem'], [role='listbox']")) continue;
    const text = cleanControlText(btn);
    if (!text || text.length > 80 || /^read\s+from\b/i.test(text) || /^chapter\s+\d/i.test(text)) continue;
    const slug = normSlug(text);
    if (known.has(slug)) return slug;
  }
  return "";
}

// ---------------------------------------------------------------------------
// Cached API lookups
// ---------------------------------------------------------------------------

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

/** Last-resort source discovery by inspecting `personal.resume.pageId` host when DOM and server are absent. */
async function sniffSourceFromChildren(rt, bridge, itemId) {
  const cached = rt.childrenCache.get(itemId);
  if (cached && (Date.now() - cached.fetchedAt) < CHILDREN_TTL_MS) {
    return sniffSourceFromPageId(cached.progress && cached.progress.resumePageId);
  }

  let cursor = "";
  let resumePageId = "";
  for (let i = 0; i < MAX_CHILDREN_PAGES; i++) {
    const q = await rt.queryDedup(
      bridge,
      `children:${itemId}:${cursor || "first"}`,
      `/items/${encodeURIComponent(itemId)}/children`,
      { params: cursor ? { limit: 100, cursor } : { limit: 100 }, timeoutMs: 5000 }
    );
    if (!q.ok || !q.data) break;
    const pageItems = arr(q.data);
    for (const ch of pageItems) {
      const pageId = s(ch && ch.personal && ch.personal.resume && ch.personal.resume.pageId);
      if (pageId) {
        resumePageId = pageId;
        break;
      }
    }
    if (resumePageId) break;
    const next = s(q.data.page && q.data.page.nextCursor);
    if (!next || next === cursor || !pageItems.length) break;
    cursor = next;
  }

  rt.childrenCache.set(itemId, { progress: { resumePageId }, fetchedAt: Date.now() });
  return sniffSourceFromPageId(resumePageId);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

function GlobeIcon(h) {
  return h(
    "svg",
    {
      width: 15, height: 15, viewBox: "0 0 24 24", fill: "none",
      stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round",
      "aria-hidden": "true", className: "shrink-0",
    },
    h("circle", { cx: 12, cy: 12, r: 10 }),
    h("path", { d: "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" }),
    h("path", { d: "M2 12h20" })
  );
}

const HIDDEN_STATE = { visible: false, url: "", sourceName: "" };

export default function surface({ React, ui, bridge }) {
  const h = React.createElement;
  const rt = getRuntime();

  return function ItemWebviewButton({ context }) {
    const [state, setState] = React.useState(HIDDEN_STATE);
    const containerRef = React.useRef(null);
    const seqRef = React.useRef(0); // Discards stale async resolutions.
    const lastSigRef = React.useRef("");
    const itemId = s((context && context.itemId) || (context && context.target && context.target.itemId));

    const resolve = React.useCallback(async (mySeq, allowTsQuery) => {
      if (!itemId) {
        setState(HIDDEN_STATE);
        return;
      }

      const settings = rt.getSettings(bridge);
      const dom = detectDomSource(containerRef.current);

      // Explicit local/torrent source in DOM -> hide immediately.
      if (dom.kind === "non-web") {
        lastSigRef.current = `nonweb:${dom.name}`;
        rt.saveLastSeen(itemId, "local", { sourceKey: "local", url: "", recordId: "" });
        if (seqRef.current === mySeq) setState(HIDDEN_STATE);
        return;
      }

      // Keep the button hidden for unrecognized web sources instead of falling back to cached state.
      if (dom.kind === "web" && !dom.sourceKey) {
        lastSigRef.current = `unknown-web:${dom.name}`;
        if (!allowTsQuery || rt.isBroken("__playback_sources__")) {
          if (seqRef.current === mySeq) setState(HIDDEN_STATE);
          return;
        }
      }

      let currentKey = dom.kind === "web" ? dom.sourceKey : "";
      let entry = currentKey ? { source: currentKey, providerId: currentKey, name: dom.name, match: {} } : null;
      let mangaIdOnSource = "";

      if (currentKey) {
        const cachedForDom = rt.installmentsCache.get(`${itemId}:${currentKey}`);
        const preScan = cachedForDom ? detectDomScanlator(cachedForDom.list, containerRef.current, dom.toolbarEl) : "";
        lastSigRef.current = `${currentKey}|${preScan}`;
      }

      // Fallback to /playback-sources only when DOM didn't identify the source and the breaker is closed.
      if (!currentKey && allowTsQuery && !rt.isBroken("__playback_sources__")) {
        const tsQ = await rt.queryDedup(
          bridge,
          `ts:${itemId}`,
          `/items/${encodeURIComponent(itemId)}/playback-sources`,
          { breakerKey: "__playback_sources__", breakerMs: TS_BREAKER_MS, timeoutMs: 2500 }
        );
        if (seqRef.current !== mySeq) return;
        if (tsQ.ok && tsQ.data) {
          const picked = getCurrentSourceEntry(tsQ.data);
          if (!picked.currentKey || isLocalOrNonWebKey(picked.currentKey) || (picked.entry && isNonWebObj(picked.entry))) {
            lastSigRef.current = `nonweb:${picked.currentKey}`;
            rt.saveLastSeen(itemId, "local", { sourceKey: "local", url: "", recordId: "" });
            setState(HIDDEN_STATE);
            return;
          }
          currentKey = picked.currentKey;
          entry = picked.entry;
          mangaIdOnSource = s(entry && entry.match && entry.match.id);
        }
      }

      // Fallback to previously seen active source (only when DOM source is absent).
      const savedAny = rt.getLastSeen(itemId);
      if (!currentKey && dom.kind === "absent" && savedAny && savedAny.sourceKey) {
        if (isLocalOrNonWebKey(savedAny.sourceKey)) {
          if (seqRef.current === mySeq) setState(HIDDEN_STATE);
          return;
        }
        currentKey = savedAny.sourceKey;
        entry = { source: currentKey, providerId: currentKey, name: getSourceName(currentKey, ""), match: { id: savedAny.recordId || "" } };
        mangaIdOnSource = s(savedAny.recordId);
      }

      // Final fallback: sniff the CDN host from a chapter's `personal.resume.pageId`.
      if (!currentKey) {
        const sniffed = await sniffSourceFromChildren(rt, bridge, itemId);
        if (seqRef.current !== mySeq) return;
        if (!sniffed) {
          setState(HIDDEN_STATE);
          return;
        }
        currentKey = sniffed;
        entry = { source: currentKey, providerId: currentKey, name: getSourceName(currentKey, ""), match: {} };
      }

      const providerId = s((entry && entry.providerId) || currentKey);
      const sourceName = getSourceName(providerId, (entry && entry.name) || dom.name);
      const saved = rt.getLastSeen(itemId, currentKey);
      const knownRecordId = mangaIdOnSource || (saved ? s(saved.recordId) : "");

      // Render immediately when we already know the series ID.
      if (knownRecordId) {
        const fastUrl = buildSeriesUrl({ providerId, name: sourceName, mangaId: knownRecordId, settings });
        if (fastUrl && isValidWebUrl(fastUrl) && seqRef.current === mySeq) {
          setState({ visible: true, url: fastUrl, sourceName });
        }
      }

      // Refresh installments cache to resolve missing recordId and warm the reader cache.
      const instRes = await getInstallmentsCached(rt, bridge, itemId, currentKey);
      if (seqRef.current !== mySeq) return;

      const recordId = instRes.recordId || knownRecordId;
      const sampleInst = instRes.list && instRes.list.find((x) => x && (x.key || x.nativeId));
      const sampleDk = sampleInst ? decodeInstKey(sampleInst.key) : null;
      const extra = { sampleChapterNativeId: s((sampleDk && sampleDk.nativeId) || (sampleInst && sampleInst.nativeId)) };
      const scanlator = detectDomScanlator(instRes.list, containerRef.current, dom.toolbarEl);
      lastSigRef.current = `${currentKey}|${scanlator}`;

      const finalUrl = buildSeriesUrl({ providerId, name: sourceName, mangaId: recordId, settings, extra });
      if (finalUrl && isValidWebUrl(finalUrl)) {
        const patch = { recordId, url: finalUrl };
        if (dom.kind === "web" && dom.toolbarEl) patch.scanlator = scanlator;
        rt.saveLastSeen(itemId, currentKey, patch);
        setState({ visible: true, url: finalUrl, sourceName });
      } else {
        setState(HIDDEN_STATE);
      }
    }, [itemId]);

    React.useEffect(() => {
      if (!itemId) {
        setState(HIDDEN_STATE);
        return undefined;
      }

      const alive = { current: true };
      const initialSeq = ++seqRef.current;
      let rafId = 0;
      let postClickTimer = 0;
      let observer = null;
      let observedRoot = null;

      const checkDomChange = () => {
        if (!alive.current) return;
        const dom = detectDomSource(containerRef.current);
        if (dom.kind === "non-web") {
          if (lastSigRef.current !== `nonweb:${dom.name}`) resolve(++seqRef.current, false);
          return;
        }
        if (dom.kind === "web") {
          if (!dom.sourceKey) {
            if (lastSigRef.current !== `unknown-web:${dom.name}`) resolve(++seqRef.current, true);
            return;
          }
          const cached = rt.installmentsCache.get(`${itemId}:${dom.sourceKey}`);
          const scan = cached ? detectDomScanlator(cached.list, containerRef.current, dom.toolbarEl) : "";
          if (`${dom.sourceKey}|${scan}` !== lastSigRef.current) {
            resolve(++seqRef.current, false);
          }
        }
      };

      setState(HIDDEN_STATE);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (!alive.current) return;
        if (seqRef.current === initialSeq) resolve(initialSeq, true);

        const root = getScopeRoot(containerRef.current);
        if (root && typeof MutationObserver !== "undefined") {
          observedRoot = root;
          observer = new MutationObserver(() => {
            if (rafId || !alive.current) return;
            rafId = requestAnimationFrame(() => {
              rafId = 0;
              checkDomChange();
            });
          });
          observer.observe(root, { childList: true, subtree: true, characterData: true });
        }
      });

      const onPointerUp = (ev) => {
        const btn = ev && ev.target && ev.target.closest ? ev.target.closest("button, [role='menuitem'], [role='option']") : null;
        if (!btn) return;
        const txt = s(btn.textContent).toLowerCase();
        if (txt.includes("read from") || txt.includes("local") || Boolean(findSource(txt))) {
          rt.clearBreaker();
        }
        if (btn.matches && btn.matches("[role='menuitem'], [role='option']")) {
          if (postClickTimer) clearTimeout(postClickTimer);
          postClickTimer = setTimeout(() => {
            postClickTimer = 0;
            checkDomChange();
          }, 120);
        }
      };
      document.addEventListener("pointerup", onPointerUp, true);

      return () => {
        alive.current = false;
        seqRef.current++;
        if (rafId) cancelAnimationFrame(rafId);
        if (postClickTimer) clearTimeout(postClickTimer);
        if (observer && observedRoot) observer.disconnect();
        document.removeEventListener("pointerup", onPointerUp, true);
      };
    }, [itemId, resolve]);

    if (!state.visible || !state.url) {
      return h("div", { ref: containerRef, style: { display: "none" } });
    }

    function handleClick() {
      Promise.resolve(bridge.open(state.url)).catch((err) => {
        if (isCancelError(err)) return;
        const msg = err && err.message ? String(err.message) : String(err);
        if (bridge.toast) {
          bridge.toast({ message: `Could not open ${state.sourceName}: ${msg}`, tone: "error" }).catch(() => {});
        }
      });
    }

    const label = `Open on ${state.sourceName}`;
    return h(
      "div",
      { ref: containerRef, className: "flex items-center gap-2 py-0.5" },
      h(
        ui.Button,
        {
          type: "button",
          size: "sm",
          variant: "secondary",
          title: `${label}\n${state.url}`,
          "aria-label": label,
          onClick: handleClick,
          className: "h-8 gap-1.5 rounded-full px-3.5 text-xs font-medium",
        },
        GlobeIcon(h),
        h("span", null, label)
      )
    );
  };
}
