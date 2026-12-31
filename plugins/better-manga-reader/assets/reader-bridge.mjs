/**
 * Better Manga Reader — `reader_overlays` bridge.
 *
 * Publishes `ReaderSlotContext`, chapter pages, `bridge.reader`,
 * `bridge.storage`, and offscreen `host.ui.Switch` probes for native styling.
 */

const BRIDGE_KEY = "__bmrReaderBridge";
const CONTEXT_EVENT = "bmr:reader-context";
const PAGES_EVENT = "bmr:reader-pages";
const PROBE_EVENT = "bmr:switch-probe";

const PROBE_CONTAINER_STYLE = {
  position: "fixed",
  left: "-9999px",
  top: "0px",
  width: "auto",
  height: "auto",
  overflow: "visible",
  opacity: 0,
  visibility: "hidden",
  pointerEvents: "none",
  display: "flex",
  gap: "8px",
};

function noop() {}

function normalizePageList(raw) {
  const arr = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.pages)
      ? raw.pages
      : Array.isArray(raw?.items)
        ? raw.items
        : null;
  if (!arr || arr.length === 0) return null;

  const out = [];
  for (let i = 0; i < arr.length; i += 1) {
    const entry = arr[i];
    if (typeof entry === "string") {
      if (entry) out.push({ index: i, id: String(i), url: entry });
      continue;
    }
    if (!entry || typeof entry !== "object") continue;
    const rawUrl = entry.url || entry.src || entry.href || entry.imageUrl || entry.pageUrl || "";
    const url = typeof rawUrl === "string" ? rawUrl : "";
    const id = entry.id != null ? String(entry.id) : String(i);
    if (url || id) {
      out.push({
        index: typeof entry.index === "number" && Number.isFinite(entry.index) ? entry.index : i,
        id,
        url,
      });
    }
  }
  return out.length > 0 ? out : null;
}

function getOrCreateBridge() {
  if (!window[BRIDGE_KEY] || typeof window[BRIDGE_KEY] !== "object") {
    window[BRIDGE_KEY] = {
      context: null,
      pages: null,
      pagesSessionKey: "",
      readerCmd: null,
      storage: null,
      switchOff: null,
      switchOn: null,
      ownerToken: null,
      updatedAt: 0,
    };
  }
  return window[BRIDGE_KEY];
}

export default function surface(host) {
  const { React, ui, bridge: hostBridge } = host;
  const h = React.createElement;
  const Switch = ui && ui.Switch ? ui.Switch : null;

  return function ReaderBridge({ context }) {
    const offWrapRef = React.useRef(null);
    const onWrapRef = React.useRef(null);
    const tokenRef = React.useRef(null);
    if (!tokenRef.current) {
      tokenRef.current = Symbol("bmr-bridge");
    }

    // Publish authoritative reader context whenever Caye updates it.
    React.useEffect(() => {
      const bridge = getOrCreateBridge();
      bridge.ownerToken = tokenRef.current;
      bridge.context = context || null;
      bridge.readerCmd = typeof hostBridge?.reader === "function" ? hostBridge.reader : null;
      bridge.storage = hostBridge?.storage || null;
      bridge.updatedAt = Date.now();
      window.dispatchEvent(new CustomEvent(CONTEXT_EVENT, { detail: bridge.context }));
    }, [
      context?.sessionId,
      context?.itemId,
      context?.childId,
      context?.direction,
      context?.mode,
      context?.pageIndex,
      context?.pageCount,
      context?.behaviors,
    ]);

    // Fetch chapter page list once per session for preloading and crop analysis.
    React.useEffect(() => {
      const sessionId = context?.sessionId;
      if (!sessionId || typeof hostBridge?.session !== "function") {
        const bridge = getOrCreateBridge();
        if (bridge.ownerToken === tokenRef.current && bridge.pages !== null) {
          bridge.pages = null;
          bridge.pagesSessionKey = "";
          window.dispatchEvent(new CustomEvent(PAGES_EVENT, { detail: null }));
        }
        return;
      }

      const sessionKey = `${sessionId}|${context?.itemId || ""}|${context?.childId || ""}`;
      const existing = getOrCreateBridge();
      if (existing.pagesSessionKey === sessionKey && existing.pages) {
        return;
      }

      let cancelled = false;
      let retryTimer = 0;
      let attempts = 0;
      const MAX_ATTEMPTS = 3;
      const RETRY_DELAY_MS = 1500;
      existing.pages = null;
      existing.pagesSessionKey = sessionKey;
      window.dispatchEvent(new CustomEvent(PAGES_EVENT, { detail: null }));

      const fetchPages = () => {
        if (cancelled) return;
        attempts += 1;
        Promise.resolve(
          hostBridge.session({
            sessionId,
            op: "read",
            resource: "pages",
          })
        )
          .then((raw) => {
            if (cancelled) return;
            const bridge = getOrCreateBridge();
            if (bridge.ownerToken !== tokenRef.current || bridge.pagesSessionKey !== sessionKey) return;
            const normalized = normalizePageList(raw);
            bridge.pages = normalized;
            bridge.updatedAt = Date.now();
            window.dispatchEvent(new CustomEvent(PAGES_EVENT, { detail: normalized }));
          })
          .catch(() => {
            if (cancelled) return;
            const bridge = getOrCreateBridge();
            if (bridge.ownerToken !== tokenRef.current || bridge.pagesSessionKey !== sessionKey) return;
            // Clear key so future context updates can retry, and schedule bounded retries.
            if (attempts < MAX_ATTEMPTS) {
              retryTimer = window.setTimeout(() => {
                retryTimer = 0;
                fetchPages();
              }, RETRY_DELAY_MS);
            } else {
              bridge.pagesSessionKey = "";
            }
          });
      };

      fetchPages();

      return () => {
        cancelled = true;
        if (retryTimer) {
          window.clearTimeout(retryTimer);
          retryTimer = 0;
        }
      };
    }, [context?.sessionId, context?.itemId, context?.childId]);

    // Publish off/on ui.Switch probes once mounted.
    React.useEffect(() => {
      const bridge = getOrCreateBridge();
      bridge.ownerToken = tokenRef.current;
      bridge.readerCmd = typeof hostBridge?.reader === "function" ? hostBridge.reader : null;
      bridge.storage = hostBridge?.storage || null;
      bridge.switchOff = offWrapRef.current;
      bridge.switchOn = onWrapRef.current;
      bridge.updatedAt = Date.now();
      window.dispatchEvent(new CustomEvent(PROBE_EVENT));

      return () => {
        if (bridge.ownerToken === tokenRef.current) {
          bridge.context = null;
          bridge.pages = null;
          bridge.pagesSessionKey = "";
          bridge.readerCmd = null;
          bridge.storage = null;
          bridge.switchOff = null;
          bridge.switchOn = null;
          bridge.ownerToken = null;
          bridge.updatedAt = Date.now();
          window.dispatchEvent(new CustomEvent(CONTEXT_EVENT, { detail: null }));
          window.dispatchEvent(new CustomEvent(PAGES_EVENT, { detail: null }));
        }
      };
    }, []);

    if (!Switch) return null;

    return h(
      "div",
      {
        "data-bmr-root": "",
        "aria-hidden": "true",
        inert: "",
        style: PROBE_CONTAINER_STYLE,
      },
      h(
        "div",
        { ref: offWrapRef, "data-bmr-probe": "off" },
        h(Switch, {
          checked: false,
          onCheckedChange: noop,
          tabIndex: -1,
          "aria-hidden": true,
        })
      ),
      h(
        "div",
        { ref: onWrapRef, "data-bmr-probe": "on" },
        h(Switch, {
          checked: true,
          onCheckedChange: noop,
          tabIndex: -1,
          "aria-hidden": true,
        })
      )
    );
  };
}
