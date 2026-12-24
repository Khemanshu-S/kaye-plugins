/*
 * Manga Webview — Caye plugin backend (Goja runtime)
 *
 * URL resolution runs directly in the trusted UI surfaces via `bridge.query`
 * for instant response and access to the active DOM source/scanlator state.
 * This backend only exposes the user's personal URL template settings.
 */

var PROVIDER_ID = "local.manga-webview:tools";

function valText(text) {
  return { kind: "text", text: String(text || "") };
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

function safeStr(v) {
  return typeof v === "string" ? v.trim() : "";
}

async function loadSettings() {
  var defaults = {
    customTemplates: ""
  };
  try {
    var rec = await caye.records.get({ key: "settings", scope: "personal" });
    var data = decodeValue(rec && rec.value);
    if (data && typeof data === "object") {
      defaults.customTemplates = safeStr(data.customTemplates);
    }
  } catch (_err) {
    // Settings record has not been saved yet — fall back to defaults.
  }
  return defaults;
}

caye.register(PROVIDER_ID, {
  action: {
    async run(_context, rawInput) {
      var payload = {};
      if (rawInput && typeof rawInput === "object") {
        var decoded = decodeValue(rawInput.input !== undefined ? rawInput.input : rawInput);
        if (decoded && typeof decoded === "object") payload = decoded;
      }

      if (safeStr(payload.mode) === "settings") {
        var settings = await loadSettings();
        return {
          kind: "object",
          object: {
            customTemplates: valText(settings.customTemplates)
          }
        };
      }

      return { kind: "object", object: {} };
    }
  }
});
