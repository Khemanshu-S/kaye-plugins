/*
 * Atsu Music — Caye plugin backend (Goja runtime)
 *
 * Fetches chapter BGM metadata from Atsumaru and serves audio bytes via an
 * authenticated action to bypass cdn.atsu.moe's same-site CORP header.
 */

var PROVIDER_ID = "local.atsu-music:tools";
var ATSU_API_ORIGIN = "https://atsu.moe";
var ATSU_CDN_ORIGIN = "https://cdn.atsu.moe";
var USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

var ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
var BGM_PATH_RE =
  /^\/static\/bgm\/[A-Za-z0-9_-]{1,64}\/[A-Za-z0-9_.-]{1,128}\.(m4a|mp3|ogg|webm|wav|aac|flac)$/i;

var AUDIO_CHUNK_BYTES = 8 * 1024 * 1024;
var MAX_AUDIO_BYTES = 64 * 1024 * 1024;
var CACHE_TTL_FOUND = 21600;
var CACHE_TTL_EMPTY = 3600;
var CACHE_PREFIX = "chapter-bgm:v1:";

var MIME_BY_EXT = {
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  webm: "audio/webm",
  wav: "audio/wav",
  aac: "audio/aac",
  flac: "audio/flac"
};

function valText(text) {
  return { kind: "text", text: String(text || "") };
}

function valNumber(num) {
  return { kind: "number", number: Number(num) };
}

function valBool(flag) {
  return { kind: "boolean", boolean: Boolean(flag) };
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
      var out = {};
      var src = value.object && typeof value.object === "object" ? value.object : {};
      var keys = Object.keys(src);
      for (var i = 0; i < keys.length; i++) {
        out[keys[i]] = decodeValue(src[keys[i]]);
      }
      return out;
    }
    default:
      return value;
  }
}

function encodeBgmResult(data) {
  var cues = Array.isArray(data && data.cues) ? data.cues : [];
  var pageMap = data && data.pageMap && typeof data.pageMap === "object" ? data.pageMap : {};

  var cueList = [];
  for (var i = 0; i < cues.length; i++) {
    var cue = cues[i];
    if (!cue || !cue.path) continue;
    cueList.push({
      kind: "object",
      object: {
        path: valText(cue.path),
        startPage: valNumber(cue.startPage),
        stopPage: valNumber(cue.stopPage)
      }
    });
  }

  var pageObj = {};
  var pageKeys = Object.keys(pageMap);
  for (var j = 0; j < pageKeys.length; j++) {
    var key = pageKeys[j];
    var num = pageMap[key];
    if (typeof num === "number" && isFinite(num)) {
      pageObj[key] = valNumber(num);
    }
  }

  return {
    kind: "object",
    object: {
      hasBgm: valBool(cueList.length > 0),
      cues: { kind: "list", list: cueList },
      pageMap: { kind: "object", object: pageObj }
    }
  };
}

function safeStr(v) {
  return typeof v === "string" ? v.trim() : "";
}

function normalizeBgmPath(rawUrl) {
  var raw = safeStr(rawUrl);
  if (!raw) return "";

  if (/^https?:\/\//i.test(raw)) {
    try {
      var parsed = new URL(raw);
      var host = parsed.hostname.toLowerCase();
      if (host !== "atsu.moe" && host !== "cdn.atsu.moe") return "";
      raw = parsed.pathname;
    } catch (_err) {
      return "";
    }
  }

  var qIdx = raw.indexOf("?");
  if (qIdx !== -1) raw = raw.slice(0, qIdx);
  var hIdx = raw.indexOf("#");
  if (hIdx !== -1) raw = raw.slice(0, hIdx);

  if (raw.indexOf("..") !== -1 || raw.indexOf("\\") !== -1) return "";
  if (!BGM_PATH_RE.test(raw)) return "";
  return raw;
}

function mimeForPath(path) {
  var m = String(path || "").match(/\.([a-z0-9]+)$/i);
  var ext = m && m[1] ? m[1].toLowerCase() : "";
  return MIME_BY_EXT[ext] || "audio/mp4";
}

function extractBaseName(imagePath) {
  var raw = safeStr(imagePath);
  if (!raw) return "";
  var qIdx = raw.indexOf("?");
  if (qIdx !== -1) raw = raw.slice(0, qIdx);
  var hIdx = raw.indexOf("#");
  if (hIdx !== -1) raw = raw.slice(0, hIdx);
  var parts = raw.split("/");
  var name = parts[parts.length - 1] || "";
  return name.toLowerCase();
}

function parseChapterResponse(bodyText) {
  var empty = { hasBgm: false, cues: [], pageMap: {} };
  if (!bodyText) return empty;

  var parsed;
  try {
    parsed = JSON.parse(bodyText);
  } catch (_err) {
    return empty;
  }

  var ch = parsed && parsed.readChapter;
  if (!ch || typeof ch !== "object") return empty;

  var rawBgm = Array.isArray(ch.bgm) ? ch.bgm : [];
  var cues = [];
  for (var i = 0; i < rawBgm.length; i++) {
    var item = rawBgm[i];
    if (!item || typeof item !== "object") continue;
    var path = normalizeBgmPath(item.url);
    if (!path) continue;
    var start = typeof item.startPage === "number" && isFinite(item.startPage) ? Math.max(0, Math.floor(item.startPage)) : 0;
    var stop = typeof item.stopPage === "number" && isFinite(item.stopPage) ? Math.floor(item.stopPage) : 999999;
    if (stop < start) stop = start;
    cues.push({
      path: path,
      startPage: start,
      stopPage: stop
    });
  }

  if (!cues.length) return empty;

  var pageMap = {};
  var pages = Array.isArray(ch.pages) ? ch.pages : [];
  for (var j = 0; j < pages.length; j++) {
    var page = pages[j];
    if (!page || typeof page !== "object") continue;
    var base = extractBaseName(page.image);
    var num = typeof page.number === "number" && isFinite(page.number) ? Math.floor(page.number) : j;
    if (base) pageMap[base] = num;
  }

  return {
    hasBgm: true,
    cues: cues,
    pageMap: pageMap
  };
}

function decodedBase64Size(b64) {
  if (!b64) return 0;
  var len = b64.length;
  var padding = 0;
  if (len >= 2 && b64.charAt(len - 1) === "=") {
    padding = b64.charAt(len - 2) === "=" ? 2 : 1;
  }
  return Math.max(0, Math.floor((len * 3) / 4) - padding);
}

function parseContentRange(headerVal) {
  var raw = safeStr(headerVal);
  if (!raw) return null;
  var m = raw.match(/^bytes\s+(\d+)-(\d+)\/(\d+|\*)$/i);
  if (!m) return null;
  var start = parseInt(m[1], 10);
  var end = parseInt(m[2], 10);
  var total = m[3] === "*" ? null : parseInt(m[3], 10);
  if (!isFinite(start) || !isFinite(end) || end < start) return null;
  if (total !== null && (!isFinite(total) || total < 0)) return null;
  return { start: start, end: end, total: total };
}

async function readCache(key) {
  try {
    var hit = await caye.cache.get({ key: key });
    if (hit && hit.kind === "text" && hit.text) {
      return JSON.parse(hit.text);
    }
  } catch (_err) {
    return null;
  }
  return null;
}

async function writeCache(key, data, ttlSeconds) {
  try {
    await caye.cache.set({
      key: key,
      value: valText(JSON.stringify(data)),
      ttlSeconds: ttlSeconds
    });
  } catch (_err) {}
}

async function getChapterBgm(mangaId, chapterId) {
  var empty = { hasBgm: false, cues: [], pageMap: {} };
  if (!ID_RE.test(mangaId) || !ID_RE.test(chapterId)) {
    return empty;
  }

  var cacheKey = CACHE_PREFIX + mangaId + ":" + chapterId;
  var cached = await readCache(cacheKey);
  if (cached && typeof cached === "object" && typeof cached.hasBgm === "boolean") {
    return cached;
  }

  var apiUrl =
    ATSU_API_ORIGIN +
    "/api/read/chapter?mangaId=" +
    encodeURIComponent(mangaId) +
    "&chapterId=" +
    encodeURIComponent(chapterId);

  var res = await caye.http({
    url: apiUrl,
    method: "GET",
    timeoutMs: 12000,
    headers: {
      Accept: "application/json",
      Referer: ATSU_API_ORIGIN + "/read/" + encodeURIComponent(mangaId) + "/" + encodeURIComponent(chapterId),
      "User-Agent": USER_AGENT
    }
  });

  if (!res || res.status === 404) {
    await writeCache(cacheKey, empty, CACHE_TTL_EMPTY);
    return empty;
  }
  if (res.status < 200 || res.status >= 300) {
    throw { code: "unavailable", message: "Atsumaru chapter API returned " + res.status };
  }

  var data = parseChapterResponse(res.body);
  await writeCache(cacheKey, data, data.hasBgm ? CACHE_TTL_FOUND : CACHE_TTL_EMPTY);
  return data;
}

async function fetchBgmAudio(rawPath, rawStart, rawEnd) {
  var bgmPath = normalizeBgmPath(rawPath);
  if (!bgmPath) {
    throw { code: "invalid", message: "Invalid BGM path." };
  }

  var start = 0;
  if (typeof rawStart === "number" && isFinite(rawStart) && rawStart >= 0) {
    start = Math.floor(rawStart);
  }
  var end = start + AUDIO_CHUNK_BYTES - 1;
  if (typeof rawEnd === "number" && isFinite(rawEnd) && rawEnd >= start) {
    end = Math.min(Math.floor(rawEnd), start + AUDIO_CHUNK_BYTES - 1);
  }

  var targetUrl = ATSU_CDN_ORIGIN + bgmPath;
  var contentType = mimeForPath(bgmPath);
  var res = await caye.http({
    url: targetUrl,
    method: "GET",
    mode: "base64",
    timeoutMs: 25000,
    headers: {
      Range: "bytes=" + start + "-" + end,
      Referer: ATSU_API_ORIGIN + "/",
      "User-Agent": USER_AGENT,
      Accept: "audio/*,*/*;q=0.8"
    }
  });

  if (res && res.status === 416 && start === 0) {
    res = await caye.http({
      url: targetUrl,
      method: "GET",
      mode: "base64",
      timeoutMs: 25000,
      headers: {
        Referer: ATSU_API_ORIGIN + "/",
        "User-Agent": USER_AGENT,
        Accept: "audio/*,*/*;q=0.8"
      }
    });
  }

  if (!res || res.status < 200 || res.status >= 300) {
    var status = res && res.status ? res.status : 502;
    throw { code: "unavailable", message: "Atsumaru CDN returned HTTP " + status };
  }

  var b64 = res.bodyBase64 || "";
  if (!b64) {
    throw { code: "unavailable", message: "Empty chapter music response." };
  }

  var byteLen = decodedBase64Size(b64);
  if (byteLen > MAX_AUDIO_BYTES) {
    throw { code: "unavailable", message: "Chapter music track exceeds 64 MiB limit." };
  }

  var contentRange = res.headers ? res.headers["content-range"] : "";
  var range = res.status === 206 ? parseContentRange(contentRange) : null;
  if (range && range.total !== null && range.total > MAX_AUDIO_BYTES) {
    throw { code: "unavailable", message: "Chapter music track exceeds 64 MiB limit." };
  }

  var out = {
    mime: valText(contentType),
    base64: valText(b64),
    size: valNumber(byteLen),
    status: valNumber(res.status)
  };
  if (range) {
    out.start = valNumber(range.start);
    out.end = valNumber(range.end);
    if (range.total !== null) out.total = valNumber(range.total);
  } else {
    out.start = valNumber(0);
    out.end = valNumber(Math.max(0, byteLen - 1));
    out.total = valNumber(byteLen);
  }

  return {
    kind: "object",
    object: out
  };
}

caye.register(PROVIDER_ID, {
  action: {
    async run(_context, rawInput) {
      var payload = {};
      if (rawInput && typeof rawInput === "object") {
        var decoded = decodeValue(rawInput.input !== undefined ? rawInput.input : rawInput);
        if (decoded && typeof decoded === "object") payload = decoded;
      }

      if (safeStr(payload.mode) === "audio") {
        return await fetchBgmAudio(payload.path, payload.start, payload.end);
      }

      var mangaId = safeStr(payload.mangaId);
      var chapterId = safeStr(payload.chapterId);
      if (!mangaId || !chapterId) {
        return encodeBgmResult({ hasBgm: false, cues: [], pageMap: {} });
      }

      var data = await getChapterBgm(mangaId, chapterId);
      return encodeBgmResult(data);
    }
  }
});
