/**
 * Better Manga Reader — `page` surface.
 *
 * Enhances Caye's manga reader popover, zoom stepper, page transitions,
 * tap zones, crop borders, and custom filters.
 */

const BRIDGE_DEFAULTS_KEY = "defaults:v1";
const BRIDGE_ACTIVE_TAB_KEY = "active-tab:v1";
const BRIDGE_PROFILES_KEY = "color-profiles:v1";
const DEFAULTS_EVENT = "bmr:defaults-changed";
const COLOR_PROFILES_EVENT = "bmr:color-profiles-changed";

const DEFAULT_FILTER_COLOR = {
  r: 255,
  g: 180,
  b: 80,
  a: 25,
  blend: "multiply",
};

const BLEND_MODES = [
  { value: "normal", label: "Default" },
  { value: "multiply", label: "Multiply" },
  { value: "screen", label: "Screen" },
  { value: "overlay", label: "Overlay" },
  { value: "lighten", label: "Lighten" },
  { value: "darken", label: "Darken" },
  { value: "color-dodge", label: "Dodge" },
  { value: "color-burn", label: "Burn" },
];
const BLEND_MODE_LABELS = Object.fromEntries(BLEND_MODES.map((m) => [m.value, m.label]));
const VALID_BLEND_MODES = new Set(BLEND_MODES.map((m) => m.value));

const DEFAULT_SETTINGS = {
  activeTab: "reading", // "reading" | "general" | "filters" (global UI tab)
  defaultTab: "last", // "last" | "reading" | "general" | "filters" (global default opening tab)
  background: "auto", // "auto" | "black" | "gray" | "white"
  showPageNumber: true,
  keepScreenOn: false,
  autoScrollEnabled: false,
  autoScrollSpeed: 60, // 10..400 (px/s in continuous mode)
  autoScrollPageDelay: 5, // 1..60 (seconds in paged/spread mode)
  animateTransitions: false,
  transitionStyle: "slide", // "slide" | "stack" | "crossfade" | "zoom"
  tapZoneMode: "default", // "default" | "left-right" | "l-shaped" | "kindle-ish"
  tapZoneInvert: false,
  tapZoneSmaller: false,
  invertDoublePages: false,
  dualPageSplit: false,
  cropBorders: false,
  navigateToPan: true,
  navigatePanInvert: false,
  zoomStart: "auto", // "auto" | "left" | "right" | "center"
  customBrightnessEnabled: false,
  customBrightness: 100, // 10..200 (%)
  colorFilterEnabled: false,
  colorFilterR: DEFAULT_FILTER_COLOR.r,
  colorFilterG: DEFAULT_FILTER_COLOR.g,
  colorFilterB: DEFAULT_FILTER_COLOR.b,
  colorFilterA: DEFAULT_FILTER_COLOR.a, // 0..100 (%)
  colorFilterBlend: DEFAULT_FILTER_COLOR.blend,
  grayscale: false,
  invert: false,
};

const READER_SETTING_KEYS = [
  "background",
  "showPageNumber",
  "keepScreenOn",
  "autoScrollEnabled",
  "autoScrollSpeed",
  "autoScrollPageDelay",
  "animateTransitions",
  "transitionStyle",
  "tapZoneMode",
  "tapZoneInvert",
  "tapZoneSmaller",
  "invertDoublePages",
  "dualPageSplit",
  "cropBorders",
  "navigateToPan",
  "navigatePanInvert",
  "zoomStart",
  "customBrightnessEnabled",
  "customBrightness",
  "colorFilterEnabled",
  "colorFilterR",
  "colorFilterG",
  "colorFilterB",
  "colorFilterA",
  "colorFilterBlend",
  "grayscale",
  "invert",
];

const VALID_TABS = new Set(["reading", "general", "filters"]);
const VALID_DEFAULT_TABS = new Set(["last", "reading", "general", "filters"]);
const VALID_BACKGROUNDS = new Set(["auto", "black", "gray", "white"]);
const VALID_TRANSITION_STYLES = new Set(["slide", "stack", "crossfade", "zoom"]);
const VALID_TAP_ZONES = new Set(["default", "left-right", "l-shaped", "kindle-ish"]);
const VALID_ZOOM_STARTS = new Set(["auto", "left", "right", "center"]);

export const styles = `
/* ── Hidden native elements (never removed from React's tree) ─────────── */
[data-bmr-hidden-el] {
  display: none !important;
}

[data-bmr-slider-host] {
  position: relative !important;
}

[data-bmr-hidden-slider] {
  position: absolute !important;
  inset: 0 auto auto 0 !important;
  width: 100% !important;
  height: 1px !important;
  margin: 0 !important;
  padding: 0 !important;
  opacity: 0 !important;
  pointer-events: none !important;
  overflow: hidden !important;
}

/* Fine zoom on Original fit uses CSS zoom on top-level reader-page. */
[data-slot="reader-shell"][data-bmr-custom-zoom="zoom"] [data-slot="reader-page"]:not([data-slot="reader-page"] [data-slot="reader-page"]),
[data-region="reader"][data-bmr-custom-zoom="zoom"] [data-slot="reader-page"]:not([data-slot="reader-page"] [data-slot="reader-page"]) {
  zoom: var(--bmr-zoom-factor, 1);
}

/* On Page/Width/Height/Stretch fits, GPU-transform page targets without touching Caye's layout. */
[data-slot="reader-shell"][data-bmr-custom-zoom="scaled"] [data-bmr-zoom-target],
[data-region="reader"][data-bmr-custom-zoom="scaled"] [data-bmr-zoom-target] {
  transform: translate3d(var(--bmr-pan-x, 0px), var(--bmr-pan-y, 0px), 0) scale(var(--bmr-zoom-factor, 1)) !important;
  transform-origin: var(--bmr-zoom-origin, center center) !important;
  will-change: transform;
}

[data-slot="reader-shell"][data-bmr-custom-zoom="scaled"][data-bmr-panning] [data-slot="paged-view"],
[data-region="reader"][data-bmr-custom-zoom="scaled"][data-bmr-panning] [data-slot="paged-view"] {
  cursor: grabbing !important;
  user-select: none !important;
  -webkit-user-select: none !important;
}

[data-slot="reader-shell"][data-bmr-custom-zoom="scaled"] [data-slot="continuous-view"] img:not([data-bmr-root] img),
[data-region="reader"][data-bmr-custom-zoom="scaled"] [data-slot="continuous-view"] img:not([data-bmr-root] img) {
  transform: scale(var(--bmr-zoom-factor, 1)) !important;
  transform-origin: center top !important;
}

/* ── Background colors ────────────────────────────────────────────────── */
[data-slot="reader-shell"][data-bmr-bg="black"],
[data-region="reader"][data-bmr-bg="black"],
[data-bmr-bg="black"] [data-slot="paged-view"],
[data-bmr-bg="black"] [data-slot="continuous-view"],
[data-bmr-bg="black"] [data-slot="text-view"],
[data-bmr-bg="black"] [data-slot="reader-page"] {
  background-color: #000000 !important;
}

[data-slot="reader-shell"][data-bmr-bg="gray"],
[data-region="reader"][data-bmr-bg="gray"],
[data-bmr-bg="gray"] [data-slot="paged-view"],
[data-bmr-bg="gray"] [data-slot="continuous-view"],
[data-bmr-bg="gray"] [data-slot="text-view"],
[data-bmr-bg="gray"] [data-slot="reader-page"] {
  background-color: #1e1e22 !important;
}

[data-slot="reader-shell"][data-bmr-bg="white"],
[data-region="reader"][data-bmr-bg="white"],
[data-bmr-bg="white"] [data-slot="paged-view"],
[data-bmr-bg="white"] [data-slot="continuous-view"],
[data-bmr-bg="white"] [data-slot="text-view"],
[data-bmr-bg="white"] [data-slot="reader-page"] {
  background-color: #f4f4f1 !important;
}

/* Keep floating bars and titlebar dark over the White background. */
html[data-bmr-reader-bg="white"] [data-slot="title-bar"],
html[data-bmr-reader-bg="white"] [data-region="titlebar"],
[data-bmr-bg="white"] [data-slot="reader-bar"],
[data-bmr-bg="white"] [data-slot="reader-bottom-bar"] {
  background: #0e0e10 !important;
  background-image: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  color: #f4f4f5 !important;
  border-color: transparent !important;
  box-shadow: none !important;
}

[data-bmr-bg="white"] [data-slot="reader-bar"]::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 100%;
  height: 120px;
  background: #0e0e10;
  pointer-events: none;
}

[data-bmr-bg="white"] [data-slot="reader-bottom-bar"]::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  height: 120px;
  background: #0e0e10;
  pointer-events: none;
}

/* ── Page number visibility ───────────────────────────────────────────── */
[data-bmr-hide-page-num] {
  opacity: 0 !important;
  pointer-events: none !important;
}

/* Clipped transition stage; live images hide via opacity to avoid layout shifts. */
[data-bmr-stage] {
  position: absolute !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  overflow: hidden !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  z-index: 4 !important;
  contain: layout style paint;
}

[data-bmr-anim-layer] {
  position: absolute !important;
  inset: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  overflow: hidden !important;
  pointer-events: none !important;
  will-change: transform, opacity;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  contain: layout style paint;
}

[data-bmr-anim-layer] img {
  position: absolute !important;
  display: block !important;
  max-width: none !important;
  max-height: none !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  transition: none !important;
  animation: none !important;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

/* Hold outgoing page while an uncached incoming page loads. */
[data-bmr-hold-stage] {
  position: absolute !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  overflow: hidden !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  z-index: 3 !important;
  contain: layout style paint;
}

[data-bmr-loading-pill] {
  position: fixed !important;
  right: 18px !important;
  bottom: 58px !important;
  z-index: 14 !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 8px !important;
  padding: 6px 12px !important;
  border-radius: 9999px !important;
  background: rgba(14, 14, 16, 0.78) !important;
  color: #f4f4f5 !important;
  font-family: var(--bmr-font-family, inherit) !important;
  font-size: 11.5px !important;
  font-weight: 500 !important;
  line-height: 1 !important;
  pointer-events: none !important;
  opacity: 0;
  transform: translate3d(0, 4px, 0);
  transition: opacity 160ms ease, transform 160ms ease;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.12) !important;
}

[data-bmr-loading-pill][data-bmr-visible] {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

[data-bmr-loading-spinner] {
  width: 12px !important;
  height: 12px !important;
  border-radius: 9999px !important;
  border: 1.75px solid rgba(255, 255, 255, 0.25) !important;
  border-top-color: #ffffff !important;
  animation: bmr-spin 650ms linear infinite !important;
  box-sizing: border-box !important;
}

@keyframes bmr-spin {
  to {
    transform: rotate(360deg);
  }
}

/* Hide live images via opacity during stage transitions to prevent layout shift. */
[data-slot="paged-view"][data-bmr-anim-active] > :not([data-bmr-root]),
[data-slot="paged-view"][data-bmr-anim-active] [data-slot="reader-page"],
[data-slot="paged-view"][data-bmr-anim-active] [data-slot="reader-page"] img {
  transition: none !important;
}

[data-slot="paged-view"][data-bmr-stage-active] img:not([data-bmr-root] img),
[data-slot="paged-view"][data-bmr-hold-active] img:not([data-bmr-root] img) {
  opacity: 0 !important;
  animation: none !important;
  transition: none !important;
}

/* Hide newly swapped images briefly until crop analysis completes. */
img[data-bmr-crop-pending],
img[data-bmr-split-pending] {
  opacity: 0 !important;
  transition: none !important;
}

/* ── Zoom stepper ─────────────────────────────────────────────────────── */
[data-bmr-zoom-stepper] {
  flex: 1 1 100%;
}

[data-bmr-step-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 42px;
  height: 100%;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 9999px;
  background: var(--background, rgba(255, 255, 255, 0.06));
  color: var(--foreground, #f4f4f5);
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
  transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease, transform 90ms ease;
}

[data-bmr-step-btn]:hover:not(:disabled) {
  background: var(--primary, #f4f4f5);
  color: var(--primary-foreground, #141416);
}

[data-bmr-step-btn]:active:not(:disabled) {
  transform: scale(0.94);
}

[data-bmr-step-btn]:disabled {
  opacity: 0.32;
  cursor: not-allowed;
}

[data-bmr-step-btn]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: -2px;
}

[data-bmr-step-btn] svg {
  width: 14px;
  height: 14px;
  pointer-events: none;
}

/* ── Invert double pages ──────────────────────────────────────────────── */
html[data-bmr-invert-double] [data-bmr-spread-pair="row"] {
  flex-direction: row-reverse !important;
}

html[data-bmr-invert-double] [data-bmr-spread-pair="row-reverse"] {
  flex-direction: row !important;
}

html[data-bmr-invert-double] [data-bmr-spread-swap="left"] {
  order: 2 !important;
}

html[data-bmr-invert-double] [data-bmr-spread-swap="right"] {
  order: 1 !important;
}

/* Keep spread spine shadows facing the center seam when inverted. */
html[data-bmr-invert-double] [data-bmr-spread-pair] [data-page-shadow="right"] {
  left: 0 !important;
  right: auto !important;
  transform: scaleX(-1) !important;
}

html[data-bmr-invert-double] [data-bmr-spread-pair] [data-page-shadow="left"] {
  left: auto !important;
  right: 0 !important;
  transform: scaleX(-1) !important;
}

/* ── Keys row actions ─────────────────────────────────────────────────── */
[data-bmr-keys-row] {
  display: flex !important;
  flex-direction: row !important;
  align-items: center !important;
  gap: 6px !important;
  flex-wrap: wrap !important;
}

[data-bmr-keys-actions] {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  vertical-align: middle;
}

[data-bmr-keys-actions][data-bmr-beside-keys] {
  display: flex;
  align-self: flex-start;
  position: relative;
  z-index: 1;
}

[data-bmr-keys-action-btn] {
  flex: 0 0 auto;
  width: auto !important;
  cursor: pointer;
  transition: transform 120ms ease, opacity 140ms ease, filter 140ms ease, background-color 140ms ease;
}

[data-bmr-keys-action-btn]:active:not(:disabled) {
  transform: scale(0.97);
}

[data-bmr-keys-action-btn][data-bmr-fallback] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: var(--bmr-action-btn-height, 30px);
  padding: 0 var(--bmr-action-btn-padding-x, 12px);
  border-radius: var(--bmr-action-btn-radius, 9999px);
  border: var(--bmr-action-btn-border, 1px solid var(--border, rgba(255, 255, 255, 0.14)));
  background: var(--bmr-action-btn-bg, var(--secondary, transparent));
  color: var(--bmr-action-btn-color, var(--foreground, #f4f4f5));
  font-family: var(--bmr-action-btn-font-family, var(--bmr-btn-font-family, var(--bmr-font-family, inherit)));
  font-size: var(--bmr-action-btn-font-size, var(--bmr-btn-font-size, 12px));
  font-weight: var(--bmr-action-btn-font-weight, var(--bmr-btn-font-weight, 500));
  line-height: 1;
}

[data-bmr-keys-action-btn][data-bmr-fallback]:hover:not(:disabled) {
  background: var(--muted, rgba(255, 255, 255, 0.08));
}

[data-bmr-keys-action-btn]:disabled {
  opacity: 0.42 !important;
  filter: grayscale(1) !important;
  cursor: default !important;
  pointer-events: none !important;
}

[data-bmr-keys-action-btn][data-bmr-state="ok"],
[data-bmr-keys-action-btn][data-bmr-state="reset"] {
  animation: bmrKeysSwap 160ms ease;
}

[data-bmr-keys-action-btn][data-bmr-state="error"] {
  opacity: 0.55;
  filter: grayscale(1);
  animation: bmrKeysSwap 160ms ease;
}

@keyframes bmrKeysSwap {
  0% {
    opacity: 0.72;
    transform: translateY(1px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

[data-bmr-reset-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
  height: 22px;
  padding: 0 8px;
  margin: 0;
  margin-inline-start: auto;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.65));
  font-family: var(--bmr-reset-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-reset-font-size, 12px);
  font-weight: var(--bmr-reset-font-weight, 500);
  line-height: var(--bmr-reset-line-height, 1);
  letter-spacing: var(--bmr-reset-letter-spacing, normal);
  pointer-events: auto;
  cursor: pointer;
  transition: color 120ms ease, background-color 120ms ease, opacity 120ms ease;
}

[data-bmr-reset-btn]:hover:not(:disabled) {
  color: var(--foreground, #f4f4f5);
  background: var(--muted, rgba(255, 255, 255, 0.1));
}

[data-bmr-reset-btn]:disabled {
  opacity: 0.35;
  cursor: default;
}

[data-bmr-reset-btn]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: 1px;
}

/* ── Popover tabs (Reading | General | Filters) ───────────────────────── */
[data-bmr-popover-body][data-bmr-active-tab="general"] > [data-bmr-reading-item],
[data-bmr-popover-body][data-bmr-active-tab="filters"] > [data-bmr-reading-item] {
  display: none !important;
}

[data-bmr-popover-body][data-bmr-active-tab="reading"] > [data-bmr-tab-panel],
[data-bmr-popover-body][data-bmr-active-tab="general"] > [data-bmr-tab-panel]:not([data-bmr-tab-panel="general"]),
[data-bmr-popover-body][data-bmr-active-tab="filters"] > [data-bmr-tab-panel]:not([data-bmr-tab-panel="filters"]) {
  display: none !important;
}

[data-bmr-tab-bar] {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 28px;
  margin: 0 0 14px 0 !important;
  padding: 0;
  border-bottom: 1px solid var(--border, rgba(255, 255, 255, 0.12));
  box-sizing: border-box;
  width: 100%;
}

[data-bmr-reading-inline] {
  display: flex;
  flex-direction: column;
  gap: 7px;
  width: 100%;
  box-sizing: border-box;
}

[data-bmr-reading-inline]:empty {
  display: none;
}

[data-bmr-status-line]:empty {
  display: none;
}

/* Compact warning line inside Reading tab (hidden when empty) */
[data-bmr-status-line] {
  font-family: var(--bmr-hint-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-hint-font-size, 11px);
  font-weight: var(--bmr-hint-font-weight, 400);
  line-height: 1.35;
  letter-spacing: normal;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.62));
}

[data-bmr-status-line][data-bmr-tone="warn"] {
  color: #f5b942;
}

/* Unified wrapper-crop camera stage for single & spread modes (bypasses host flex/scroll CSS). */
[data-slot="paged-view"][data-bmr-spread-crop-active],
[data-slot="paged-view"][data-bmr-split-active],
[data-slot="paged-view"][data-bmr-stage-active],
[data-slot="paged-view"][data-bmr-hold-active] {
  isolation: isolate;
}

[data-slot="paged-view"][data-bmr-spread-crop-active] {
  overflow: hidden !important;
}

[data-slot="paged-view"][data-bmr-spread-crop-active] img:not([data-bmr-root] img) {
  opacity: 0 !important;
  pointer-events: none !important;
  transition: none !important;
}

[data-slot="paged-view"][data-bmr-spread-crop-active] [data-slot="reader-page"],
[data-slot="paged-view"][data-bmr-spread-crop-active] [data-slot="page-image"],
[data-slot="paged-view"][data-bmr-spread-crop-active] [data-page-id] {
  background: transparent !important;
  background-color: transparent !important;
  box-shadow: none !important;
}

[data-slot="paged-view"][data-bmr-spread-crop-active] [data-page-shadow] {
  opacity: 0 !important;
}

[data-bmr-crop-camera] {
  position: absolute !important;
  top: 0 !important;
  left: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  display: flex !important;
  flex-direction: row !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  transform-origin: 0 0 !important;
  pointer-events: none !important;
  will-change: transform;
}

[data-slot="paged-view"][data-bmr-camera-panning] {
  cursor: grabbing !important;
  user-select: none !important;
  -webkit-user-select: none !important;
}

[data-bmr-crop-shadow] {
  position: absolute !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  z-index: 3 !important;
}

[data-bmr-crop-shadow="left"] {
  background-image: linear-gradient(to left, rgba(0, 0, 0, 0.3), transparent) !important;
}

[data-bmr-crop-shadow="right"] {
  background-image: linear-gradient(to right, rgba(0, 0, 0, 0.3), transparent) !important;
}

[data-slot="paged-view"][data-bmr-stage-active] [data-bmr-crop-stage],
[data-slot="paged-view"][data-bmr-hold-active] [data-bmr-crop-stage] {
  opacity: 0 !important;
}

[data-bmr-crop-stage] {
  position: absolute !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  overflow: hidden !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  z-index: 2 !important;
  background: transparent !important;
  contain: layout style paint;
}

[data-bmr-crop-slot] {
  position: relative !important;
  flex: 0 0 auto !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  overflow: hidden !important;
  pointer-events: none !important;
  background: transparent !important;
}

[data-bmr-crop-slot] img {
  position: absolute !important;
  display: block !important;
  max-width: none !important;
  max-height: none !important;
  min-width: 0 !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  object-fit: fill !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  transform: none !important;
  clip-path: none !important;
  transition: none !important;
  animation: none !important;
  opacity: 1 !important;
}

/* Subpixel seam closer for uncropped spreads. */
[data-bmr-seam-side] {
  transform: translate3d(var(--bmr-seam-tx, 0px), 0, 0) !important;
}

/* ── Split wide / double pages (Mihon dualPageSplit parity) ──────────── */
[data-slot="paged-view"][data-bmr-split-active] img:not([data-bmr-root] img) {
  opacity: 0 !important;
  transition: none !important;
}

[data-slot="paged-view"][data-bmr-split-active] [data-slot="reader-page"],
[data-slot="paged-view"][data-bmr-split-active] [data-slot="page-image"],
[data-slot="paged-view"][data-bmr-split-active] [data-page-id] {
  background: transparent !important;
  background-color: transparent !important;
  box-shadow: none !important;
}

[data-slot="paged-view"][data-bmr-split-active] [data-page-shadow] {
  opacity: 0 !important;
}

[data-slot="paged-view"][data-bmr-stage-active] [data-bmr-split-stage],
[data-slot="paged-view"][data-bmr-hold-active] [data-bmr-split-stage] {
  opacity: 0 !important;
}

[data-bmr-split-stage] {
  position: absolute !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  overflow: hidden !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  z-index: 2 !important;
  background: transparent !important;
  contain: layout style paint;
}

[data-bmr-split-slot] {
  position: absolute !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  overflow: hidden !important;
  pointer-events: none !important;
  background: transparent !important;
}

[data-bmr-split-slot] img {
  position: absolute !important;
  display: block !important;
  max-width: none !important;
  max-height: none !important;
  min-width: 0 !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  box-sizing: border-box !important;
  object-fit: fill !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  transform: none !important;
  clip-path: none !important;
  transition: none !important;
  animation: none !important;
  opacity: 1 !important;
}

[data-bmr-split-pill] {
  position: fixed !important;
  right: 18px !important;
  bottom: 18px !important;
  z-index: 12 !important;
  display: inline-flex !important;
  align-items: center !important;
  padding: 4px 10px !important;
  border-radius: 9999px !important;
  background: rgba(14, 14, 16, 0.72) !important;
  color: #f4f4f5 !important;
  font-family: var(--bmr-font-family, inherit) !important;
  font-size: 11px !important;
  font-weight: 500 !important;
  line-height: 1 !important;
  pointer-events: none !important;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.12) !important;
}

[data-bmr-seam-side="left"][data-bmr-seam-strip-border] {
  border-right-width: 0 !important;
}

[data-bmr-seam-side="right"][data-bmr-seam-strip-border] {
  border-left-width: 0 !important;
}

[data-bmr-subtle-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  height: var(--bmr-action-btn-height, 30px);
  padding: 0 var(--bmr-action-btn-padding-x, 12px);
  border-radius: var(--bmr-action-btn-radius, 9999px);
  border: var(--bmr-action-btn-border, 1px solid var(--border, rgba(255, 255, 255, 0.14)));
  background: var(--bmr-action-btn-bg, var(--secondary, transparent));
  color: var(--bmr-action-btn-color, var(--foreground, #f4f4f5));
  font-family: var(--bmr-action-btn-font-family, var(--bmr-btn-font-family, var(--bmr-font-family, inherit)));
  font-size: var(--bmr-action-btn-font-size, var(--bmr-btn-font-size, 12px));
  font-weight: var(--bmr-action-btn-font-weight, var(--bmr-btn-font-weight, 500));
  line-height: 1;
  letter-spacing: var(--bmr-btn-letter-spacing, normal);
  text-transform: var(--bmr-btn-text-transform, none);
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease;
}

[data-bmr-subtle-btn]:hover:not(:disabled) {
  background: var(--muted, rgba(255, 255, 255, 0.08));
  color: var(--foreground, #f4f4f5);
}

[data-bmr-subtle-btn]:disabled {
  opacity: 0.4;
  cursor: default;
}

/* ── Tap zone preview ─────────────────────────────────────────────────── */
[data-bmr-zone-preview] {
  position: fixed !important;
  pointer-events: none !important;
  opacity: 1;
  transition: opacity 350ms ease;
}

[data-bmr-zone-box] {
  position: absolute !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  box-sizing: border-box !important;
  padding: 4px !important;
  overflow: hidden !important;
  white-space: nowrap !important;
  border: 2px dashed rgba(255, 255, 255, 0.65) !important;
  color: #ffffff !important;
  font-family: var(--bmr-font-family, inherit) !important;
  font-size: clamp(10px, 1vw, 14px) !important;
  font-weight: 700 !important;
  letter-spacing: 0.06em !important;
  text-transform: uppercase !important;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.92) !important;
}

[data-bmr-zone-box="prev"] { background: rgba(59, 130, 246, 0.28) !important; }
[data-bmr-zone-box="next"] { background: rgba(34, 197, 94, 0.28) !important; }
[data-bmr-zone-box="menu"] { background: rgba(234, 179, 8, 0.22) !important; }

[data-bmr-tab-btn] {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 34px;
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.58));
  font-family: var(--bmr-btn-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-label-font-size, 12px);
  font-weight: var(--bmr-label-font-weight, 500);
  line-height: var(--bmr-label-line-height, 1.25);
  letter-spacing: var(--bmr-label-letter-spacing, normal);
  text-transform: var(--bmr-label-text-transform, none);
  cursor: pointer;
  white-space: nowrap;
  transition: color 130ms ease;
}

[data-bmr-tab-btn]:hover {
  color: var(--foreground, #f4f4f5);
}

[data-bmr-tab-btn][aria-selected="true"] {
  color: var(--foreground, #f4f4f5);
}

[data-bmr-tab-btn][aria-selected="true"]::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  border-radius: 9999px;
  background: var(--foreground, #f4f4f5);
}

[data-bmr-tab-btn]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: 2px;
  border-radius: 4px;
}

/* ── General & Filters tab panels ─────────────────────────────────────── */
[data-bmr-tab-panel] {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0 !important;
  padding: 2px 0 4px 0;
  width: 100%;
  box-sizing: border-box;
}

[data-bmr-group] {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

[data-bmr-label] {
  font-family: var(--bmr-label-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-label-font-size, 12px);
  font-weight: var(--bmr-label-font-weight, 500);
  line-height: var(--bmr-label-line-height, 1.25);
  letter-spacing: var(--bmr-label-letter-spacing, normal);
  text-transform: var(--bmr-label-text-transform, none);
  color: var(--bmr-label-color, var(--foreground, #f4f4f5));
}

[data-bmr-hint] {
  font-family: var(--bmr-hint-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-hint-font-size, 11px);
  font-weight: var(--bmr-hint-font-weight, 400);
  line-height: 1.35;
  letter-spacing: normal;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.52));
}

[data-bmr-seg] {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 9999px;
  background: var(--muted, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--border, rgba(255, 255, 255, 0.08));
  box-sizing: border-box;
}

[data-bmr-seg-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 4px;
  margin: 0;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.72));
  font-family: var(--bmr-btn-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-btn-font-size, 12px);
  font-weight: var(--bmr-btn-font-weight, 500);
  line-height: var(--bmr-btn-line-height, 1);
  letter-spacing: var(--bmr-btn-letter-spacing, normal);
  text-transform: var(--bmr-btn-text-transform, none);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 130ms ease, color 130ms ease;
}

[data-bmr-seg-btn]:hover:not([aria-pressed="true"]):not(:disabled) {
  color: var(--foreground, #f4f4f5);
  background: rgba(255, 255, 255, 0.06);
}

[data-bmr-seg-btn][aria-pressed="true"] {
  background: var(--primary, #f4f4f5);
  color: var(--primary-foreground, #141416);
  font-weight: var(--bmr-btn-active-font-weight, var(--bmr-btn-font-weight, 500));
}

[data-bmr-seg-btn]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: -1px;
}

[data-bmr-swatch] {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 9999px;
  flex: 0 0 9px;
  border: 1px solid rgba(128, 128, 128, 0.45);
  box-sizing: border-box;
}

[data-bmr-toggle-row] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 26px;
}

[data-bmr-toggle-copy] {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

/* Cloned from live ui.Switch probes. */
[data-bmr-native-switch] {
  flex-shrink: 0;
  cursor: pointer;
}

[data-bmr-native-switch][aria-disabled="true"],
[data-bmr-native-switch]:disabled {
  cursor: not-allowed;
}

/* Fallback when no ui.Switch probe is available. */
[data-bmr-switch]:not([data-bmr-native-switch]) {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  flex: 0 0 36px;
  width: 36px;
  height: 20px;
  padding: 2px;
  margin: 0;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.2));
  border-radius: 9999px;
  background: var(--input, var(--muted, #27272a));
  cursor: pointer;
  box-sizing: border-box;
  transition: background-color 140ms ease, border-color 140ms ease, opacity 120ms ease;
}

[data-bmr-switch]:not([data-bmr-native-switch])[aria-checked="true"] {
  background: var(--primary, var(--foreground, #f4f4f5));
  border-color: transparent;
}

[data-bmr-switch]:not([data-bmr-native-switch]):disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

[data-bmr-switch]:not([data-bmr-native-switch]):focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: 2px;
}

[data-bmr-switch]:not([data-bmr-native-switch]) [data-bmr-switch-thumb] {
  display: block;
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  background: var(--background, #0e0e10);
  transform: translateX(0);
  pointer-events: none;
  transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), background-color 140ms ease;
}

[data-bmr-switch]:not([data-bmr-native-switch])[aria-checked="true"] [data-bmr-switch-thumb] {
  background: var(--primary-foreground, var(--background, #0e0e10));
  transform: translateX(16px);
}

[data-bmr-subpanel] {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 2px;
}

[data-bmr-subpanel][hidden] {
  display: none !important;
}

/* ── Custom reader filters (brightness, grayscale, invert, RGBA tint) ──── */
html[data-bmr-filter-active] [data-slot="paged-view"] img:not([data-bmr-root] img),
html[data-bmr-filter-active] [data-slot="continuous-view"] img:not([data-bmr-root] img),
html[data-bmr-filter-active] [data-slot="text-view"],
html[data-bmr-filter-active] [data-bmr-crop-stage] img,
html[data-bmr-filter-active] [data-bmr-split-stage] img,
html[data-bmr-filter-active] [data-bmr-anim-layer] img,
html[data-bmr-filter-active] [data-bmr-hold-stage] img {
  filter: var(--bmr-page-filter, none) !important;
}

[data-bmr-color-layer] {
  position: fixed !important;
  inset: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  background-color: var(--bmr-color-filter-bg, transparent) !important;
  mix-blend-mode: var(--bmr-color-filter-blend, normal) !important;
}

[data-bmr-stage-color-layer] {
  display: none !important;
  position: absolute !important;
  inset: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  z-index: 5 !important;
  background-color: var(--bmr-color-filter-bg, transparent) !important;
  mix-blend-mode: var(--bmr-color-filter-blend, normal) !important;
}

html[data-bmr-color-filter-active] [data-bmr-stage-color-layer] {
  display: block !important;
}

/* ── General & Filters tab layout & scrollbar safety ───────────────────── */
[data-bmr-tab-panel="general"],
[data-bmr-tab-panel="filters"] {
  gap: 14px;
  max-height: calc(100vh - 148px);
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 2px;
  scrollbar-width: thin;
  scrollbar-color: rgba(160, 160, 170, 0.35) transparent;
}

[data-bmr-tab-panel="general"]::-webkit-scrollbar,
[data-bmr-tab-panel="filters"]::-webkit-scrollbar,
[data-bmr-profiles-box]::-webkit-scrollbar {
  width: 6px;
}

[data-bmr-tab-panel="general"]::-webkit-scrollbar-track,
[data-bmr-tab-panel="filters"]::-webkit-scrollbar-track,
[data-bmr-profiles-box]::-webkit-scrollbar-track {
  background: transparent;
}

[data-bmr-tab-panel="general"]::-webkit-scrollbar-thumb,
[data-bmr-tab-panel="filters"]::-webkit-scrollbar-thumb,
[data-bmr-profiles-box]::-webkit-scrollbar-thumb {
  background: rgba(160, 160, 170, 0.35);
  border-radius: 9999px;
}

[data-bmr-tab-panel="general"]::-webkit-scrollbar-thumb:hover,
[data-bmr-tab-panel="filters"]::-webkit-scrollbar-thumb:hover,
[data-bmr-profiles-box]::-webkit-scrollbar-thumb:hover {
  background: rgba(160, 160, 170, 0.55);
}

/* ── Zoom-style pill stepper-sliders (Brightness & RGBA) ───────────────── */
[data-bmr-slider-header] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

[data-bmr-pill-stepper] {
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  height: 36px;
  padding: 3px;
  gap: 2px;
  border-radius: 9999px;
  background: var(--muted, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  box-sizing: border-box;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

[data-bmr-pill-stepper]:focus-within {
  border-color: var(--ring, rgba(255, 255, 255, 0.45));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--ring, #ffffff) 22%, transparent);
}

[data-bmr-pill-stepper][data-bmr-channel] [data-bmr-step-btn] {
  flex: 0 0 38px;
}

[data-bmr-pill-track] {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  padding: 0 8px;
  gap: 2px;
  border-radius: 9999px;
  overflow: hidden;
  cursor: ew-resize;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  background: transparent;
}

[data-bmr-pill-track][data-bmr-editing] {
  cursor: text;
}

[data-bmr-pill-fill] {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: var(--bmr-pill-pct, 0%);
  background: var(--bmr-pill-fill-bg, color-mix(in srgb, var(--primary, #f4f4f5) 14%, transparent));
  border-radius: 9999px 0 0 9999px;
  pointer-events: none;
  transition: none;
}

[data-bmr-pill-input] {
  position: relative;
  z-index: 1;
  width: 3ch;
  min-width: 2ch;
  max-width: 5.5ch;
  height: 100%;
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  color: var(--foreground, #f4f4f5);
  font-family: var(--bmr-value-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-value-font-size, 12px);
  font-weight: var(--bmr-value-font-weight, 500);
  line-height: var(--bmr-value-line-height, 1);
  text-align: right;
  font-variant-numeric: tabular-nums;
  outline: none;
  box-shadow: none;
  -moz-appearance: textfield;
  appearance: textfield;
}

[data-bmr-pill-input][data-bmr-no-unit] {
  text-align: center;
}

[data-bmr-pill-input]::-webkit-outer-spin-button,
[data-bmr-pill-input]::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

[data-bmr-pill-unit] {
  position: relative;
  z-index: 1;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.6));
  font-family: var(--bmr-value-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-value-font-size, 12px);
  font-weight: var(--bmr-value-font-weight, 500);
  line-height: var(--bmr-value-line-height, 1);
  user-select: none;
  -webkit-user-select: none;
  pointer-events: none;
}

/* ── RGBA rows & live color preview bar ────────────────────────────────── */
[data-bmr-rgba-row] {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-width: 0;
}

[data-bmr-channel-badge] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 18px;
  width: 18px;
  font-family: var(--bmr-label-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-label-font-size, 12px);
  font-weight: 600;
  line-height: 1;
  user-select: none;
  -webkit-user-select: none;
}

[data-bmr-color-preview] {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 4px 6px 4px 5px;
  border-radius: 9999px;
  background: var(--muted, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  box-sizing: border-box;
}

[data-bmr-color-swatch-btn] {
  position: relative;
  display: inline-flex;
  flex: 0 0 26px;
  width: 26px;
  height: 26px;
  padding: 0;
  margin: 0;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  overflow: hidden;
  cursor: pointer;
  background-image:
    linear-gradient(45deg, #555 25%, transparent 25%),
    linear-gradient(-45deg, #555 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #555 75%),
    linear-gradient(-45deg, transparent 75%, #555 75%);
  background-size: 8px 8px;
  background-position: 0 0, 0 4px, 4px -4px, -4px 0;
  background-color: #2b2b30;
}

[data-bmr-color-swatch-fill] {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

[data-bmr-color-native-input] {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  padding: 0;
  border: 0;
}

[data-bmr-color-hex] {
  flex: 1 1 auto;
  min-width: 0;
  font-family: var(--bmr-value-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-value-font-size, 12px);
  font-weight: var(--bmr-value-font-weight, 500);
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--foreground, #f4f4f5);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ── Blend mode unified 4x2 pill box ───────────────────────────────────── */
[data-bmr-seg][data-bmr-seg-grid="4x2"] {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-radius: 17px;
  gap: 3px;
  padding: 3px;
}

[data-bmr-seg][data-bmr-seg-grid="4x2"] [data-bmr-seg-btn] {
  height: 28px;
  border-radius: 9999px;
  padding: 0 4px;
}

/* ── Saved color filter profiles box ───────────────────────────────────── */
[data-bmr-profiles-header] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

[data-bmr-profiles-title-wrap] {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

[data-bmr-profiles-count] {
  font-family: var(--bmr-hint-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-hint-font-size, 11.5px);
  color: var(--muted-foreground, rgba(255, 255, 255, 0.56));
  font-variant-numeric: tabular-nums;
}

[data-bmr-mini-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  padding: 0 12px;
  margin: 0;
  border-radius: 9999px;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.14));
  background: var(--muted, rgba(255, 255, 255, 0.08));
  color: var(--foreground, #f4f4f5);
  font-family: var(--bmr-btn-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-btn-font-size, 12px);
  font-weight: var(--bmr-btn-font-weight, 500);
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

[data-bmr-mini-btn]:hover:not(:disabled) {
  background: var(--primary, #f4f4f5);
  color: var(--primary-foreground, #141416);
  border-color: transparent;
}

[data-bmr-mini-btn]:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

[data-bmr-mini-btn][data-bmr-variant="ghost"] {
  background: transparent;
  border-color: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.65));
  padding: 0 8px;
}

[data-bmr-mini-btn][data-bmr-variant="ghost"]:hover:not(:disabled) {
  background: var(--muted, rgba(255, 255, 255, 0.1));
  color: var(--foreground, #f4f4f5);
}

[data-bmr-profiles-form] {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 12px;
  border: 1px solid var(--ring, rgba(255, 255, 255, 0.35));
  background: var(--muted, rgba(255, 255, 255, 0.08));
  box-sizing: border-box;
}

[data-bmr-profiles-form][hidden] {
  display: none !important;
}

[data-bmr-profiles-form][data-bmr-invalid],
[data-bmr-profile-edit-input][data-bmr-invalid],
[data-bmr-text-input][data-bmr-invalid] {
  border-color: rgba(248, 113, 113, 0.78) !important;
}

[data-bmr-profiles-error] {
  font-family: var(--bmr-hint-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-hint-font-size, 11px);
  line-height: 1.3;
  color: #f87171;
  padding: 0 4px;
}

[data-bmr-profiles-error]:empty {
  display: none;
}

[data-bmr-text-input] {
  flex: 1 1 auto;
  min-width: 0;
  height: 30px;
  padding: 0 9px;
  margin: 0;
  border-radius: 8px;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.14));
  background: var(--background, rgba(0, 0, 0, 0.25));
  color: var(--foreground, #f4f4f5);
  font-family: var(--bmr-font-family, inherit);
  font-size: var(--bmr-label-font-size, 12.5px);
  outline: none;
  box-sizing: border-box;
}

[data-bmr-text-input]:focus {
  border-color: var(--ring, rgba(255, 255, 255, 0.55));
}

[data-bmr-profiles-box] {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 196px;
  min-height: 58px;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px;
  border-radius: 14px;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.12));
  background: color-mix(in srgb, var(--muted, #18181b) 55%, transparent);
  box-sizing: border-box;
  scrollbar-width: thin;
  scrollbar-color: rgba(160, 160, 170, 0.35) transparent;
}

[data-bmr-profiles-empty] {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 16px 10px;
  font-family: var(--bmr-hint-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-hint-font-size, 11.5px);
  line-height: 1.4;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.56));
}

[data-bmr-profile-row] {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 46px;
  padding: 6px 8px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: var(--background, rgba(255, 255, 255, 0.03));
  box-sizing: border-box;
  transition: background-color 120ms ease, border-color 120ms ease, opacity 120ms ease;
}

[data-bmr-profile-row]:hover {
  background: color-mix(in srgb, var(--muted, #27272a) 90%, transparent);
  border-color: var(--border, rgba(255, 255, 255, 0.12));
}

[data-bmr-profile-row][data-bmr-active] {
  border-color: color-mix(in srgb, var(--primary, #f4f4f5) 65%, transparent);
  background: color-mix(in srgb, var(--primary, #f4f4f5) 14%, transparent);
}

[data-bmr-profile-row][data-bmr-dragging] {
  opacity: 0.45;
}

[data-bmr-profile-row][data-bmr-drop-before] {
  box-shadow: inset 0 2px 0 var(--primary, #f4f4f5);
}

[data-bmr-profile-row][data-bmr-drop-after] {
  box-shadow: inset 0 -2px 0 var(--primary, #f4f4f5);
}

[data-bmr-profile-apply] {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1 1 auto;
  min-width: 0;
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

[data-bmr-profile-apply]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: 2px;
  border-radius: 6px;
}

[data-bmr-profile-swatch] {
  position: relative;
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  overflow: hidden;
  box-sizing: border-box;
  background-image:
    linear-gradient(45deg, #555 25%, transparent 25%),
    linear-gradient(-45deg, #555 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #555 75%),
    linear-gradient(-45deg, transparent 75%, #555 75%);
  background-size: 8px 8px;
  background-position: 0 0, 0 4px, 4px -4px, -4px 0;
  background-color: #2b2b30;
}

[data-bmr-profile-swatch] > span {
  position: absolute;
  inset: 0;
  display: block;
}

[data-bmr-profile-copy] {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 auto;
}

[data-bmr-profile-name] {
  font-family: var(--bmr-label-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-label-font-size, 12.5px);
  font-weight: var(--bmr-label-font-weight, 500);
  line-height: 1.25;
  color: var(--foreground, #f4f4f5);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

[data-bmr-profile-meta] {
  font-family: var(--bmr-hint-font-family, var(--bmr-font-family, inherit));
  font-size: var(--bmr-hint-font-size, 11px);
  line-height: 1.2;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.56));
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

[data-bmr-profile-actions] {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
}

[data-bmr-icon-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.7));
  cursor: pointer;
  transition: background-color 110ms ease, color 110ms ease, opacity 110ms ease;
}

[data-bmr-icon-btn]:hover:not(:disabled) {
  background: var(--muted, rgba(255, 255, 255, 0.14));
  color: var(--foreground, #f4f4f5);
}

[data-bmr-icon-btn]:disabled {
  opacity: 0.26;
  cursor: not-allowed;
}

[data-bmr-icon-btn][data-bmr-danger] {
  background: rgba(239, 68, 68, 0.22);
  color: #f87171;
}

[data-bmr-icon-btn][data-bmr-danger]:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.36);
  color: #fca5a5;
}

[data-bmr-icon-btn][data-bmr-confirm] {
  background: rgba(34, 197, 94, 0.2);
  color: #4ade80;
}

[data-bmr-icon-btn] svg {
  width: 15px;
  height: 15px;
  pointer-events: none;
}

[data-bmr-profile-edit-input] {
  flex: 1 1 auto;
  min-width: 0;
  height: 30px;
  padding: 0 8px;
  margin: 0;
  border-radius: 8px;
  border: 1px solid var(--ring, rgba(255, 255, 255, 0.5));
  background: var(--background, rgba(0, 0, 0, 0.35));
  color: var(--foreground, #f4f4f5);
  font-family: var(--bmr-font-family, inherit);
  font-size: var(--bmr-label-font-size, 12.5px);
  outline: none;
  box-sizing: border-box;
}
`;

// ── Selectors & Constants ───────────────────────────────────────────────────
const SLIDER_SELECTOR = '[data-slot="slider"], input[type="range"]';
const READER_SHELL_SELECTOR = '[data-slot="reader-shell"]';
const READER_ROOT_SELECTOR = `${READER_SHELL_SELECTOR}, [data-region="reader"]`;
const PAGED_VIEW_SELECTOR = '[data-slot="paged-view"]';
const BOTTOM_BAR_SELECTOR = '[data-slot="reader-bottom-bar"]';
const OPEN_OVERLAY_SELECTOR =
  '[data-slot="popover-content"], [data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="sheet-content"], [data-slot="context-menu-content"], [data-slot="context-menu-sub-content"], [data-slot="dropdown-menu-content"], [data-slot="dropdown-menu-sub-content"], [data-slot="menubar-content"], [data-slot="select-content"], [data-slot="combobox-content"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
const CHROME_TARGET_SELECTOR =
  "a, input, textarea, select, [contenteditable='true'], [role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox'], [role='slider'], [data-slot='popover-content'], [data-slot='dialog-content'], [data-slot='alert-dialog-content'], [data-slot='sheet-content'], [data-slot='context-menu-content'], [data-slot='context-menu-sub-content'], [data-slot='dropdown-menu-content'], [data-slot='dropdown-menu-sub-content'], [data-slot='menubar-content'], [data-slot='select-content'], [data-slot='combobox-content'], [data-slot='reader-bar'], [data-slot='reader-bottom-bar'], [data-slot='reader-side-panel'], [data-slot='thumbnail-strip'], [data-slot='title-bar'], [data-region='titlebar'], [data-bmr-root]";
const BRIDGE_KEY = "__bmrReaderBridge";
const BRIDGE_CONTEXT_EVENT = "bmr:reader-context";
const BRIDGE_PAGES_EVENT = "bmr:reader-pages";
const BRIDGE_PROBE_EVENT = "bmr:switch-probe";

const PCT_RE = /^(\d+(?:\.\d+)?)\s*%$/;
const ZOOM_LABEL_RE = /^zoom:?$/i;
const RESET_LABEL_RE = /^reset$/i;
const PAGE_NUM_RE = /^(?:page\s+\d+(?:\s*[-–]\s*\d+)?\s+of\s+\d+|\d+(?:\s*[-–]\s*\d+)?\s*\/\s*\d+)$/i;
const PAGE_NUM_EXTRACT_RE = /\d+/;
const NON_ZOOM_ARIA_RE = /\b(page|seek|progress|volume|chapter|scrubber|opacity|brightness|contrast)\b/i;
const ZOOM_ARIA_RE = /\bzoom\b/i;

const POPOVER_KEYWORDS = [
  "layout",
  "reading direction",
  "scroll direction",
  "fit",
  "space between pages",
  "zoom",
  "mark as read",
  "rotation",
  "keys",
];

const BUTTON_STEP = 5;
const FINE_STEP = 1;
const HOLD_DELAY_MS = 340;
const HOLD_INTERVAL_MS = 75;

const nativeRangeValueSetter =
  typeof window !== "undefined" && window.HTMLInputElement
    ? Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set || null
    : null;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function parseFinite(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

function getReaderRoots() {
  const shells = document.querySelectorAll(READER_SHELL_SELECTOR);
  if (shells.length > 0) return Array.from(shells);
  return Array.from(document.querySelectorAll('[data-region="reader"]'));
}

function isInReader(page) {
  if (document.querySelector(READER_SHELL_SELECTOR)) return true;
  if (document.querySelector('[data-region="reader"]')) return true;
  const route = String(page?.route || window.location.pathname || "");
  return /(?:^|\/)(?:read|reader)(?:\/|$|\?)/i.test(route);
}

// ── Settings Store (global defaults + per-title persistence) ────────────────
function clampInt(raw, min, max, fallback) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return clamp(Math.round(num), min, max);
}

function sanitizeSettings(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const rawStyle = s.transitionStyle === "fade" ? "crossfade" : s.transitionStyle;
  return {
    activeTab: VALID_TABS.has(s.activeTab) ? s.activeTab : DEFAULT_SETTINGS.activeTab,
    defaultTab: VALID_DEFAULT_TABS.has(s.defaultTab) ? s.defaultTab : DEFAULT_SETTINGS.defaultTab,
    background: VALID_BACKGROUNDS.has(s.background) ? s.background : DEFAULT_SETTINGS.background,
    showPageNumber: typeof s.showPageNumber === "boolean" ? s.showPageNumber : DEFAULT_SETTINGS.showPageNumber,
    keepScreenOn: typeof s.keepScreenOn === "boolean" ? s.keepScreenOn : DEFAULT_SETTINGS.keepScreenOn,
    autoScrollEnabled:
      typeof s.autoScrollEnabled === "boolean" ? s.autoScrollEnabled : DEFAULT_SETTINGS.autoScrollEnabled,
    autoScrollSpeed: clampInt(s.autoScrollSpeed, 10, 400, DEFAULT_SETTINGS.autoScrollSpeed),
    autoScrollPageDelay: clampInt(s.autoScrollPageDelay, 1, 60, DEFAULT_SETTINGS.autoScrollPageDelay),
    animateTransitions:
      typeof s.animateTransitions === "boolean" ? s.animateTransitions : DEFAULT_SETTINGS.animateTransitions,
    transitionStyle: VALID_TRANSITION_STYLES.has(rawStyle)
      ? rawStyle
      : DEFAULT_SETTINGS.transitionStyle,
    tapZoneMode: VALID_TAP_ZONES.has(s.tapZoneMode) ? s.tapZoneMode : DEFAULT_SETTINGS.tapZoneMode,
    tapZoneInvert: typeof s.tapZoneInvert === "boolean" ? s.tapZoneInvert : DEFAULT_SETTINGS.tapZoneInvert,
    tapZoneSmaller: typeof s.tapZoneSmaller === "boolean" ? s.tapZoneSmaller : DEFAULT_SETTINGS.tapZoneSmaller,
    invertDoublePages:
      typeof s.invertDoublePages === "boolean"
        ? s.invertDoublePages
        : DEFAULT_SETTINGS.invertDoublePages,
    dualPageSplit:
      typeof s.dualPageSplit === "boolean" ? s.dualPageSplit : DEFAULT_SETTINGS.dualPageSplit,
    cropBorders: typeof s.cropBorders === "boolean" ? s.cropBorders : DEFAULT_SETTINGS.cropBorders,
    navigateToPan:
      typeof s.navigateToPan === "boolean" ? s.navigateToPan : DEFAULT_SETTINGS.navigateToPan,
    navigatePanInvert:
      typeof s.navigatePanInvert === "boolean"
        ? s.navigatePanInvert
        : DEFAULT_SETTINGS.navigatePanInvert,
    zoomStart: VALID_ZOOM_STARTS.has(s.zoomStart) ? s.zoomStart : DEFAULT_SETTINGS.zoomStart,
    customBrightnessEnabled:
      typeof s.customBrightnessEnabled === "boolean"
        ? s.customBrightnessEnabled
        : DEFAULT_SETTINGS.customBrightnessEnabled,
    customBrightness: clampInt(s.customBrightness, 10, 200, DEFAULT_SETTINGS.customBrightness),
    colorFilterEnabled:
      typeof s.colorFilterEnabled === "boolean"
        ? s.colorFilterEnabled
        : DEFAULT_SETTINGS.colorFilterEnabled,
    colorFilterR: clampInt(s.colorFilterR, 0, 255, DEFAULT_SETTINGS.colorFilterR),
    colorFilterG: clampInt(s.colorFilterG, 0, 255, DEFAULT_SETTINGS.colorFilterG),
    colorFilterB: clampInt(s.colorFilterB, 0, 255, DEFAULT_SETTINGS.colorFilterB),
    colorFilterA: clampInt(s.colorFilterA, 0, 100, DEFAULT_SETTINGS.colorFilterA),
    colorFilterBlend: VALID_BLEND_MODES.has(s.colorFilterBlend)
      ? s.colorFilterBlend
      : DEFAULT_SETTINGS.colorFilterBlend,
    grayscale: typeof s.grayscale === "boolean" ? s.grayscale : DEFAULT_SETTINGS.grayscale,
    invert: typeof s.invert === "boolean" ? s.invert : DEFAULT_SETTINGS.invert,
  };
}

function createSettingsStore() {
  let activeTab = DEFAULT_SETTINGS.activeTab;
  let globalDefaults = { ...DEFAULT_SETTINGS };
  let titleMap = {}; // { [titleId]: { ...onlyOverriddenKeys } }
  let currentTitleId = getCurrentSeriesId();
  let state = { ...DEFAULT_SETTINGS };
  const listeners = new Set();
  const hydratedTitles = new Set();
  let defaultsHydrated = false;
  let lastStorage = null;

  function recompute() {
    const overrides = titleMap[currentTitleId] || {};
    state = sanitizeSettings({
      ...globalDefaults,
      ...overrides,
      activeTab,
      defaultTab: globalDefaults.defaultTab,
    });
  }

  function notify() {
    for (const fn of listeners) {
      try {
        fn(state);
      } catch {
        // Keep notifying remaining listeners.
      }
    }
  }

  function ensureStorageScope(storage) {
    if (!storage || storage === lastStorage) return false;
    lastStorage = storage;
    defaultsHydrated = false;
    hydratedTitles.clear();
    activeTab = DEFAULT_SETTINGS.activeTab;
    globalDefaults = { ...DEFAULT_SETTINGS };
    titleMap = {};
    recompute();
    return true;
  }

  function persistTitleToBridge(titleId) {
    const storage = getReaderBridge()?.storage;
    if (!storage) return;
    ensureStorageScope(storage);
    const entry = titleMap[titleId];
    if (!entry || Object.keys(entry).length === 0) {
      if (typeof storage.delete === "function") {
        Promise.resolve(storage.delete(`title:${titleId}`)).catch(() => {});
      }
    } else if (typeof storage.set === "function") {
      Promise.resolve(storage.set(`title:${titleId}`, toCayeObjectValue(entry))).catch(() => {});
    }
  }

  function settingsEqual(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    if (a.activeTab !== b.activeTab || a.defaultTab !== b.defaultTab) return false;
    for (const key of READER_SETTING_KEYS) {
      if (a[key] !== b[key]) return false;
    }
    return true;
  }

  async function hydrateDefaults() {
    const storage = getReaderBridge()?.storage;
    if (!storage || typeof storage.get !== "function") return;
    const scopeChanged = ensureStorageScope(storage);
    if (defaultsHydrated && !scopeChanged) return;
    defaultsHydrated = true;
    try {
      const [rawDefaults, rawTab] = await Promise.all([
        storage.get(BRIDGE_DEFAULTS_KEY).catch(() => null),
        storage.get(BRIDGE_ACTIVE_TAB_KEY).catch(() => null),
      ]);
      if (getReaderBridge()?.storage !== storage) return;
      const prev = state;
      const parsedDefaults = readCayeValue(rawDefaults);
      if (parsedDefaults) {
        globalDefaults = sanitizeSettings({ ...DEFAULT_SETTINGS, ...parsedDefaults });
      }
      if (rawTab && rawTab.kind === "text" && VALID_TABS.has(rawTab.text)) {
        activeTab = rawTab.text;
      }
      if (VALID_TABS.has(globalDefaults.defaultTab)) {
        activeTab = globalDefaults.defaultTab;
      }
      recompute();
      if (!settingsEqual(prev, state)) notify();
    } catch {
      defaultsHydrated = false;
    }
  }

  async function hydrateTitle(titleId) {
    if (!titleId) return;
    const storage = getReaderBridge()?.storage;
    if (!storage || typeof storage.get !== "function") return;
    ensureStorageScope(storage);
    if (hydratedTitles.has(titleId)) return;
    hydratedTitles.add(titleId);
    try {
      const raw = await storage.get(`title:${titleId}`);
      if (getReaderBridge()?.storage !== storage) return;
      const parsed = readCayeValue(raw);
      if (parsed && Object.keys(parsed).length > 0) {
        titleMap[titleId] = { ...(titleMap[titleId] || {}), ...parsed };
        if (titleId === currentTitleId) {
          const prev = state;
          recompute();
          if (!settingsEqual(prev, state)) notify();
        }
      }
    } catch {
      hydratedTitles.delete(titleId);
    }
  }

  const onDefaultsChanged = (event) => {
    const payload = event?.detail;
    if (payload && typeof payload === "object") {
      if ("defaults" in payload && payload.defaults && typeof payload.defaults === "object") {
        globalDefaults = sanitizeSettings(payload.defaults);
        if (payload.clearedTitles) {
          titleMap = {};
          hydratedTitles.clear();
        }
      } else {
        globalDefaults = sanitizeSettings(payload);
      }
    }
    recompute();
    notify();
  };

  window.addEventListener(DEFAULTS_EVENT, onDefaultsChanged);

  recompute();

  return {
    get: () => state,
    getTitleId: () => currentTitleId,
    getInitialTab: () =>
      VALID_TABS.has(globalDefaults.defaultTab) ? globalDefaults.defaultTab : activeTab,
    hasTitleOverrides(titleId) {
      const id = titleId || currentTitleId;
      const entry = titleMap[id];
      return Boolean(entry && Object.keys(entry).length > 0);
    },
    setTitleId(nextId) {
      const id = nextId || "default";
      if (id === currentTitleId) {
        hydrateDefaults();
        hydrateTitle(id);
        return;
      }
      const prev = state;
      currentTitleId = id;
      recompute();
      if (!settingsEqual(prev, state)) notify();
      hydrateDefaults();
      hydrateTitle(id);
    },
    hydrateDefaults,
    resetCurrentTitle() {
      if (!titleMap[currentTitleId]) return;
      delete titleMap[currentTitleId];
      persistTitleToBridge(currentTitleId);
      recompute();
      notify();
    },
    update(patch) {
      if (!patch || typeof patch !== "object") return;
      const storage = getReaderBridge()?.storage;
      if (storage) ensureStorageScope(storage);
      if (typeof patch.activeTab === "string" && VALID_TABS.has(patch.activeTab)) {
        activeTab = patch.activeTab;
        if (storage && typeof storage.set === "function") {
          Promise.resolve(
            storage.set(BRIDGE_ACTIVE_TAB_KEY, { kind: "text", text: activeTab })
          ).catch(() => {});
        }
      }

      const prevOverrides = titleMap[currentTitleId] || {};
      const nextOverrides = { ...prevOverrides };
      let titleChanged = false;
      const merged = sanitizeSettings({ ...state, ...patch, activeTab });

      for (const key of READER_SETTING_KEYS) {
        if (key in patch) {
          nextOverrides[key] = merged[key];
          titleChanged = true;
        }
      }

      if (titleChanged) {
        titleMap[currentTitleId] = nextOverrides;
        persistTitleToBridge(currentTitleId);
      }

      state = merged;
      notify();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy() {
      window.removeEventListener(DEFAULTS_EVENT, onDefaultsChanged);
    },
  };
}

// ── Shared Fit Mode Tracker ─────────────────────────────────────────────────
function createFitModeTracker() {
  let cachedFitMode = null;
  let lastSessionId = getReaderBridge()?.context?.sessionId || "";
  const listeners = new Set();

  function notify(mode) {
    for (const fn of listeners) {
      try {
        fn(mode);
      } catch {
        // Ignore subscriber errors.
      }
    }
  }

  function normalizeFitToken(raw) {
    const t = String(raw || "").trim().toLowerCase();
    if (!t) return null;
    if (t === "page" || t === "contain" || t === "fit" || t === "both" || t === "screen") return "page";
    if (t === "width" || t === "fit-width" || t === "w") return "width";
    if (t === "height" || t === "fit-height" || t === "h") return "height";
    if (t === "original" || t === "none" || t === "actual" || t === "native" || t === "1:1") return "original";
    if (t === "stretch" || t === "fill") return "stretch";
    return null;
  }

  function readFitFromPopover() {
    const pop = document.querySelector("[data-bmr-popover-body]");
    if (!pop) return null;
    const label = findLeafByRegex(pop, /^fit:?$/i, { excludeButtons: true });
    if (!label) return null;
    let node = label.parentElement;
    for (let depth = 0; depth < 4 && node && node !== pop; depth += 1) {
      const text = (node.textContent || "").toLowerCase();
      if (text.includes("reading direction") || text.includes("space between") || text.includes("zoom")) break;
      const btns = Array.from(node.querySelectorAll('button, [role="radio"], [role="tab"]')).filter(
        (b) => !b.closest("[data-bmr-root]")
      );
      if (btns.length >= 2) {
        for (const btn of btns) {
          const norm = normalizeFitToken(btn.textContent);
          if (norm && readButtonActiveState(btn) === true) return norm;
        }
        const fitBtns = btns
          .map((b) => ({ norm: normalizeFitToken(b.textContent), bg: window.getComputedStyle(b).backgroundColor }))
          .filter((entry) => entry.norm);
        const opaque = fitBtns.filter((entry) => !isColorTransparent(entry.bg));
        if (opaque.length === 1) return opaque[0].norm;
        break;
      }
      node = node.parentElement;
    }
    return null;
  }

  function isInsideFitSection(btn) {
    const pop = btn?.closest("[data-bmr-popover-body]");
    if (!pop) return false;
    let node = btn.parentElement;
    for (let depth = 0; depth < 4 && node && node !== pop; depth += 1) {
      if (findLeafByRegex(node, /^fit:?$/i, { excludeButtons: true })) {
        const text = (node.textContent || "").toLowerCase();
        if (text.includes("reading direction") || text.includes("space between") || text.includes("zoom")) {
          return false;
        }
        return true;
      }
      node = node.parentElement;
    }
    return false;
  }

  function detect(viewEl, img, viewRect, isContinuous, ignoreImgDims = false) {
    const behaviors = getReaderBridge()?.context?.behaviors;
    const bFit = normalizeFitToken(behaviors?.fit ?? behaviors?.pageFit ?? behaviors?.scaleMode);
    if (isContinuous) {
      const popFit = readFitFromPopover();
      if (popFit) cachedFitMode = popFit;
      return bFit || popFit || cachedFitMode || "width";
    }
    if (bFit) {
      cachedFitMode = bFit;
      return bFit;
    }
    const popFit = readFitFromPopover();
    if (popFit) {
      cachedFitMode = popFit;
      return popFit;
    }
    if (cachedFitMode) return cachedFitMode;

    if (!ignoreImgDims && img) {
      const cs = window.getComputedStyle(img);
      if (cs.objectFit === "none") return "original";
      if (cs.objectFit === "fill") return "stretch";
      const bw = img.clientWidth || 0;
      const bh = img.clientHeight || 0;
      const vw = viewEl?.clientWidth || viewRect?.width || 0;
      const vh = viewEl?.clientHeight || viewRect?.height || 0;
      if (bw > 0 && bh > 0 && vw > 0 && vh > 0) {
        if (bh > vh + 4 && Math.abs(bw - vw) <= 10) return "width";
        if (bw > vw + 4 && Math.abs(bh - vh) <= 10) return "height";
        if (
          bw > vw + 4 &&
          bh > vh + 4 &&
          Math.abs(bw - img.naturalWidth) <= 4 &&
          Math.abs(bh - img.naturalHeight) <= 4
        ) {
          return "original";
        }
      }
    }
    return "page";
  }

  const onBridgeContext = () => {
    const sid = getReaderBridge()?.context?.sessionId || "";
    if (sid !== lastSessionId) {
      lastSessionId = sid;
      cachedFitMode = null;
    }
    const behaviors = getReaderBridge()?.context?.behaviors;
    const bFit = normalizeFitToken(behaviors?.fit ?? behaviors?.pageFit ?? behaviors?.scaleMode);
    if (bFit && bFit !== cachedFitMode) {
      cachedFitMode = bFit;
      notify(bFit);
    }
  };

  const onFitButtonClick = (event) => {
    const btn = event.target instanceof Element ? event.target.closest('button, [role="radio"], [role="tab"]') : null;
    if (!btn || btn.closest("[data-bmr-root]") || !isInsideFitSection(btn)) return;
    const norm = normalizeFitToken(btn.textContent);
    if (!norm) return;
    cachedFitMode = norm;
    notify(norm);
  };

  document.addEventListener("click", onFitButtonClick, true);

  return {
    detect,
    onBridgeContext,
    getCached: () => cachedFitMode,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy() {
      document.removeEventListener("click", onFitButtonClick, true);
    },
  };
}

// ── Persistent Zoom Store (survives popover open/close within a file) ───────
function createZoomStore(fitTracker = null) {
  let targetPct = null;
  let basePct = 100;
  let minPct = 50;
  let maxPct = 300;
  let defaultPct = 100;
  let nativeSnaps = false;
  let lastNativePct = null;
  let suppressExternalUntil = 0;
  let activeControls = null;
  let lockedFitMode = null;
  let lockedOriginY = null;
  let panX = 0;
  let panY = 0;
  let lastPageSig = "";
  let dragState = null; // { pointerId, startX, startY, startPanX, startPanY, moved, pv, shell }
  let contextMenuPendingDismiss = false;
  let suppressClickUntil = 0;
  let panRaf = 0;
  let panListener = null;
  let navPanRaf = 0;
  let bypassEvents = false;

  function cancelNavPan() {
    if (navPanRaf) {
      window.cancelAnimationFrame(navPanRaf);
      navPanRaf = 0;
    }
  }

  function isScaledZoomActive() {
    if (targetPct === null || basePct <= 0) return false;
    const factor = targetPct / basePct;
    if (!Number.isFinite(factor) || factor <= 1.001) return false;
    return Boolean(getReaderRoots().some((r) => r.getAttribute("data-bmr-custom-zoom") === "scaled"));
  }

  function getPanMetrics() {
    if (targetPct === null || basePct <= 0) return null;
    const factor = targetPct / basePct;
    if (!Number.isFinite(factor) || factor <= 1.001) return null;
    const shellEl = getReaderRoots().find((r) => r.getAttribute("data-bmr-custom-zoom") === "scaled");
    if (!shellEl) return null;
    const pv = shellEl.querySelector(PAGED_VIEW_SELECTOR);
    if (!pv) return null;
    const bounds = getZoomedImageBounds(pv);
    if (!bounds) return null;
    const vr = pv.getBoundingClientRect();
    const clipLeft = Math.max(0, vr.left);
    const clipRight = Math.min(window.innerWidth, vr.right);
    const clipTop = Math.max(0, vr.top);
    const clipBottom = Math.min(window.innerHeight, vr.bottom);
    const clipW = Math.max(1, clipRight - clipLeft);
    const clipH = Math.max(1, clipBottom - clipTop);
    const prevPanX = parseFloat(shellEl.style.getPropertyValue("--bmr-pan-x")) || 0;
    const prevPanY = parseFloat(shellEl.style.getPropertyValue("--bmr-pan-y")) || 0;
    const zLeft = bounds.left - prevPanX;
    const zRight = bounds.right - prevPanX;
    const zTop = bounds.top - prevPanY;
    const zBottom = bounds.bottom - prevPanY;
    return {
      shellEl,
      pv,
      factor,
      clipW,
      clipH,
      canX: zRight - zLeft > clipW + 1,
      canY: zBottom - zTop > clipH + 1,
      minPanX: clipRight - zRight,
      maxPanX: clipLeft - zLeft,
      minPanY: clipBottom - zBottom,
      maxPanY: clipTop - zTop,
    };
  }

  function canPanHorizontal(dir) {
    const m = getPanMetrics();
    if (!m || !m.canX) return false;
    // Positive panX shifts the image right (revealing the left edge); negative reveals the right edge.
    return dir === "left" ? panX < m.maxPanX - 1 : panX > m.minPanX + 1;
  }

  function canPanVertical(dir) {
    const m = getPanMetrics();
    if (!m || !m.canY) return false;
    // Positive panY shifts the image down (revealing the top edge); negative reveals the bottom edge.
    return dir === "up" ? panY < m.maxPanY - 1 : panY > m.minPanY + 1;
  }

  function animatePan(m, targetPanX, targetPanY) {
    cancelNavPan();
    const startPanX = panX;
    const startPanY = panY;
    const dx = targetPanX - startPanX;
    const dy = targetPanY - startPanY;
    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return false;
    const startAt = performance.now();
    const DURATION_MS = 250; // Matches Mihon ReaderPageImageView.pan (250ms EASE_OUT_QUAD).
    const step = (now) => {
      const t = clamp((now - startAt) / DURATION_MS, 0, 1);
      const eased = 1 - (1 - t) * (1 - t);
      panX = startPanX + dx * eased;
      panY = startPanY + dy * eased;
      applyPanToShell(m.shellEl, m.pv, m.factor);
      notifyPan();
      if (t < 1) {
        navPanRaf = window.requestAnimationFrame(step);
      } else {
        navPanRaf = 0;
      }
    };
    navPanRaf = window.requestAnimationFrame(step);
    return true;
  }

  function panHorizontal(dir) {
    const m = getPanMetrics();
    if (!m || !m.canX) return false;
    const targetPanX = clamp(
      dir === "left" ? panX + m.clipW : panX - m.clipW,
      m.minPanX,
      m.maxPanX
    );
    return animatePan(m, targetPanX, panY);
  }

  function panVertical(dir) {
    const m = getPanMetrics();
    if (!m || !m.canY) return false;
    const stepY = Math.max(1, m.clipH * 0.85);
    const targetPanY = clamp(
      dir === "up" ? panY + stepY : panY - stepY,
      m.minPanY,
      m.maxPanY
    );
    return animatePan(m, panX, targetPanY);
  }

  // Z-pattern 2D reading-order pan using Neon's even-stop partitioning.
  function panReadingOrder(dir, isForward, rtl) {
    const m = getPanMetrics();
    if (!m) return false;
    const backend = {
      getReadingState: (dirRtl) => {
        const spanX = m.maxPanX - m.minPanX;
        const spanY = m.maxPanY - m.minPanY;
        const u =
          !m.canX || spanX <= 0.5
            ? 0
            : clamp(dirRtl ? (panX - m.minPanX) / spanX : (m.maxPanX - panX) / spanX, 0, 1);
        const v = !m.canY || spanY <= 0.5 ? 0 : clamp((m.maxPanY - panY) / spanY, 0, 1);
        return {
          u,
          v,
          overflowX: m.canX ? spanX : 0,
          overflowY: m.canY ? spanY : 0,
          vpW: m.clipW,
          vpH: m.clipH,
        };
      },
      setReadingState: (nextU, nextV, dirRtl) => {
        const spanX = m.maxPanX - m.minPanX;
        const spanY = m.maxPanY - m.minPanY;
        const targetPanX = m.canX
          ? clamp(
              dirRtl ? m.minPanX + nextU * spanX : m.maxPanX - nextU * spanX,
              m.minPanX,
              m.maxPanX
            )
          : panX;
        const targetPanY = m.canY
          ? clamp(m.maxPanY - nextV * spanY, m.minPanY, m.maxPanY)
          : panY;
        animatePan(m, targetPanX, targetPanY);
      },
    };
    return stepReadingOrder(backend, isForward, rtl);
  }

  function reclampPan() {
    if (targetPct === null || basePct <= 0) return;
    const factor = targetPct / basePct;
    if (!Number.isFinite(factor) || factor <= 1.001) return;
    const shellEl = getReaderRoots().find((r) => r.getAttribute("data-bmr-custom-zoom") === "scaled");
    if (!shellEl) return;
    const pv = shellEl.querySelector(PAGED_VIEW_SELECTOR);
    if (!pv) return;
    const prevX = panX;
    const prevY = panY;
    applyPanToShell(shellEl, pv, factor);
    if (Math.abs(panX - prevX) > 0.5 || Math.abs(panY - prevY) > 0.5) {
      // Only re-applied inside zoomStore; no crop recursion.
    }
  }
  const listeners = new Set();
  const targetEls = new Set();

  function notifyPan() {
    if (!panListener || panRaf) return;
    panRaf = window.requestAnimationFrame(() => {
      panRaf = 0;
      try {
        panListener();
      } catch {
        // Ignore listener errors.
      }
    });
  }

  function notify() {
    for (const fn of listeners) {
      try {
        fn();
      } catch {
        // Ignore subscriber errors.
      }
    }
  }

  function clearTargetAttrs() {
    for (const el of targetEls) {
      el.removeAttribute("data-bmr-zoom-target");
      el.style.removeProperty("--bmr-zoom-origin");
    }
    targetEls.clear();
  }

  function resetPan() {
    panX = 0;
    panY = 0;
    for (const root of getReaderRoots()) {
      root.style.setProperty("--bmr-pan-x", "0px");
      root.style.setProperty("--bmr-pan-y", "0px");
      root.removeAttribute("data-bmr-panning");
    }
  }

  function getZoomedImageBounds(pv) {
    // Use visible clipped spread slots when spread cropping is active.
    if (pv.hasAttribute("data-bmr-spread-crop-active")) {
      const stage = pv.querySelector("[data-bmr-crop-stage]");
      if (stage) {
        const slots = stage.querySelectorAll("[data-bmr-crop-slot]");
        let left = Infinity;
        let right = -Infinity;
        let top = Infinity;
        let bottom = -Infinity;
        for (const slot of slots) {
          const r = slot.getBoundingClientRect();
          if (r.width <= 1 || r.height <= 1) continue;
          left = Math.min(left, r.left);
          right = Math.max(right, r.right);
          top = Math.min(top, r.top);
          bottom = Math.max(bottom, r.bottom);
        }
        if (Number.isFinite(left) && right > left && bottom > top) {
          return { left, right, top, bottom };
        }
      }
    }

    const imgs = getVisiblePagedImages(pv);
    if (imgs.length === 0) return null;
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    for (const img of imgs) {
      const r = img.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      const cs = window.getComputedStyle(img);
      // Respect clip-path: inset(...) from Crop borders so panning never exposes black bars over cropped margins.
      if (img.hasAttribute("data-bmr-cropped") && cs.clipPath && cs.clipPath !== "none") {
        const match = cs.clipPath.match(/inset\(([^)]+)\)/i);
        if (match) {
          const parts = match[1].trim().split(/\s+/).filter((p) => p && p.toLowerCase() !== "round");
          const tPx = parseInsetValue(parts[0] || "0", r.height);
          const rPx = parseInsetValue(parts[1] ?? parts[0] ?? "0", r.width);
          const bPx = parseInsetValue(parts[2] ?? parts[0] ?? "0", r.height);
          const lPx = parseInsetValue(parts[3] ?? parts[1] ?? parts[0] ?? "0", r.width);
          if (r.right - rPx > r.left + lPx && r.bottom - bPx > r.top + tPx) {
            left = Math.min(left, r.left + lPx);
            right = Math.max(right, r.right - rPx);
            top = Math.min(top, r.top + tPx);
            bottom = Math.max(bottom, r.bottom - bPx);
            continue;
          }
        }
      }
      const { ix, iy, iw, ih } = computeObjectContentBox(img, r.width, r.height, cs);
      left = Math.min(left, r.left + ix);
      right = Math.max(right, r.left + ix + iw);
      top = Math.min(top, r.top + iy);
      bottom = Math.max(bottom, r.top + iy + ih);
    }
    if (!Number.isFinite(left) || right <= left || bottom <= top) return null;
    return { left, right, top, bottom };
  }

  function applyPanToShell(shellEl, pv, factor) {
    if (!pv || factor <= 1.001) {
      panX = 0;
      panY = 0;
      shellEl.style.setProperty("--bmr-pan-x", "0px");
      shellEl.style.setProperty("--bmr-pan-y", "0px");
      shellEl.removeAttribute("data-bmr-can-pan");
      return;
    }

    const prevPanX = parseFloat(shellEl.style.getPropertyValue("--bmr-pan-x")) || 0;
    const prevPanY = parseFloat(shellEl.style.getPropertyValue("--bmr-pan-y")) || 0;
    const bounds = getZoomedImageBounds(pv);
    const vr = pv.getBoundingClientRect();
    const clipLeft = Math.max(0, vr.left);
    const clipRight = Math.min(window.innerWidth, vr.right);
    const clipTop = Math.max(0, vr.top);
    const clipBottom = Math.min(window.innerHeight, vr.bottom);
    const clipW = Math.max(1, clipRight - clipLeft);
    const clipH = Math.max(1, clipBottom - clipTop);

    if (bounds) {
      const zLeft = bounds.left - prevPanX;
      const zRight = bounds.right - prevPanX;
      const zTop = bounds.top - prevPanY;
      const zBottom = bounds.bottom - prevPanY;
      const zW = zRight - zLeft;
      const zH = zBottom - zTop;

      if (zW > clipW + 0.5) {
        panX = clamp(panX, clipRight - zRight, clipLeft - zLeft);
      } else {
        panX = 0;
      }
      if (zH > clipH + 0.5) {
        panY = clamp(panY, clipBottom - zBottom, clipTop - zTop);
      } else {
        panY = 0;
      }
    } else {
      const maxX = Math.max(0, (clipW * factor - clipW) / 2);
      const maxY = Math.max(0, (clipH * factor - clipH) / 2);
      panX = clamp(panX, -maxX, maxX);
      panY = clamp(panY, -maxY, maxY);
    }

    shellEl.style.setProperty("--bmr-pan-x", `${panX.toFixed(1)}px`);
    shellEl.style.setProperty("--bmr-pan-y", `${panY.toFixed(1)}px`);
    shellEl.setAttribute("data-bmr-can-pan", "");
  }

  function collectZoomTargets(pv) {
    const targets = [];
    for (const child of pv.children) {
      if (!(child instanceof Element) || child.hasAttribute("data-bmr-root")) continue;
      if (child.tagName === "IMG" || (child.querySelector && child.querySelector("img"))) {
        targets.push(child);
      }
    }
    return targets;
  }

  function resolveOriginY(pv, el, fitMode) {
    if (fitMode !== "width") return "center";
    if (lockedOriginY !== null) return lockedOriginY;
    const vr = pv.getBoundingClientRect();
    const clipTop = Math.max(0, vr.top);
    const clipBottom = Math.min(window.innerHeight, vr.bottom);
    const er = el.getBoundingClientRect();
    if (er.height <= 1) {
      lockedOriginY = "center";
      return lockedOriginY;
    }
    const topVisible = er.top >= clipTop - 4;
    const bottomVisible = er.bottom <= clipBottom + 4;
    if (topVisible && !bottomVisible) {
      lockedOriginY = "top";
    } else if (bottomVisible && !topVisible) {
      lockedOriginY = "bottom";
    } else if (topVisible && bottomVisible) {
      lockedOriginY = "center";
    } else {
      const scaleY = er.height / Math.max(1, el.clientHeight || er.height);
      const visibleMidInEl = ((clipTop + clipBottom) / 2 - er.top) / Math.max(0.01, scaleY);
      const maxH = el.clientHeight || er.height;
      lockedOriginY = `${Math.round(clamp(visibleMidInEl, 0, maxH))}px`;
    }
    return lockedOriginY;
  }

  function applyScaledTargets(shellEl, pv, factor) {
    const targets = collectZoomTargets(pv);
    const keep = new Set();

    // Reset pan & locked zoom origin on page turn.
    const liveImgs = getVisiblePagedImages(pv);
    const sig = liveImgs.map((im) => im.currentSrc || im.getAttribute("src") || "").join("|");
    if (sig && lastPageSig && sig !== lastPageSig) {
      panX = 0;
      panY = 0;
      lockedOriginY = null;
    }
    if (sig) lastPageSig = sig;

    if (targets.length === 2) {
      // Scale sibling spread pages outward from their shared center spine.
      const rects = targets.map((el) => ({ el, left: el.getBoundingClientRect().left }));
      rects.sort((a, b) => a.left - b.left);
      const originY = resolveOriginY(pv, rects[0].el, lockedFitMode);
      const origins = [`right ${originY}`, `left ${originY}`];
      for (let i = 0; i < 2; i += 1) {
        const el = rects[i].el;
        if (!el.hasAttribute("data-bmr-zoom-target")) el.setAttribute("data-bmr-zoom-target", "");
        if (el.style.getPropertyValue("--bmr-zoom-origin") !== origins[i]) {
          el.style.setProperty("--bmr-zoom-origin", origins[i]);
        }
        keep.add(el);
        targetEls.add(el);
      }
    } else {
      for (const el of targets) {
        const origin = `center ${resolveOriginY(pv, el, lockedFitMode)}`;
        if (!el.hasAttribute("data-bmr-zoom-target")) el.setAttribute("data-bmr-zoom-target", "");
        if (el.style.getPropertyValue("--bmr-zoom-origin") !== origin) {
          el.style.setProperty("--bmr-zoom-origin", origin);
        }
        keep.add(el);
        targetEls.add(el);
      }
    }

    for (const el of Array.from(targetEls)) {
      if (!keep.has(el)) {
        el.removeAttribute("data-bmr-zoom-target");
        el.style.removeProperty("--bmr-zoom-origin");
        targetEls.delete(el);
      }
    }

    applyPanToShell(shellEl, pv, factor);
  }

  function clearShellZoom(shellEl) {
    if (!shellEl) return;
    shellEl.removeAttribute("data-bmr-custom-zoom");
    shellEl.removeAttribute("data-bmr-can-pan");
    shellEl.removeAttribute("data-bmr-panning");
    shellEl.style.removeProperty("--bmr-zoom-factor");
    shellEl.style.removeProperty("--bmr-pan-x");
    shellEl.style.removeProperty("--bmr-pan-y");
  }

  function applyToShell(shellEl) {
    if (!shellEl) return;
    if (targetPct === null || basePct <= 0) {
      lockedFitMode = null;
      lockedOriginY = null;
      panX = 0;
      panY = 0;
      lastPageSig = "";
      clearShellZoom(shellEl);
      clearTargetAttrs();
      return;
    }
    const factor = targetPct / basePct;
    if (!Number.isFinite(factor) || factor <= 0 || Math.abs(factor - 1) < 0.0005) {
      lockedFitMode = null;
      lockedOriginY = null;
      panX = 0;
      panY = 0;
      clearShellZoom(shellEl);
      clearTargetAttrs();
      return;
    }

    const pv = shellEl.querySelector(PAGED_VIEW_SELECTOR);
    const liveImg = pv ? getVisiblePagedImages(pv)[0] || null : null;
    const isContinuous = !pv && Boolean(shellEl.querySelector('[data-slot="continuous-view"]'));
    const fitMode =
      lockedFitMode ||
      (fitTracker
        ? fitTracker.detect(pv, liveImg, pv?.getBoundingClientRect() || null, isContinuous, targetEls.size > 0)
        : "page");
    lockedFitMode = fitMode;

    shellEl.style.setProperty("--bmr-zoom-factor", factor.toFixed(4));
    if (!isContinuous && fitMode === "original") {
      clearTargetAttrs();
      shellEl.removeAttribute("data-bmr-can-pan");
      shellEl.removeAttribute("data-bmr-panning");
      shellEl.setAttribute("data-bmr-custom-zoom", "zoom");
    } else {
      shellEl.setAttribute("data-bmr-custom-zoom", "scaled");
      if (pv) applyScaledTargets(shellEl, pv, factor);
      else clearTargetAttrs();
    }
  }

  function applyToAllShells() {
    const roots = getReaderRoots();
    for (const root of roots) {
      applyToShell(root);
    }
  }

  function endDrag() {
    if (!dragState) return false;
    const prev = dragState;
    dragState = null;
    prev.shell.removeAttribute("data-bmr-panning");
    if (prev.captured && typeof prev.pv.releasePointerCapture === "function") {
      try {
        prev.pv.releasePointerCapture(prev.pointerId);
      } catch {
        // Ignore capture release errors.
      }
    }
    return prev.moved;
  }

  const onContextMenu = () => {
    endDrag();
    contextMenuPendingDismiss = true;
  };

  const onZoomKeyDown = (event) => {
    if (event.key === "Escape") {
      contextMenuPendingDismiss = false;
    }
  };

  const onPointerDown = (event) => {
    if (bypassEvents) return;
    if (dragState) endDrag();
    // Never intercept the click that dismisses an open context menu, popover, or dialog.
    if (contextMenuPendingDismiss) {
      if (event.button !== 2) contextMenuPendingDismiss = false;
      return;
    }
    if (hasOpenReaderDialogOrPopover()) return;
    if (event.button !== 0 || event.isPrimary === false || targetPct === null) return;
    const factor = targetPct / (basePct || 100);
    if (factor <= 1.001) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest(CHROME_TARGET_SELECTOR)) {
      return;
    }
    const pv = target.closest(PAGED_VIEW_SELECTOR);
    if (!pv) return;
    // Unified crop camera handles its own drag-to-pan directly.
    if (pv.hasAttribute("data-bmr-spread-crop-active")) return;
    const shell = pv.closest(READER_ROOT_SELECTOR);
    if (!shell || shell.getAttribute("data-bmr-custom-zoom") !== "scaled") return;
    // Do NOT block pointerdown yet so normal clicks (menu toggle, popover dismiss, page turns)
    // reach Caye 100% natively just like pinch-to-zoom. We only take over if the pointer drags >= 4px.
    dragState = {
      pointerId: event.pointerId,
      target,
      startX: event.clientX,
      startY: event.clientY,
      startPanX: panX,
      startPanY: panY,
      moved: false,
      captured: false,
      pv,
      shell,
    };
  };

  const onMouseDown = (event) => {
    if (bypassEvents || !dragState || !dragState.moved) return;
    event.stopPropagation();
    event.stopImmediatePropagation();
  };

  const onPointerMove = (event) => {
    if (bypassEvents || !dragState || event.pointerId !== dragState.pointerId) return;
    // Prevent sticky drag when pointerup was swallowed by scrolling/chrome.
    if (event.pointerType === "mouse" && (event.buttons & 1) === 0) {
      if (endDrag()) suppressClickUntil = Date.now() + 250;
      return;
    }
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (!dragState.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      dragState.moved = true;
      dragState.shell.setAttribute("data-bmr-panning", "");
      if (typeof PointerEvent === "function" && dragState.target) {
        bypassEvents = true;
        try {
          dragState.target.dispatchEvent(
            new PointerEvent("pointercancel", {
              bubbles: true,
              cancelable: false,
              composed: true,
              pointerId: event.pointerId,
              isPrimary: true,
            })
          );
        } finally {
          bypassEvents = false;
        }
      }
      if (typeof dragState.pv.setPointerCapture === "function") {
        try {
          dragState.pv.setPointerCapture(event.pointerId);
          dragState.captured = true;
        } catch {
          // Ignore capture errors.
        }
      }
    }
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const factor = targetPct !== null && basePct > 0 ? targetPct / basePct : 1;
    panX = dragState.startPanX + dx;
    panY = dragState.startPanY + dy;
    applyPanToShell(dragState.shell, dragState.pv, factor);
    notifyPan();
  };

  const onPointerEnd = (event) => {
    if (bypassEvents || !dragState || event.pointerId !== dragState.pointerId) return;
    const wasDrag = endDrag();
    if (wasDrag) {
      event.stopPropagation();
      event.stopImmediatePropagation();
      suppressClickUntil = Date.now() + 250;
      event.preventDefault();
    }
  };

  const onWindowBlur = () => {
    contextMenuPendingDismiss = false;
    endDrag();
  };

  const onVisibilityChange = () => {
    if (document.visibilityState !== "visible") {
      contextMenuPendingDismiss = false;
      endDrag();
    }
  };

  const onClickCapture = (event) => {
    if (bypassEvents) return;
    if (Date.now() < suppressClickUntil) {
      suppressClickUntil = 0;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    }
  };

  window.addEventListener("contextmenu", onContextMenu, true);
  window.addEventListener("keydown", onZoomKeyDown, true);
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("mousedown", onMouseDown, true);
  window.addEventListener("pointermove", onPointerMove, true);
  window.addEventListener("pointerup", onPointerEnd, true);
  window.addEventListener("pointercancel", onPointerEnd, true);
  window.addEventListener("lostpointercapture", onPointerEnd, true);
  window.addEventListener("blur", onWindowBlur);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("click", onClickCapture, true);

  const unsubFit = fitTracker
    ? fitTracker.subscribe((nextFit) => {
        lockedFitMode = nextFit;
        lockedOriginY = null;
        resetPan();
        if (targetPct !== null) {
          applyToAllShells();
          notify();
        }
      })
    : () => {};

  return {
    getTargetPct: () => targetPct,
    getBasePct: () => basePct,
    doesNativeSnap: () => nativeSnaps,
    getLastNativePct: () => lastNativePct,
    isSuppressingExternal: () => Date.now() < suppressExternalUntil,

    suppressExternal(ms = 320) {
      suppressExternalUntil = Date.now() + ms;
    },

    setLastNativePct(pct) {
      lastNativePct = pct;
    },

    setBounds(bounds) {
      if (!bounds) return;
      if (Number.isFinite(bounds.minPct)) minPct = bounds.minPct;
      if (Number.isFinite(bounds.maxPct)) maxPct = bounds.maxPct;
      if (Number.isFinite(bounds.defaultPct)) defaultPct = bounds.defaultPct;
    },

    setActiveControls(controls) {
      activeControls = controls || null;
    },

    setNativeSnaps(snaps) {
      nativeSnaps = Boolean(snaps);
    },

    setCustomZoom(nextTargetPct, nextBasePct) {
      targetPct = nextTargetPct;
      basePct = nextBasePct > 0 ? nextBasePct : 100;
      applyToAllShells();
      notify();
    },

    clearCustomZoom() {
      targetPct = null;
      lockedFitMode = null;
      lockedOriginY = null;
      panX = 0;
      panY = 0;
      lastPageSig = "";
      applyToAllShells();
      notify();
    },

    stepBy(deltaDir, useFine = false) {
      if (activeControls) {
        activeControls.stepBy(deltaDir, useFine);
        return;
      }
      const base = lastNativePct ?? defaultPct;
      const current = targetPct !== null ? targetPct : base;
      const next = clamp(Math.round(current) + deltaDir * (useFine ? FINE_STEP : BUTTON_STEP), minPct, maxPct);
      if (next === current) return;
      suppressExternalUntil = Date.now() + 250;
      if (next === base) {
        targetPct = null;
        lockedFitMode = null;
        lockedOriginY = null;
        panX = 0;
        panY = 0;
      } else {
        targetPct = next;
        basePct = base > 0 ? base : 100;
      }
      applyToAllShells();
      notify();
    },

    resetZoom() {
      if (activeControls) {
        activeControls.reset();
        return true;
      }
      suppressExternalUntil = Date.now() + 400;
      targetPct = null;
      lockedFitMode = null;
      lockedOriginY = null;
      panX = 0;
      panY = 0;
      lastPageSig = "";
      lastNativePct = defaultPct;
      applyToAllShells();
      notify();
      return false;
    },

    syncSizing() {
      if (targetPct !== null) applyToAllShells();
    },

    applyToShell,
    applyToAllShells,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setPanListener(fn) {
      panListener = typeof fn === "function" ? fn : null;
    },
    canPanHorizontal,
    panHorizontal,
    canPanVertical,
    panVertical,
    panReadingOrder,
    reclampPan,
    isScaledZoomActive,
    getZoomFactor: () => {
      if (targetPct === null || basePct <= 0) return 1;
      const f = targetPct / basePct;
      return Number.isFinite(f) && f > 0.05 ? f : 1;
    },
    setBypassEvents(active) {
      bypassEvents = Boolean(active);
    },

    destroy() {
      unsubFit();
      cancelNavPan();
      if (panRaf) {
        window.cancelAnimationFrame(panRaf);
        panRaf = 0;
      }
      panListener = null;
      endDrag();
      window.removeEventListener("contextmenu", onContextMenu, true);
      window.removeEventListener("keydown", onZoomKeyDown, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("mousedown", onMouseDown, true);
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerup", onPointerEnd, true);
      window.removeEventListener("pointercancel", onPointerEnd, true);
      window.removeEventListener("lostpointercapture", onPointerEnd, true);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("click", onClickCapture, true);
      clearTargetAttrs();
      for (const root of getReaderRoots()) clearShellZoom(root);
    },
  };
}

// Routes existing zoom in/out/reset keybinds to the 5% zoom stepper and unified reset.
function createZoomKeyController(page, zoomStore) {
  let customBindings = { zoomIn: null, zoomOut: null, zoomReset: null };
  let prefsLoaded = false;

  function normalizeActionName(raw) {
    return String(raw || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function applyPreferences(data) {
    const list = data?.keybindings || data?.preferences?.keybindings;
    if (!Array.isArray(list)) return;
    const next = { zoomIn: null, zoomOut: null, zoomReset: null };
    for (const entry of list) {
      if (!entry || typeof entry !== "object" || typeof entry.key !== "string" || !entry.key.trim()) continue;
      const action = normalizeActionName(entry.action || entry.actionId);
      if (action === "zoomin" || action === "readerzoomin") next.zoomIn = entry.key.trim();
      else if (action === "zoomout" || action === "readerzoomout") next.zoomOut = entry.key.trim();
      else if (
        action === "zoomreset" ||
        action === "resetzoom" ||
        action === "readerzoomreset" ||
        action === "readerresetzoom"
      ) {
        next.zoomReset = entry.key.trim();
      }
    }
    customBindings = next;
  }

  async function loadKeybindings(force = false) {
    if (prefsLoaded && !force) return;
    prefsLoaded = true;
    try {
      const res = await fetch("/api/me/preferences", {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;
      applyPreferences(await res.json());
    } catch {
      // Fall back to default zoom keys if preferences are unavailable.
    }
  }

  function matchesKey(event, customKey, defaultCodes, defaultKeys) {
    if (customKey) {
      const target = customKey.toLowerCase();
      return (event.code || "").toLowerCase() === target || (event.key || "").toLowerCase() === target;
    }
    return defaultCodes.includes(event.code) || defaultKeys.includes(event.key);
  }

  function isDialogOpen() {
    for (const el of document.querySelectorAll('[role="dialog"], [data-slot="dialog-content"]')) {
      if (el.closest("[data-bmr-root]")) continue;
      if (el.getAttribute("data-state") === "closed") continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return true;
    }
    return false;
  }

  const onKeyDown = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (!isInReader(page) || getReaderRoots().length === 0) return;
    if (
      event.target instanceof Element &&
      event.target.closest("input, textarea, select, [contenteditable='true']")
    ) {
      return;
    }
    if (isDialogOpen()) return;

    if (matchesKey(event, customBindings.zoomIn, ["Equal", "NumpadAdd"], ["+", "="])) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      zoomStore.stepBy(1, false);
      return;
    }
    if (matchesKey(event, customBindings.zoomOut, ["Minus", "NumpadSubtract"], ["-", "_"])) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      zoomStore.stepBy(-1, false);
      return;
    }
    if (matchesKey(event, customBindings.zoomReset, ["Digit0", "Numpad0"], ["0"])) {
      if (zoomStore.resetZoom()) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
      }
    }
  };

  window.addEventListener("keydown", onKeyDown, true);
  void loadKeybindings();

  return {
    refreshBindings: () => loadKeybindings(true),
    destroy() {
      window.removeEventListener("keydown", onKeyDown, true);
    },
  };
}

// ── Title & Caye Value Helpers ──────────────────────────────────────────────
function getCurrentSeriesId() {
  const ctx = getReaderBridge()?.context;
  if (ctx?.itemId) return String(ctx.itemId);
  const path = String(window.location.pathname || "");
  const m = path.match(/\/(?:read|reader)\/([^/?#]+)/i);
  if (m && m[1]) return decodeURIComponent(m[1]);
  return "default";
}

function readCayeValue(val) {
  if (!val || typeof val !== "object") return null;
  if (val.kind === "object" && val.object && typeof val.object === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val.object)) {
      if (v && typeof v === "object") {
        if (v.kind === "text") out[k] = v.text;
        else if (v.kind === "boolean") out[k] = Boolean(v.boolean);
        else if (v.kind === "number") out[k] = Number(v.number);
      }
    }
    return out;
  }
  return null;
}

function toCayeObjectValue(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "boolean") out[k] = { kind: "boolean", boolean: v };
    else if (typeof v === "number") out[k] = { kind: "number", number: v };
    else if (v != null) out[k] = { kind: "text", text: String(v) };
  }
  return { kind: "object", object: out };
}

function rgbToHex(r, g, b) {
  const toHex = (n) => clampInt(n, 0, 255, 0).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToRgb(hex) {
  if (typeof hex !== "string") return null;
  const m = hex.trim().match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return null;
  return {
    r: parseInt(m[1], 16),
    g: parseInt(m[2], 16),
    b: parseInt(m[3], 16),
  };
}

// ── Saved Color Filter Profiles Store (persistent, global across titles) ────
function sanitizeColorProfile(raw, fallbackIndex = 0) {
  if (!raw || typeof raw !== "object") return null;
  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `cp_${Date.now().toString(36)}_${fallbackIndex}_${Math.random().toString(36).slice(2, 6)}`;
  const rawName = typeof raw.name === "string" ? raw.name.trim() : "";
  return {
    id,
    name: rawName ? rawName.slice(0, 64) : `Filter ${fallbackIndex + 1}`,
    r: clampInt(raw.r, 0, 255, DEFAULT_FILTER_COLOR.r),
    g: clampInt(raw.g, 0, 255, DEFAULT_FILTER_COLOR.g),
    b: clampInt(raw.b, 0, 255, DEFAULT_FILTER_COLOR.b),
    a: clampInt(raw.a, 0, 100, DEFAULT_FILTER_COLOR.a),
    blend: VALID_BLEND_MODES.has(raw.blend) ? raw.blend : DEFAULT_FILTER_COLOR.blend,
  };
}

function normalizeProfileNameKey(name) {
  return String(name || "").trim().toLowerCase();
}

function colorProfileValueKey(entry) {
  const r = clampInt(entry?.r, 0, 255, DEFAULT_FILTER_COLOR.r);
  const g = clampInt(entry?.g, 0, 255, DEFAULT_FILTER_COLOR.g);
  const b = clampInt(entry?.b, 0, 255, DEFAULT_FILTER_COLOR.b);
  const a = clampInt(entry?.a, 0, 100, DEFAULT_FILTER_COLOR.a);
  const blend = VALID_BLEND_MODES.has(entry?.blend) ? entry.blend : DEFAULT_FILTER_COLOR.blend;
  return `${r}|${g}|${b}|${a}|${blend}`;
}

function sanitizeColorProfilesList(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seenIds = new Set();
  const seenNames = new Set();
  const seenValues = new Set();
  for (let i = 0; i < raw.length; i += 1) {
    const clean = sanitizeColorProfile(raw[i], i);
    if (!clean) continue;
    const nameKey = normalizeProfileNameKey(clean.name);
    const valKey = colorProfileValueKey(clean);
    if (seenNames.has(nameKey) || seenValues.has(valKey)) continue;
    if (seenIds.has(clean.id)) {
      clean.id = `${clean.id}_${i}`;
    }
    seenIds.add(clean.id);
    seenNames.add(nameKey);
    seenValues.add(valKey);
    out.push(clean);
  }
  return out;
}

function createColorProfilesStore() {
  let profiles = [];
  const listeners = new Set();
  let hydrated = false;
  let lastStorage = null;

  function ensureStorageScope(storage) {
    if (!storage || storage === lastStorage) return false;
    lastStorage = storage;
    hydrated = false;
    profiles = [];
    notify();
    return true;
  }

  function persist() {
    window.dispatchEvent(new CustomEvent(COLOR_PROFILES_EVENT, { detail: profiles }));
    const storage = getReaderBridge()?.storage;
    if (storage && typeof storage.set === "function") {
      ensureStorageScope(storage);
      Promise.resolve(
        storage.set(BRIDGE_PROFILES_KEY, { kind: "text", text: JSON.stringify(profiles) })
      ).catch(() => {});
    }
  }

  function notify() {
    for (const fn of listeners) {
      try {
        fn(profiles);
      } catch {
        // Keep notifying remaining listeners.
      }
    }
  }

  async function hydrate() {
    const storage = getReaderBridge()?.storage;
    if (!storage || typeof storage.get !== "function") return;
    const scopeChanged = ensureStorageScope(storage);
    if (hydrated && !scopeChanged) return;
    hydrated = true;
    try {
      const raw = await storage.get(BRIDGE_PROFILES_KEY);
      if (getReaderBridge()?.storage !== storage) return;
      if (raw && raw.kind === "text" && typeof raw.text === "string" && raw.text.trim()) {
        const rawArr = JSON.parse(raw.text);
        const parsed = sanitizeColorProfilesList(rawArr);
        const hadDupes = Array.isArray(rawArr) && parsed.length !== rawArr.length;
        profiles = parsed;
        if (hadDupes) persist();
        notify();
      } else {
        profiles = [];
        notify();
      }
    } catch {
      // Non-fatal.
    }
  }

  const onExternal = (event) => {
    const next = event?.detail;
    if (Array.isArray(next)) {
      profiles = sanitizeColorProfilesList(next);
      notify();
    }
  };

  window.addEventListener(COLOR_PROFILES_EVENT, onExternal);

  function findByName(name, excludeId = null) {
    const key = normalizeProfileNameKey(name);
    if (!key) return null;
    return profiles.find((p) => p.id !== excludeId && normalizeProfileNameKey(p.name) === key) || null;
  }

  function findByValues(values) {
    const key = colorProfileValueKey(values);
    return profiles.find((p) => colorProfileValueKey(p) === key) || null;
  }

  function getNextDefaultName() {
    const used = new Set(profiles.map((p) => normalizeProfileNameKey(p.name)));
    let n = 1;
    while (used.has(`profile ${n}`)) n += 1;
    return `Profile ${n}`;
  }

  return {
    list: () => profiles,
    hydrate,
    findByName,
    findByValues,
    getNextDefaultName,
    add({ name, r, g, b, a, blend }) {
      const valueConflict = findByValues({ r, g, b, a, blend });
      if (valueConflict) {
        return { ok: false, reason: "duplicate_values", conflict: valueConflict };
      }
      const trimmed = String(name || "").trim().slice(0, 64);
      if (!trimmed) {
        return { ok: false, reason: "empty", conflict: null };
      }
      const nameConflict = findByName(trimmed);
      if (nameConflict) {
        return { ok: false, reason: "duplicate_name", conflict: nameConflict };
      }
      const id = `cp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const entry = sanitizeColorProfile(
        { id, name: trimmed, r, g, b, a, blend },
        profiles.length
      );
      if (!entry) return { ok: false, reason: "invalid", conflict: null };
      profiles = [...profiles, entry];
      persist();
      notify();
      return { ok: true, profile: entry };
    },
    rename(id, name) {
      const trimmed = String(name || "").trim().slice(0, 64);
      if (!trimmed) return { ok: false, reason: "empty", conflict: null };
      const idx = profiles.findIndex((p) => p.id === id);
      if (idx < 0) return { ok: false, reason: "not_found", conflict: null };
      const nameConflict = findByName(trimmed, id);
      if (nameConflict) {
        return { ok: false, reason: "duplicate_name", conflict: nameConflict };
      }
      if (profiles[idx].name === trimmed) return { ok: true, profile: profiles[idx] };
      profiles = profiles.map((p, i) => (i === idx ? { ...p, name: trimmed } : p));
      persist();
      notify();
      return { ok: true, profile: profiles[idx] };
    },
    remove(id) {
      const next = profiles.filter((p) => p.id !== id);
      if (next.length === profiles.length) return false;
      profiles = next;
      persist();
      notify();
      return true;
    },
    move(id, delta) {
      const idx = profiles.findIndex((p) => p.id === id);
      if (idx < 0) return false;
      const target = idx + delta;
      if (target < 0 || target >= profiles.length) return false;
      return this.reorder(idx, target);
    },
    reorder(fromIndex, toIndex) {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= profiles.length ||
        toIndex >= profiles.length
      ) {
        return false;
      }
      const next = [...profiles];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      profiles = next;
      persist();
      notify();
      return true;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy() {
      window.removeEventListener(COLOR_PROFILES_EVENT, onExternal);
    },
  };
}

// ── Feature: Custom Filters Controller (Brightness, RGBA, Grayscale, Invert) ─
function buildCssFilterString(s) {
  const parts = [];
  if (s.customBrightnessEnabled && s.customBrightness !== 100) {
    parts.push(`brightness(${(s.customBrightness / 100).toFixed(2)})`);
  }
  if (s.grayscale) parts.push("grayscale(1)");
  if (s.invert) parts.push("invert(1)");
  return parts.join(" ");
}

function buildColorFilterStyle(s) {
  if (!s.colorFilterEnabled || s.colorFilterA <= 0) return null;
  const r = clampInt(s.colorFilterR, 0, 255, DEFAULT_FILTER_COLOR.r);
  const g = clampInt(s.colorFilterG, 0, 255, DEFAULT_FILTER_COLOR.g);
  const b = clampInt(s.colorFilterB, 0, 255, DEFAULT_FILTER_COLOR.b);
  const a = clampInt(s.colorFilterA, 0, 100, DEFAULT_FILTER_COLOR.a) / 100;
  const blend = VALID_BLEND_MODES.has(s.colorFilterBlend) ? s.colorFilterBlend : "normal";
  return {
    bg: `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`,
    blend,
  };
}

function findLowestChromeBarZ(rootEl) {
  if (!rootEl) return null;
  const bars = rootEl.querySelectorAll('[data-slot="reader-bar"], [data-slot="reader-bottom-bar"]');
  let minZ = null;
  for (const bar of bars) {
    if (bar.closest("[data-bmr-root]")) continue;
    const rawZ = window.getComputedStyle(bar).zIndex;
    const parsed = rawZ && rawZ !== "auto" ? parseInt(rawZ, 10) : NaN;
    if (Number.isFinite(parsed) && parsed > 0) {
      minZ = minZ === null ? parsed : Math.min(minZ, parsed);
    }
  }
  return minZ;
}

function createFiltersController(settingsStore) {
  let coversStages = true;
  const layers = new WeakMap(); // rootEl -> layerEl

  function removeLayerFromRoot(rootEl) {
    if (!rootEl) return;
    const existing = layers.get(rootEl);
    if (existing) {
      existing.remove();
      layers.delete(rootEl);
    }
    for (const stale of rootEl.querySelectorAll("[data-bmr-color-layer]")) {
      stale.remove();
    }
  }

  function syncLayerOnRoot(rootEl, colorStyle) {
    if (!rootEl) return;
    if (!colorStyle) {
      removeLayerFromRoot(rootEl);
      return;
    }

    let layer = layers.get(rootEl);
    if (!layer || !layer.isConnected || !rootEl.contains(layer)) {
      for (const stale of rootEl.querySelectorAll("[data-bmr-color-layer]")) {
        stale.remove();
      }
      layer = document.createElement("div");
      layer.setAttribute("data-bmr-root", "");
      layer.setAttribute("data-bmr-color-layer", "");
      layer.setAttribute("aria-hidden", "true");
      layers.set(rootEl, layer);
    }

    const minBarZ = findLowestChromeBarZ(rootEl);
    if (minBarZ !== null && minBarZ > 4) {
      layer.style.zIndex = String(Math.min(minBarZ - 1, 9));
      coversStages = true;
      if (layer.parentElement !== rootEl) {
        rootEl.appendChild(layer);
      }
    } else if (minBarZ !== null && minBarZ >= 1) {
      layer.style.zIndex = String(minBarZ - 1);
      coversStages = false;
      if (layer.parentElement !== rootEl) {
        rootEl.appendChild(layer);
      }
    } else {
      // Bars use auto z-index; place tint below bars and let stages carry their own.
      layer.style.zIndex = "0";
      coversStages = false;
      const firstBar = rootEl.querySelector('[data-slot="reader-bar"], [data-slot="reader-bottom-bar"]');
      if (firstBar && firstBar.parentElement === rootEl) {
        if (layer.nextElementSibling !== firstBar) {
          rootEl.insertBefore(layer, firstBar);
        }
      } else if (layer.parentElement !== rootEl) {
        rootEl.appendChild(layer);
      }
    }
  }

  function apply() {
    const html = document.documentElement;
    if (!html) return;
    const roots = getReaderRoots();
    const s = settingsStore.get();

    if (roots.length === 0) {
      html.removeAttribute("data-bmr-filter-active");
      html.style.removeProperty("--bmr-page-filter");
      html.removeAttribute("data-bmr-color-filter-active");
      html.style.removeProperty("--bmr-color-filter-bg");
      html.style.removeProperty("--bmr-color-filter-blend");
      coversStages = true;
      return;
    }

    const filterStr = buildCssFilterString(s);
    if (filterStr) {
      html.setAttribute("data-bmr-filter-active", "");
      html.style.setProperty("--bmr-page-filter", filterStr);
    } else {
      html.removeAttribute("data-bmr-filter-active");
      html.style.removeProperty("--bmr-page-filter");
    }

    const colorStyle = buildColorFilterStyle(s);
    if (colorStyle) {
      html.setAttribute("data-bmr-color-filter-active", "");
      html.style.setProperty("--bmr-color-filter-bg", colorStyle.bg);
      html.style.setProperty("--bmr-color-filter-blend", colorStyle.blend);
      for (const root of roots) {
        syncLayerOnRoot(root, colorStyle);
      }
    } else {
      html.removeAttribute("data-bmr-color-filter-active");
      html.style.removeProperty("--bmr-color-filter-bg");
      html.style.removeProperty("--bmr-color-filter-blend");
      coversStages = true;
      for (const root of roots) {
        removeLayerFromRoot(root);
      }
    }
  }

  function clear() {
    const html = document.documentElement;
    if (html) {
      html.removeAttribute("data-bmr-filter-active");
      html.style.removeProperty("--bmr-page-filter");
      html.removeAttribute("data-bmr-color-filter-active");
      html.style.removeProperty("--bmr-color-filter-bg");
      html.style.removeProperty("--bmr-color-filter-blend");
    }
    coversStages = true;
    for (const stale of document.querySelectorAll("[data-bmr-color-layer]")) {
      stale.remove();
    }
  }

  return {
    apply,
    clear,
    syncRoot(rootEl) {
      const colorStyle = buildColorFilterStyle(settingsStore.get());
      syncLayerOnRoot(rootEl, colorStyle);
    },
    removeRoot(rootEl) {
      removeLayerFromRoot(rootEl);
    },
    layerCoversStages: () => coversStages,
  };
}

// ── Zoom Start Position (Mihon ZoomStartType parity) ────────────────────────
function createZoomStartController(settingsStore) {
  let lastSig = "";

  function findHorizontalScroller() {
    const pagedView = document.querySelector(PAGED_VIEW_SELECTOR);
    if (!pagedView) return null;
    let node = pagedView;
    for (let i = 0; i < 4 && node && node !== document.body; i += 1) {
      if (node.scrollWidth > node.clientWidth + 2 || node.scrollHeight > node.clientHeight + 2) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function apply(force = false) {
    const pagedView = document.querySelector(PAGED_VIEW_SELECTOR);
    if (!pagedView) return;
    const img = Array.from(pagedView.querySelectorAll("img")).find(
      (el) => !el.closest("[data-bmr-root]")
    );
    const mode = settingsStore?.get?.().zoomStart || "auto";
    const imgSrc = img ? img.currentSrc || img.getAttribute("src") || "" : "";
    const sig = imgSrc ? `${imgSrc}|${mode}` : "";
    if (!force && (!sig || sig === lastSig)) return;
    lastSig = sig;

    const scroller = findHorizontalScroller();
    if (!scroller) return;

    const maxX = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    if (maxX > 2) {
      if (mode === "left") {
        scroller.scrollLeft = 0;
      } else if (mode === "right") {
        scroller.scrollLeft = maxX;
      } else if (mode === "center") {
        scroller.scrollLeft = Math.round(maxX / 2);
      } else {
        // Automatic: top-right for RTL, top-left for LTR.
        const rtl = getBridgeDirection() ?? detectRtlFromDom() ?? false;
        scroller.scrollLeft = rtl ? maxX : 0;
      }
    }
    if (scroller.scrollHeight > scroller.clientHeight + 2) {
      scroller.scrollTop = 0;
    }
  }

  return {
    apply,
    reset() {
      lastSig = "";
    },
  };
}

function dispatchReaderTurnKey(key) {
  const keyCode = key === "ArrowLeft" ? 37 : key === "ArrowRight" ? 39 : 0;
  const target =
    document.querySelector(PAGED_VIEW_SELECTOR) ||
    document.querySelector(READER_SHELL_SELECTOR) ||
    document.body ||
    document;
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      key,
      code: key,
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true,
      composed: true,
    })
  );
}

// ── Geometry helpers (zero-thrash untransformed & visible crop bounds) ──────

function parseCssScale(str) {
  if (!str || str === "none") return [1, 1];
  const parts = str.trim().split(/\s+/);
  const sx = parseFloat(parts[0]);
  const sy = parts.length > 1 ? parseFloat(parts[1]) : sx;
  return [
    Number.isFinite(sx) && sx !== 0 ? sx : 1,
    Number.isFinite(sy) && sy !== 0 ? sy : 1,
  ];
}

function parseCssTranslate(str, w, h) {
  if (!str || str === "none") return [0, 0];
  const parts = str.trim().split(/\s+/);
  const resolve = (tok, size) => {
    if (!tok) return 0;
    const v = parseFloat(tok);
    if (!Number.isFinite(v)) return 0;
    return tok.endsWith("%") ? (v / 100) * size : v;
  };
  return [resolve(parts[0], w), resolve(parts[1], h)];
}

function buildCombinedMatrix(transformStr, scaleStr, translateStr, w, h) {
  if (typeof DOMMatrix !== "function") return null;
  const hasT = Boolean(transformStr && transformStr !== "none");
  const hasS = Boolean(scaleStr && scaleStr !== "none");
  const hasTr = Boolean(translateStr && translateStr !== "none");
  if (!hasT && !hasS && !hasTr) return null;
  const m = new DOMMatrix();
  if (hasTr) {
    const [tx, ty] = parseCssTranslate(translateStr, w, h);
    m.translateSelf(tx, ty);
  }
  if (hasS) {
    const [sx, sy] = parseCssScale(scaleStr);
    m.scaleSelf(sx, sy);
  }
  if (hasT) {
    m.multiplySelf(new DOMMatrix(transformStr));
  }
  return m;
}

function recoverUntransformedRect(img, rect, transformStr, scaleStr, translateStr) {
  const cs =
    transformStr !== undefined && scaleStr !== undefined && translateStr !== undefined
      ? null
      : window.getComputedStyle(img);
  const tStr = transformStr !== undefined ? transformStr : cs.transform;
  const sStr = scaleStr !== undefined ? scaleStr : cs.scale;
  const trStr = translateStr !== undefined ? translateStr : cs.translate;
  const identity = {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    scaleX: 1,
    scaleY: 1,
    zoomFactor: 1,
    tx: 0,
    ty: 0,
  };
  if (
    (!img.hasAttribute("data-bmr-cropped") && (!tStr || tStr === "none")) ||
    typeof DOMMatrix !== "function"
  ) {
    return identity;
  }
  try {
    const cw = img.clientWidth || rect.width;
    const ch = img.clientHeight || rect.height;
    const m = buildCombinedMatrix(tStr, sStr, trStr, cw, ch);
    if (!m) return identity;
    const sx = Math.hypot(m.a, m.b) || 1;
    const sy = Math.hypot(m.c, m.d) || 1;
    const zoomFactor = cw > 0 ? rect.width / (cw * sx) : 1;
    const tx = m.e * zoomFactor;
    const ty = m.f * zoomFactor;
    const width = rect.width / sx;
    const height = rect.height / sy;
    const left = rect.left + rect.width / 2 - tx - width / 2;
    const top = rect.top + rect.height / 2 - ty - height / 2;
    return { left, top, width, height, scaleX: sx, scaleY: sy, zoomFactor, tx, ty };
  } catch {
    return identity;
  }
}

function parseInsetValue(token, size) {
  if (!token) return 0;
  const s = token.trim();
  if (s.endsWith("%")) {
    const n = parseFloat(s);
    return Number.isFinite(n) ? (n / 100) * size : 0;
  }
  if (s.endsWith("px")) {
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function computeVisibleClipRect(
  layoutRect,
  clipPathStr,
  transformStr,
  zoomFactor = 1,
  scaleStr = "none",
  translateStr = "none"
) {
  let tPx = 0;
  let rPx = 0;
  let bPx = 0;
  let lPx = 0;

  if (clipPathStr && clipPathStr !== "none") {
    const match = clipPathStr.match(/inset\(([^)]+)\)/i);
    if (match) {
      const parts = match[1].trim().split(/\s+/).filter((p) => p && p.toLowerCase() !== "round");
      const tTok = parts[0] || "0";
      const rTok = parts[1] ?? tTok;
      const bTok = parts[2] ?? tTok;
      const lTok = parts[3] ?? rTok;
      tPx = parseInsetValue(tTok, layoutRect.height);
      bPx = parseInsetValue(bTok, layoutRect.height);
      lPx = parseInsetValue(lTok, layoutRect.width);
      rPx = parseInsetValue(rTok, layoutRect.width);
    }
  }

  const cx = layoutRect.left + layoutRect.width / 2;
  const cy = layoutRect.top + layoutRect.height / 2;
  const x0 = layoutRect.left + lPx - cx;
  const x1 = layoutRect.left + layoutRect.width - rPx - cx;
  const y0 = layoutRect.top + tPx - cy;
  const y1 = layoutRect.top + layoutRect.height - bPx - cy;

  try {
    const m = buildCombinedMatrix(
      transformStr,
      scaleStr,
      translateStr,
      layoutRect.width / (zoomFactor || 1),
      layoutRect.height / (zoomFactor || 1)
    );
    if (m) {
      const tx = m.e * zoomFactor;
      const ty = m.f * zoomFactor;
      const vLeft = cx + tx + Math.min(x0 * m.a, x1 * m.a);
      const vRight = cx + tx + Math.max(x0 * m.a, x1 * m.a);
      const vTop = cy + ty + Math.min(y0 * m.d, y1 * m.d);
      const vBottom = cy + ty + Math.max(y0 * m.d, y1 * m.d);
      return {
        left: vLeft,
        top: vTop,
        width: Math.max(1, vRight - vLeft),
        height: Math.max(1, vBottom - vTop),
      };
    }
  } catch {
    // Fallback below.
  }

  const left = cx + Math.min(x0, x1);
  const top = cy + Math.min(y0, y1);
  return {
    left,
    top,
    width: Math.max(1, Math.abs(x1 - x0)),
    height: Math.max(1, Math.abs(y1 - y0)),
  };
}

// ── Spread pair & object-box helpers ────────────────────────────────────────
function findSpreadPairSiblings(pagedView, imgA, imgB) {
  let anc = imgA?.parentElement;
  while (anc && anc !== pagedView?.parentElement && anc !== document.body) {
    if (anc.contains(imgB)) {
      let childA = imgA;
      while (childA && childA.parentElement !== anc) childA = childA.parentElement;
      let childB = imgB;
      while (childB && childB.parentElement !== anc) childB = childB.parentElement;
      if (childA && childB && childA !== childB) {
        return { parent: anc, childA, childB };
      }
      return null;
    }
    anc = anc.parentElement;
  }
  return null;
}

function parseObjectPositionAxis(token, freeSpace) {
  if (!token) return freeSpace * 0.5;
  const t = token.trim().toLowerCase();
  if (t === "left" || t === "top") return 0;
  if (t === "right" || t === "bottom") return freeSpace;
  if (t === "center") return freeSpace * 0.5;
  if (t.endsWith("%")) {
    const p = parseFloat(t);
    return Number.isFinite(p) ? freeSpace * (p / 100) : freeSpace * 0.5;
  }
  if (t.endsWith("px")) {
    const p = parseFloat(t);
    return Number.isFinite(p) ? p : freeSpace * 0.5;
  }
  return freeSpace * 0.5;
}

function computeObjectContentBox(img, bw, bh, cs) {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw <= 0 || nh <= 0 || bw <= 0 || bh <= 0) {
    return { ix: 0, iy: 0, iw: bw, ih: bh };
  }
  const fit = cs?.objectFit || "contain";
  let iw = bw;
  let ih = bh;
  if (fit === "contain" || fit === "scale-down") {
    const imgRatio = nw / nh;
    const boxRatio = bw / bh;
    if (imgRatio > boxRatio) {
      iw = bw;
      ih = bw / imgRatio;
    } else {
      ih = bh;
      iw = bh * imgRatio;
    }
    if (fit === "scale-down" && (iw > nw || ih > nh)) {
      iw = nw;
      ih = nh;
    }
  } else if (fit === "cover") {
    const imgRatio = nw / nh;
    const boxRatio = bw / bh;
    if (imgRatio > boxRatio) {
      ih = bh;
      iw = bh * imgRatio;
    } else {
      iw = bw;
      ih = bw / imgRatio;
    }
  } else if (fit === "none") {
    iw = nw;
    ih = nh;
  }

  const posRaw = (cs?.objectPosition || "50% 50%").trim().split(/\s+/);
  let xTok = posRaw[0] || "50%";
  let yTok = posRaw[1] || "50%";
  // Normalize single-keyword vertical tokens (e.g. "top" -> "center top").
  if (posRaw.length === 1 && (xTok === "top" || xTok === "bottom")) {
    yTok = xTok;
    xTok = "50%";
  }
  // Normalize swapped keyword order (e.g. "top left").
  if (
    (xTok === "top" || xTok === "bottom") &&
    (yTok === "left" || yTok === "right" || yTok === "center")
  ) {
    const tmp = xTok;
    xTok = yTok;
    yTok = tmp;
  }

  const ix = parseObjectPositionAxis(xTok, bw - iw);
  const iy = parseObjectPositionAxis(yTok, bh - ih);
  return { ix, iy, iw, ih };
}

function getVisiblePagedImages(view) {
  return Array.from(view.querySelectorAll("img")).filter((el) => {
    if (el.closest("[data-bmr-root]")) return false;
    const cs = window.getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden";
  });
}

// Detects chapter-end / error / dialog UI inside paged-view so plugin stages never cover it.
function hasPagedViewEndOverlay(view) {
  if (!view) return false;
  const dialogSel =
    '[role="dialog"], [role="alertdialog"], [data-slot*="dialog"], [data-slot*="end-card"], [data-slot*="chapter-end"]';
  for (const el of view.querySelectorAll(dialogSel)) {
    if (el.closest("[data-bmr-root]")) continue;
    if (el.hasAttribute("hidden") || el.getAttribute("data-state") === "closed") continue;
    if (el.getAttribute("aria-hidden") === "true") continue;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) <= 0.05) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 4 && r.height > 4) return true;
  }
  for (const el of view.querySelectorAll('button, a[href], [role="button"]')) {
    if (el.closest("[data-bmr-root]")) continue;
    const text = (el.textContent || "").trim();
    if (text.length === 0) continue;
    if (el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true") continue;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) <= 0.05) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 4 && r.height > 4) return true;
  }
  return false;
}

// ── Unified Camera & Even-Stop (u, v) Reading-Order Helpers ─────────────────
const CAM_EDGE_EPS_PX = 2;
const CAM_MIN_HOP_PX = 48;

function computeAxisBounds(vpSize, renSize) {
  if (renSize <= vpSize + 0.5) {
    const center = Math.round((vpSize - renSize) / 2);
    return { min: center, max: center, overflow: 0 };
  }
  return { min: vpSize - renSize, max: 0, overflow: renSize - vpSize };
}

function buildReadingStops(overflow, vpSize, stepRatio = 0.85) {
  if (overflow <= CAM_EDGE_EPS_PX) return [0];
  const segments = Math.max(1, Math.ceil(overflow / (Math.max(1, vpSize) * stepRatio)));
  const out = new Array(segments + 1);
  for (let i = 0; i <= segments; i += 1) out[i] = i / segments;
  return out;
}

function nextReadingStop(cur, stops, overflow, isForward) {
  if (overflow <= CAM_EDGE_EPS_PX) return null;
  const eps = CAM_EDGE_EPS_PX / overflow;
  const minDelta = Math.min(isForward ? 1 - cur : cur, CAM_MIN_HOP_PX / overflow);
  if (isForward) {
    if (1 - cur <= eps) return null;
    for (let i = 0; i < stops.length; i += 1) {
      if (stops[i] >= cur + minDelta - 1e-6) return stops[i];
    }
    return 1;
  }
  if (cur <= eps) return null;
  for (let i = stops.length - 1; i >= 0; i -= 1) {
    if (stops[i] <= cur - minDelta + 1e-6) return stops[i];
  }
  return 0;
}

function stepReadingOrder(backend, isForward, rtl) {
  const { u, v, overflowX, overflowY, vpW, vpH } = backend.getReadingState(rtl);
  const xStops = buildReadingStops(overflowX, vpW);
  const yStops = buildReadingStops(overflowY, vpH);

  // Column-first (N-pattern): top -> bottom of current column, then next column reset to top
  // (or bottom when stepping backward). RTL default: top-right -> bottom-right -> top-left -> bottom-left.
  const nextV = nextReadingStop(v, yStops, overflowY, isForward);
  if (nextV !== null) {
    backend.setReadingState(u, nextV, rtl);
    return true;
  }
  const nextU = nextReadingStop(u, xStops, overflowX, isForward);
  if (nextU !== null) {
    backend.setReadingState(nextU, isForward ? 0 : 1, rtl);
    return true;
  }
  return false;
}

function uvToCamera(u, v, xBounds, yBounds, rtl) {
  const tx = rtl
    ? xBounds.min + u * (xBounds.max - xBounds.min)
    : xBounds.max - u * (xBounds.max - xBounds.min);
  const ty = yBounds.max - v * (yBounds.max - yBounds.min);
  return {
    tx: clamp(tx, xBounds.min, xBounds.max),
    ty: clamp(ty, yBounds.min, yBounds.max),
  };
}

function cameraToUv(tx, ty, xBounds, yBounds, rtl) {
  const spanX = xBounds.max - xBounds.min;
  const spanY = yBounds.max - yBounds.min;
  const u =
    spanX <= 0.5 ? 0 : clamp(rtl ? (tx - xBounds.min) / spanX : (xBounds.max - tx) / spanX, 0, 1);
  const v = spanY <= 0.5 ? 0 : clamp((yBounds.max - ty) / spanY, 0, 1);
  return { u, v };
}

// ── Crop Borders ────────────────────────────────────────────────────────────
function createCropBordersController(settingsStore, filters = null, fitTracker = null) {
  const MAX_CACHE_ENTRIES = 500;
  // Matches Mihon's image-decoder (borders.h / borders.cpp):
  // A line is treated as having content if > 0.25% of it is filled (sampled at stride 2).
  const FILLED_RATIO_LIMIT = 0.0025;
  const BORDER_THRESHOLD = 0.75;
  const THRESHOLD_FOR_BLACK = Math.floor(255.0 * BORDER_THRESHOLD); // 191
  const THRESHOLD_FOR_WHITE = Math.floor(255.0 - 255.0 * BORDER_THRESHOLD); // 63
  const ZERO_INFO = { status: "none", topFrac: 0, rightFrac: 0, bottomFrac: 0, leftFrac: 0 };

  const cache = new Map(); // src -> { status, topFrac, rightFrac, bottomFrac, leftFrac }
  const pendingTimers = new WeakMap(); // img -> timeoutId
  const watchedLoadImgs = new WeakSet();
  const decodingImgs = new WeakMap(); // img -> src
  const decodedOk = new WeakMap(); // img -> src
  const erroredImgs = new WeakMap(); // img -> src
  const spreadStages = new Map(); // viewEl -> { stage, leftSlot, leftImg, rightSlot, rightImg, tintEl, sig, probeSig, sx, sy, originLeft, originTop, lastLeftCss, lastTopCss, snapshotItems }
  const spreadStyleObservers = new Map(); // viewEl -> MutationObserver
  const emptyImgsTimers = new Map(); // viewEl -> timeoutId
  const seamMarked = new Map(); // el -> { side, txCss }
  let lastSessionKey = "";
  let scratchCanvas = null;
  let scratchCtx = null;
  let scratchGray = null;
  let corsBlockedCount = 0;
  let croppedCount = 0;
  let resizeObserver = null;
  let resizeRaf = 0;
  let preloaderCheck = null;
  let settledListener = null;
  let zoomFactorGetter = null;
  let camAnimRaf = 0;
  let camDrag = null; // { pointerId, target, pv, entry, startX, startY, startTx, startTy, moved, captured }
  let camSuppressClickUntil = 0;
  let camBypassEvents = false;
  let lastCamTurnDir = "forward";
  let lastCamPageIdx = null;
  let disposed = false;

  function cancelCamAnim() {
    if (camAnimRaf) {
      window.cancelAnimationFrame(camAnimRaf);
      camAnimRaf = 0;
    }
  }

  function applyCameraTransform(entry) {
    if (!entry || !entry.camera) return;
    const dpr = window.devicePixelRatio || 1;
    const effDprX = Math.max(0.25, dpr * (entry.sx || 1));
    const effDprY = Math.max(0.25, dpr * (entry.sy || 1));
    const tx = Math.round(entry.tx * effDprX) / effDprX;
    const ty = Math.round(entry.ty * effDprY) / effDprY;
    entry.tx = tx;
    entry.ty = ty;
    entry.camera.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    // Keep snapshot items in sync with camera translation.
    if (Array.isArray(entry.snapshotItems)) {
      const stageLeft = entry.stageLeft || 0;
      const stageTop = entry.stageTop || 0;
      const sx = entry.sx || 1;
      const sy = entry.sy || 1;
      for (const it of entry.snapshotItems) {
        if (it._baseLeft !== undefined) {
          it.left = stageLeft + (tx + (it._baseLeft || 0)) * sx;
          it.top = stageTop + (ty + (it._baseTop || 0)) * sy;
          it.visibleRect.left = stageLeft + (tx + (it._baseVisLeft || 0)) * sx;
          it.visibleRect.top = stageTop + (ty + (it._baseVisTop || 0)) * sy;
        }
      }
    }
  }

  function getInitialCameraUv(rtl, isBackward) {
    if (isBackward) return { u: 1, v: 1 };
    const mode = settingsStore?.get?.().zoomStart || "auto";
    if (mode === "left") return { u: rtl ? 1 : 0, v: 0 };
    if (mode === "right") return { u: rtl ? 0 : 1, v: 0 };
    if (mode === "center") return { u: 0.5, v: 0 };
    return { u: 0, v: 0 };
  }

  function getActiveCameraEntry() {
    for (const [view, entry] of spreadStages.entries()) {
      if (
        view.isConnected &&
        entry.stage.isConnected &&
        view.hasAttribute("data-bmr-spread-crop-active") &&
        entry.xBounds &&
        entry.yBounds
      ) {
        return { view, entry };
      }
    }
    return null;
  }

  function animateCameraTo(entry, targetTx, targetTy) {
    cancelCamAnim();
    const startTx = entry.tx;
    const startTy = entry.ty;
    const dx = targetTx - startTx;
    const dy = targetTy - startTy;
    if (Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5) return false;
    const startAt = performance.now();
    const DURATION_MS = 250; // Matches Mihon ReaderPageImageView.pan (250ms EASE_OUT_QUAD).
    const tick = (now) => {
      if (disposed || !entry.camera || !entry.camera.isConnected) {
        camAnimRaf = 0;
        return;
      }
      const t = clamp((now - startAt) / DURATION_MS, 0, 1);
      const eased = 1 - (1 - t) * (1 - t);
      entry.tx = clamp(startTx + dx * eased, entry.xBounds.min, entry.xBounds.max);
      entry.ty = clamp(startTy + dy * eased, entry.yBounds.min, entry.yBounds.max);
      applyCameraTransform(entry);
      if (t < 1) {
        camAnimRaf = window.requestAnimationFrame(tick);
      } else {
        camAnimRaf = 0;
      }
    };
    camAnimRaf = window.requestAnimationFrame(tick);
    return true;
  }

  function resolvePanRtl(rtl) {
    return settingsStore?.get?.().navigatePanInvert ? !rtl : rtl;
  }

  function tryStepCamera(isForward, rtl) {
    const active = getActiveCameraEntry();
    if (!active) return false;
    const { entry } = active;
    if (entry.xBounds.overflow <= CAM_EDGE_EPS_PX && entry.yBounds.overflow <= CAM_EDGE_EPS_PX) {
      lastCamTurnDir = isForward ? "forward" : "backward";
      return false;
    }
    const panRtl = resolvePanRtl(rtl);
    const backend = {
      getReadingState: (dirRtl) => {
        const uv = cameraToUv(entry.tx, entry.ty, entry.xBounds, entry.yBounds, dirRtl);
        return {
          u: uv.u,
          v: uv.v,
          overflowX: entry.xBounds.overflow,
          overflowY: entry.yBounds.overflow,
          vpW: entry.vpW,
          vpH: entry.vpH,
        };
      },
      setReadingState: (nextU, nextV, dirRtl) => {
        entry.camU = nextU;
        entry.camV = nextV;
        const pos = uvToCamera(nextU, nextV, entry.xBounds, entry.yBounds, dirRtl);
        animateCameraTo(entry, pos.tx, pos.ty);
      },
    };
    const consumed = stepReadingOrder(backend, isForward, panRtl);
    if (!consumed) {
      lastCamTurnDir = isForward ? "forward" : "backward";
    }
    return consumed;
  }

  function endCamDrag() {
    if (!camDrag) return false;
    const prev = camDrag;
    camDrag = null;
    if (prev.pv) prev.pv.removeAttribute("data-bmr-camera-panning");
    if (prev.captured && typeof prev.pv.releasePointerCapture === "function") {
      try {
        prev.pv.releasePointerCapture(prev.pointerId);
      } catch {
        // Ignore capture release errors.
      }
    }
    return prev.moved;
  }

  const onCamPointerDown = (event) => {
    if (camBypassEvents) return;
    if (camDrag) endCamDrag();
    if (event.button !== 0 || event.isPrimary === false) return;
    if (hasOpenReaderDialogOrPopover()) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest(CHROME_TARGET_SELECTOR)) return;
    const pv = target.closest(PAGED_VIEW_SELECTOR);
    if (!pv || !pv.hasAttribute("data-bmr-spread-crop-active")) return;
    const entry = spreadStages.get(pv);
    if (!entry || !entry.xBounds || !entry.yBounds) return;
    if (entry.xBounds.overflow <= 0.5 && entry.yBounds.overflow <= 0.5) return;
    // Leave pointerdown untouched so normal clicks (< 4px move) reach Caye natively.
    camDrag = {
      pointerId: event.pointerId,
      target,
      pv,
      entry,
      startX: event.clientX,
      startY: event.clientY,
      startTx: entry.tx,
      startTy: entry.ty,
      moved: false,
      captured: false,
    };
  };

  const onCamMouseDown = (event) => {
    if (camBypassEvents || !camDrag || !camDrag.moved) return;
    event.stopPropagation();
    event.stopImmediatePropagation();
  };

  const onCamPointerMove = (event) => {
    if (camBypassEvents || !camDrag || event.pointerId !== camDrag.pointerId) return;
    if (event.pointerType === "mouse" && (event.buttons & 1) === 0) {
      if (endCamDrag()) camSuppressClickUntil = Date.now() + 250;
      return;
    }
    const dx = event.clientX - camDrag.startX;
    const dy = event.clientY - camDrag.startY;
    if (!camDrag.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      camDrag.moved = true;
      cancelCamAnim();
      camDrag.pv.setAttribute("data-bmr-camera-panning", "");
      if (typeof PointerEvent === "function" && camDrag.target) {
        camBypassEvents = true;
        try {
          camDrag.target.dispatchEvent(
            new PointerEvent("pointercancel", {
              bubbles: true,
              cancelable: false,
              composed: true,
              pointerId: event.pointerId,
              isPrimary: true,
            })
          );
        } finally {
          camBypassEvents = false;
        }
      }
      if (typeof camDrag.pv.setPointerCapture === "function") {
        try {
          camDrag.pv.setPointerCapture(event.pointerId);
          camDrag.captured = true;
        } catch {
          // Ignore capture errors.
        }
      }
    }
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const { entry } = camDrag;
    const sx = entry.sx || 1;
    const sy = entry.sy || 1;
    entry.tx = clamp(camDrag.startTx + dx / sx, entry.xBounds.min, entry.xBounds.max);
    entry.ty = clamp(camDrag.startTy + dy / sy, entry.yBounds.min, entry.yBounds.max);
    const rtl = resolvePanRtl(getBridgeDirection() ?? detectRtlFromDom() ?? false);
    const uv = cameraToUv(entry.tx, entry.ty, entry.xBounds, entry.yBounds, rtl);
    entry.camU = uv.u;
    entry.camV = uv.v;
    applyCameraTransform(entry);
  };

  const onCamPointerEnd = (event) => {
    if (camBypassEvents || !camDrag || event.pointerId !== camDrag.pointerId) return;
    const wasDrag = endCamDrag();
    if (wasDrag) {
      event.stopPropagation();
      event.stopImmediatePropagation();
      camSuppressClickUntil = Date.now() + 250;
      event.preventDefault();
    }
  };

  const onCamClickCapture = (event) => {
    if (camBypassEvents) return;
    if (Date.now() < camSuppressClickUntil) {
      camSuppressClickUntil = 0;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    }
  };

  window.addEventListener("pointerdown", onCamPointerDown, true);
  window.addEventListener("mousedown", onCamMouseDown, true);
  window.addEventListener("pointermove", onCamPointerMove, true);
  window.addEventListener("pointerup", onCamPointerEnd, true);
  window.addEventListener("pointercancel", onCamPointerEnd, true);
  window.addEventListener("lostpointercapture", onCamPointerEnd, true);
  window.addEventListener("click", onCamClickCapture, true);
  const lastObservedSizes = new WeakMap();
  const observedViews = new WeakSet();
  const listeners = new Set();

  function notifySettled() {
    if (disposed || typeof settledListener !== "function") return;
    try {
      settledListener();
    } catch {
      // Ignore listener errors.
    }
  }

  function resolveImgSrc(img) {
    if (!img) return { src: "", attrSrc: "", curSrc: "", swapping: false };
    const rawAttr = (img.getAttribute("src") || "").trim();
    let attrSrc = rawAttr;
    if (rawAttr && !rawAttr.startsWith("data:") && !rawAttr.startsWith("blob:")) {
      try {
        attrSrc = new URL(rawAttr, window.location.href).href;
      } catch {
        attrSrc = rawAttr;
      }
    }
    const curSrc = img.currentSrc || "";
    const hasSrcset = img.hasAttribute("srcset");
    // Recycled <img> elements keep the previous page's currentSrc until the new src loads.
    const swapping = Boolean(attrSrc && curSrc && !hasSrcset && attrSrc !== curSrc);
    const src = swapping ? attrSrc : curSrc || attrSrc;
    return { src, attrSrc, curSrc, swapping };
  }

  function syncSessionCache() {
    const ctx = getReaderBridge()?.context;
    const key = `${ctx?.sessionId || ""}|${ctx?.itemId || ""}|${ctx?.childId || ""}`;
    // Ignore transient empty context updates (e.g. before bridge mounts or during remount).
    if (key === "||") return;
    if (key !== lastSessionKey) {
      if (lastSessionKey) {
        cache.clear();
      }
      lastSessionKey = key;
    }
  }

  function ensureReadyForAnalysis(img, src) {
    if (!img || !src) return false;
    if (cache.has(src)) return true;
    if (decodedOk.get(img) === src) return true;
    if (typeof preloaderCheck === "function" && preloaderCheck(src)) {
      decodedOk.set(img, src);
      return true;
    }
    if (typeof img.decode !== "function") return true;
    if (decodingImgs.get(img) === src) return false;

    decodingImgs.set(img, src);
    let finished = false;
    let timeoutId = 0;
    const finish = (ok) => {
      if (finished) return;
      finished = true;
      if (timeoutId) {
        window.clearTimeout(timeoutId);
        timeoutId = 0;
      }
      if (decodingImgs.get(img) === src) decodingImgs.delete(img);
      if (disposed || !img.isConnected) return;
      const info = resolveImgSrc(img);
      if (info.swapping || info.src !== src) return;
      if (img.complete && img.naturalWidth > 0) {
        decodedOk.set(img, src);
        analyzeImage(img, src);
        apply();
        notifySettled();
        return;
      }
      if (!ok && img.complete && img.naturalWidth <= 0) {
        erroredImgs.set(img, src);
      }
      clearPending(img);
      clearImg(img);
      notifySettled();
    };
    timeoutId = window.setTimeout(() => {
      timeoutId = 0;
      finish(true);
    }, 1200);
    img.decode().then(
      () => finish(true),
      () => finish(false)
    );
    return false;
  }

  const detectFitMode = (viewEl, img, viewRect, isContinuous) =>
    fitTracker
      ? fitTracker.detect(viewEl, img, viewRect, isContinuous, Boolean(img?.closest("[data-bmr-zoom-target]")))
      : isContinuous
        ? "width"
        : "page";

  function scheduleApply() {
    if (resizeRaf) return;
    resizeRaf = window.requestAnimationFrame(() => {
      resizeRaf = 0;
      apply();
    });
  }

  function detachSpreadStyleObserver(viewEl) {
    const obs = spreadStyleObservers.get(viewEl);
    if (obs) {
      obs.disconnect();
      spreadStyleObservers.delete(viewEl);
    }
  }

  function ensureSpreadStyleObserver(viewEl) {
    if (typeof MutationObserver !== "function" || !viewEl || spreadStyleObservers.has(viewEl)) return;
    const obs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const target = m.target instanceof Element ? m.target : m.target?.parentElement;
        if (target && target.closest("[data-bmr-root]")) continue;
        scheduleApply();
        return;
      }
    });
    obs.observe(viewEl, { subtree: true, attributes: true, attributeFilter: ["style", "class"] });
    spreadStyleObservers.set(viewEl, obs);
  }

  function notify() {
    for (const fn of listeners) {
      try {
        fn();
      } catch {
        // Ignore subscriber errors.
      }
    }
  }

  function cacheGet(src) {
    if (!cache.has(src)) return undefined;
    const val = cache.get(src);
    // Refresh LRU order.
    cache.delete(src);
    cache.set(src, val);
    return val;
  }

  function cacheSet(src, val) {
    if (cache.has(src)) cache.delete(src);
    cache.set(src, val);
    while (cache.size > MAX_CACHE_ENTRIES) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
  }

  function getScratchContext(cw, ch) {
    if (!scratchCanvas) {
      scratchCanvas = document.createElement("canvas");
      scratchCtx = scratchCanvas.getContext("2d", { willReadFrequently: true });
    }
    if (!scratchCtx) return null;
    if (scratchCanvas.width !== cw) scratchCanvas.width = cw;
    if (scratchCanvas.height !== ch) scratchCanvas.height = ch;
    return scratchCtx;
  }

  function clearViewCropClip(viewEl) {
    if (!viewEl) return;
    if (viewEl.hasAttribute("data-bmr-crop-clip-x")) viewEl.removeAttribute("data-bmr-crop-clip-x");
    if (viewEl.hasAttribute("data-bmr-crop-clip-y")) viewEl.removeAttribute("data-bmr-crop-clip-y");
  }

  function clearPending(img) {
    const t = pendingTimers.get(img);
    if (t) {
      window.clearTimeout(t);
      pendingTimers.delete(img);
    }
    if (img.hasAttribute("data-bmr-crop-pending")) {
      img.removeAttribute("data-bmr-crop-pending");
    }
  }

  function markPending(img, maxWaitMs = 420) {
    // Clear stale crop transform from recycled <img> elements while hidden.
    if (img.hasAttribute("data-bmr-cropped")) {
      clearImg(img);
    }
    if (img.hasAttribute("data-bmr-crop-pending")) return;
    img.setAttribute("data-bmr-crop-pending", "");
    const existing = pendingTimers.get(img);
    if (existing) window.clearTimeout(existing);
    const tid = window.setTimeout(() => {
      pendingTimers.delete(img);
      img.removeAttribute("data-bmr-crop-pending");
    }, maxWaitMs);
    pendingTimers.set(img, tid);
  }

  function clearImg(img) {
    if (img.hasAttribute("data-bmr-cropped")) img.removeAttribute("data-bmr-cropped");
    if (img.hasAttribute("data-bmr-crop-sig")) img.removeAttribute("data-bmr-crop-sig");
    img.style.removeProperty("--bmr-crop-clip");
    img.style.removeProperty("--bmr-crop-translate");
    img.style.removeProperty("--bmr-crop-scale");
    img.style.removeProperty("--bmr-crop-margin");
  }

  function clearSeamMarks(scopeEl = null) {
    if (seamMarked.size === 0) return;
    for (const el of Array.from(seamMarked.keys())) {
      if (scopeEl && !scopeEl.contains(el) && el.isConnected) continue;
      el.removeAttribute("data-bmr-seam-side");
      el.removeAttribute("data-bmr-seam-strip-border");
      el.style.removeProperty("--bmr-seam-tx");
      seamMarked.delete(el);
    }
  }

  function hideSpreadStage(viewEl) {
    const entry = spreadStages.get(viewEl);
    if (entry && entry.stage) {
      entry.stage.style.visibility = "hidden";
      entry.snapshotItems = null;
    }
    if (viewEl && viewEl.hasAttribute("data-bmr-spread-crop-active")) {
      viewEl.removeAttribute("data-bmr-spread-crop-active");
    }
  }

  function clearSpreadStage(viewEl) {
    const emptyTimer = emptyImgsTimers.get(viewEl);
    if (emptyTimer) {
      window.clearTimeout(emptyTimer);
      emptyImgsTimers.delete(viewEl);
    }
    detachSpreadStyleObserver(viewEl);
    const entry = spreadStages.get(viewEl);
    if (entry) {
      if (entry.stage && entry.stage.parentElement) {
        entry.stage.remove();
      }
      spreadStages.delete(viewEl);
    }
    if (viewEl) {
      if (viewEl.hasAttribute("data-bmr-spread-crop-active")) {
        viewEl.removeAttribute("data-bmr-spread-crop-active");
      }
      for (const stale of viewEl.querySelectorAll("[data-bmr-crop-stage]")) {
        stale.remove();
      }
    }
  }

  function ensureObserved(viewEl) {
    if (typeof ResizeObserver !== "function" || !viewEl || observedViews.has(viewEl)) return;
    if (!resizeObserver) {
      resizeObserver = new ResizeObserver((entries) => {
        let changed = false;
        for (const e of entries) {
          const w = Math.round(e.contentRect?.width || 0);
          const h = Math.round(e.contentRect?.height || 0);
          const key = `${w}x${h}`;
          if (lastObservedSizes.get(e.target) !== key) {
            lastObservedSizes.set(e.target, key);
            changed = true;
          }
        }
        if (!changed || resizeRaf) return;
        resizeRaf = window.requestAnimationFrame(() => {
          resizeRaf = 0;
          apply();
        });
      });
    }
    resizeObserver.observe(viewEl);
    observedViews.add(viewEl);
  }

  function watchImgLoad(img) {
    if (watchedLoadImgs.has(img)) return;
    watchedLoadImgs.add(img);
    const onDone = () => {
      erroredImgs.delete(img);
      apply();
    };
    img.addEventListener("load", onDone);
    img.addEventListener("error", () => {
      const si = resolveImgSrc(img);
      erroredImgs.set(img, si.src || "__err__");
      clearPending(img);
      clearImg(img);
      notifySettled();
    });
  }

  function findBorderTop(gray, width, height) {
    const filledLimit = Math.round((width * FILLED_RATIO_LIMIT) / 2);
    let whitePixels = 0;
    let blackPixels = 0;
    for (let x = 0; x < width; x += 2) {
      const px = gray[x];
      if (px < THRESHOLD_FOR_BLACK) blackPixels += 1;
      else if (px > THRESHOLD_FOR_WHITE) whitePixels += 1;
    }
    if (whitePixels > filledLimit && blackPixels > filledLimit) return 0;
    const detectWhite = blackPixels > filledLimit;

    for (let y = 1; y < height; y += 1) {
      const rowOffset = y * width;
      let filledCount = 0;
      if (detectWhite) {
        for (let x = 0; x < width; x += 2) {
          if (gray[rowOffset + x] > THRESHOLD_FOR_WHITE) filledCount += 1;
        }
      } else {
        for (let x = 0; x < width; x += 2) {
          if (gray[rowOffset + x] < THRESHOLD_FOR_BLACK) filledCount += 1;
        }
      }
      if (filledCount > filledLimit) return y;
    }
    return 0;
  }

  function findBorderBottom(gray, width, height) {
    const filledLimit = Math.round((width * FILLED_RATIO_LIMIT) / 2);
    let whitePixels = 0;
    let blackPixels = 0;
    const lastRowOffset = (height - 1) * width;
    for (let x = 0; x < width; x += 2) {
      const px = gray[lastRowOffset + x];
      if (px < THRESHOLD_FOR_BLACK) blackPixels += 1;
      else if (px > THRESHOLD_FOR_WHITE) whitePixels += 1;
    }
    if (whitePixels > filledLimit && blackPixels > filledLimit) return height;
    const detectWhite = blackPixels > filledLimit;

    for (let y = height - 2; y > 0; y -= 1) {
      const rowOffset = y * width;
      let filledCount = 0;
      if (detectWhite) {
        for (let x = 0; x < width; x += 2) {
          if (gray[rowOffset + x] > THRESHOLD_FOR_WHITE) filledCount += 1;
        }
      } else {
        for (let x = 0; x < width; x += 2) {
          if (gray[rowOffset + x] < THRESHOLD_FOR_BLACK) filledCount += 1;
        }
      }
      if (filledCount > filledLimit) return y + 1;
    }
    return height;
  }

  function findBorderLeft(gray, width, height, top, bottom) {
    const filledLimit = Math.round((height * FILLED_RATIO_LIMIT) / 2);
    let whitePixels = 0;
    let blackPixels = 0;
    for (let y = top; y < bottom; y += 2) {
      const px = gray[y * width];
      if (px < THRESHOLD_FOR_BLACK) blackPixels += 1;
      else if (px > THRESHOLD_FOR_WHITE) whitePixels += 1;
    }
    if (whitePixels > filledLimit && blackPixels > filledLimit) return 0;
    const detectWhite = blackPixels > filledLimit;

    for (let x = 1; x < width; x += 1) {
      let filledCount = 0;
      if (detectWhite) {
        for (let y = top; y < bottom; y += 2) {
          if (gray[y * width + x] > THRESHOLD_FOR_WHITE) filledCount += 1;
        }
      } else {
        for (let y = top; y < bottom; y += 2) {
          if (gray[y * width + x] < THRESHOLD_FOR_BLACK) filledCount += 1;
        }
      }
      if (filledCount > filledLimit) return x;
    }
    return 0;
  }

  function findBorderRight(gray, width, height, top, bottom) {
    const filledLimit = Math.round((height * FILLED_RATIO_LIMIT) / 2);
    let whitePixels = 0;
    let blackPixels = 0;
    const lastX = width - 1;
    for (let y = top; y < bottom; y += 2) {
      const px = gray[y * width + lastX];
      if (px < THRESHOLD_FOR_BLACK) blackPixels += 1;
      else if (px > THRESHOLD_FOR_WHITE) whitePixels += 1;
    }
    if (whitePixels > filledLimit && blackPixels > filledLimit) return width;
    const detectWhite = blackPixels > filledLimit;

    for (let x = width - 2; x > 0; x -= 1) {
      let filledCount = 0;
      if (detectWhite) {
        for (let y = top; y < bottom; y += 2) {
          if (gray[y * width + x] > THRESHOLD_FOR_WHITE) filledCount += 1;
        }
      } else {
        for (let y = top; y < bottom; y += 2) {
          if (gray[y * width + x] < THRESHOLD_FOR_BLACK) filledCount += 1;
        }
      }
      if (filledCount > filledLimit) return x + 1;
    }
    return width;
  }

  function analyzeImage(img, srcOverride = "") {
    const src = srcOverride || img.currentSrc || img.getAttribute("src") || "";
    if (!src) return null;
    const cached = cacheGet(src);
    if (cached) return cached;

    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (nw < 16 || nh < 16) {
      const res = { status: "none" };
      cacheSet(src, res);
      return res;
    }

    // Cap long edge at 1200px so Mihon's 0.25% filledRatioLimit stays faithful to full-res pages.
    const maxDim = 1200;
    const factor = Math.min(1, maxDim / Math.max(nw, nh));
    const cw = Math.max(1, Math.round(nw * factor));
    const ch = Math.max(1, Math.round(nh * factor));

    let imgData;
    try {
      const ctx = getScratchContext(cw, ch);
      if (!ctx) {
        const res = { status: "none" };
        cacheSet(src, res);
        return res;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      imgData = ctx.getImageData(0, 0, cw, ch);
    } catch {
      const res = { status: "cors-blocked" };
      cacheSet(src, res);
      corsBlockedCount += 1;
      notify();
      return res;
    }

    const pixels = imgData.data;
    const totalW = cw;
    const totalH = ch;
    const count = totalW * totalH;
    if (!scratchGray || scratchGray.length < count) {
      scratchGray = new Uint8Array(count);
    }
    const gray = scratchGray;
    // BT.601 luminance matching libjpeg JCS_GRAYSCALE used by Mihon's image-decoder.
    for (let i = 0, p = 0; i < count; i += 1, p += 4) {
      gray[i] = (77 * pixels[p] + 150 * pixels[p + 1] + 29 * pixels[p + 2]) >> 8;
    }

    const top = findBorderTop(gray, totalW, totalH);
    const bottom = findBorderBottom(gray, totalW, totalH);
    if (bottom <= top) {
      const res = { status: "none" };
      cacheSet(src, res);
      return res;
    }
    const left = findBorderLeft(gray, totalW, totalH, top, bottom);
    const right = findBorderRight(gray, totalW, totalH, top, bottom);

    const t = top;
    const b = totalH - bottom;
    const l = left;
    const r = totalW - right;

    if (t === 0 && b === 0 && l === 0 && r === 0) {
      const res = { status: "none" };
      cacheSet(src, res);
      return res;
    }

    // Keep at least 10% of both axes.
    if (right - left < totalW * 0.1 || bottom - top < totalH * 0.1) {
      const res = { status: "none" };
      cacheSet(src, res);
      return res;
    }

    const res = {
      status: "ok",
      topFrac: t / totalH,
      rightFrac: r / totalW,
      bottomFrac: b / totalH,
      leftFrac: l / totalW,
    };
    cacheSet(src, res);
    croppedCount += 1;
    notify();
    return res;
  }

  function getCropSig(img, info, extra = "") {
    return `${img.currentSrc || img.getAttribute("src") || ""}|${(info.topFrac || 0).toFixed(4)}:${(info.rightFrac || 0).toFixed(4)}:${(info.bottomFrac || 0).toFixed(4)}:${(info.leftFrac || 0).toFixed(4)}|${extra}`;
  }

  // Closes subpixel hairline gaps between uncropped spread pages.
  function applySpreadSeamFix(view, imgs, csMap = null) {
    if (imgs.length !== 2) {
      clearSeamMarks(view);
      return;
    }
    const pair = findSpreadPairSiblings(view, imgs[0], imgs[1]);
    const elA = pair ? pair.childA : imgs[0];
    const elB = pair ? pair.childB : imgs[1];

    // Measure actual painted image edges (removing any previous nudge we applied).
    const measurePainted = (el, img) => {
      const r = img.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) return null;
      const cs = csMap?.get(img) || window.getComputedStyle(img);
      const { ix, iw } = computeObjectContentBox(img, r.width, r.height, cs);
      const cw = img.clientWidth || r.width;
      const zf = cw > 0 ? r.width / cw : 1;
      const safeZf = zf > 0 ? zf : 1;
      const prev = seamMarked.get(el);
      const prevTxPx = prev ? prev.txCss * safeZf : 0;
      return {
        el,
        img,
        rectLeft: r.left - prevTxPx,
        paintedLeft: r.left + ix - prevTxPx,
        paintedRight: r.left + ix + iw - prevTxPx,
        zoomFactor: safeZf,
      };
    };

    const mA = measurePainted(elA, imgs[0]);
    const mB = measurePainted(elB, imgs[1]);
    if (!mA || !mB) {
      clearSeamMarks(view);
      return;
    }

    const ordered = mA.paintedLeft <= mB.paintedLeft ? [mA, mB] : [mB, mA];
    const left = ordered[0];
    const right = ordered[1];
    const rawGap = right.paintedLeft - left.paintedRight;

    // Only close tight subpixel/hairline seams (never move pages that are intentionally spaced apart).
    if (rawGap < -0.5 || rawGap > 2.5) {
      clearSeamMarks(view);
      return;
    }

    // Clear stale marks on unrelated nodes inside this view.
    for (const el of Array.from(seamMarked.keys())) {
      if (el !== left.el && el !== right.el && view.contains(el)) {
        el.removeAttribute("data-bmr-seam-side");
        el.removeAttribute("data-bmr-seam-strip-border");
        el.style.removeProperty("--bmr-seam-tx");
        seamMarked.delete(el);
      }
    }

    const dpr = window.devicePixelRatio || 1;
    const mid = (left.paintedRight + right.paintedLeft) / 2;
    const snapX = Math.round(mid * dpr) / dpr;
    // Half device pixel overlap prevents AA bleed at the seam.
    const overlap = Math.min(1, 0.5 / Math.max(0.25, dpr));
    const leftDxViewport = clamp(snapX + overlap - left.paintedRight, -2.5, 2.5);
    const rightDxViewport = clamp(snapX - overlap - right.paintedLeft, -2.5, 2.5);
    const leftTxCss = leftDxViewport / left.zoomFactor;
    const rightTxCss = rightDxViewport / right.zoomFactor;

    const leftCs = window.getComputedStyle(left.el);
    const rightCs = window.getComputedStyle(right.el);
    const stripLeftBorder = parseFloat(leftCs.borderRightWidth) > 0 && parseFloat(leftCs.borderRightWidth) <= 1.5;
    const stripRightBorder = parseFloat(rightCs.borderLeftWidth) > 0 && parseFloat(rightCs.borderLeftWidth) <= 1.5;

    const applySide = (entry, side, txCss, stripBorder) => {
      const snappedTx = Math.round(txCss * 20) / 20;
      const prevEntry = seamMarked.get(entry.el);
      const txChanged = !prevEntry || Math.abs(prevEntry.txCss - snappedTx) >= 0.05;
      const txStr = `${snappedTx.toFixed(2)}px`;
      if (entry.el.getAttribute("data-bmr-seam-side") !== side) {
        entry.el.setAttribute("data-bmr-seam-side", side);
      }
      if (stripBorder) {
        entry.el.setAttribute("data-bmr-seam-strip-border", "");
      } else {
        entry.el.removeAttribute("data-bmr-seam-strip-border");
      }
      if (txChanged && entry.el.style.getPropertyValue("--bmr-seam-tx") !== txStr) {
        entry.el.style.setProperty("--bmr-seam-tx", txStr);
        seamMarked.set(entry.el, { side, txCss: snappedTx });
      } else if (!prevEntry) {
        seamMarked.set(entry.el, { side, txCss: snappedTx });
      }
    };

    applySide(left, "left", leftTxCss, stripLeftBorder);
    applySide(right, "right", rightTxCss, stripRightBorder);
  }

  function ensureSpreadStage(view) {
    let entry = spreadStages.get(view);
    if (entry && entry.stage && entry.stage.isConnected && entry.stage.parentElement === view) {
      return entry;
    }
    clearSpreadStage(view);

    const stage = document.createElement("div");
    stage.setAttribute("data-bmr-root", "");
    stage.setAttribute("data-bmr-crop-stage", "");
    stage.setAttribute("aria-hidden", "true");

    const camera = document.createElement("div");
    camera.setAttribute("data-bmr-root", "");
    camera.setAttribute("data-bmr-crop-camera", "");
    camera.setAttribute("aria-hidden", "true");

    const leftSlot = document.createElement("div");
    leftSlot.setAttribute("data-bmr-crop-slot", "left");
    leftSlot.style.zIndex = "1";
    const leftImg = document.createElement("img");
    leftImg.alt = "";
    leftImg.decoding = "sync";
    leftImg.draggable = false;
    leftSlot.appendChild(leftImg);

    const rightSlot = document.createElement("div");
    rightSlot.setAttribute("data-bmr-crop-slot", "right");
    rightSlot.style.zIndex = "2";
    const rightImg = document.createElement("img");
    rightImg.alt = "";
    rightImg.decoding = "sync";
    rightImg.draggable = false;
    rightSlot.appendChild(rightImg);

    camera.appendChild(leftSlot);
    camera.appendChild(rightSlot);

    const leftShadow = document.createElement("div");
    leftShadow.setAttribute("data-bmr-root", "");
    leftShadow.setAttribute("data-bmr-crop-shadow", "left");
    leftShadow.setAttribute("aria-hidden", "true");
    leftShadow.style.display = "none";

    const rightShadow = document.createElement("div");
    rightShadow.setAttribute("data-bmr-root", "");
    rightShadow.setAttribute("data-bmr-crop-shadow", "right");
    rightShadow.setAttribute("aria-hidden", "true");
    rightShadow.style.display = "none";

    camera.appendChild(leftShadow);
    camera.appendChild(rightShadow);
    stage.appendChild(camera);
    view.appendChild(stage);

    entry = {
      stage,
      camera,
      leftSlot,
      leftImg,
      rightSlot,
      rightImg,
      leftShadow,
      rightShadow,
      tintEl: null,
      sig: "",
      probeSig: "",
      sx: 1,
      sy: 1,
      originLeft: 0,
      originTop: 0,
      stageLeft: 0,
      stageTop: 0,
      vpW: 1,
      vpH: 1,
      lastLeftCss: null,
      lastTopCss: null,
      camPageKey: "",
      pendingSwapKey: "",
      swapGen: 0,
      camU: 0,
      camV: 0,
      tx: 0,
      ty: 0,
      xBounds: { min: 0, max: 0, overflow: 0 },
      yBounds: { min: 0, max: 0, overflow: 0 },
      snapshotItems: null,
    };
    spreadStages.set(view, entry);
    return entry;
  }

  function isSpreadShadowEnabled(view) {
    const bridgeShadow = getReaderBridge()?.context?.behaviors?.shadow;
    if (bridgeShadow === "on") return true;
    if (bridgeShadow === "off") return false;
    return Boolean(view && view.querySelector("[data-page-shadow]"));
  }

  function syncStageTint(entry) {
    const needTint = Boolean(filters && typeof filters.layerCoversStages === "function" && !filters.layerCoversStages());
    if (needTint) {
      if (!entry.tintEl || !entry.tintEl.isConnected) {
        const tint = document.createElement("div");
        tint.setAttribute("data-bmr-root", "");
        tint.setAttribute("data-bmr-stage-color-layer", "");
        tint.setAttribute("aria-hidden", "true");
        entry.stage.appendChild(tint);
        entry.tintEl = tint;
      }
    } else if (entry.tintEl) {
      entry.tintEl.remove();
      entry.tintEl = null;
    }
  }

  function makeDecodedStageImg(src) {
    const im = document.createElement("img");
    im.alt = "";
    im.decoding = "sync";
    im.draggable = false;
    im.src = src;
    return im;
  }

  // Unified zero-encode wrapper-crop camera stage for BOTH single-page and spread views.
  // Double-buffers image swaps via offscreen img.decode() + replaceChild so the previous page
  // stays crisp on screen until the new GPU bitmap is ready (zero black flash or progressive slice).
  function updateUnifiedStage(view, pageEntries, viewRect, fitMode, zoomFactor = 1, stageSigOverride = "") {
    const entry = ensureSpreadStage(view);
    const pageKey = pageEntries.map((pe) => pe.src).join("|");
    const isPageSwap = Boolean(pageKey !== entry.camPageKey && entry.camPageKey !== "");

    if (isPageSwap) {
      if (entry.pendingSwapKey === pageKey) {
        return; // Decode already in flight for this pageKey.
      }
      entry.pendingSwapKey = pageKey;
      const gen = (entry.swapGen || 0) + 1;
      entry.swapGen = gen;

      const preImgs = pageEntries.map((pe) => makeDecodedStageImg(pe.src));
      let finished = false;
      let timer = 0;
      const commit = (timedOut = false) => {
        if (finished) return;
        finished = true;
        if (timer) {
          window.clearTimeout(timer);
          timer = 0;
        }
        if (disposed || gen !== entry.swapGen || !view.isConnected || !entry.stage.isConnected) {
          return;
        }
        entry.pendingSwapKey = "";
        // Don't swap in an incomplete <img> if decode timed out before load finished.
        if (timedOut && preImgs.some((im) => !im.complete || im.naturalWidth <= 0)) {
          return;
        }
        // Atomically swap already-decoded <img> nodes into the slots (never mutate .src on a visible <img>).
        entry.leftSlot.replaceChild(preImgs[0], entry.leftImg);
        entry.leftImg = preImgs[0];
        if (preImgs.length === 2) {
          entry.rightSlot.replaceChild(preImgs[1], entry.rightImg);
          entry.rightImg = preImgs[1];
        }
        entry.camPageKey = pageKey;
        const freshRect = view.getBoundingClientRect();
        const freshFit = detectFitMode(view, pageEntries[0].img, freshRect, false);
        const freshZoom = typeof zoomFactorGetter === "function" ? zoomFactorGetter() : 1;
        applyUnifiedStageLayout(view, entry, pageEntries, freshRect, freshFit, freshZoom, pageKey, true);
        if (stageSigOverride) entry.sig = stageSigOverride;
        notifySettled();
      };
      timer = window.setTimeout(() => commit(true), 1000);
      Promise.all(
        preImgs.map((im) =>
          typeof im.decode === "function"
            ? im.decode().catch(() => {})
            : Promise.resolve()
        )
      ).then(() => commit(false));
      return;
    }

    // Cancel any stale pending swap if we settled back on the current page.
    if (entry.pendingSwapKey && entry.pendingSwapKey !== pageKey) {
      entry.pendingSwapKey = "";
      entry.swapGen = (entry.swapGen || 0) + 1;
    }

    const isInitialMount = entry.camPageKey === "";
    if (isInitialMount) {
      entry.camPageKey = pageKey;
      const initLeft = makeDecodedStageImg(pageEntries[0].src);
      entry.leftSlot.replaceChild(initLeft, entry.leftImg);
      entry.leftImg = initLeft;
      if (pageEntries.length === 2) {
        const initRight = makeDecodedStageImg(pageEntries[1].src);
        entry.rightSlot.replaceChild(initRight, entry.rightImg);
        entry.rightImg = initRight;
      }
    }

    applyUnifiedStageLayout(view, entry, pageEntries, viewRect, fitMode, zoomFactor, pageKey, isInitialMount);
    if (stageSigOverride) entry.sig = stageSigOverride;
  }

  function applyUnifiedStageLayout(view, entry, pageEntries, viewRect, fitMode, zoomFactor, pageKey, resetCamera) {
    const dpr = window.devicePixelRatio || 1;
    const shellEl = view.closest(READER_ROOT_SELECTOR);
    const shellZoomVar = shellEl ? shellEl.style.getPropertyValue("--bmr-zoom-factor") : "";
    const zoomProbeSig = `${dpr}:${shellZoomVar}`;

    if (entry.probeSig !== zoomProbeSig || entry.lastLeftCss === null || entry.lastTopCss === null) {
      entry.stage.style.left = "0px";
      entry.stage.style.top = "0px";
      entry.stage.style.width = "100px";
      entry.stage.style.height = "100px";
      const probeRect = entry.stage.getBoundingClientRect();
      entry.sx = probeRect.width > 0 ? probeRect.width / 100 : 1;
      entry.sy = probeRect.height > 0 ? probeRect.height / 100 : 1;
      entry.originLeft = probeRect.left;
      entry.originTop = probeRect.top;
      entry.probeSig = zoomProbeSig;
    } else {
      const stageRect = entry.stage.getBoundingClientRect();
      entry.originLeft = stageRect.left - entry.lastLeftCss * (entry.sx || 1);
      entry.originTop = stageRect.top - entry.lastTopCss * (entry.sy || 1);
    }

    const sx = entry.sx || 1;
    const sy = entry.sy || 1;
    const stageLeft = viewRect.left;
    const stageTop = viewRect.top;
    const stageCssW = Math.max(1, viewRect.width / sx);
    const stageCssH = Math.max(1, viewRect.height / sy);

    const nextLeftCss = (stageLeft - entry.originLeft) / sx;
    const nextTopCss = (stageTop - entry.originTop) / sy;
    entry.stage.style.left = `${nextLeftCss}px`;
    entry.stage.style.top = `${nextTopCss}px`;
    entry.stage.style.width = `${stageCssW}px`;
    entry.stage.style.height = `${stageCssH}px`;
    entry.lastLeftCss = nextLeftCss;
    entry.lastTopCss = nextTopCss;
    entry.stageLeft = stageLeft;
    entry.stageTop = stageTop;
    entry.vpW = stageCssW;
    entry.vpH = stageCssH;

    // Normalize cropped page dimensions for the unified camera stage.
    const cropped = pageEntries.map((pe) => {
      const inf = pe.info && pe.info.status === "ok" ? pe.info : ZERO_INFO;
      const natW = pe.img.naturalWidth;
      const natH = pe.img.naturalHeight;
      const lPx = inf.leftFrac * natW;
      const rPx = inf.rightFrac * natW;
      const tPx = inf.topFrac * natH;
      const bPx = inf.bottomFrac * natH;
      const cropW = Math.max(1, natW - lPx - rPx);
      const cropH = Math.max(1, natH - tPx - bPx);
      return { src: pe.src, info: inf, natW, natH, lPx, rPx, tPx, bPx, cropW, cropH };
    });

    const targetH = Math.max(...cropped.map((c) => c.cropH));
    const slotsData = cropped.map((c) => {
      const norm = targetH / c.cropH;
      return { ...c, baseW: c.cropW * norm, baseH: targetH, norm };
    });
    const contentW = slotsData.reduce((sum, sd) => sum + sd.baseW, 0);
    const contentH = targetH;

    let baseScaleX = 1;
    let baseScaleY = 1;
    if (fitMode === "width") {
      baseScaleX = baseScaleY = stageCssW / contentW;
    } else if (fitMode === "height") {
      baseScaleX = baseScaleY = stageCssH / contentH;
    } else if (fitMode === "stretch") {
      baseScaleX = stageCssW / contentW;
      baseScaleY = stageCssH / contentH;
    } else if (fitMode === "original") {
      // Exact 1:1 native pixels divided by sx/sy so CSS zoom never double-scales.
      baseScaleX = 1 / sx;
      baseScaleY = 1 / sy;
    } else {
      const s = Math.min(stageCssW / contentW, stageCssH / contentH);
      baseScaleX = baseScaleY = s;
    }

    const z = Number.isFinite(zoomFactor) && zoomFactor > 0.05 ? zoomFactor : 1;
    const scaleX = baseScaleX * z;
    const scaleY = baseScaleY * z;
    const effDprX = Math.max(0.25, dpr * sx);
    const effDprY = Math.max(0.25, dpr * sy);

    // Build slot layout boxes snapped to device pixels.
    let renW = 0;
    let renH = 0;
    const placedSlots = [];
    for (let i = 0; i < slotsData.length; i += 1) {
      const sd = slotsData[i];
      const slotW = Math.max(1 / effDprX, Math.round(sd.baseW * scaleX * effDprX) / effDprX);
      const slotH = Math.max(1 / effDprY, Math.round(sd.baseH * scaleY * effDprY) / effDprY);
      const fullW = sd.natW * sd.norm * scaleX;
      const fullH = sd.natH * sd.norm * scaleY;
      const imgLeft = -sd.lPx * sd.norm * scaleX;
      const imgTop = -sd.tPx * sd.norm * scaleY;
      placedSlots.push({
        sd,
        visLeft: renW,
        slotW,
        slotH,
        fullW,
        fullH,
        imgLeft,
        imgTop,
      });
      renW += slotW;
      renH = Math.max(renH, slotH);
    }

    // Apply left slot (always visible) and right slot (spread only).
    const p0 = placedSlots[0];
    const isSpreadView = placedSlots.length === 2;
    const overlap = isSpreadView ? Math.min(1, 0.5 / effDprX) : 0;
    entry.leftSlot.style.width = `${p0.slotW + overlap}px`;
    entry.leftSlot.style.height = `${p0.slotH}px`;
    entry.leftImg.style.left = `${p0.imgLeft}px`;
    entry.leftImg.style.top = `${p0.imgTop}px`;
    entry.leftImg.style.width = `${p0.fullW}px`;
    entry.leftImg.style.height = `${p0.fullH}px`;
    if (isSpreadView) {
      entry.leftSlot.style.marginRight = `${-overlap}px`;
      const p1 = placedSlots[1];
      entry.rightSlot.style.display = "";
      entry.rightSlot.style.width = `${p1.slotW}px`;
      entry.rightSlot.style.height = `${p1.slotH}px`;
      entry.rightImg.style.left = `${p1.imgLeft}px`;
      entry.rightImg.style.top = `${p1.imgTop}px`;
      entry.rightImg.style.width = `${p1.fullW}px`;
      entry.rightImg.style.height = `${p1.fullH}px`;

      const shadowOn = isSpreadShadowEnabled(view);
      const shadowW = Math.min(16, p0.slotW, p1.slotW);
      if (shadowOn && shadowW > 0.5 && renH > 0.5) {
        const seamX = p0.slotW;
        entry.leftShadow.style.left = `${seamX - shadowW}px`;
        entry.leftShadow.style.top = "0px";
        entry.leftShadow.style.width = `${shadowW}px`;
        entry.leftShadow.style.height = `${renH}px`;
        entry.leftShadow.style.display = "";

        entry.rightShadow.style.left = `${seamX}px`;
        entry.rightShadow.style.top = "0px";
        entry.rightShadow.style.width = `${shadowW}px`;
        entry.rightShadow.style.height = `${renH}px`;
        entry.rightShadow.style.display = "";
      } else {
        entry.leftShadow.style.display = "none";
        entry.rightShadow.style.display = "none";
      }
    } else {
      entry.leftSlot.style.marginRight = "0px";
      entry.rightSlot.style.display = "none";
      entry.leftShadow.style.display = "none";
      entry.rightShadow.style.display = "none";
    }

    // Compute exact camera bounds (fits = dead centered; overflows = 100% reachable both edges).
    const xBounds = computeAxisBounds(stageCssW, renW);
    const yBounds = computeAxisBounds(stageCssH, renH);
    entry.xBounds = xBounds;
    entry.yBounds = yBounds;

    const rtl = resolvePanRtl(getBridgeDirection() ?? detectRtlFromDom() ?? false);
    if (resetCamera) {
      cancelCamAnim();
      entry.camPageKey = pageKey;
      const initUv = getInitialCameraUv(rtl, lastCamTurnDir === "backward");
      entry.camU = initUv.u;
      entry.camV = initUv.v;
    }
    const pos = uvToCamera(entry.camU, entry.camV, xBounds, yBounds, rtl);
    entry.tx = pos.tx;
    entry.ty = pos.ty;

    syncStageTint(entry);

    entry.snapshotItems = placedSlots.map((p) => {
      const sd = p.sd;
      const baseVisLeft = p.visLeft;
      const baseVisTop = 0;
      const baseLeft = p.visLeft + p.imgLeft;
      const baseTop = p.imgTop;
      return {
        src: sd.src,
        _baseLeft: baseLeft,
        _baseTop: baseTop,
        _baseVisLeft: baseVisLeft,
        _baseVisTop: baseVisTop,
        left: stageLeft + (entry.tx + baseLeft) * sx,
        top: stageTop + (entry.ty + baseTop) * sy,
        width: p.fullW * sx,
        height: p.fullH * sy,
        visibleRect: {
          left: stageLeft + (entry.tx + baseVisLeft) * sx,
          top: stageTop + entry.ty * sy,
          width: p.slotW * sx,
          height: p.slotH * sy,
        },
        objectFit: "fill",
        objectPosition: "50% 50%",
        borderRadius: "0px",
        boxShadow: "none",
        clipPath: `inset(${(sd.info.topFrac * 100).toFixed(4)}% ${(sd.info.rightFrac * 100).toFixed(4)}% ${(sd.info.bottomFrac * 100).toFixed(4)}% ${(sd.info.leftFrac * 100).toFixed(4)}%)`,
        transform: "none",
      };
    });

    applyCameraTransform(entry);
    ensureSpreadStyleObserver(view);

    if (entry.stage.style.visibility) {
      entry.stage.style.visibility = "";
    }
    if (!view.hasAttribute("data-bmr-spread-crop-active")) {
      view.setAttribute("data-bmr-spread-crop-active", "");
    }
  }

  function apply() {
    if (resizeRaf) {
      window.cancelAnimationFrame(resizeRaf);
      resizeRaf = 0;
    }
    syncSessionCache();
    const enabled = settingsStore.get().cropBorders;
    const views = document.querySelectorAll(`${PAGED_VIEW_SELECTOR}, [data-slot="continuous-view"]`);
    // Clean up entries for detached views.
    for (const v of Array.from(spreadStages.keys())) {
      if (!v.isConnected) {
        clearSpreadStage(v);
      }
    }

    for (const view of views) {
      const isPaged = view.matches(PAGED_VIEW_SELECTOR);
      if (isPaged) ensureObserved(view);

      const imgs = getVisiblePagedImages(view);
      const isSpread = isPaged && imgs.length === 2;

      if (imgs.length > 0) {
        const pendingEmptyTimer = emptyImgsTimers.get(view);
        if (pendingEmptyTimer) {
          window.clearTimeout(pendingEmptyTimer);
          emptyImgsTimers.delete(view);
        }
      }

      // Never cover chapter-end dialogs, error cards, or interactive overlays inside paged-view.
      if (isPaged && hasPagedViewEndOverlay(view)) {
        clearSpreadStage(view);
        clearViewCropClip(view);
        clearSeamMarks(view);
        for (const img of imgs) {
          clearPending(img);
          clearImg(img);
        }
        continue;
      }

      // Crop borders is disabled for continuous / webtoon views.
      if (!enabled || !isPaged) {
        clearSpreadStage(view);
        if (isPaged) clearViewCropClip(view);
        for (const img of imgs) {
          clearPending(img);
          clearImg(img);
        }
        if (isSpread) {
          applySpreadSeamFix(view, imgs);
        } else if (isPaged) {
          clearSeamMarks(view);
        }
        continue;
      }

      // Wait for both spread pages before rendering into the clipped stage.
      if (isSpread) {
        clearViewCropClip(view);
        for (const img of imgs) {
          if (img.hasAttribute("data-bmr-cropped")) clearImg(img);
        }

        const srcInfos = imgs.map((img) => resolveImgSrc(img));
        const allReady = imgs.every((img, idx) => {
          const si = srcInfos[idx];
          return Boolean(si.src && !si.swapping && img.complete && img.naturalWidth > 0);
        });
        if (!allReady) {
          // Keep the outgoing stage visible while the incoming page downloads to prevent black flashes.
          clearSeamMarks(view);
          for (let i = 0; i < imgs.length; i += 1) {
            const img = imgs[i];
            const si = srcInfos[i];
            watchImgLoad(img);
            if (si.swapping) decodedOk.delete(img);
            if (si.src) markPending(img);
          }
          continue;
        }

        const allDecoded = imgs.every((img, idx) => ensureReadyForAnalysis(img, srcInfos[idx].src));
        if (!allDecoded) {
          // Keep the outgoing stage visible while decoding/analyzing to prevent black flashes.
          clearSeamMarks(view);
          for (let i = 0; i < imgs.length; i += 1) {
            watchImgLoad(imgs[i]);
            if (!cache.has(srcInfos[i].src)) markPending(imgs[i]);
          }
          continue;
        }

        const viewRect = view.getBoundingClientRect();
        if (viewRect.width <= 1 || viewRect.height <= 1) {
          continue;
        }

        const pair = findSpreadPairSiblings(view, imgs[0], imgs[1]);
        const csMap = new Map();
        const measured = imgs.map((img, idx) => {
          const src = srcInfos[idx].src;
          const info = analyzeImage(img, src) || ZERO_INFO;
          const r = img.getBoundingClientRect();
          const cs = window.getComputedStyle(img);
          csMap.set(img, cs);
          const { ix, iy, iw, ih } = computeObjectContentBox(img, r.width, r.height, cs);
          const seamEl = pair ? (idx === 0 ? pair.childA : pair.childB) : img;
          const cw = img.clientWidth || r.width;
          const safeZf = cw > 0 && r.width / cw > 0 ? r.width / cw : 1;
          const prevSeam = seamMarked.get(seamEl);
          const prevTxPx = prevSeam ? prevSeam.txCss * safeZf : 0;
          return {
            img,
            src,
            info,
            rectLeft: r.left - prevTxPx,
            paintedLeft: r.left + ix - prevTxPx,
            paintedRight: r.left + ix + iw - prevTxPx,
            paintedTop: r.top + iy,
            paintedBottom: r.top + iy + ih,
            paintedW: iw,
            paintedH: ih,
          };
        });

        measured.sort((a, b) => a.rectLeft - b.rectLeft);
        const [leftEntry, rightEntry] = measured;
        const hasAnyWhiteCrop =
          leftEntry.info.status === "ok" || rightEntry.info.status === "ok";
        const rawGapPx = rightEntry.paintedLeft - leftEntry.paintedRight;

        // Keep native spread intact when there are no margins or gaps.
        if (!hasAnyWhiteCrop && rawGapPx <= 1.5) {
          detachSpreadStyleObserver(view);
          hideSpreadStage(view);
          for (const e of measured) clearPending(e.img);
          applySpreadSeamFix(view, imgs, csMap);
          continue;
        }

        clearSeamMarks(view);

        const fitMode = detectFitMode(view, leftEntry.img, viewRect, false);
        const zoomFactor = typeof zoomFactorGetter === "function" ? zoomFactorGetter() : 1;
        const dpr = window.devicePixelRatio || 1;
        const stageSig = [
          getCropSig(leftEntry.img, leftEntry.info),
          getCropSig(rightEntry.img, rightEntry.info),
          `${Math.round(viewRect.left)}:${Math.round(viewRect.top)}:${Math.round(viewRect.width)}x${Math.round(viewRect.height)}`,
          `fit:${fitMode}`,
          `z:${zoomFactor.toFixed(4)}`,
          `dpr:${dpr}`,
          `inv:${settingsStore.get().invertDoublePages ? 1 : 0}`,
          `sh:${isSpreadShadowEnabled(view) ? 1 : 0}`,
          `tint:${filters && typeof filters.layerCoversStages === "function" && !filters.layerCoversStages() ? 1 : 0}`,
        ].join("||");

        const existing = spreadStages.get(view);
        if (
          existing &&
          existing.sig === stageSig &&
          existing.stage.isConnected &&
          view.hasAttribute("data-bmr-spread-crop-active")
        ) {
          for (const e of measured) clearPending(e.img);
          continue;
        }

        updateUnifiedStage(view, [leftEntry, rightEntry], viewRect, fitMode, zoomFactor, stageSig);
        for (const e of measured) clearPending(e.img);
        continue;
      }

      // Single-page mode: route cropped pages through the unified wrapper-crop camera stage.
      if (isPaged) {
        clearSeamMarks(view);
        clearViewCropClip(view);
        if (imgs.length === 0) {
          // Keep the outgoing stage briefly across transient React unmounts to avoid black flashes,
          // but clear it if no image returns (e.g., end-of-chapter screen with no recognizable button).
          if (spreadStages.has(view) && !emptyImgsTimers.has(view)) {
            const tid = window.setTimeout(() => {
              emptyImgsTimers.delete(view);
              if (disposed || !view.isConnected) return;
              if (getVisiblePagedImages(view).length === 0) {
                clearSpreadStage(view);
                clearViewCropClip(view);
                clearSeamMarks(view);
              }
            }, 350);
            emptyImgsTimers.set(view, tid);
          }
          continue;
        }
        // When dual-page split owns this wide page, its split stage handles cropping directly.
        if (view.hasAttribute("data-bmr-split-active")) {
          clearSpreadStage(view);
          for (const img of imgs) {
            clearPending(img);
            clearImg(img);
          }
          continue;
        }

        const img = imgs[0];
        watchImgLoad(img);
        const si = resolveImgSrc(img);
        const src = si.src;
        if (!src) {
          // Keep the outgoing stage visible while src is transiently empty.
          continue;
        }
        if (si.swapping || !img.complete || img.naturalWidth <= 0) {
          if (si.swapping) decodedOk.delete(img);
          // Keep outgoing stage visible while downloading to avoid black flashes.
          markPending(img);
          continue;
        }
        if (!ensureReadyForAnalysis(img, src)) {
          // Keep outgoing stage visible while decoding/analyzing to avoid black flashes.
          markPending(img);
          continue;
        }
        const info = analyzeImage(img, src);
        const zoomFactor = typeof zoomFactorGetter === "function" ? zoomFactorGetter() : 1;
        // Keep native page intact when there is nothing to crop and no custom zoom.
        if ((!info || info.status !== "ok") && zoomFactor <= 1.001) {
          clearSpreadStage(view);
          clearImg(img);
          clearPending(img);
          continue;
        }

        const viewRect = view.getBoundingClientRect();
        if (viewRect.width <= 1 || viewRect.height <= 1) continue;

        clearImg(img);
        const safeInfo = info && info.status === "ok" ? info : ZERO_INFO;
        const fitMode = detectFitMode(view, img, viewRect, false);
        const dpr = window.devicePixelRatio || 1;
        const stageSig = [
          getCropSig(img, safeInfo),
          `${Math.round(viewRect.left)}:${Math.round(viewRect.top)}:${Math.round(viewRect.width)}x${Math.round(viewRect.height)}`,
          `fit:${fitMode}`,
          `z:${zoomFactor.toFixed(4)}`,
          `dpr:${dpr}`,
          `tint:${filters && typeof filters.layerCoversStages === "function" && !filters.layerCoversStages() ? 1 : 0}`,
        ].join("||");

        const existing = spreadStages.get(view);
        if (
          existing &&
          existing.sig === stageSig &&
          existing.stage.isConnected &&
          view.hasAttribute("data-bmr-spread-crop-active")
        ) {
          clearPending(img);
          continue;
        }

        updateUnifiedStage(view, [{ img, src, info: safeInfo }], viewRect, fitMode, zoomFactor, stageSig);
        clearPending(img);
        continue;
      }
    }
  }

  function isViewReady(viewEl) {
    if (!settingsStore.get().cropBorders || !viewEl) return true;
    const imgs = getVisiblePagedImages(viewEl);
    if (imgs.length === 0) return false;
    for (const img of imgs) {
      const si = resolveImgSrc(img);
      if (si.swapping) return false;
      if (!img.complete) return false;
      if (img.naturalWidth <= 0) {
        if (erroredImgs.get(img) === (si.src || "__err__")) continue;
        return false;
      }
      if (si.src && !cache.has(si.src)) return false;
    }
    const entry = spreadStages.get(viewEl);
    if (entry && entry.pendingSwapKey) return false;
    return true;
  }

  function getSpreadSnapshotItems(viewEl) {
    if (!viewEl) return null;
    const entry = spreadStages.get(viewEl);
    if (
      !entry ||
      !entry.stage.isConnected ||
      !viewEl.hasAttribute("data-bmr-spread-crop-active") ||
      !Array.isArray(entry.snapshotItems) ||
      entry.snapshotItems.length === 0
    ) {
      return null;
    }
    return entry.snapshotItems;
  }

  function clearAll() {
    for (const v of Array.from(spreadStages.keys())) {
      clearSpreadStage(v);
    }
    for (const stale of document.querySelectorAll("[data-bmr-crop-stage]")) {
      stale.remove();
    }
    for (const v of document.querySelectorAll("[data-bmr-spread-crop-active]")) {
      v.removeAttribute("data-bmr-spread-crop-active");
    }
    for (const img of document.querySelectorAll("[data-bmr-crop-pending]")) {
      clearPending(img);
    }
    for (const img of document.querySelectorAll("[data-bmr-cropped]")) {
      clearImg(img);
    }
    for (const host of document.querySelectorAll("[data-bmr-crop-host]")) {
      host.removeAttribute("data-bmr-crop-host");
    }
    for (const node of document.querySelectorAll("[data-bmr-crop-unclip]")) {
      node.removeAttribute("data-bmr-crop-unclip");
    }
    for (const v of document.querySelectorAll("[data-bmr-crop-clip-x], [data-bmr-crop-clip-y]")) {
      clearViewCropClip(v);
    }
    clearSeamMarks();
  }

  const unsubFit = fitTracker
    ? fitTracker.subscribe(() => {
        if (settingsStore.get().cropBorders) scheduleApply();
      })
    : () => {};
  const onBridgeContext = (event) => {
    syncSessionCache();
    const ctx = event?.detail || getReaderBridge()?.context;
    const idx = typeof ctx?.pageIndex === "number" ? ctx.pageIndex : null;
    if (idx !== null && lastCamPageIdx !== null && idx !== lastCamPageIdx) {
      lastCamTurnDir = idx > lastCamPageIdx ? "forward" : "backward";
    }
    if (idx !== null) lastCamPageIdx = idx;
    if (settingsStore.get().cropBorders) {
      apply();
    }
  };
  const onBridgePages = () => {
    syncSessionCache();
  };
  const onScroll = (event) => {
    if (!settingsStore.get().cropBorders || spreadStages.size === 0) return;
    const target = event?.target;
    if (target instanceof Element && target.closest("[data-bmr-root], [data-bmr-chapters-panel]")) {
      return;
    }
    if (target instanceof Node) {
      let relevant = false;
      for (const v of spreadStages.keys()) {
        if (v.isConnected && (v === target || target.contains(v) || v.contains(target))) {
          relevant = true;
          break;
        }
      }
      if (!relevant) return;
    }
    scheduleApply();
  };
  window.addEventListener(BRIDGE_PAGES_EVENT, onBridgePages);
  window.addEventListener("scroll", onScroll, { passive: true, capture: true });

  function destroy() {
    disposed = true;
    cancelCamAnim();
    endCamDrag();
    preloaderCheck = null;
    settledListener = null;
    zoomFactorGetter = null;
    unsubFit();
    window.removeEventListener("pointerdown", onCamPointerDown, true);
    window.removeEventListener("mousedown", onCamMouseDown, true);
    window.removeEventListener("pointermove", onCamPointerMove, true);
    window.removeEventListener("pointerup", onCamPointerEnd, true);
    window.removeEventListener("pointercancel", onCamPointerEnd, true);
    window.removeEventListener("lostpointercapture", onCamPointerEnd, true);
    window.removeEventListener("click", onCamClickCapture, true);
    window.removeEventListener(BRIDGE_PAGES_EVENT, onBridgePages);
    window.removeEventListener("scroll", onScroll, true);
    if (resizeRaf) {
      window.cancelAnimationFrame(resizeRaf);
      resizeRaf = 0;
    }
    for (const tid of emptyImgsTimers.values()) {
      window.clearTimeout(tid);
    }
    emptyImgsTimers.clear();
    for (const obs of spreadStyleObservers.values()) {
      obs.disconnect();
    }
    spreadStyleObservers.clear();
    clearAll();
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
  }

  return {
    apply,
    scheduleApply,
    onBridgeContext,
    clearAll,
    destroy,
    isViewReady,
    getSpreadSnapshotItems,
    setPreloaderCheck(fn) {
      preloaderCheck = typeof fn === "function" ? fn : null;
    },
    setSettledListener(fn) {
      settledListener = typeof fn === "function" ? fn : null;
    },
    setZoomFactorGetter(fn) {
      zoomFactorGetter = typeof fn === "function" ? fn : null;
    },
    hasActiveCamera: () => Boolean(getActiveCameraEntry()),
    tryStepCamera,
    noteCamTurnIntent(isForward) {
      lastCamTurnDir = isForward ? "forward" : "backward";
    },
    hasCache: (src) => Boolean(src && cache.has(src)),
    getCropInfo: (img, src) => {
      if (!settingsStore.get().cropBorders || !img || !src) return ZERO_INFO;
      if (cache.has(src)) return cacheGet(src) || ZERO_INFO;
      if (!img.complete || img.naturalWidth < 16) return ZERO_INFO;
      return analyzeImage(img, src) || ZERO_INFO;
    },
    preAnalyze: (img, src) => {
      if (!img || !img.complete || img.naturalWidth < 16) return null;
      return analyzeImage(img, src);
    },
    markPendingOnSwap(img) {
      if (!settingsStore.get().cropBorders || !img) return;
      const si = resolveImgSrc(img);
      if (!si.src) return;
      if (!si.swapping && img.getAttribute("data-bmr-crop-sig")?.startsWith(`${si.src}|`)) return;
      decodedOk.delete(img);
      markPending(img);
    },
    getStatus: () => ({ corsBlockedCount, croppedCount }),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

// ── Background Page Preloader ───────────────────────────────────────────────
// Warms image cache, decodes upcoming pages, and runs idle crop analysis.
function createPagePreloader(settingsStore, cropBorders) {
  const MAX_CONCURRENT = 2;
  const MAX_POOL_SIZE = 14;
  const AHEAD_COUNT = 6;
  const BEHIND_COUNT = 2;
  const IDLE_CROP_COOLDOWN_MS = 350;

  const decodedPool = new Map(); // url -> HTMLImageElement
  const inflight = new Map(); // url -> { im, aborted }
  const failedUrls = new Map(); // url -> { count, retryAt }
  const idleCropQueue = new Set();
  const watchedActiveImgs = new WeakSet();
  let cachedPagesRef = null;
  let cachedValidUrls = [];
  let desiredUrls = [];
  let lastDesiredKey = "";
  let idlePauseUntil = 0;
  let idleHandle = 0;
  let idleDelayTimer = 0;
  let idleUsesRic = false;
  let lastSessionKey = "";
  let disposed = false;

  const scheduleIdle =
    typeof window.requestIdleCallback === "function"
      ? (fn) => {
          idleUsesRic = true;
          return window.requestIdleCallback(fn, { timeout: 2500 });
        }
      : (fn) => {
          idleUsesRic = false;
          return window.setTimeout(() => fn({ timeRemaining: () => 8, didTimeout: false }), 40);
        };

  const cancelIdle = (handle) => {
    if (!handle) return;
    if (idleUsesRic && typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(handle);
    } else {
      window.clearTimeout(handle);
    }
  };

  function cancelPendingIdle() {
    if (idleHandle) {
      cancelIdle(idleHandle);
      idleHandle = 0;
    }
    if (idleDelayTimer) {
      window.clearTimeout(idleDelayTimer);
      idleDelayTimer = 0;
    }
  }

  function resolveAbsoluteUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    try {
      return new URL(rawUrl, window.location.href).href;
    } catch {
      return rawUrl;
    }
  }

  function getActiveImgHint() {
    const pv = document.querySelector(PAGED_VIEW_SELECTOR);
    if (!pv) {
      return { crossOrigin: null, referrerPolicy: "", currentSrcs: [], spreadCount: 1, activeLoading: false };
    }
    const imgs = Array.from(pv.querySelectorAll("img")).filter(
      (el) => !el.closest("[data-bmr-root]")
    );
    const first = imgs[0] || null;
    let activeLoading = false;
    for (const im of imgs) {
      const src = im.currentSrc || im.getAttribute("src") || "";
      if (src && (!im.complete || im.naturalWidth <= 0)) {
        activeLoading = true;
        if (!watchedActiveImgs.has(im)) {
          watchedActiveImgs.add(im);
          const resume = () => {
            im.removeEventListener("load", resume);
            im.removeEventListener("error", resume);
            watchedActiveImgs.delete(im);
            if (!disposed) pumpQueue();
          };
          im.addEventListener("load", resume);
          im.addEventListener("error", resume);
        }
      }
    }
    return {
      crossOrigin: first ? first.crossOrigin : null,
      referrerPolicy: first ? first.referrerPolicy || "" : "",
      currentSrcs: imgs.map((i) => i.currentSrc || i.getAttribute("src") || "").filter(Boolean),
      spreadCount: imgs.length >= 2 ? 2 : 1,
      activeLoading,
    };
  }

  function drainIdleCropQueue() {
    idleHandle = 0;
    if (disposed || !settingsStore.get().cropBorders) {
      idleCropQueue.clear();
      return;
    }
    const hint = getActiveImgHint();
    const waitMs = hint.activeLoading ? 250 : idlePauseUntil - Date.now();
    if (waitMs > 0) {
      if (!idleDelayTimer) {
        idleDelayTimer = window.setTimeout(() => {
          idleDelayTimer = 0;
          if (!disposed && idleCropQueue.size > 0 && !idleHandle) {
            idleHandle = scheduleIdle(drainIdleCropQueue);
          }
        }, waitMs + 20);
      }
      return;
    }
    const nextUrl = idleCropQueue.values().next().value;
    if (!nextUrl) return;
    idleCropQueue.delete(nextUrl);

    if (!cropBorders.hasCache(nextUrl)) {
      const im = decodedPool.get(nextUrl);
      if (im && im.complete && im.naturalWidth > 0) {
        try {
          cropBorders.preAnalyze(im, nextUrl);
        } catch {
          // Ignore individual crop analysis errors.
        }
      }
    }

    if (idleCropQueue.size > 0) {
      idleHandle = scheduleIdle(drainIdleCropQueue);
    }
  }

  function enqueueIdleCrop(url) {
    if (!settingsStore.get().cropBorders || cropBorders.hasCache(url)) return;
    if (!decodedPool.has(url)) return;
    idleCropQueue.add(url);
    if (!idleHandle && !idleDelayTimer) {
      idleHandle = scheduleIdle(drainIdleCropQueue);
    }
  }

  function abortInflightEntry(entry) {
    if (!entry || entry.aborted) return;
    entry.aborted = true;
    try {
      entry.im.src = "";
    } catch {
      // Ignore cleanup errors.
    }
  }

  function abortAllInflight() {
    for (const entry of inflight.values()) {
      abortInflightEntry(entry);
    }
    inflight.clear();
  }

  function pruneStaleInflight(activeAbsSet) {
    if (inflight.size === 0) return;
    const keepSet = new Set(desiredUrls);
    for (const [url, entry] of Array.from(inflight.entries())) {
      if (keepSet.has(url)) continue;
      // Never abort a download that the user just navigated onto; let the browser reuse it.
      inflight.delete(url);
      if (!activeAbsSet.has(url)) {
        abortInflightEntry(entry);
      }
    }
  }

  function trimPool() {
    const keepSet = new Set(desiredUrls);
    while (decodedPool.size > MAX_POOL_SIZE) {
      let evictKey = null;
      for (const k of decodedPool.keys()) {
        if (!keepSet.has(k)) {
          evictKey = k;
          break;
        }
      }
      if (!evictKey) {
        evictKey = decodedPool.keys().next().value;
      }
      decodedPool.delete(evictKey);
      idleCropQueue.delete(evictKey);
    }
  }

  function preloadOne(url, hint) {
    const im = new Image();
    const entry = { im, aborted: false };
    inflight.set(url, entry);
    im.decoding = "async";
    if (hint.crossOrigin) im.crossOrigin = hint.crossOrigin;
    if (hint.referrerPolicy) im.referrerPolicy = hint.referrerPolicy;

    const onReady = () => {
      if (inflight.get(url) === entry) inflight.delete(url);
      if (entry.aborted || disposed) return;
      failedUrls.delete(url);
      decodedPool.set(url, im);
      trimPool();
      enqueueIdleCrop(url);
      pumpQueue();
    };

    const onFail = () => {
      if (inflight.get(url) === entry) inflight.delete(url);
      if (entry.aborted || disposed) return;
      const prev = failedUrls.get(url);
      failedUrls.set(url, { count: (prev ? prev.count : 0) + 1, retryAt: Date.now() + 15000 });
      pumpQueue();
    };

    im.src = url;
    if (typeof im.decode === "function") {
      im.decode()
        .then(onReady)
        .catch(() => {
          if (entry.aborted || disposed) return;
          if (im.complete && im.naturalWidth > 0) {
            onReady();
          } else {
            onFail();
          }
        });
    } else if (im.complete && im.naturalWidth > 0) {
      onReady();
    } else {
      im.addEventListener("load", onReady, { once: true });
      im.addEventListener("error", onFail, { once: true });
    }
  }

  function pumpQueue() {
    if (disposed) return;
    if (isReaderContinuousMode()) {
      abortAllInflight();
      return;
    }
    const hint = getActiveImgHint();
    const activeAbsSet = new Set(hint.currentSrcs.map(resolveAbsoluteUrl));
    // Cancel stale off-window downloads so rapid clicks don't starve the live page.
    pruneStaleInflight(activeAbsSet);
    // Let the currently visible page finish downloading before starting new preloads.
    if (hint.activeLoading) return;
    if (inflight.size >= MAX_CONCURRENT) return;
    const now = Date.now();
    for (const url of desiredUrls) {
      if (inflight.size >= MAX_CONCURRENT) break;
      if (decodedPool.has(url)) {
        // Refresh LRU order & ensure idle crop analysis is scheduled if toggled on later.
        const im = decodedPool.get(url);
        decodedPool.delete(url);
        decodedPool.set(url, im);
        enqueueIdleCrop(url);
        continue;
      }
      if (inflight.has(url)) continue;
      const fail = failedUrls.get(url);
      if (fail && (fail.count >= 2 || now < fail.retryAt)) continue;
      preloadOne(url, hint);
    }
  }

  function collectCandidateUrls() {
    if (isReaderContinuousMode()) return [];
    const bridge = getReaderBridge();
    const pages = Array.isArray(bridge?.pages) ? bridge.pages : null;
    if (!pages || pages.length === 0) return [];

    if (pages !== cachedPagesRef) {
      cachedPagesRef = pages;
      cachedValidUrls = new Array(pages.length);
      for (let i = 0; i < pages.length; i += 1) {
        const p = pages[i];
        cachedValidUrls[i] = p && typeof p.url === "string" ? resolveAbsoluteUrl(p.url) : "";
      }
    }
    const validUrls = cachedValidUrls;
    if (!validUrls.some(Boolean)) return [];

    const hint = getActiveImgHint();
    let baseIdx = getBridgePageIndex();
    if (baseIdx === null && hint.currentSrcs.length > 0) {
      const liveAbs = resolveAbsoluteUrl(hint.currentSrcs[0]);
      const foundIdx = validUrls.indexOf(liveAbs);
      if (foundIdx >= 0) baseIdx = foundIdx;
    }
    if (baseIdx === null) {
      const pNum = readCurrentPageNumber();
      if (pNum !== null && pNum >= 1) baseIdx = pNum - 1;
    }
    if (baseIdx === null) baseIdx = 0;

    const offsets = [];
    const startAhead = hint.spreadCount;
    for (let d = startAhead; d <= startAhead + AHEAD_COUNT - 1; d += 1) {
      offsets.push(d);
    }
    for (let d = 1; d <= BEHIND_COUNT; d += 1) {
      offsets.push(-d);
    }

    const out = [];
    const seen = new Set(hint.currentSrcs.map(resolveAbsoluteUrl));
    for (const off of offsets) {
      const idx = baseIdx + off;
      if (idx < 0 || idx >= validUrls.length) continue;
      const url = validUrls[idx];
      if (!url || seen.has(url)) continue;
      seen.add(url);
      out.push(url);
    }
    return out;
  }

  function refresh() {
    if (disposed) return;
    const bridge = getReaderBridge();
    const key = bridge?.pagesSessionKey || "";
    if (key !== lastSessionKey) {
      lastSessionKey = key;
      abortAllInflight();
      decodedPool.clear();
      failedUrls.clear();
      idleCropQueue.clear();
      cachedPagesRef = null;
      cachedValidUrls = [];
      desiredUrls = [];
      lastDesiredKey = "";
    }
    desiredUrls = collectCandidateUrls();
    const nextDesiredKey = desiredUrls.join("|");
    if (nextDesiredKey !== lastDesiredKey) {
      lastDesiredKey = nextDesiredKey;
      // Delay idle crop canvas readbacks while actively turning pages.
      idlePauseUntil = Date.now() + IDLE_CROP_COOLDOWN_MS;
    }
    pumpQueue();
  }

  const onPages = () => refresh();
  const unsubSettings = settingsStore.subscribe(() => {
    if (settingsStore.get().cropBorders) {
      for (const url of desiredUrls) {
        enqueueIdleCrop(url);
      }
    } else {
      idleCropQueue.clear();
      cancelPendingIdle();
    }
  });

  window.addEventListener(BRIDGE_PAGES_EVENT, onPages);

  return {
    refresh,
    onBridgeContext: refresh,
    isDecoded(rawUrl) {
      if (!rawUrl) return false;
      const abs = resolveAbsoluteUrl(rawUrl);
      const im = decodedPool.get(abs);
      return Boolean(im && im.complete && im.naturalWidth > 0);
    },
    reset() {
      abortAllInflight();
      decodedPool.clear();
      failedUrls.clear();
      idleCropQueue.clear();
      cachedPagesRef = null;
      cachedValidUrls = [];
      desiredUrls = [];
      lastDesiredKey = "";
      lastSessionKey = "";
      idlePauseUntil = 0;
      cancelPendingIdle();
    },
    destroy() {
      disposed = true;
      window.removeEventListener(BRIDGE_PAGES_EVENT, onPages);
      unsubSettings();
      abortAllInflight();
      cancelPendingIdle();
      decodedPool.clear();
      failedUrls.clear();
      idleCropQueue.clear();
      cachedPagesRef = null;
      cachedValidUrls = [];
    },
  };
}

// ── Split Wide / Double Pages (Mihon dualPageSplit parity) ──────────────────
function createDualPageSplitController(settingsStore, cropBorders, filters, fitTracker) {
  const ZERO_INFO = { status: "none", topFrac: 0, rightFrac: 0, bottomFrac: 0, leftFrac: 0 };
  const stages = new Map(); // viewEl -> { stage, slot, imgEl, tintEl, sig, snapshotItem }
  const pendingTimers = new WeakMap(); // img -> timeoutId
  const watchedLoadImgs = new WeakSet();
  let activeSrc = "";
  let activeSide = "";
  let activeHalf = 0; // 0 = first reading-order half, 1 = second reading-order half
  let lastTurnDir = "forward"; // "forward" | "backward"
  let lastPageIndex = null;
  let lastSeenPageNum = null;
  let enteredAwaitingBridge = false;
  let enteredAt = 0;
  let userSteppedCurrent = false;
  let settledListener = null;
  let halfStepListener = null;
  let pillEl = null;
  let resizeRaf = 0;
  let disposed = false;

  function notifySettled() {
    if (disposed || typeof settledListener !== "function") return;
    try {
      settledListener();
    } catch {
      // Ignore listener errors.
    }
  }

  function clearPending(img) {
    const t = pendingTimers.get(img);
    if (t) {
      window.clearTimeout(t);
      pendingTimers.delete(img);
    }
    if (img.hasAttribute("data-bmr-split-pending")) {
      img.removeAttribute("data-bmr-split-pending");
    }
  }

  function markPending(img, maxWaitMs = 1200) {
    if (!img) return;
    if (img.hasAttribute("data-bmr-split-pending")) return;
    img.setAttribute("data-bmr-split-pending", "");
    const existing = pendingTimers.get(img);
    if (existing) window.clearTimeout(existing);
    const tid = window.setTimeout(() => {
      pendingTimers.delete(img);
      img.removeAttribute("data-bmr-split-pending");
    }, maxWaitMs);
    pendingTimers.set(img, tid);
  }

  function watchImgLoad(img) {
    if (!img || watchedLoadImgs.has(img)) return;
    watchedLoadImgs.add(img);
    img.addEventListener("load", () => {
      if (disposed) return;
      apply();
      if (cropBorders && settingsStore.get().cropBorders) cropBorders.apply();
      notifySettled();
    });
    img.addEventListener("error", () => {
      if (disposed) return;
      clearPending(img);
      notifySettled();
    });
  }

  function ensurePill() {
    if (pillEl && pillEl.isConnected) return pillEl;
    const el = document.createElement("div");
    el.setAttribute("data-bmr-root", "");
    el.setAttribute("data-bmr-split-pill", "");
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
    pillEl = el;
    return el;
  }

  function hidePill() {
    if (pillEl) {
      pillEl.remove();
      pillEl = null;
    }
  }

  function resolveImgSrc(img) {
    if (!img) return { src: "", swapping: false };
    const rawAttr = (img.getAttribute("src") || "").trim();
    let attrSrc = rawAttr;
    if (rawAttr && !rawAttr.startsWith("data:") && !rawAttr.startsWith("blob:")) {
      try {
        attrSrc = new URL(rawAttr, window.location.href).href;
      } catch {
        attrSrc = rawAttr;
      }
    }
    const curSrc = img.currentSrc || "";
    const hasSrcset = img.hasAttribute("srcset");
    const swapping = Boolean(attrSrc && curSrc && !hasSrcset && attrSrc !== curSrc);
    return { src: swapping ? attrSrc : curSrc || attrSrc, swapping };
  }

  function clearStage(viewEl) {
    const entry = stages.get(viewEl);
    if (entry) {
      if (entry.stage && entry.stage.parentElement) entry.stage.remove();
      stages.delete(viewEl);
    }
    if (viewEl) {
      if (viewEl.hasAttribute("data-bmr-split-active")) {
        viewEl.removeAttribute("data-bmr-split-active");
      }
      for (const stale of viewEl.querySelectorAll("[data-bmr-split-stage]")) {
        stale.remove();
      }
    }
  }

  function ensureStage(viewEl) {
    let entry = stages.get(viewEl);
    if (entry && entry.stage.isConnected && entry.stage.parentElement === viewEl) return entry;
    clearStage(viewEl);

    const stage = document.createElement("div");
    stage.setAttribute("data-bmr-root", "");
    stage.setAttribute("data-bmr-split-stage", "");
    stage.setAttribute("aria-hidden", "true");

    const slot = document.createElement("div");
    slot.setAttribute("data-bmr-split-slot", "");
    const imgEl = document.createElement("img");
    imgEl.alt = "";
    imgEl.decoding = "auto";
    imgEl.draggable = false;
    slot.appendChild(imgEl);
    stage.appendChild(slot);
    viewEl.appendChild(stage);

    entry = { stage, slot, imgEl, tintEl: null, sig: "", snapshotItem: null };
    stages.set(viewEl, entry);
    return entry;
  }

  function syncStageTint(entry) {
    const needTint = Boolean(filters && typeof filters.layerCoversStages === "function" && !filters.layerCoversStages());
    if (needTint) {
      if (!entry.tintEl || !entry.tintEl.isConnected) {
        const tint = document.createElement("div");
        tint.setAttribute("data-bmr-root", "");
        tint.setAttribute("data-bmr-stage-color-layer", "");
        tint.setAttribute("aria-hidden", "true");
        entry.stage.appendChild(tint);
        entry.tintEl = tint;
      }
    } else if (entry.tintEl) {
      entry.tintEl.remove();
      entry.tintEl = null;
    }
  }

  function resolveHalfSide(half, rtl, invert) {
    // Matches Mihon PageImageProcessing.kt splitInHalf verbatim.
    let side = half === 0 ? (rtl ? "right" : "left") : rtl ? "left" : "right";
    if (invert) side = side === "right" ? "left" : "right";
    return side;
  }

  function renderStage(view, img, src, viewRect) {
    const s = settingsStore.get();
    const rtl = getBridgeDirection() ?? detectRtlFromDom() ?? false;
    const invert = Boolean(s.invertDoublePages);
    const side = resolveHalfSide(activeHalf, rtl, invert);
    const fitMode = fitTracker
      ? fitTracker.detect(view, img, viewRect, false, Boolean(img.closest("[data-bmr-zoom-target]")))
      : "page";
    const info =
      s.cropBorders && cropBorders && typeof cropBorders.getCropInfo === "function"
        ? cropBorders.getCropInfo(img, src) || ZERO_INFO
        : ZERO_INFO;

    const li = info.status === "ok" ? info : ZERO_INFO;
    const dpr = window.devicePixelRatio || 1;
    const stageSig = [
      src,
      side,
      fitMode,
      dpr,
      `${Math.round(viewRect.width)}x${Math.round(viewRect.height)}`,
      `${li.topFrac.toFixed(4)}:${li.rightFrac.toFixed(4)}:${li.bottomFrac.toFixed(4)}:${li.leftFrac.toFixed(4)}`,
      s.cropBorders ? 1 : 0,
      filters && typeof filters.layerCoversStages === "function" && !filters.layerCoversStages() ? 1 : 0,
    ].join("|");

    const entry = ensureStage(view);
    if (entry.sig === stageSig && view.hasAttribute("data-bmr-split-active")) {
      return;
    }

    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    const contentLeft = li.leftFrac;
    const contentRight = li.rightFrac;
    const contentTop = li.topFrac;
    const contentBottom = li.bottomFrac;
    const contentWFrac = Math.max(0.1, 1 - contentLeft - contentRight);
    const contentHFrac = Math.max(0.1, 1 - contentTop - contentBottom);

    // Split the (optionally cropped) wide image evenly down the center.
    const halfWFrac = contentWFrac / 2;
    const hLeftFrac = side === "left" ? contentLeft : contentLeft + halfWFrac;
    const hTopFrac = contentTop;

    const halfNatW = nw * halfWFrac;
    const halfNatH = nh * contentHFrac;

    const stageW = Math.max(1, viewRect.width);
    const stageH = Math.max(1, viewRect.height);

    let slotW;
    let slotH;
    if (fitMode === "width") {
      slotW = stageW;
      slotH = (halfNatH / halfNatW) * stageW;
    } else if (fitMode === "height") {
      slotH = stageH;
      slotW = (halfNatW / halfNatH) * stageH;
    } else if (fitMode === "original") {
      slotW = halfNatW;
      slotH = halfNatH;
    } else if (fitMode === "stretch") {
      slotW = stageW;
      slotH = stageH;
    } else {
      const scale = Math.min(stageW / halfNatW, stageH / halfNatH);
      slotW = halfNatW * scale;
      slotH = halfNatH * scale;
    }

    const drawSlotW = Math.max(1, Math.round(slotW * dpr) / dpr);
    const drawSlotH = Math.max(1, Math.round(slotH * dpr) / dpr);
    const slotLeft = Math.round(((stageW - drawSlotW) / 2) * dpr) / dpr;
    const slotTop = Math.round(((stageH - drawSlotH) / 2) * dpr) / dpr;

    const fullW = drawSlotW / halfWFrac;
    const fullH = drawSlotH / contentHFrac;

    entry.stage.style.left = "0px";
    entry.stage.style.top = "0px";
    entry.stage.style.width = `${stageW}px`;
    entry.stage.style.height = `${stageH}px`;

    if (entry.imgEl.getAttribute("src") !== src) {
      entry.imgEl.src = src;
    }
    entry.slot.style.left = `${slotLeft}px`;
    entry.slot.style.top = `${slotTop}px`;
    entry.slot.style.width = `${drawSlotW}px`;
    entry.slot.style.height = `${drawSlotH}px`;
    entry.imgEl.style.left = `${-hLeftFrac * fullW}px`;
    entry.imgEl.style.top = `${-hTopFrac * fullH}px`;
    entry.imgEl.style.width = `${fullW}px`;
    entry.imgEl.style.height = `${fullH}px`;

    syncStageTint(entry);
    entry.snapshotItem = {
      src,
      left: viewRect.left + slotLeft - hLeftFrac * fullW,
      top: viewRect.top + slotTop - hTopFrac * fullH,
      width: fullW,
      height: fullH,
      visibleRect: {
        left: viewRect.left + slotLeft,
        top: viewRect.top + slotTop,
        width: drawSlotW,
        height: drawSlotH,
      },
      objectFit: "fill",
      objectPosition: "50% 50%",
      borderRadius: "0px",
      boxShadow: "none",
      clipPath: `inset(${(hTopFrac * 100).toFixed(4)}% ${((1 - hLeftFrac - halfWFrac) * 100).toFixed(4)}% ${((1 - hTopFrac - contentHFrac) * 100).toFixed(4)}% ${(hLeftFrac * 100).toFixed(4)}%)`,
      transform: "none",
    };
    entry.sig = stageSig;
    activeSide = side;

    if (!view.hasAttribute("data-bmr-split-active")) {
      view.setAttribute("data-bmr-split-active", "");
    }
  }

  function clearAll() {
    for (const v of Array.from(stages.keys())) {
      clearStage(v);
    }
    for (const stale of document.querySelectorAll("[data-bmr-split-stage]")) {
      stale.remove();
    }
    for (const v of document.querySelectorAll("[data-bmr-split-active]")) {
      v.removeAttribute("data-bmr-split-active");
    }
    for (const img of document.querySelectorAll("[data-bmr-split-pending]")) {
      clearPending(img);
    }
    activeSrc = "";
    activeSide = "";
    activeHalf = 0;
    hidePill();
  }

  function apply() {
    if (disposed) return;
    const s = settingsStore.get();
    if (!s.dualPageSplit) {
      clearAll();
      return;
    }

    const views = document.querySelectorAll(PAGED_VIEW_SELECTOR);
    for (const v of Array.from(stages.keys())) {
      if (!v.isConnected) clearStage(v);
    }

    let anyActive = false;
    for (const view of views) {
      if (hasPagedViewEndOverlay(view)) {
        clearStage(view);
        continue;
      }
      const imgs = getVisiblePagedImages(view);
      if (imgs.length !== 1) {
        clearStage(view);
        for (const img of imgs) clearPending(img);
        continue;
      }
      const img = imgs[0];
      watchImgLoad(img);
      const si = resolveImgSrc(img);
      const src = si.src;
      if (!src || si.swapping || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        // Keep the raw full wide image hidden while swapping/loading so it never flashes.
        if (src) markPending(img);
        clearStage(view);
        continue;
      }
      // Mihon ImageUtil.isWideImage: naturalWidth > naturalHeight.
      if (img.naturalWidth <= img.naturalHeight) {
        clearStage(view);
        clearPending(img);
        continue;
      }

      if (src !== activeSrc) {
        activeSrc = src;
        userSteppedCurrent = false;
        const livePageNum = readCurrentPageNumber();
        const curIdx = getBridgePageIndex();
        if (livePageNum !== null && lastSeenPageNum !== null && livePageNum !== lastSeenPageNum) {
          lastTurnDir = livePageNum > lastSeenPageNum ? "forward" : "backward";
          enteredAwaitingBridge = false;
        } else {
          enteredAwaitingBridge = curIdx === lastPageIndex;
        }
        enteredAt = Date.now();
        activeHalf = lastTurnDir === "backward" ? 1 : 0;
        if (livePageNum !== null) lastSeenPageNum = livePageNum;
      }

      const viewRect = view.getBoundingClientRect();
      if (viewRect.width <= 1 || viewRect.height <= 1) continue;
      renderStage(view, img, src, viewRect);
      clearPending(img);
      anyActive = true;
    }

    if (anyActive && s.showPageNumber) {
      const pill = ensurePill();
      pill.textContent = `Split ${activeHalf + 1} / 2`;
    } else {
      hidePill();
      if (!anyActive) {
        activeSrc = "";
        activeSide = "";
        enteredAwaitingBridge = false;
        const livePageNum = readCurrentPageNumber();
        if (livePageNum !== null) lastSeenPageNum = livePageNum;
      }
    }
  }

  function scheduleApply() {
    if (resizeRaf) return;
    resizeRaf = window.requestAnimationFrame(() => {
      resizeRaf = 0;
      apply();
    });
  }

  function isActive() {
    return Boolean(
      settingsStore.get().dualPageSplit &&
        activeSrc &&
        document.querySelector(`${PAGED_VIEW_SELECTOR}[data-bmr-split-active]`)
    );
  }

  function noteTurnIntent(isForward) {
    lastTurnDir = isForward ? "forward" : "backward";
  }

  function tryStepHalf(isForward) {
    if (!isActive()) return false;
    if (isForward && activeHalf === 0) {
      activeHalf = 1;
      userSteppedCurrent = true;
      enteredAwaitingBridge = false;
      lastTurnDir = "forward";
      apply();
      if (typeof halfStepListener === "function") halfStepListener("next");
      return true;
    }
    if (!isForward && activeHalf === 1) {
      activeHalf = 0;
      userSteppedCurrent = true;
      enteredAwaitingBridge = false;
      lastTurnDir = "backward";
      apply();
      if (typeof halfStepListener === "function") halfStepListener("prev");
      return true;
    }
    lastTurnDir = isForward ? "forward" : "backward";
    return false;
  }

  function isViewReady(viewEl) {
    if (!settingsStore.get().dualPageSplit || !viewEl) return true;
    const imgs = getVisiblePagedImages(viewEl);
    if (imgs.length !== 1) return true;
    const img = imgs[0];
    const si = resolveImgSrc(img);
    if (si.swapping || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
      return false;
    }
    if (img.naturalWidth > img.naturalHeight) {
      return viewEl.hasAttribute("data-bmr-split-active");
    }
    return true;
  }

  function getSnapshotItem(viewEl) {
    if (!settingsStore.get().dualPageSplit || !viewEl) return null;
    const entry = stages.get(viewEl);
    if (
      !entry ||
      !entry.stage.isConnected ||
      !viewEl.hasAttribute("data-bmr-split-active") ||
      !entry.snapshotItem
    ) {
      return null;
    }
    return {
      item: entry.snapshotItem,
      sig: `${activeSrc}#split:${activeHalf}:${activeSide}`,
    };
  }

  function markPendingOnSwap(img) {
    if (!settingsStore.get().dualPageSplit || !img) return;
    watchImgLoad(img);
    const si = resolveImgSrc(img);
    if (!si.src) return;
    if (!si.swapping && img.complete && img.naturalWidth > 0 && si.src === activeSrc) return;
    markPending(img);
  }

  function onBridgeContext(ctx) {
    const idx = typeof ctx?.pageIndex === "number" ? ctx.pageIndex : null;
    if (idx !== null && lastPageIndex !== null && idx !== lastPageIndex) {
      const nextDir = idx > lastPageIndex ? "forward" : "backward";
      lastTurnDir = nextDir;
      lastSeenPageNum = idx + 1;
      // Fix race where React swapped <img src> onto a wide page before ReaderBridge fired useEffect.
      if (
        enteredAwaitingBridge &&
        !userSteppedCurrent &&
        Date.now() - enteredAt < 1500 &&
        isActive()
      ) {
        enteredAwaitingBridge = false;
        const wantHalf = nextDir === "backward" ? 1 : 0;
        if (activeHalf !== wantHalf) {
          activeHalf = wantHalf;
          apply();
        }
      } else {
        enteredAwaitingBridge = false;
      }
    }
    if (idx !== null) lastPageIndex = idx;
  }

  function reset() {
    lastPageIndex = null;
    lastSeenPageNum = null;
    enteredAwaitingBridge = false;
    userSteppedCurrent = false;
    lastTurnDir = "forward";
    clearAll();
  }

  function destroy() {
    disposed = true;
    settledListener = null;
    halfStepListener = null;
    if (resizeRaf) {
      window.cancelAnimationFrame(resizeRaf);
      resizeRaf = 0;
    }
    clearAll();
  }

  return {
    apply,
    scheduleApply,
    clearAll,
    reset,
    destroy,
    isActive,
    isViewReady,
    getSnapshotItem,
    markPendingOnSwap,
    setSettledListener(fn) {
      settledListener = typeof fn === "function" ? fn : null;
    },
    setHalfStepListener(fn) {
      halfStepListener = typeof fn === "function" ? fn : null;
    },
    noteTurnIntent,
    tryStepHalf,
    onBridgeContext,
  };
}

// ── Navigate Pan + Split-Turn Coordinator (Mihon PagerViewer parity) ────────
function createNavigatePanController(settingsStore, zoomStore, dualPageSplit, cropBorders = null) {
  let nativePanRaf = 0;
  let bypassKey = false;

  function cancelNativePan() {
    if (nativePanRaf) {
      window.cancelAnimationFrame(nativePanRaf);
      nativePanRaf = 0;
    }
  }

  function findScroller(axis) {
    const pagedView = document.querySelector(PAGED_VIEW_SELECTOR);
    if (!pagedView) return null;
    const isScrollable = (el) => {
      if (!(el instanceof Element) || el.closest("[data-bmr-root]")) return false;
      if (axis === "x") {
        if (el.scrollWidth <= el.clientWidth + 2) return false;
        const ox = window.getComputedStyle(el).overflowX;
        return ox === "auto" || ox === "scroll" || ox === "overlay" || el === pagedView;
      }
      if (el.scrollHeight <= el.clientHeight + 2) return false;
      const oy = window.getComputedStyle(el).overflowY;
      return oy === "auto" || oy === "scroll" || oy === "overlay" || el === pagedView;
    };
    let node = pagedView;
    for (let i = 0; i < 6 && node && node !== document.body; i += 1) {
      if (isScrollable(node)) return node;
      node = node.parentElement;
    }
    // Also check descendants inside paged-view for inner scroll containers.
    for (const child of pagedView.querySelectorAll("div, section, main")) {
      if (isScrollable(child)) return child;
    }
    return null;
  }

  function getScrollBoundsX(scroller) {
    const maxX = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    const isRtl = window.getComputedStyle(scroller).direction === "rtl";
    return isRtl ? { min: -maxX, max: 0, maxX } : { min: 0, max: maxX, maxX };
  }

  function canPanNative(dir) {
    const scroller = findScroller("x");
    if (!scroller) return false;
    const b = getScrollBoundsX(scroller);
    if (b.maxX <= 1) return false;
    return dir === "left" ? scroller.scrollLeft > b.min + 1 : scroller.scrollLeft < b.max - 1;
  }

  function canPanNativeVertical(dir) {
    const scroller = findScroller("y");
    if (!scroller) return false;
    const maxY = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    if (maxY <= 1) return false;
    return dir === "up" ? scroller.scrollTop > 1 : scroller.scrollTop < maxY - 1;
  }

  function animateNativeScroll2D(scrollerX, targetLeft, scrollerY, targetTop) {
    const startLeft = scrollerX ? scrollerX.scrollLeft : 0;
    const startTop = scrollerY ? scrollerY.scrollTop : 0;
    const dx = scrollerX ? targetLeft - startLeft : 0;
    const dy = scrollerY ? targetTop - startTop : 0;
    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return false;
    cancelNativePan();
    const startAt = performance.now();
    const DURATION_MS = 250; // Matches Mihon ReaderPageImageView.pan (250ms EASE_OUT_QUAD).
    const tick = (now) => {
      const t = clamp((now - startAt) / DURATION_MS, 0, 1);
      const eased = 1 - (1 - t) * (1 - t);
      if (scrollerX && Math.abs(dx) > 1) scrollerX.scrollLeft = startLeft + dx * eased;
      if (scrollerY && Math.abs(dy) > 1) scrollerY.scrollTop = startTop + dy * eased;
      if (t < 1) {
        nativePanRaf = window.requestAnimationFrame(tick);
      } else {
        nativePanRaf = 0;
      }
    };
    nativePanRaf = window.requestAnimationFrame(tick);
    return true;
  }

  function panNativeReadingOrder(dir, isForward, rtl) {
    const sx = findScroller("x");
    const sy = findScroller("y");
    if (!sx && !sy) return false;
    const bx = sx ? getScrollBoundsX(sx) : null;
    const isRtlDomX = sx ? window.getComputedStyle(sx).direction === "rtl" : false;
    const overflowX = bx && bx.maxX > 1 ? bx.maxX : 0;
    const overflowY = sy ? Math.max(0, sy.scrollHeight - sy.clientHeight) : 0;
    if (overflowX <= CAM_EDGE_EPS_PX && overflowY <= CAM_EDGE_EPS_PX) return false;

    const backend = {
      getReadingState: (dirRtl) => {
        let u = 0;
        if (sx && overflowX > 0) {
          // Canonical offset from left in [0, maxX], handling Chromium negative RTL scrollLeft.
          const fromLeft = isRtlDomX ? bx.maxX + sx.scrollLeft : sx.scrollLeft;
          u = clamp(dirRtl ? (bx.maxX - fromLeft) / bx.maxX : fromLeft / bx.maxX, 0, 1);
        }
        const v = sy && overflowY > 0 ? clamp(sy.scrollTop / overflowY, 0, 1) : 0;
        return {
          u,
          v,
          overflowX,
          overflowY,
          vpW: sx ? sx.clientWidth : 1,
          vpH: sy ? sy.clientHeight : 1,
        };
      },
      setReadingState: (nextU, nextV, dirRtl) => {
        let targetLeft = sx ? sx.scrollLeft : 0;
        if (sx && overflowX > 0) {
          const fromLeft = dirRtl ? (1 - nextU) * bx.maxX : nextU * bx.maxX;
          targetLeft = isRtlDomX ? fromLeft - bx.maxX : fromLeft;
        }
        const targetTop = sy && overflowY > 0 ? nextV * overflowY : 0;
        animateNativeScroll2D(sx, targetLeft, sy, targetTop);
      },
    };
    return stepReadingOrder(backend, isForward, rtl);
  }

  function shouldInterceptTap() {
    const s = settingsStore.get();
    if (s.dualPageSplit && dualPageSplit.isActive()) return true;
    if (
      s.navigateToPan &&
      ((cropBorders && cropBorders.hasActiveCamera()) ||
        zoomStore.canPanHorizontal("left") ||
        zoomStore.canPanHorizontal("right") ||
        zoomStore.canPanVertical("up") ||
        zoomStore.canPanVertical("down") ||
        canPanNative("left") ||
        canPanNative("right") ||
        canPanNativeVertical("up") ||
        canPanNativeVertical("down"))
    ) {
      return true;
    }
    return false;
  }

  function tryHandleTurn(dir, rtl = false) {
    const s = settingsStore.get();
    const isForward = rtl ? dir === "left" : dir === "right";
    const panRtl = s.navigatePanInvert ? !rtl : rtl;

    // 1. Unified crop camera stage (single & spread) takes priority with exact (u, v) even stops.
    if (s.navigateToPan && cropBorders && cropBorders.hasActiveCamera()) {
      if (cropBorders.tryStepCamera(isForward, rtl)) return true;
    } else if (s.navigateToPan) {
      // 2. Fallback for uncropped zoomStore / native scroll views using the same even-stop machine.
      if (zoomStore.panReadingOrder(dir, isForward, panRtl)) return true;
      if (panNativeReadingOrder(dir, isForward, panRtl)) return true;
    }

    // 3. Step halves of a split wide page before turning the underlying Caye page.
    if (s.dualPageSplit && dualPageSplit.tryStepHalf(isForward)) return true;

    dualPageSplit.noteTurnIntent(isForward);
    if (cropBorders) cropBorders.noteCamTurnIntent(isForward);
    return false;
  }

  function dispatchTurnKey(key) {
    bypassKey = true;
    try {
      dispatchReaderTurnKey(key);
    } finally {
      bypassKey = false;
    }
  }

  const onKeyDown = (event) => {
    if (bypassKey) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (!document.querySelector(PAGED_VIEW_SELECTOR)) return;
    if (hasOpenReaderDialogOrPopover()) return;
    const target = event.target instanceof Element ? event.target : null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }
    const dir = event.key === "ArrowLeft" ? "left" : "right";
    const rtl = getBridgeDirection() ?? detectRtlFromDom() ?? false;
    if (tryHandleTurn(dir, rtl)) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    }
  };

  window.addEventListener("keydown", onKeyDown, true);

  return {
    shouldInterceptTap,
    tryHandleTurn,
    dispatchTurnKey,
    setBypassZoomEvents(active) {
      zoomStore.setBypassEvents(active);
    },
    destroy() {
      cancelNativePan();
      window.removeEventListener("keydown", onKeyDown, true);
    },
  };
}

// ── Click / Tap Zones ───────────────────────────────────────────────────────
// Layouts are authored in LTR coordinates and mirrored horizontally in RTL.
function getZoneBoxes(mode, smaller, invert, rtl = false) {
  const edge = smaller ? 20 : 28;
  const band = smaller ? 20 : 28;
  const kindleTop = smaller ? 30 : 24;
  const swap = (action) => {
    if (!invert) return action;
    if (action === "prev") return "next";
    if (action === "next") return "prev";
    return action;
  };

  let boxes;
  if (mode === "left-right") {
    // 45/10/45 default, 35/30/35 with smaller edge zones.
    boxes = smaller
      ? [
          { left: 0, top: 0, width: 35, height: 100, action: "prev" },
          { left: 35, top: 0, width: 30, height: 100, action: "menu" },
          { left: 65, top: 0, width: 35, height: 100, action: "next" },
        ]
      : [
          { left: 0, top: 0, width: 45, height: 100, action: "prev" },
          { left: 45, top: 0, width: 10, height: 100, action: "menu" },
          { left: 55, top: 0, width: 45, height: 100, action: "next" },
        ];
  } else if (mode === "l-shaped") {
    // Top + left = prev, bottom + right = next, center = menu.
    boxes = [
      { left: 0, top: 0, width: 100, height: band, action: "prev" },
      { left: 0, top: band, width: edge, height: 100 - band * 2, action: "prev" },
      { left: edge, top: band, width: 100 - edge * 2, height: 100 - band * 2, action: "menu" },
      { left: 100 - edge, top: band, width: edge, height: 100 - band * 2, action: "next" },
      { left: 0, top: 100 - band, width: 100, height: band, action: "next" },
    ];
  } else if (mode === "kindle-ish") {
    // Top = menu, narrow left = prev, wide right = next.
    boxes = [
      { left: 0, top: 0, width: 100, height: kindleTop, action: "menu" },
      { left: 0, top: kindleTop, width: edge, height: 100 - kindleTop, action: "prev" },
      { left: edge, top: kindleTop, width: 100 - edge, height: 100 - kindleTop, action: "next" },
    ];
  } else {
    // "default" (consolidated Default / Edge / Off): left/right edge flips, wide center menu.
    boxes = [
      { left: 0, top: 0, width: edge, height: 100, action: "prev" },
      { left: edge, top: 0, width: 100 - edge * 2, height: 100, action: "menu" },
      { left: 100 - edge, top: 0, width: edge, height: 100, action: "next" },
    ];
  }

  return boxes.map((b) => ({
    left: rtl ? 100 - b.left - b.width : b.left,
    top: b.top,
    width: b.width,
    height: b.height,
    action: swap(b.action),
  }));
}

function shouldInterceptTapZones(s, navController = null) {
  if (s.tapZoneMode !== "default") return true;
  if (Boolean(s.tapZoneInvert || s.tapZoneSmaller)) return true;
  return Boolean(navController && navController.shouldInterceptTap());
}

function hasActiveZoomTransform(pagedView) {
  if (!pagedView || typeof DOMMatrix !== "function") return false;
  const nodes = [pagedView, ...pagedView.querySelectorAll("img, [data-slot='reader-page'], [data-slot='page-image']")];
  for (const el of nodes) {
    if (el.closest("[data-bmr-root]")) continue;
    const t = window.getComputedStyle(el).transform;
    if (!t || t === "none") continue;
    try {
      const m = new DOMMatrix(t);
      if (Math.hypot(m.a, m.b) > 1.02 || Math.hypot(m.c, m.d) > 1.02) return true;
    } catch {
      // Ignore unparseable transforms.
    }
  }
  return false;
}

function isPagedViewScrollable(pagedView) {
  if (pagedView?.closest("[data-bmr-can-pan]")) return true;
  let node = pagedView;
  for (let i = 0; i < 4 && node && node !== document.body; i += 1) {
    if (node.scrollWidth > node.clientWidth + 2 || node.scrollHeight > node.clientHeight + 2) {
      return true;
    }
    node = node.parentElement;
  }
  return hasActiveZoomTransform(pagedView);
}

function hasOpenReaderDialogOrPopover() {
  for (const el of document.querySelectorAll(OPEN_OVERLAY_SELECTOR)) {
    if (el.closest("[data-bmr-root]")) continue;
    if (el.getAttribute("data-state") === "closed") continue;
    if (el.hasAttribute("data-closed") || el.hasAttribute("hidden")) continue;
    if (el.getAttribute("aria-hidden") === "true") continue;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return true;
  }
  return false;
}

function isReaderChromeTarget(target, pagedView, viewRect) {
  if (target.closest(CHROME_TARGET_SELECTOR)) {
    return true;
  }
  const btn = target.closest("button, [role='button']");
  if (btn) {
    // Only intercept large invisible tap-zone overlays inside pagedView.
    if (!pagedView.contains(btn)) return true;
    const text = (btn.textContent || "").trim();
    if (text.length > 0) return true;
    const br = btn.getBoundingClientRect();
    const isOverlayBtn =
      viewRect.width > 0 &&
      viewRect.height > 0 &&
      br.width >= viewRect.width * 0.12 &&
      br.height >= viewRect.height * 0.25;
    if (!isOverlayBtn) return true;
  }
  return false;
}

function createTapZonesController(settingsStore, navController = null) {
  let downX = 0;
  let downY = 0;
  let hasDown = false;
  let activeTap = null; // { target, x, y, pointerId, scrollable, blocked }
  let bypassNext = false;
  let contextMenuPendingDismiss = false;
  let bypassClickForDismiss = false;
  let previewEl = null;
  let previewTimer = 0;

  function showPreview() {
    if (previewTimer) window.clearTimeout(previewTimer);
    if (previewEl) previewEl.remove();

    const s = settingsStore.get();
    const rtl = getBridgeDirection() ?? detectRtlFromDom() ?? false;
    const boxes = getZoneBoxes(s.tapZoneMode, s.tapZoneSmaller, s.tapZoneInvert, rtl);
    if (boxes.length === 0) return;

    const pagedView = document.querySelector(PAGED_VIEW_SELECTOR);
    const vRect = pagedView ? pagedView.getBoundingClientRect() : null;

    const wrap = document.createElement("div");
    wrap.setAttribute("data-bmr-root", "");
    wrap.setAttribute("data-bmr-zone-preview", "");
    if (vRect && vRect.width > 10 && vRect.height > 10) {
      wrap.style.left = `${vRect.left}px`;
      wrap.style.top = `${vRect.top}px`;
      wrap.style.width = `${vRect.width}px`;
      wrap.style.height = `${vRect.height}px`;
    } else {
      wrap.style.inset = "0";
    }

    for (const b of boxes) {
      const div = document.createElement("div");
      div.setAttribute("data-bmr-zone-box", b.action);
      div.style.left = `${b.left}%`;
      div.style.top = `${b.top}%`;
      div.style.width = `${b.width}%`;
      div.style.height = `${b.height}%`;
      div.textContent = b.action;
      wrap.appendChild(div);
    }

    // Place overlay strictly above reader-shell and strictly below the open settings popover.
    const popBody = document.querySelector("[data-bmr-popover-body]");
    let portalRoot = null;
    if (popBody) {
      let node = popBody;
      while (node && node.parentElement && node.parentElement !== document.body) {
        node = node.parentElement;
      }
      if (node && node.parentElement === document.body) portalRoot = node;
    }
    const shell = document.querySelector(READER_SHELL_SELECTOR);
    const shellZ = shell ? parseInt(window.getComputedStyle(shell).zIndex, 10) || 0 : 0;
    const popZ = portalRoot ? parseInt(window.getComputedStyle(portalRoot).zIndex, 10) || 0 : 0;

    if (portalRoot && (!shell || !portalRoot.contains(shell))) {
      wrap.style.zIndex = String(Math.max(shellZ, popZ, 50));
      document.body.insertBefore(wrap, portalRoot);
    } else {
      wrap.style.zIndex = String(Math.max(shellZ + 1, 9999));
      document.body.appendChild(wrap);
    }

    previewEl = wrap;
    previewTimer = window.setTimeout(() => {
      if (previewEl === wrap) {
        wrap.style.opacity = "0";
      }
      previewTimer = window.setTimeout(() => {
        if (previewEl === wrap) {
          wrap.remove();
          previewEl = null;
        }
        previewTimer = 0;
      }, 380);
    }, 1450);
  }

  function triggerMenuToggle(pagedView, rect) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const atPoint = document.elementFromPoint(cx, cy);
    const centerTarget =
      atPoint instanceof Element &&
      pagedView.contains(atPoint) &&
      !atPoint.closest("[data-bmr-root]")
        ? atPoint
        : pagedView;

    bypassNext = true;
    if (navController && typeof navController.setBypassZoomEvents === "function") {
      navController.setBypassZoomEvents(true);
    }
    try {
      const common = {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        button: 0,
        clientX: cx,
        clientY: cy,
      };
      if (typeof PointerEvent === "function") {
        centerTarget.dispatchEvent(new PointerEvent("pointerdown", { ...common, pointerId: 1, buttons: 1, isPrimary: true }));
        centerTarget.dispatchEvent(new PointerEvent("pointerup", { ...common, pointerId: 1, buttons: 0, isPrimary: true }));
      }
      centerTarget.dispatchEvent(new MouseEvent("click", { ...common, buttons: 0, detail: 1 }));
    } finally {
      if (navController && typeof navController.setBypassZoomEvents === "function") {
        navController.setBypassZoomEvents(false);
      }
      bypassNext = false;
    }
  }

  function resolveEligibleTap(event) {
    if (bypassNext) return null;
    const s = settingsStore.get();
    if (!shouldInterceptTapZones(s, navController)) return null;
    if (typeof event.button === "number" && event.button !== 0) return null;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return null;
    if (hasOpenReaderDialogOrPopover()) return null;

    const target = event.target instanceof Element ? event.target : null;
    if (!target) return null;

    const pagedView =
      target.closest(PAGED_VIEW_SELECTOR) ||
      (target.closest(READER_ROOT_SELECTOR) ? document.querySelector(PAGED_VIEW_SELECTOR) : null);
    if (!pagedView) return null;

    const rect = pagedView.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {
      return null;
    }
    if (isReaderChromeTarget(target, pagedView, rect)) return null;
    return { target, pagedView, rect, settings: s };
  }

  const onContextMenu = () => {
    activeTap = null;
    hasDown = false;
    contextMenuPendingDismiss = true;
    bypassClickForDismiss = false;
  };

  const onTapKeyDown = (event) => {
    if (event.key === "Escape") {
      contextMenuPendingDismiss = false;
      bypassClickForDismiss = false;
    }
  };

  const onWindowBlur = () => {
    activeTap = null;
    hasDown = false;
    contextMenuPendingDismiss = false;
    bypassClickForDismiss = false;
  };

  const onVisibilityChange = () => {
    if (document.visibilityState !== "visible") {
      activeTap = null;
      hasDown = false;
      contextMenuPendingDismiss = false;
      bypassClickForDismiss = false;
    }
  };

  // Block native pointer/mouse/touch handlers without preventDefault so click fires.
  const onPointerDown = (event) => {
    downX = event.clientX;
    downY = event.clientY;
    hasDown = true;
    activeTap = null;
    bypassClickForDismiss = false;

    if (contextMenuPendingDismiss) {
      if (event.button !== 2) {
        contextMenuPendingDismiss = false;
        bypassClickForDismiss = true;
      }
      return;
    }

    const info = resolveEligibleTap(event);
    if (!info) return;

    const scrollable = isPagedViewScrollable(info.pagedView);
    const shouldBlockDown = !scrollable;
    activeTap = {
      target: info.target,
      x: event.clientX,
      y: event.clientY,
      pointerId: typeof event.pointerId === "number" ? event.pointerId : null,
      scrollable,
      blockedDown: shouldBlockDown,
    };

    if (shouldBlockDown) {
      event.stopPropagation();
      event.stopImmediatePropagation();
    }
  };

  const onMouseDown = (event) => {
    if (bypassNext || !activeTap || !activeTap.blockedDown) return;
    event.stopPropagation();
    event.stopImmediatePropagation();
  };

  const onPointerUp = (event) => {
    if (bypassNext || !activeTap) return;
    if (activeTap.pointerId !== null && typeof event.pointerId === "number" && event.pointerId !== activeTap.pointerId) {
      return;
    }
    const dist = Math.hypot(event.clientX - activeTap.x, event.clientY - activeTap.y);
    if (dist > 8) {
      activeTap = null;
      return;
    }
    event.stopPropagation();
    event.stopImmediatePropagation();

    // Reset any internal drag tracking when pointerdown reached the host.
    if (!activeTap.blockedDown && typeof PointerEvent === "function") {
      bypassNext = true;
      try {
        activeTap.target.dispatchEvent(
          new PointerEvent("pointercancel", {
            bubbles: true,
            cancelable: false,
            composed: true,
            pointerId: activeTap.pointerId ?? 1,
            isPrimary: true,
          })
        );
      } finally {
        bypassNext = false;
      }
    }
  };

  const onMouseUp = (event) => {
    if (bypassNext || !activeTap) return;
    if (Math.hypot(event.clientX - activeTap.x, event.clientY - activeTap.y) > 8) {
      activeTap = null;
      return;
    }
    event.stopPropagation();
    event.stopImmediatePropagation();
  };

  const onTouchEnd = (event) => {
    if (bypassNext || !activeTap) return;
    const touch = event.changedTouches && event.changedTouches[0];
    if (touch && Math.hypot(touch.clientX - activeTap.x, touch.clientY - activeTap.y) > 8) {
      activeTap = null;
      return;
    }
    event.stopPropagation();
    event.stopImmediatePropagation();
  };

  const onPointerCancel = () => {
    if (bypassNext) return;
    activeTap = null;
    hasDown = false;
  };

  const onClick = (event) => {
    if (bypassNext) return;
    const hadDown = hasDown;
    hasDown = false;
    if (bypassClickForDismiss) {
      bypassClickForDismiss = false;
      activeTap = null;
      return;
    }
    // Leave keyboard-triggered clicks (Enter/Space) untouched.
    if (event.detail === 0) return;

    const info = resolveEligibleTap(event);
    activeTap = null;
    if (!info) return;

    // Ignore drag-to-pan gestures (only when pointerdown wasn't intercepted by zoomStore).
    if (hadDown && Math.hypot(event.clientX - downX, event.clientY - downY) > 8) return;

    const { pagedView, rect, settings: s } = info;
    const rtl = getBridgeDirection() ?? detectRtlFromDom() ?? false;
    const xPct = Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100));
    const boxes = getZoneBoxes(s.tapZoneMode, s.tapZoneSmaller, s.tapZoneInvert, rtl);
    const hit = boxes.find(
      (b) => xPct >= b.left && xPct <= b.left + b.width && yPct >= b.top && yPct <= b.top + b.height
    );
    if (!hit) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    if (hit.action === "menu") {
      triggerMenuToggle(pagedView, rect);
      return;
    }

    const isNext = hit.action === "next";
    const dir = isNext ? (rtl ? "left" : "right") : rtl ? "right" : "left";
    if (navController && navController.tryHandleTurn(dir, rtl)) return;
    const key = dir === "left" ? "ArrowLeft" : "ArrowRight";
    if (navController) navController.dispatchTurnKey(key);
    else dispatchReaderTurnKey(key);
  };

  window.addEventListener("contextmenu", onContextMenu, true);
  window.addEventListener("keydown", onTapKeyDown, true);
  window.addEventListener("blur", onWindowBlur);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("mousedown", onMouseDown, true);
  window.addEventListener("pointerup", onPointerUp, true);
  window.addEventListener("pointercancel", onPointerCancel, true);
  window.addEventListener("lostpointercapture", onPointerCancel, true);
  window.addEventListener("mouseup", onMouseUp, true);
  window.addEventListener("touchend", onTouchEnd, true);
  window.addEventListener("click", onClick, true);

  return {
    showPreview,
    destroy() {
      if (previewTimer) window.clearTimeout(previewTimer);
      if (previewEl) previewEl.remove();
      window.removeEventListener("contextmenu", onContextMenu, true);
      window.removeEventListener("keydown", onTapKeyDown, true);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("mousedown", onMouseDown, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerCancel, true);
      window.removeEventListener("lostpointercapture", onPointerCancel, true);
      window.removeEventListener("mouseup", onMouseUp, true);
      window.removeEventListener("touchend", onTouchEnd, true);
      window.removeEventListener("click", onClick, true);
    },
  };
}

// ── General Feature: Background Color ───────────────────────────────────────
function applyDocumentReaderBg(bg) {
  const html = document.documentElement;
  if (!html) return;
  if (!bg || bg === "auto") {
    html.removeAttribute("data-bmr-reader-bg");
  } else {
    html.setAttribute("data-bmr-reader-bg", bg);
  }
}

function applyBackgroundToRoot(rootEl, bg) {
  if (!rootEl) return;
  if (!bg || bg === "auto") {
    rootEl.removeAttribute("data-bmr-bg");
  } else {
    rootEl.setAttribute("data-bmr-bg", bg);
  }
}

function applyBackgroundAll(bg) {
  const roots = getReaderRoots();
  for (const root of roots) {
    applyBackgroundToRoot(root, bg);
  }
  applyDocumentReaderBg(roots.length > 0 ? bg : "auto");
}

// ── General Feature: Show / Hide Page Number ────────────────────────────────
function findPageNumberElements(scope) {
  const found = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_ELEMENT);
  let current = walker.nextNode();
  while (current) {
    if (!current.closest("[data-bmr-root]") && current.children.length === 0) {
      const text = (current.textContent || "").trim();
      if (PAGE_NUM_RE.test(text)) found.push(current);
    }
    current = walker.nextNode();
  }
  return found;
}

function syncPageNumberVisibility(show) {
  const scopes = document.querySelectorAll(BOTTOM_BAR_SELECTOR);
  const targets = scopes.length > 0 ? scopes : getReaderRoots();
  const seen = new Set();

  for (const scope of targets) {
    const els = findPageNumberElements(scope);
    for (const el of els) {
      seen.add(el);
      if (show) {
        el.removeAttribute("data-bmr-hide-page-num");
      } else {
        el.setAttribute("data-bmr-hide-page-num", "");
      }
    }
  }

  // Clean up any element that no longer matches.
  if (show) {
    const hidden = document.querySelectorAll("[data-bmr-hide-page-num]");
    for (const el of hidden) {
      if (!seen.has(el)) el.removeAttribute("data-bmr-hide-page-num");
    }
  }
}

// ── General Feature: Keep Screen On (Wake Lock API) ─────────────────────────
function createWakeLockController(page) {
  let sentinel = null;
  let wanted = false;
  let disposed = false;
  const supported =
    typeof navigator !== "undefined" &&
    Boolean(navigator.wakeLock) &&
    typeof navigator.wakeLock.request === "function";

  async function acquire() {
    if (!supported || disposed || !wanted) return;
    if (document.visibilityState !== "visible") return;
    if (!isInReader(page)) return;
    if (sentinel) return;
    try {
      const lock = await navigator.wakeLock.request("screen");
      if (disposed || !wanted || !isInReader(page)) {
        lock.release().catch(() => {});
        return;
      }
      sentinel = lock;
      sentinel.addEventListener("release", () => {
        if (sentinel === lock) sentinel = null;
      });
    } catch {
      sentinel = null;
    }
  }

  function release() {
    if (!sentinel) return;
    const old = sentinel;
    sentinel = null;
    old.release().catch(() => {});
  }

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      acquire();
    } else {
      release();
    }
  };

  document.addEventListener("visibilitychange", onVisibilityChange);

  return {
    isSupported: () => supported,
    sync(enabled) {
      wanted = Boolean(enabled);
      if (wanted && isInReader(page)) {
        acquire();
      } else {
        release();
      }
    },
    destroy() {
      disposed = true;
      wanted = false;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      release();
    },
  };
}

// ── General Feature: Auto-scroll (Continuous & Paged/Spread) ────────────────
function isReaderContinuousMode() {
  const mode = getReaderBridge()?.context?.mode;
  if (mode === "scroll" || mode === "continuous") return true;
  if (mode === "paged" || mode === "spread" || mode === "text") return false;
  const cont = document.querySelector('[data-slot="continuous-view"]');
  if (cont) {
    const rect = cont.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return true;
  }
  return false;
}

function isElementEffectivelyVisible(el) {
  if (!el) return false;
  if (el.closest('[aria-hidden="true"], [data-state="closed"], [data-open="false"], [hidden]')) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  if (
    rect.bottom <= 0 ||
    rect.right <= 0 ||
    rect.top >= window.innerHeight ||
    rect.left >= window.innerWidth
  ) {
    return false;
  }
  let node = el;
  for (let i = 0; i < 6 && node && node !== document.body; i += 1) {
    const style = window.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const opacity = parseFloat(style.opacity);
    if (Number.isFinite(opacity) && opacity <= 0.05) return false;
    node = node.parentElement;
  }
  return true;
}

function isReaderMenuVisible() {
  if (hasOpenReaderDialogOrPopover()) return true;
  for (const el of document.querySelectorAll(
    '[data-slot="reader-bar"], [data-slot="reader-bottom-bar"], [data-slot="reader-side-panel"]'
  )) {
    if (el.closest("[data-bmr-root]")) continue;
    if (isElementEffectivelyVisible(el)) return true;
  }
  return false;
}

function createAutoScrollController(page, settingsStore) {
  const USER_PAUSE_MS = 1500;
  const MENU_CACHE_MS = 120;
  let rafId = 0;
  let lastTs = 0;
  let scrollCarry = 0;
  let pagedElapsedMs = 0;
  let pausedUntil = 0;
  let lastPageIndex = null;
  let lastScroller = null;
  let menuVisibleCache = false;
  let menuCheckedAt = 0;
  let disposed = false;

  function invalidateMenuCache() {
    menuCheckedAt = 0;
  }

  function isMenuVisibleCached(now) {
    if (menuCheckedAt > 0 && now - menuCheckedAt < MENU_CACHE_MS) {
      return menuVisibleCache;
    }
    menuVisibleCache = isReaderMenuVisible();
    menuCheckedAt = now;
    return menuVisibleCache;
  }

  function findVerticalScroller() {
    if (lastScroller && lastScroller.isConnected && lastScroller.scrollHeight > lastScroller.clientHeight + 2) {
      return lastScroller;
    }
    const cont = document.querySelector('[data-slot="continuous-view"]');
    if (cont) {
      let node = cont;
      for (let i = 0; i < 6 && node && node !== document.body; i += 1) {
        if (!node.closest("[data-bmr-root]") && node.scrollHeight > node.clientHeight + 2) {
          const oy = window.getComputedStyle(node).overflowY;
          if (oy === "auto" || oy === "scroll" || oy === "overlay" || i === 0) {
            return node;
          }
        }
        node = node.parentElement;
      }
      // Fallback: pick first scrollable ancestor even if computed overflow is unusual.
      node = cont;
      for (let i = 0; i < 6 && node && node !== document.body; i += 1) {
        if (!node.closest("[data-bmr-root]") && node.scrollHeight > node.clientHeight + 2) {
          return node;
        }
        node = node.parentElement;
      }
    }
    const docEl = document.scrollingElement || document.documentElement;
    if (docEl && docEl.scrollHeight > docEl.clientHeight + 2) {
      return docEl;
    }
    return null;
  }

  function scrollByInstant(scroller, dy) {
    if (!dy) return;
    if (typeof scroller.scrollBy === "function") {
      try {
        scroller.scrollBy({ top: dy, behavior: "instant" });
        return;
      } catch {
        // Fall back to direct scrollTop assignment.
      }
    }
    scroller.scrollTop += dy;
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
    scrollCarry = 0;
    pagedElapsedMs = 0;
  }

  function pauseBriefly() {
    if (!settingsStore.get().autoScrollEnabled) return;
    pausedUntil = performance.now() + USER_PAUSE_MS;
    scrollCarry = 0;
    pagedElapsedMs = 0;
    lastTs = 0;
  }

  function tick(ts) {
    rafId = 0;
    if (disposed) return;

    const s = settingsStore.get();
    if (!s.autoScrollEnabled || !isInReader(page)) {
      stopLoop();
      return;
    }

    if (document.visibilityState !== "visible") {
      lastTs = 0;
      rafId = window.requestAnimationFrame(tick);
      return;
    }

    const now = performance.now();
    if (isMenuVisibleCached(now)) {
      lastTs = 0;
      scrollCarry = 0;
      pagedElapsedMs = 0;
      rafId = window.requestAnimationFrame(tick);
      return;
    }

    if (now < pausedUntil) {
      lastTs = 0;
      rafId = window.requestAnimationFrame(tick);
      return;
    }

    if (!lastTs) {
      lastTs = ts;
      rafId = window.requestAnimationFrame(tick);
      return;
    }

    const dt = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    if (isReaderContinuousMode()) {
      pagedElapsedMs = 0;
      const scroller = findVerticalScroller();
      if (scroller !== lastScroller) {
        lastScroller = scroller;
        scrollCarry = 0;
      }
      if (scroller) {
        const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
        if (!atBottom) {
          scrollCarry += s.autoScrollSpeed * dt;
          const whole = Math.floor(scrollCarry);
          if (whole >= 1) {
            scrollCarry -= whole;
            const remaining = Math.max(0, scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop);
            scrollByInstant(scroller, Math.min(whole, Math.ceil(remaining)));
          }
        } else {
          scrollCarry = 0;
        }
      }
    } else {
      scrollCarry = 0;
      lastScroller = null;

      const bridgeCtx = getReaderBridge()?.context;
      const pageIdx = typeof bridgeCtx?.pageIndex === "number" ? bridgeCtx.pageIndex : null;
      const pageCount = typeof bridgeCtx?.pageCount === "number" ? bridgeCtx.pageCount : null;
      if (pageIdx !== null && pageIdx !== lastPageIndex) {
        lastPageIndex = pageIdx;
        pagedElapsedMs = 0;
      }

      if (pageIdx !== null && pageCount !== null && pageIdx >= pageCount - 1) {
        pagedElapsedMs = 0;
      } else {
        pagedElapsedMs += dt * 1000;
        const delayMs = s.autoScrollPageDelay * 1000;
        if (pagedElapsedMs >= delayMs) {
          pagedElapsedMs = 0;
          const rtl = getBridgeDirection() ?? detectRtlFromDom() ?? false;
          dispatchReaderTurnKey(rtl ? "ArrowLeft" : "ArrowRight");
        }
      }
    }

    rafId = window.requestAnimationFrame(tick);
  }

  function sync() {
    if (disposed) return;
    const enabled = Boolean(settingsStore.get().autoScrollEnabled);
    if (enabled && isInReader(page)) {
      if (!rafId) {
        lastTs = 0;
        lastPageIndex = getBridgePageIndex();
        rafId = window.requestAnimationFrame(tick);
      }
    } else {
      stopLoop();
      pausedUntil = 0;
      lastScroller = null;
      lastPageIndex = null;
    }
  }

  function isIgnoredEventTarget(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest("[data-bmr-root], [data-slot='popover-content'], [data-slot='dialog-content']"));
  }

  const onWheel = (event) => {
    if (isIgnoredEventTarget(event.target)) return;
    pauseBriefly();
  };

  const onTouchMove = (event) => {
    if (isIgnoredEventTarget(event.target)) return;
    pauseBriefly();
  };

  const onKeyDown = (event) => {
    invalidateMenuCache();
    if (!settingsStore.get().autoScrollEnabled || !event.isTrusted) return;
    if (isIgnoredEventTarget(event.target)) return;
    if (
      event.key === "ArrowUp" ||
      event.key === "ArrowDown" ||
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight" ||
      event.key === "PageUp" ||
      event.key === "PageDown" ||
      event.key === "Home" ||
      event.key === "End" ||
      event.key === " "
    ) {
      pauseBriefly();
    }
  };

  const onVisibilityChange = () => {
    lastTs = 0;
    invalidateMenuCache();
    if (document.visibilityState === "visible") sync();
  };

  window.addEventListener("pointerdown", invalidateMenuCache, { passive: true, capture: true });
  window.addEventListener("wheel", onWheel, { passive: true, capture: true });
  window.addEventListener("touchmove", onTouchMove, { passive: true, capture: true });
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("visibilitychange", onVisibilityChange);

  return {
    sync,
    onBridgeContext: invalidateMenuCache,
    reset() {
      scrollCarry = 0;
      pagedElapsedMs = 0;
      pausedUntil = 0;
      lastTs = 0;
      lastScroller = null;
      invalidateMenuCache();
      lastPageIndex = getBridgePageIndex();
      sync();
    },
    destroy() {
      disposed = true;
      stopLoop();
      window.removeEventListener("pointerdown", invalidateMenuCache, true);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("touchmove", onTouchMove, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}

// ── Invert Double Pages ─────────────────────────────────────────────────────
function createInvertDoublePagesController(settingsStore) {
  const nativeMode = new WeakMap(); // parentEl -> "row" | "row-reverse" | "grid"
  const trackedParents = new Set();
  const markedChildren = new Set();
  let activeAnims = [];

  function stopAnimations() {
    for (const anim of activeAnims) {
      try {
        anim.cancel();
      } catch {
        // Ignore already-finished animations.
      }
    }
    activeAnims = [];
  }

  function syncHtmlFlag(enabled) {
    const html = document.documentElement;
    if (!html) return;
    if (enabled) {
      if (!html.hasAttribute("data-bmr-invert-double")) {
        html.setAttribute("data-bmr-invert-double", "");
      }
    } else if (html.hasAttribute("data-bmr-invert-double")) {
      html.removeAttribute("data-bmr-invert-double");
    }
  }

  function clearChildren() {
    for (const el of markedChildren) {
      el.removeAttribute("data-bmr-spread-swap");
    }
    markedChildren.clear();
  }

  function clearParents() {
    for (const el of trackedParents) {
      el.removeAttribute("data-bmr-spread-pair");
    }
    trackedParents.clear();
  }

  function clear() {
    stopAnimations();
    syncHtmlFlag(false);
    clearChildren();
    clearParents();
  }

  function countNonPluginChildren(el) {
    let count = 0;
    for (const child of el.children) {
      if (!child.hasAttribute("data-bmr-root")) count += 1;
    }
    return count;
  }

  function findSpreadPair(pv) {
    const imgs = getVisiblePagedImages(pv);
    if (imgs.length === 2) {
      const pair = findSpreadPairSiblings(pv, imgs[0], imgs[1]);
      if (pair) return pair;
    }
    // Keep spread inversion anchored even while one <img> is missing or loading.
    const pages = Array.from(pv.querySelectorAll('[data-slot="reader-page"]')).filter(
      (el) => !el.closest("[data-bmr-root]") && !el.querySelector('[data-slot="reader-page"]')
    );
    if (pages.length === 2) {
      const pair = findSpreadPairSiblings(pv, pages[0], pages[1]);
      if (pair) return pair;
    }
    return null;
  }

  function captureSpreadRects() {
    const pv = document.querySelector(PAGED_VIEW_SELECTOR);
    if (!pv) return null;

    // Prefer cropped spread stage slots when active.
    const stage = pv.querySelector("[data-bmr-crop-stage]");
    if (stage && pv.hasAttribute("data-bmr-spread-crop-active")) {
      const leftSlot = stage.querySelector('[data-bmr-crop-slot="left"]');
      const rightSlot = stage.querySelector('[data-bmr-crop-slot="right"]');
      const leftImg = leftSlot?.querySelector("img");
      const rightImg = rightSlot?.querySelector("img");
      if (leftSlot && rightSlot && leftImg && rightImg) {
        return {
          entries: [
            { src: leftImg.currentSrc || leftImg.getAttribute("src") || "", rect: leftSlot.getBoundingClientRect() },
            { src: rightImg.currentSrc || rightImg.getAttribute("src") || "", rect: rightSlot.getBoundingClientRect() },
          ],
        };
      }
    }

    const imgs = getVisiblePagedImages(pv);
    if (imgs.length !== 2) return null;
    return {
      entries: imgs.map((img) => ({
        src: img.currentSrc || img.getAttribute("src") || "",
        rect: img.getBoundingClientRect(),
      })),
    };
  }

  function playToggleFlip(before) {
    if (!before || !Array.isArray(before.entries) || before.entries.length !== 2) return;
    if (typeof Element === "undefined" || typeof Element.prototype.animate !== "function") return;
    stopAnimations();

    const pv = document.querySelector(PAGED_VIEW_SELECTOR);
    if (!pv) return;

    const beforeBySrc = new Map();
    for (const e of before.entries) {
      if (e.src) beforeBySrc.set(e.src, e.rect);
    }
    if (beforeBySrc.size < 2) return;

    let targets = [];
    const stage = pv.querySelector("[data-bmr-crop-stage]");
    if (stage && pv.hasAttribute("data-bmr-spread-crop-active")) {
      const slots = Array.from(stage.querySelectorAll("[data-bmr-crop-slot]"));
      for (const slot of slots) {
        const im = slot.querySelector("img");
        if (!im) continue;
        targets.push({ el: slot, src: im.currentSrc || im.getAttribute("src") || "" });
      }
    } else {
      const imgs = getVisiblePagedImages(pv);
      if (imgs.length !== 2) return;
      const pair = findSpreadPairSiblings(pv, imgs[0], imgs[1]);
      for (let i = 0; i < 2; i += 1) {
        const im = imgs[i];
        const el = pair ? (i === 0 ? pair.childA : pair.childB) : im;
        targets.push({ el, src: im.currentSrc || im.getAttribute("src") || "" });
      }
    }

    if (targets.length !== 2) return;
    for (const t of targets) {
      const prevRect = beforeBySrc.get(t.src);
      if (!prevRect) continue;
      const nextRect = t.el.getBoundingClientRect();
      const cw = t.el.clientWidth || nextRect.width;
      const zf = cw > 0 ? nextRect.width / cw : 1;
      const safeZf = zf > 0 ? zf : 1;
      const dx = (prevRect.left - nextRect.left) / safeZf;
      if (!Number.isFinite(dx) || Math.abs(dx) < 1) continue;
      try {
        // Use standalone `translate` so it composes with `transform` seam nudges.
        const anim = t.el.animate(
          [
            { translate: `${dx.toFixed(2)}px 0px` },
            { translate: "0px 0px" },
          ],
          {
            duration: 210,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          }
        );
        activeAnims.push(anim);
      } catch {
        // Ignore unsupported standalone `translate` keyframes gracefully.
      }
    }
  }

  function apply() {
    const enabled = Boolean(settingsStore.get().invertDoublePages);
    syncHtmlFlag(enabled);
    if (!enabled) {
      clearChildren();
      clearParents();
      return;
    }

    const pv = document.querySelector(PAGED_VIEW_SELECTOR);
    if (!pv) {
      clearChildren();
      // Keep detached parents cleaned up.
      for (const el of Array.from(trackedParents)) {
        if (!el.isConnected) {
          el.removeAttribute("data-bmr-spread-pair");
          trackedParents.delete(el);
        }
      }
      return;
    }

    const pair = findSpreadPair(pv);
    if (!pair) {
      // Keep the spread parent while pages recycle to avoid un-inverted flashes.
      for (const el of Array.from(trackedParents)) {
        if (!el.isConnected || (!pv.contains(el) && el !== pv) || countNonPluginChildren(el) < 2) {
          el.removeAttribute("data-bmr-spread-pair");
          trackedParents.delete(el);
        }
      }
      clearChildren();
      return;
    }

    let mode = nativeMode.get(pair.parent);
    if (!mode) {
      // Measure container's true native direction once (while our rule isn't set).
      const prevAttr = pair.parent.getAttribute("data-bmr-spread-pair");
      if (prevAttr) pair.parent.removeAttribute("data-bmr-spread-pair");
      const cs = window.getComputedStyle(pair.parent);
      const display = cs.display;
      if (display === "flex" || display === "inline-flex") {
        mode = cs.flexDirection === "row-reverse" ? "row-reverse" : "row";
      } else if (display === "grid" || display === "inline-grid") {
        mode = "grid";
      } else {
        mode = null;
      }
      if (mode) nativeMode.set(pair.parent, mode);
    }

    if (!mode) {
      clearChildren();
      clearParents();
      return;
    }

    // Clear stale parents that are no longer the active spread container.
    for (const el of Array.from(trackedParents)) {
      if (el !== pair.parent) {
        el.removeAttribute("data-bmr-spread-pair");
        trackedParents.delete(el);
      }
    }

    if (pair.parent.getAttribute("data-bmr-spread-pair") !== mode) {
      pair.parent.setAttribute("data-bmr-spread-pair", mode);
    }
    trackedParents.add(pair.parent);

    if (mode === "grid") {
      for (const el of Array.from(markedChildren)) {
        if (el !== pair.childA && el !== pair.childB) {
          el.removeAttribute("data-bmr-spread-swap");
          markedChildren.delete(el);
        }
      }
      if (pair.childA.getAttribute("data-bmr-spread-swap") !== "left") {
        pair.childA.setAttribute("data-bmr-spread-swap", "left");
      }
      if (pair.childB.getAttribute("data-bmr-spread-swap") !== "right") {
        pair.childB.setAttribute("data-bmr-spread-swap", "right");
      }
      markedChildren.add(pair.childA);
      markedChildren.add(pair.childB);
    } else {
      // Never combine `flex-direction: row-reverse` with `order` or they double-swap!
      clearChildren();
    }
  }

  return {
    apply,
    clear,
    destroy: clear,
    captureSpreadRects,
    playToggleFlip,
    stopAnimations,
  };
}

// ── General Feature: Active Page Actions (Copy / Save / Set as cover) ────────
function findActivePageImage() {
  const cont = document.querySelector('[data-slot="continuous-view"]');
  if (isReaderContinuousMode() && cont) {
    const midY = window.innerHeight / 2;
    let bestImg = null;
    let bestScore = Infinity;
    for (const img of cont.querySelectorAll("img")) {
      if (img.closest("[data-bmr-root]")) continue;
      if (!img.complete || img.naturalWidth <= 0) continue;
      const r = img.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (r.bottom <= 0 || r.top >= window.innerHeight) continue;
      const dist = r.top <= midY && r.bottom >= midY ? 0 : Math.abs((r.top + r.bottom) / 2 - midY);
      if (dist < bestScore) {
        bestScore = dist;
        bestImg = img;
      }
    }
    if (bestImg) return bestImg;
  }

  const pv = document.querySelector(PAGED_VIEW_SELECTOR);
  if (pv) {
    const imgs = Array.from(pv.querySelectorAll("img")).filter(
      (im) => !im.closest("[data-bmr-root]") && im.complete && im.naturalWidth > 0
    );
    if (imgs.length === 1) return imgs[0];
    if (imgs.length >= 2) {
      const rtl = getBridgeDirection() ?? detectRtlFromDom() ?? false;
      imgs.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
      return rtl ? imgs[imgs.length - 1] : imgs[0];
    }
  }
  return null;
}

function drawImageToBlob(img, mimeType = "image/png") {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx2d = canvas.getContext("2d");
      if (!ctx2d) {
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx2d.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas export failed"));
      }, mimeType);
    } catch (err) {
      reject(err);
    }
  });
}

async function fetchImageBlob(img) {
  const src = img.currentSrc || img.src || "";
  if (!src) throw new Error("No page image source");

  const attempts = [
    () => fetch(src, { credentials: "include" }),
    () => fetch(src),
  ];
  for (const run of attempts) {
    try {
      const res = await run();
      if (res.ok) {
        const blob = await res.blob();
        if (blob && blob.size > 0) return blob;
      }
    } catch {
      // Try next strategy.
    }
  }

  return drawImageToBlob(img, "image/png");
}

async function blobToPng(blob, fallbackImg) {
  if (blob && blob.type === "image/png") return blob;
  if (typeof createImageBitmap === "function" && blob) {
    const bmp = await createImageBitmap(blob);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx2d = canvas.getContext("2d");
      if (!ctx2d) throw new Error("Canvas unavailable");
      ctx2d.drawImage(bmp, 0, 0);
      return await new Promise((resolve, reject) => {
        canvas.toBlob((out) => (out ? resolve(out) : reject(new Error("PNG encode failed"))), "image/png");
      });
    } finally {
      if (typeof bmp.close === "function") bmp.close();
    }
  }
  if (fallbackImg) {
    return drawImageToBlob(fallbackImg, "image/png");
  }
  throw new Error("PNG conversion unavailable");
}

function inferImageExtension(mimeType, srcUrl) {
  const map = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
    "image/gif": "gif",
  };
  if (mimeType && map[mimeType.toLowerCase()]) return map[mimeType.toLowerCase()];
  try {
    const u = new URL(srcUrl, window.location.href);
    const m = u.pathname.match(/\.([a-z0-9]{3,4})$/i);
    if (m) return m[1].toLowerCase();
  } catch {
    // Ignore URL parse failures.
  }
  return "png";
}

function buildPageFilename(ext) {
  const barTitle = document.querySelector('[data-slot="reader-bar"]')?.textContent || "";
  const cleanTitle = barTitle
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "");
  const pageIdx = getBridgePageIndex();
  const domPage = readCurrentPageNumber();
  const pageNum = pageIdx !== null ? pageIdx + 1 : domPage !== null ? domPage : 1;
  return `${cleanTitle || "manga"}-page-${pageNum}.${ext}`;
}

async function copyActivePageToClipboard() {
  if (typeof navigator === "undefined" || !navigator.clipboard?.write || typeof ClipboardItem !== "function") {
    return { ok: false, message: "Clipboard image copy unavailable" };
  }
  const img = findActivePageImage();
  if (!img) return { ok: false, message: "No active page found" };

  try {
    const blob = await fetchImageBlob(img);
    const png = await blobToPng(blob, img);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    return { ok: true, message: "Copied to clipboard" };
  } catch {
    return { ok: false, message: "Copy blocked by browser or CORS" };
  }
}

async function saveActivePageToDisk() {
  const img = findActivePageImage();
  if (!img) return { ok: false, message: "No active page found" };
  const src = img.currentSrc || img.src || "";
  if (!src) return { ok: false, message: "No page image source" };

  try {
    const blob = await fetchImageBlob(img);
    const ext = inferImageExtension(blob.type, src);
    const filename = buildPageFilename(ext);
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
    return { ok: true, message: `Saved ${filename}` };
  } catch {
    // Fallback for CORS-restricted external images.
    try {
      const ext = inferImageExtension("", src);
      const filename = buildPageFilename(ext);
      const a = document.createElement("a");
      a.href = src;
      a.download = filename;
      a.target = "_blank";
      a.rel = "noopener";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      return { ok: true, message: "Opened page for saving" };
    } catch {
      return { ok: false, message: "Could not save page" };
    }
  }
}

const DIRECT_COVER_UPLOAD_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function formatIfMatchHeader(raw) {
  const cleaned = String(raw || "").replaceAll('"', "").trim();
  return cleaned ? `"${cleaned}"` : "";
}

function createIdempotencyKey(prefix) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function readApiErrorMessage(res, fallback) {
  if (res.status === 401) return "Sign in required";
  if (res.status === 403) return "Admin permission required";
  try {
    const data = await res.json();
    if (data && typeof data.message === "string" && data.message.trim()) {
      return data.message.trim();
    }
  } catch {
    // Ignore non-JSON error responses.
  }
  return fallback;
}

async function resolveTitleItemId() {
  const bridgeItemId = getReaderBridge()?.context?.itemId;
  const rawId = getCurrentSeriesId();
  if (!rawId || rawId === "default") {
    return { ok: false, message: "No active title found" };
  }
  try {
    const res = await fetch(`/api/items/${encodeURIComponent(rawId)}`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const item = await res.json();
      if (item && typeof item.parentId === "string" && item.parentId.trim()) {
        return { ok: true, itemId: item.parentId.trim() };
      }
      if (item && typeof item.id === "string" && item.id.trim()) {
        return { ok: true, itemId: item.id.trim() };
      }
      return bridgeItemId
        ? { ok: true, itemId: String(bridgeItemId) }
        : { ok: false, message: "Could not load title" };
    }
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      return { ok: false, message: await readApiErrorMessage(res, "Could not load title") };
    }
  } catch {
    // Only fall through to rawId when it came from the reader bridge itemId (never a URL session ID).
  }
  if (bridgeItemId) {
    return { ok: true, itemId: String(bridgeItemId) };
  }
  return { ok: false, message: "Could not load title" };
}

async function setActivePageAsCover() {
  const img = findActivePageImage();
  if (!img) return { ok: false, message: "No active page found" };

  const target = await resolveTitleItemId();
  if (!target.ok) return target;
  const titleId = target.itemId;

  let uploadBlob;
  try {
    const blob = await fetchImageBlob(img);
    const mime = String(blob.type || "").toLowerCase();
    uploadBlob = DIRECT_COVER_UPLOAD_TYPES.has(mime) ? blob : await blobToPng(blob, img);
  } catch {
    return { ok: false, message: "Could not read page image (CORS or network)" };
  }

  let artifactId = "";
  try {
    const uploadRes = await fetch("/api/artifacts", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/octet-stream",
        "X-Caye-Request": "1",
        "Idempotency-Key": createIdempotencyKey("bmr-cover"),
      },
      body: uploadBlob,
    });
    if (!uploadRes.ok) {
      return { ok: false, message: await readApiErrorMessage(uploadRes, "Could not upload cover image") };
    }
    const artifact = await uploadRes.json();
    artifactId = artifact && typeof artifact.id === "string" ? artifact.id.trim() : "";
    if (!artifactId) {
      return { ok: false, message: "Upload returned no artifact ID" };
    }
  } catch {
    return { ok: false, message: "Could not upload cover image" };
  }

  const metaUrl = `/api/items/${encodeURIComponent(titleId)}/metadata`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const metaRes = await fetch(metaUrl, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!metaRes.ok) {
        return { ok: false, message: await readApiErrorMessage(metaRes, "Could not read title metadata") };
      }
      const etag = metaRes.headers.get("ETag") || "";
      const meta = await metaRes.json();
      const ifMatch = formatIfMatchHeader(etag || meta?.revision || "");
      if (!ifMatch) {
        return { ok: false, message: "Missing metadata revision" };
      }

      const putRes = await fetch(metaUrl, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Caye-Request": "1",
          "If-Match": ifMatch,
        },
        body: JSON.stringify({
          fields: [
            {
              field: "caye:artwork",
              mode: "keep",
              value: { kind: "text", text: artifactId },
            },
          ],
        }),
      });
      if (putRes.ok) {
        return { ok: true, message: "Cover updated" };
      }
      if (putRes.status === 412 && attempt === 0) {
        continue;
      }
      return { ok: false, message: await readApiErrorMessage(putRes, "Could not update cover") };
    } catch {
      return { ok: false, message: "Could not update cover" };
    }
  }
  return { ok: false, message: "Metadata changed, try again" };
}

// ── Popover Keys-Row Actions (Copy / Save / Set as cover) ───────────────────
function createKeysRowActions() {
  const wrap = document.createElement("span");
  wrap.setAttribute("data-bmr-root", "");
  wrap.setAttribute("data-bmr-reading-item", "");
  wrap.setAttribute("data-bmr-keys-actions", "");

  const timers = [];
  let rowEl = null;
  let lastKeysBtn = null;
  let besideMode = false;

  function makeActionBtn(action, label, doneLabel, tooltip, handler) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("data-bmr-keys-action-btn", action);
    btn.setAttribute("data-bmr-fallback", "");
    btn.textContent = label;
    btn.title = tooltip;

    let resetTimer = 0;
    let returnTimer = 0;
    timers.push(() => {
      if (resetTimer) {
        window.clearTimeout(resetTimer);
        resetTimer = 0;
      }
      if (returnTimer) {
        window.clearTimeout(returnTimer);
        returnTimer = 0;
      }
    });

    btn.addEventListener("click", async (event) => {
      event.stopPropagation();
      if (btn.disabled) return;
      if (resetTimer) {
        window.clearTimeout(resetTimer);
        resetTimer = 0;
      }
      if (returnTimer) {
        window.clearTimeout(returnTimer);
        returnTimer = 0;
      }
      btn.removeAttribute("data-bmr-state");
      btn.disabled = true;
      try {
        const res = await handler();
        btn.disabled = false;
        if (res && res.ok) {
          btn.textContent = doneLabel;
          btn.setAttribute("data-bmr-state", "ok");
        } else {
          btn.textContent = "Error";
          btn.setAttribute("data-bmr-state", "error");
          if (res && res.message) btn.title = res.message;
        }
        resetTimer = window.setTimeout(() => {
          resetTimer = 0;
          btn.textContent = label;
          btn.title = tooltip;
          btn.setAttribute("data-bmr-state", "reset");
          returnTimer = window.setTimeout(() => {
            returnTimer = 0;
            btn.removeAttribute("data-bmr-state");
          }, 180);
        }, 1500);
      } finally {
        btn.disabled = false;
      }
    });

    return btn;
  }

  const copyBtn = makeActionBtn("copy", "Copy", "Copied", "Copy page to clipboard", copyActivePageToClipboard);
  const saveBtn = makeActionBtn("save", "Save", "Saved", "Save page", saveActivePageToDisk);
  const coverBtn = makeActionBtn("cover", "Set as cover", "Cover set", "Set current page as cover for this title", setActivePageAsCover);
  const actionButtons = [copyBtn, saveBtn, coverBtn];
  for (const b of actionButtons) wrap.appendChild(b);

  function syncStyleFromKeys(keysBtn) {
    if (!keysBtn) return;
    const cls = (keysBtn.getAttribute("class") || "").trim();
    const role = keysBtn.getAttribute("data-slot");
    const variant = keysBtn.getAttribute("data-variant");
    const size = keysBtn.getAttribute("data-size");
    for (const b of actionButtons) {
      if (cls) {
        b.className = cls;
        b.removeAttribute("data-bmr-fallback");
      } else {
        b.className = "";
        b.setAttribute("data-bmr-fallback", "");
      }
      if (role) b.setAttribute("data-slot", role);
      if (variant) b.setAttribute("data-variant", variant);
      if (size) b.setAttribute("data-size", size);
    }
  }

  function clearRowAttr() {
    if (rowEl) {
      rowEl.removeAttribute("data-bmr-keys-row");
      rowEl = null;
    }
  }

  function clearBesideStyles() {
    wrap.removeAttribute("data-bmr-beside-keys");
    wrap.style.removeProperty("margin-top");
    wrap.style.removeProperty("margin-left");
    wrap.style.removeProperty("height");
    besideMode = false;
  }

  function realign() {
    if (!besideMode || !lastKeysBtn || !lastKeysBtn.isConnected || !wrap.isConnected) return;
    const kr = lastKeysBtn.getBoundingClientRect();
    if (kr.width <= 0 || kr.height <= 0) return;

    // Reset offsets to measure the natural un-shifted position inside parent flow.
    wrap.style.marginTop = "0px";
    wrap.style.marginLeft = "0px";
    wrap.style.height = `${kr.height}px`;
    const wr = wrap.getBoundingClientRect();
    if (wr.height <= 0) return;

    const mt = kr.top - wr.top;
    const ml = kr.right + 6 - wr.left;
    wrap.style.marginTop = `${mt.toFixed(2)}px`;
    wrap.style.marginLeft = `${ml.toFixed(2)}px`;
  }

  function attach(keysBtn) {
    if (!keysBtn || !keysBtn.parentElement) return false;
    lastKeysBtn = keysBtn;
    syncStyleFromKeys(keysBtn);
    const parent = keysBtn.parentElement;
    let nonPluginChildren = 0;
    for (const child of parent.children) {
      if (!child.hasAttribute("data-bmr-root")) nonPluginChildren += 1;
    }
    if (nonPluginChildren === 1) {
      clearBesideStyles();
      if (rowEl && rowEl !== parent) clearRowAttr();
      parent.setAttribute("data-bmr-keys-row", "");
      rowEl = parent;
      if (wrap.parentElement !== parent || wrap.previousElementSibling !== keysBtn) {
        parent.insertBefore(wrap, keysBtn.nextSibling);
      }
    } else {
      clearRowAttr();
      besideMode = true;
      wrap.setAttribute("data-bmr-beside-keys", "");
      if (wrap.parentElement !== parent || wrap.previousElementSibling !== keysBtn) {
        parent.insertBefore(wrap, keysBtn.nextSibling);
      }
      realign();
    }
    return true;
  }

  return {
    wrap,
    attach,
    realign,
    destroy() {
      for (const clear of timers) clear();
      clearRowAttr();
      clearBesideStyles();
      wrap.remove();
    },
  };
}

// ── General Feature: Custom Page Transition Animations ──────────────────────
function getReaderBridge() {
  const b = typeof window !== "undefined" ? window[BRIDGE_KEY] : null;
  return b && typeof b === "object" ? b : null;
}

function getBridgeDirection() {
  const dir = String(getReaderBridge()?.context?.direction || "").toLowerCase();
  if (dir === "rtl") return true;
  if (dir === "ltr") return false;
  return null;
}

function getBridgePageIndex() {
  const idx = getReaderBridge()?.context?.pageIndex;
  return typeof idx === "number" && Number.isFinite(idx) ? idx : null;
}

function readCurrentPageNumber() {
  const bridgeIdx = getBridgePageIndex();
  if (bridgeIdx !== null) return bridgeIdx + 1;

  const scopes = document.querySelectorAll(BOTTOM_BAR_SELECTOR);
  const targets = scopes.length > 0 ? scopes : getReaderRoots();
  for (const scope of targets) {
    const els = findPageNumberElements(scope);
    for (const el of els) {
      const m = (el.textContent || "").trim().match(PAGE_NUM_EXTRACT_RE);
      if (m) {
        const n = Number(m[0]);
        if (Number.isFinite(n)) return n;
      }
    }
  }
  return null;
}

function isColorTransparent(color) {
  const c = String(color || "").trim().toLowerCase();
  if (!c || c === "transparent") return true;
  const rgba = c.match(/rgba?\([^)]*,\s*([\d.]+)\s*\)/);
  if (rgba && Number(rgba[1]) < 0.08) return true;
  const slash = c.match(/\/\s*([\d.]+%?)\s*\)$/);
  if (slash) {
    const val = slash[1].endsWith("%") ? Number(slash[1].slice(0, -1)) / 100 : Number(slash[1]);
    if (Number.isFinite(val) && val < 0.08) return true;
  }
  return false;
}

function readButtonActiveState(btn) {
  if (!btn) return null;
  if (btn.getAttribute("aria-pressed") === "true") return true;
  if (btn.getAttribute("aria-checked") === "true") return true;
  if (btn.getAttribute("aria-selected") === "true") return true;
  const dataState = (btn.getAttribute("data-state") || "").toLowerCase();
  if (dataState === "active" || dataState === "on" || dataState === "checked" || dataState === "selected") {
    return true;
  }
  if (
    btn.hasAttribute("data-active") ||
    btn.hasAttribute("data-checked") ||
    btn.hasAttribute("data-pressed") ||
    btn.hasAttribute("data-selected")
  ) {
    return true;
  }
  return null;
}

function detectRtlFromDom() {
  // 0. Authoritative direction straight from Caye's ReaderSlotContext bridge.
  const bridgeDir = getBridgeDirection();
  if (bridgeDir !== null) return bridgeDir;

  // 1. Check explicit DOM direction attributes on reader elements.
  for (const sel of [
    READER_SHELL_SELECTOR,
    PAGED_VIEW_SELECTOR,
    '[data-region="reader"]',
    '[data-slot="reader-page"]',
  ]) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const raw = (
      el.getAttribute("data-direction") ||
      el.getAttribute("data-reading-direction") ||
      el.getAttribute("data-dir") ||
      el.getAttribute("dir") ||
      ""
    ).toLowerCase();
    if (raw === "rtl") return true;
    if (raw === "ltr") return false;
  }

  // 2. Check the live Reading direction controls only inside an open settings popover.
  const popScope =
    document.querySelector("[data-bmr-popover-body]") ||
    document.querySelector('[data-slot="popover-content"]');
  let rtlBtn = null;
  let ltrBtn = null;
  if (popScope) {
    for (const b of popScope.querySelectorAll('button, [role="radio"], [role="tab"], [role="option"]')) {
      if (b.closest("[data-bmr-root]")) continue;
      const label = `${b.textContent || ""} ${b.getAttribute("aria-label") || ""}`.trim();
      if (/^(?:right[\s-]+to[\s-]+left|rtl)$/i.test((b.textContent || "").trim()) || /\bright[\s-]+to[\s-]+left\b/i.test(label)) {
        rtlBtn = b;
      } else if (/^(?:left[\s-]+to[\s-]+right|ltr)$/i.test((b.textContent || "").trim()) || /\bleft[\s-]+to[\s-]+right\b/i.test(label)) {
        ltrBtn = b;
      }
    }
  }
  if (rtlBtn || ltrBtn) {
    const rtlActive = readButtonActiveState(rtlBtn);
    const ltrActive = readButtonActiveState(ltrBtn);
    if (rtlActive === true && ltrActive !== true) return true;
    if (ltrActive === true && rtlActive !== true) return false;

    // Relative background fallback (works for light/dark themes and oklch() colors).
    if (rtlBtn && ltrBtn) {
      const rtlBg = window.getComputedStyle(rtlBtn).backgroundColor;
      const ltrBg = window.getComputedStyle(ltrBtn).backgroundColor;
      if (rtlBg !== ltrBg) {
        const rtlClear = isColorTransparent(rtlBg);
        const ltrClear = isColorTransparent(ltrBg);
        if (!rtlClear && ltrClear) return true;
        if (!ltrClear && rtlClear) return false;
      }
    }
  }

  return null;
}

function getOpaqueReaderBg(viewEl) {
  const roots = [viewEl, document.querySelector(READER_SHELL_SELECTOR), document.querySelector('[data-region="reader"]')];
  for (const el of roots) {
    if (!el) continue;
    const bg = window.getComputedStyle(el).backgroundColor;
    if (!isColorTransparent(bg)) return bg;
  }
  return "#000000";
}

function unionRects(items) {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const item of items) {
    const r = item.visibleRect || item;
    left = Math.min(left, r.left);
    top = Math.min(top, r.top);
    right = Math.max(right, r.left + r.width);
    bottom = Math.max(bottom, r.top + r.height);
  }
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

function buildAnimLayer(items, stageLeft, stageTop, backdropColor, sx = 1, sy = 1) {
  const layer = document.createElement("div");
  layer.setAttribute("data-bmr-root", "");
  layer.setAttribute("data-bmr-anim-layer", "");
  layer.style.backgroundColor = backdropColor;

  for (const item of items) {
    const img = document.createElement("img");
    img.src = item.src;
    img.alt = "";
    img.decoding = "sync";
    img.style.left = `${(item.left - stageLeft) / sx}px`;
    img.style.top = `${(item.top - stageTop) / sy}px`;
    img.style.width = `${item.width / sx}px`;
    img.style.height = `${item.height / sy}px`;
    img.style.objectFit = item.objectFit;
    img.style.objectPosition = item.objectPosition;
    img.style.borderRadius = item.borderRadius;
    img.style.boxShadow = item.boxShadow;
    if (item.clipPath && item.clipPath !== "none") {
      img.style.clipPath = item.clipPath;
    }
    if (item.translate && item.translate !== "none") {
      img.style.translate = item.translate;
    }
    if (item.scale && item.scale !== "none") {
      img.style.scale = item.scale;
    }
    if (item.transform && item.transform !== "none") {
      img.style.transform = item.transform;
    }
    if (
      (item.translate && item.translate !== "none") ||
      (item.scale && item.scale !== "none") ||
      (item.transform && item.transform !== "none")
    ) {
      img.style.transformOrigin = "center center";
    }
    layer.appendChild(img);
  }

  return layer;
}

function emptySnapshot() {
  return { items: [], sig: "", ready: false, pendingImgs: [] };
}

function snapshotPagedView(viewEl, cropBorders = null, dualPageSplit = null) {
  if (!viewEl) return emptySnapshot();
  const viewRect = viewEl.getBoundingClientRect();
  if (viewRect.width <= 0 || viewRect.height <= 0) {
    return emptySnapshot();
  }

  const splitSnap =
    dualPageSplit && typeof dualPageSplit.getSnapshotItem === "function"
      ? dualPageSplit.getSnapshotItem(viewEl)
      : null;
  if (splitSnap && splitSnap.item) {
    return {
      items: [splitSnap.item],
      sig: splitSnap.sig,
      ready: true,
      pendingImgs: [],
    };
  }

  const stageItems =
    cropBorders && typeof cropBorders.getSpreadSnapshotItems === "function"
      ? cropBorders.getSpreadSnapshotItems(viewEl)
      : null;
  if (stageItems && stageItems.length >= 1) {
    return {
      items: stageItems,
      sig: stageItems.map((it) => it.src).join("|"),
      ready: true,
      pendingImgs: [],
    };
  }

  const imgs = Array.from(viewEl.querySelectorAll("img")).filter(
    (img) => !img.closest("[data-bmr-root]")
  );
  const items = [];
  const sigParts = [];
  const pendingImgs = [];

  for (const img of imgs) {
    const src = img.currentSrc || img.getAttribute("src") || "";
    if (!src) continue;
    sigParts.push(src);
    if (!img.complete || img.naturalWidth === 0) {
      pendingImgs.push(img);
      continue;
    }
    const rect = img.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) {
      pendingImgs.push(img);
      continue;
    }
    const cs = window.getComputedStyle(img);
    const clipPath = cs.clipPath || "none";
    const transform = cs.transform || "none";
    const scale = cs.scale || "none";
    const translate = cs.translate || "none";

    // Recover untransformed layout rect so anim layers don't double-apply crop transforms.
    const layout = recoverUntransformedRect(img, rect, transform, scale, translate);
    const visibleRect = img.hasAttribute("data-bmr-cropped")
      ? computeVisibleClipRect(layout, clipPath, transform, layout.zoomFactor, scale, translate)
      : { left: rect.left, top: rect.top, width: rect.width, height: rect.height };

    items.push({
      src,
      left: layout.left,
      top: layout.top,
      width: layout.width,
      height: layout.height,
      visibleRect,
      objectFit: cs.objectFit || "contain",
      objectPosition: cs.objectPosition || "50% 50%",
      borderRadius: cs.borderRadius || "0px",
      boxShadow: cs.boxShadow || "none",
      clipPath,
      translate,
      scale,
      transform,
    });
  }

  return {
    items,
    sig: sigParts.join("|"),
    ready: sigParts.length > 0 && pendingImgs.length === 0 && items.length > 0,
    pendingImgs,
  };
}

function createPageTransitionController(settingsStore, cropBorders, preloader, filters, dualPageSplit = null) {
  let lastPageNum = null;
  let lastSnapshot = emptySnapshot();
  let activeCleanup = null;
  let activeViewEl = null;
  let safetyTimer = 0;
  let pendingDelta = 0;
  let pendingDeltaAt = 0;
  const watchedImgs = new WeakSet();
  const erroredImgs = new WeakMap(); // img -> src
  const decodedSigs = new Set(); // Bounded set of recently decoded snapshot sigs
  const decodingImgs = new WeakMap(); // img -> src
  let isChecking = false;
  let recheckRequested = false;
  let recheckSkipCrop = true;
  let disposed = false;

  // Hold outgoing page over the host loading spinner while an incoming page loads.
  let holdStage = null;
  let holdViewEl = null;
  let holdSnapshot = null;
  let holdPill = null;
  let holdPillTimer = 0;
  let holdSafetyTimer = 0;
  let holdFadeTimer = 0;

  // Reading direction cache (kept authoritative by bmr:reader-context when mounted).
  let cachedRtl = getBridgeDirection() ?? false;
  let lastInputSide = null; // "left" | "right"
  let lastInputAt = 0;

  function markDecoded(sig) {
    if (!sig) return;
    decodedSigs.delete(sig);
    decodedSigs.add(sig);
    while (decodedSigs.size > 60) {
      decodedSigs.delete(decodedSigs.values().next().value);
    }
  }

  function clearHold(fadeOut = false) {
    if (holdPillTimer) {
      window.clearTimeout(holdPillTimer);
      holdPillTimer = 0;
    }
    if (holdSafetyTimer) {
      window.clearTimeout(holdSafetyTimer);
      holdSafetyTimer = 0;
    }
    if (holdFadeTimer) {
      window.clearTimeout(holdFadeTimer);
      holdFadeTimer = 0;
    }
    if (holdPill) {
      holdPill.remove();
      holdPill = null;
    }
    const viewEl = holdViewEl;
    const stageEl = holdStage;
    holdViewEl = null;
    holdStage = null;
    holdSnapshot = null;

    if (viewEl) {
      viewEl.removeAttribute("data-bmr-hold-active");
    }
    if (stageEl) {
      if (fadeOut && typeof stageEl.animate === "function") {
        const anim = stageEl.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 75,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "forwards",
        });
        const rm = () => stageEl.remove();
        anim.onfinish = rm;
        anim.oncancel = rm;
        holdFadeTimer = window.setTimeout(() => {
          holdFadeTimer = 0;
          stageEl.remove();
        }, 120);
      } else {
        stageEl.remove();
      }
    }
  }

  function showHold(viewEl, outgoing) {
    if (!viewEl || !outgoing || !outgoing.ready || outgoing.items.length === 0) return;
    // Already holding this exact outgoing page on this view.
    if (holdStage && holdViewEl === viewEl && holdSnapshot === outgoing) return;

    clearHold(false);

    const viewRect = viewEl.getBoundingClientRect();
    if (viewRect.width <= 0 || viewRect.height <= 0) return;

    const rawStage = unionRects(outgoing.items);
    if (
      !Number.isFinite(rawStage.left) ||
      !Number.isFinite(rawStage.top) ||
      !Number.isFinite(rawStage.right) ||
      !Number.isFinite(rawStage.bottom)
    ) {
      return;
    }
    const stageLeft = Math.floor(Math.max(viewRect.left, rawStage.left));
    const stageTop = Math.floor(Math.max(viewRect.top, rawStage.top));
    const stageRight = Math.ceil(Math.min(viewRect.right, rawStage.right));
    const stageBottom = Math.ceil(Math.min(viewRect.bottom, rawStage.bottom));
    if (stageRight <= stageLeft || stageBottom <= stageTop) return;
    const stageWidth = Math.max(1, stageRight - stageLeft);
    const stageHeight = Math.max(1, stageBottom - stageTop);

    const backdropColor = getOpaqueReaderBg(viewEl);
    const stage = document.createElement("div");
    stage.setAttribute("data-bmr-root", "");
    stage.setAttribute("data-bmr-hold-stage", "");
    stage.style.left = "0px";
    stage.style.top = "0px";
    stage.style.width = "100px";
    stage.style.height = "100px";
    viewEl.appendChild(stage);

    const originRect = stage.getBoundingClientRect();
    const sx = originRect.width > 0 ? originRect.width / 100 : 1;
    const sy = originRect.height > 0 ? originRect.height / 100 : 1;

    stage.style.left = `${(stageLeft - originRect.left) / sx}px`;
    stage.style.top = `${(stageTop - originRect.top) / sy}px`;
    stage.style.width = `${stageWidth / sx}px`;
    stage.style.height = `${stageHeight / sy}px`;

    const layer = buildAnimLayer(outgoing.items, stageLeft, stageTop, backdropColor, sx, sy);
    stage.appendChild(layer);
    if (filters && !filters.layerCoversStages()) {
      const stageTint = document.createElement("div");
      stageTint.setAttribute("data-bmr-root", "");
      stageTint.setAttribute("data-bmr-stage-color-layer", "");
      stageTint.setAttribute("aria-hidden", "true");
      stage.appendChild(stageTint);
    }

    viewEl.setAttribute("data-bmr-hold-active", "");
    holdStage = stage;
    holdViewEl = viewEl;
    holdSnapshot = outgoing;

    // Delayed loading pill (skips fast loads under 180ms).
    holdPillTimer = window.setTimeout(() => {
      holdPillTimer = 0;
      if (!holdStage) return;
      const pill = document.createElement("div");
      pill.setAttribute("data-bmr-root", "");
      pill.setAttribute("data-bmr-loading-pill", "");
      const spinner = document.createElement("span");
      spinner.setAttribute("data-bmr-loading-spinner", "");
      const label = document.createElement("span");
      label.textContent = "Loading page...";
      pill.appendChild(spinner);
      pill.appendChild(label);
      document.body.appendChild(pill);
      holdPill = pill;
      window.requestAnimationFrame(() => {
        if (holdPill === pill) pill.setAttribute("data-bmr-visible", "");
      });
    }, 180);

    // Safety cap so a dead/slow fetch can never freeze the view for multiple seconds.
    holdSafetyTimer = window.setTimeout(() => {
      holdSafetyTimer = 0;
      clearHold(false);
    }, 2200);
  }

  function ensureImgsDecoded(viewEl, sig) {
    if (!viewEl || !sig || decodedSigs.has(sig)) return true;
    const imgs = Array.from(viewEl.querySelectorAll("img")).filter(
      (el) => !el.closest("[data-bmr-root]")
    );
    if (imgs.length === 0) return false;

    // Fast path: skip img.decode() when preloader already decoded every image.
    if (
      preloader &&
      imgs.every((img) => {
        const src = img.currentSrc || img.getAttribute("src") || "";
        return src && preloader.isDecoded(src);
      })
    ) {
      markDecoded(sig);
      return true;
    }

    let needsWait = false;
    let hasIncomplete = false;
    for (const img of imgs) {
      const src = img.currentSrc || img.getAttribute("src") || "";
      if (!img.complete || img.naturalWidth <= 0) {
        if (src && erroredImgs.get(img) === src) continue;
        hasIncomplete = true;
        needsWait = true;
        continue;
      }
      if (preloader && preloader.isDecoded(src)) {
        continue;
      }
      if (typeof img.decode === "function" && decodingImgs.get(img) !== src) {
        needsWait = true;
        decodingImgs.set(img, src);
        const raceTimeout = new Promise((resolve) => window.setTimeout(resolve, 28));
        Promise.race([img.decode().catch(() => {}), raceTimeout]).then(() => {
          if (decodingImgs.get(img) === src) decodingImgs.delete(img);
          if (disposed || !img.isConnected) return;
          if (!hasIncomplete && imgs.every((im) => im.complete && im.naturalWidth > 0)) {
            markDecoded(sig);
          }
          check(true);
        });
      } else if (decodingImgs.get(img) === src) {
        needsWait = true;
      }
    }
    if (!needsWait) {
      markDecoded(sig);
      return true;
    }
    return false;
  }

  const onKeyDown = (event) => {
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [data-bmr-root]")) {
      return;
    }
    if (event.key === "ArrowLeft") {
      lastInputSide = "left";
      lastInputAt = Date.now();
    } else if (event.key === "ArrowRight") {
      lastInputSide = "right";
      lastInputAt = Date.now();
    }
  };

  const onPointerDown = (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (
      !target ||
      target.closest(
        "button, a, input, textarea, select, [role='dialog'], [data-slot='popover-content'], [data-slot='reader-bar'], [data-slot='reader-bottom-bar'], [data-bmr-root]"
      )
    ) {
      return;
    }
    const pagedView = target.closest(PAGED_VIEW_SELECTOR);
    if (!pagedView) return;
    const rect = pagedView.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = (event.clientX - rect.left) / rect.width;
    if (relX < 0.38) {
      lastInputSide = "left";
      lastInputAt = Date.now();
    } else if (relX > 0.62) {
      lastInputSide = "right";
      lastInputAt = Date.now();
    }
  };

  const onDirectionClick = (event) => {
    const btn = event.target instanceof Element ? event.target.closest('button, [role="radio"], [role="tab"]') : null;
    if (!btn || btn.closest("[data-bmr-root]")) return;
    const txt = (btn.textContent || "").trim();
    if (/^(?:right[\s-]+to[\s-]+left|rtl)$/i.test(txt)) cachedRtl = true;
    else if (/^(?:left[\s-]+to[\s-]+right|ltr)$/i.test(txt)) cachedRtl = false;
  };

  const onBridgeContext = (ctx) => {
    if (ctx && typeof ctx.direction === "string") {
      const d = ctx.direction.toLowerCase();
      if (d === "rtl") cachedRtl = true;
      else if (d === "ltr") cachedRtl = false;
    }
    check(true);
  };

  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("click", onDirectionClick, true);

  function waitForImages(imgs) {
    for (const img of imgs) {
      if (watchedImgs.has(img)) continue;
      watchedImgs.add(img);
      img.addEventListener("load", () => {
        erroredImgs.delete(img);
        if (cropBorders) cropBorders.apply();
        check(true);
      });
      img.addEventListener("error", () => {
        const src = img.currentSrc || img.getAttribute("src") || "";
        if (src) erroredImgs.set(img, src);
        check(true);
      });
    }
  }

  function resolveIsRtl(pageDelta) {
    // 1. Authoritative reader bridge or live DOM attributes/buttons always win.
    const live = detectRtlFromDom();
    if (live !== null) {
      cachedRtl = live;
      return cachedRtl;
    }

    // 2. Fallback self-calibration from left/right arrow key or click relative to page delta.
    if (pageDelta !== 0 && lastInputSide && Date.now() - lastInputAt < 900) {
      if (lastInputSide === "left") {
        cachedRtl = pageDelta > 0;
      } else if (lastInputSide === "right") {
        cachedRtl = pageDelta < 0;
      }
    }

    return cachedRtl;
  }

  function syncAnimActiveAttr(pagedView, enabled) {
    if (!pagedView) return;
    if (enabled) {
      pagedView.setAttribute("data-bmr-anim-active", "");
    } else {
      pagedView.removeAttribute("data-bmr-anim-active");
    }
  }

  function cancelActive() {
    if (safetyTimer) {
      window.clearTimeout(safetyTimer);
      safetyTimer = 0;
    }
    if (activeCleanup) {
      const fn = activeCleanup;
      activeCleanup = null;
      fn();
    }
    if (activeViewEl) {
      activeViewEl.removeAttribute("data-bmr-stage-active");
      activeViewEl = null;
    }
  }

  function playDualTransition(viewEl, outgoing, incoming, direction, rtl, style) {
    if (!viewEl || !outgoing || outgoing.items.length === 0) return;
    if (!incoming || incoming.items.length === 0) return;
    if (typeof viewEl.animate !== "function") return;

    cancelActive();

    const isForward = direction === "next";
    const visualNext = rtl ? !isForward : isForward;
    const enterFrom = visualNext ? 1 : -1;
    const easing = "cubic-bezier(0.16, 1, 0.3, 1)";
    const backdropColor = getOpaqueReaderBg(viewEl);

    const viewRect = viewEl.getBoundingClientRect();
    const rawStage = unionRects([...outgoing.items, ...incoming.items]);
    if (
      !Number.isFinite(rawStage.left) ||
      !Number.isFinite(rawStage.top) ||
      !Number.isFinite(rawStage.right) ||
      !Number.isFinite(rawStage.bottom)
    ) {
      return;
    }
    const stageLeft = Math.floor(Math.max(viewRect.left, rawStage.left));
    const stageTop = Math.floor(Math.max(viewRect.top, rawStage.top));
    const stageRight = Math.ceil(Math.min(viewRect.right, rawStage.right));
    const stageBottom = Math.ceil(Math.min(viewRect.bottom, rawStage.bottom));
    if (stageRight <= stageLeft || stageBottom <= stageTop) return;
    const stageWidth = Math.max(1, stageRight - stageLeft);
    const stageHeight = Math.max(1, stageBottom - stageTop);

    const stage = document.createElement("div");
    stage.setAttribute("data-bmr-root", "");
    stage.setAttribute("data-bmr-stage", style);
    stage.style.left = "0px";
    stage.style.top = "0px";
    stage.style.width = "100px";
    stage.style.height = "100px";
    viewEl.appendChild(stage);

    // Measure CSS zoom scale (sx, sy) with a 100px probe to cancel --bmr-zoom-factor.
    const originRect = stage.getBoundingClientRect();
    const sx = originRect.width > 0 ? originRect.width / 100 : 1;
    const sy = originRect.height > 0 ? originRect.height / 100 : 1;
    const travelCssX = stageWidth / sx;

    stage.style.left = `${(stageLeft - originRect.left) / sx}px`;
    stage.style.top = `${(stageTop - originRect.top) / sy}px`;
    stage.style.width = `${stageWidth / sx}px`;
    stage.style.height = `${stageHeight / sy}px`;

    const outLayer = buildAnimLayer(outgoing.items, stageLeft, stageTop, backdropColor, sx, sy);
    const inLayer = buildAnimLayer(incoming.items, stageLeft, stageTop, backdropColor, sx, sy);
    stage.appendChild(outLayer);
    stage.appendChild(inLayer);
    if (filters && !filters.layerCoversStages()) {
      const stageTint = document.createElement("div");
      stageTint.setAttribute("data-bmr-root", "");
      stageTint.setAttribute("data-bmr-stage-color-layer", "");
      stageTint.setAttribute("aria-hidden", "true");
      stage.appendChild(stageTint);
    }

    // Hide live React <img> elements strictly via opacity while the cloned stage plays.
    viewEl.setAttribute("data-bmr-stage-active", "");
    activeViewEl = viewEl;

    const animations = [];
    let duration = 135;
    let outKeyframes;
    let inKeyframes;
    // Keep "forwards" fill so layers hold their final frame until cleanup().
    const animFill = "forwards";

    switch (style) {
      case "crossfade": {
        duration = 115;
        outLayer.style.zIndex = "2";
        inLayer.style.zIndex = "1";
        outKeyframes = [{ opacity: 1 }, { opacity: 0 }];
        inKeyframes = null;
        break;
      }
      case "zoom": {
        duration = 135;
        outLayer.style.zIndex = "2";
        inLayer.style.zIndex = "1";
        if (isForward) {
          outKeyframes = [
            { opacity: 1, transform: "scale(1)" },
            { opacity: 0, transform: "scale(0.96)" },
          ];
          inKeyframes = [
            { opacity: 0.45, transform: "scale(1.035)" },
            { opacity: 1, transform: "scale(1)" },
          ];
        } else {
          outKeyframes = [
            { opacity: 1, transform: "scale(1)" },
            { opacity: 0, transform: "scale(1.035)" },
          ];
          inKeyframes = [
            { opacity: 0.45, transform: "scale(0.96)" },
            { opacity: 1, transform: "scale(1)" },
          ];
        }
        break;
      }
      case "stack": {
        duration = 150;
        const recessPx = Math.round(travelCssX * 0.12);
        const shadowX = Math.round(16 / sx);
        const shadowBlur = Math.round(32 / sx);
        if (isForward) {
          outLayer.style.zIndex = "1";
          inLayer.style.zIndex = "2";
          inLayer.style.boxShadow =
            enterFrom > 0
              ? `-${shadowX}px 0 ${shadowBlur}px rgba(0, 0, 0, 0.48)`
              : `${shadowX}px 0 ${shadowBlur}px rgba(0, 0, 0, 0.48)`;
          outKeyframes = [
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
            { opacity: 0.45, transform: `translate3d(${-enterFrom * recessPx}px, 0, 0) scale(0.975)` },
          ];
          inKeyframes = [
            { transform: `translate3d(${enterFrom * travelCssX}px, 0, 0)` },
            { transform: "translate3d(0, 0, 0)" },
          ];
        } else {
          outLayer.style.zIndex = "2";
          inLayer.style.zIndex = "1";
          outLayer.style.boxShadow =
            -enterFrom > 0
              ? `-${shadowX}px 0 ${shadowBlur}px rgba(0, 0, 0, 0.48)`
              : `${shadowX}px 0 ${shadowBlur}px rgba(0, 0, 0, 0.48)`;
          outKeyframes = [
            { transform: "translate3d(0, 0, 0)" },
            { transform: `translate3d(${-enterFrom * travelCssX}px, 0, 0)` },
          ];
          inKeyframes = [
            { opacity: 0.45, transform: `translate3d(${enterFrom * recessPx}px, 0, 0) scale(0.975)` },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
          ];
        }
        break;
      }
      case "slide":
      default: {
        duration = 135;
        outLayer.style.zIndex = "1";
        inLayer.style.zIndex = "2";
        outKeyframes = [
          { transform: "translate3d(0, 0, 0)" },
          { transform: `translate3d(${-enterFrom * travelCssX}px, 0, 0)` },
        ];
        inKeyframes = [
          { transform: `translate3d(${enterFrom * travelCssX}px, 0, 0)` },
          { transform: "translate3d(0, 0, 0)" },
        ];
        break;
      }
    }

    const outAnim = outLayer.animate(outKeyframes, {
      duration,
      easing: style === "crossfade" ? "ease-out" : easing,
      fill: animFill,
    });
    animations.push(outAnim);

    if (inKeyframes) {
      animations.push(
        inLayer.animate(inKeyframes, {
          duration,
          easing,
          fill: animFill,
        })
      );
    }

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (safetyTimer) {
        window.clearTimeout(safetyTimer);
        safetyTimer = 0;
      }
      for (const anim of animations) {
        try {
          anim.cancel();
        } catch {
          // Ignore already-canceled animations.
        }
      }
      stage.remove();
      viewEl.removeAttribute("data-bmr-stage-active");
      if (activeViewEl === viewEl) activeViewEl = null;
      if (activeCleanup === cleanup) activeCleanup = null;
    };

    activeCleanup = cleanup;
    outAnim.onfinish = cleanup;
    outAnim.oncancel = cleanup;
    safetyTimer = window.setTimeout(cleanup, duration + 40);
  }

  function runCheckOnce(skipCropApply = false) {
    const settings = settingsStore.get();
    const pagedView = document.querySelector(PAGED_VIEW_SELECTOR);
    if (!pagedView) {
      clearHold(false);
      cancelActive();
      lastPageNum = null;
      lastSnapshot = emptySnapshot();
      pendingDelta = 0;
      pendingDeltaAt = 0;
      return;
    }

    syncAnimActiveAttr(pagedView, settings.animateTransitions);

    if (hasPagedViewEndOverlay(pagedView)) {
      clearHold(false);
      cancelActive();
      return;
    }

    // Keep direction cache fresh whenever bridge or popover is available.
    const liveRtl = detectRtlFromDom();
    if (liveRtl !== null) cachedRtl = liveRtl;

    // Run cropBorders before snapshotting unless already executed this turn.
    if (!skipCropApply && cropBorders && settings.cropBorders) {
      cropBorders.apply();
    }

    const pageNum = readCurrentPageNumber();
    const nextSnapshot = snapshotPagedView(pagedView, cropBorders, dualPageSplit);

    if (nextSnapshot.pendingImgs.length > 0) {
      waitForImages(nextSnapshot.pendingImgs);
      // Do not freeze on the outgoing page when all pending images already errored.
      const allPendingErrored = nextSnapshot.pendingImgs.every((img) => {
        const src = img.currentSrc || img.getAttribute("src") || "";
        return Boolean(img.complete && img.naturalWidth === 0 && src && erroredImgs.get(img) === src);
      });
      if (allPendingErrored) {
        clearHold(false);
        pendingDelta = 0;
        if (pageNum !== null) lastPageNum = pageNum;
        return;
      }
    }

    if (lastPageNum === null && lastSnapshot.sig === "") {
      lastPageNum = pageNum;
      if (nextSnapshot.ready) {
        lastSnapshot = nextSnapshot;
        markDecoded(nextSnapshot.sig);
      }
      return;
    }

    const pageChanged = pageNum !== null && lastPageNum !== null && pageNum !== lastPageNum;
    const imgChanged =
      nextSnapshot.sig !== "" &&
      lastSnapshot.sig !== "" &&
      nextSnapshot.sig !== lastSnapshot.sig;

    // Hold the outgoing page if the host temporarily unmounts <img> during load.
    if (nextSnapshot.sig === "" && lastSnapshot.ready && (pageChanged || pendingDelta !== 0 || holdStage)) {
      if (pageChanged) {
        pendingDelta = pageNum - lastPageNum;
        pendingDeltaAt = Date.now();
        lastPageNum = pageNum;
      }
      showHold(pagedView, lastSnapshot);
      return;
    }

    if (pageChanged || imgChanged) {
      const now = Date.now();
      const rawDelta = pageChanged ? pageNum - lastPageNum : 0;

      if (pageChanged && !imgChanged) {
        // Hold outgoing page cleanly while waiting for Caye to swap the <img>.
        pendingDelta = rawDelta;
        pendingDeltaAt = now;
        lastPageNum = pageNum;
        if (lastSnapshot.ready) {
          showHold(pagedView, lastSnapshot);
        }
        return;
      }

      const cropReady = !cropBorders || cropBorders.isViewReady(pagedView);
      const splitReady = !dualPageSplit || dualPageSplit.isViewReady(pagedView);
      if (!nextSnapshot.ready || !cropReady || !splitReady) {
        // Hold outgoing page seamlessly while the incoming page downloads & crops.
        if (rawDelta !== 0) {
          pendingDelta = rawDelta;
          pendingDeltaAt = now;
        }
        if (pageNum !== null) lastPageNum = pageNum;
        if (lastSnapshot.ready) {
          showHold(pagedView, lastSnapshot);
        }
        return;
      }

      // Wait for decode before animating/revealing; skip wait for preloaded pages.
      const preloaderReady =
        preloader &&
        nextSnapshot.items.length > 0 &&
        nextSnapshot.items.every((item) => preloader.isDecoded(item.src));
      if (preloaderReady) {
        markDecoded(nextSnapshot.sig);
      } else if (!decodedSigs.has(nextSnapshot.sig) && (settings.animateTransitions || holdStage)) {
        if (rawDelta !== 0) {
          pendingDelta = rawDelta;
          pendingDeltaAt = now;
        }
        if (pageNum !== null) lastPageNum = pageNum;
        if (lastSnapshot.ready) {
          showHold(pagedView, lastSnapshot);
        }
        if (!ensureImgsDecoded(pagedView, nextSnapshot.sig)) {
          return;
        }
      } else {
        markDecoded(nextSnapshot.sig);
      }

      const effectiveDelta =
        rawDelta !== 0
          ? rawDelta
          : pendingDelta !== 0 && now - pendingDeltaAt < 8500
            ? pendingDelta
            : 0;
      pendingDelta = 0;

      const rtl = resolveIsRtl(effectiveDelta);
      let direction = "next";
      if (effectiveDelta !== 0) {
        direction = effectiveDelta < 0 ? "prev" : "next";
      } else if (lastInputSide && now - lastInputAt < 8500) {
        direction = rtl
          ? lastInputSide === "left"
            ? "next"
            : "prev"
          : lastInputSide === "right"
            ? "next"
            : "prev";
      }

      const hadHold = Boolean(holdStage);
      const outgoing = holdSnapshot && holdSnapshot.ready ? holdSnapshot : lastSnapshot;

      if (settings.animateTransitions && outgoing.ready && outgoing.items.length > 0) {
        clearHold(false);
        playDualTransition(
          pagedView,
          outgoing,
          nextSnapshot,
          direction,
          rtl,
          settings.transitionStyle
        );
        lastSnapshot = nextSnapshot;
      } else {
        if (hadHold) clearHold(true);
        lastSnapshot = nextSnapshot;
      }

      if (pageNum !== null) lastPageNum = pageNum;
    } else {
      if (pageNum !== null) lastPageNum = pageNum;
      if (nextSnapshot.ready && (!cropBorders || cropBorders.isViewReady(pagedView)) && (!dualPageSplit || dualPageSplit.isViewReady(pagedView))) {
        if (holdStage) {
          clearHold(true);
        }
        if (!activeCleanup) {
          lastSnapshot = nextSnapshot;
          markDecoded(nextSnapshot.sig);
        }
      }
    }
  }

  function check(skipCropApply = false, forcedSide = null) {
    if (disposed) return;
    if (forcedSide === "left" || forcedSide === "right") {
      lastInputSide = forcedSide;
      lastInputAt = Date.now();
      pendingDelta = 0;
    }
    if (isChecking) {
      recheckRequested = true;
      recheckSkipCrop = recheckSkipCrop && Boolean(skipCropApply);
      return;
    }
    isChecking = true;
    try {
      runCheckOnce(skipCropApply);
      while (recheckRequested && !disposed) {
        const nextSkip = recheckSkipCrop;
        recheckRequested = false;
        recheckSkipCrop = true;
        runCheckOnce(nextSkip);
      }
    } finally {
      isChecking = false;
    }
  }

  return {
    check,
    onBridgeContext,
    clear() {
      clearHold(false);
      cancelActive();
      const pagedView = document.querySelector(PAGED_VIEW_SELECTOR);
      syncAnimActiveAttr(pagedView, false);
    },
    reset() {
      clearHold(false);
      cancelActive();
      lastPageNum = null;
      lastSnapshot = emptySnapshot();
      pendingDelta = 0;
      pendingDeltaAt = 0;
    },
    destroy() {
      disposed = true;
      clearHold(false);
      cancelActive();
      const pagedView = document.querySelector(PAGED_VIEW_SELECTOR);
      syncAnimActiveAttr(pagedView, false);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("click", onDirectionClick, true);
    },
  };
}

// ── SVG Icon Helper ─────────────────────────────────────────────────────────
function createSvg(paths, viewBox = "0 0 16 16") {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "1.7");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

// ── DOM Lookup Helpers ──────────────────────────────────────────────────────
function countTopLevelSliders(container) {
  const nodes = container.querySelectorAll(SLIDER_SELECTOR);
  let count = 0;
  for (const node of nodes) {
    if (node.closest("[data-bmr-root]")) continue;
    if (node.matches('input[type="range"]') && node.closest('[data-slot="slider"]')) continue;
    count += 1;
    if (count > 1) return count;
  }
  return count;
}

function findLeafByRegex(root, re, { excludeButtons = false } = {}) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let current = walker.nextNode();
  while (current) {
    if (!current.closest("[data-bmr-root]") && current.children.length === 0) {
      if (!excludeButtons || !current.closest("button")) {
        const text = (current.textContent || "").trim();
        if (re.test(text)) return current;
      }
    }
    current = walker.nextNode();
  }
  return null;
}

function findResetButton(root) {
  const buttons = root.querySelectorAll("button");
  for (const btn of buttons) {
    if (btn.closest("[data-bmr-root]")) continue;
    if (RESET_LABEL_RE.test((btn.textContent || "").trim())) return btn;
  }
  return null;
}

function getSliderControls(sliderEl) {
  const rangeInput = sliderEl.matches('input[type="range"]')
    ? sliderEl
    : sliderEl.querySelector('input[type="range"]');
  const thumb = sliderEl.matches('[role="slider"]')
    ? sliderEl
    : sliderEl.querySelector('[role="slider"]');
  return { rangeInput, thumb };
}

function getAriaLabelText(sliderEl) {
  const { rangeInput, thumb } = getSliderControls(sliderEl);
  return [
    sliderEl.getAttribute("aria-label"),
    rangeInput?.getAttribute("aria-label"),
    thumb?.getAttribute("aria-label"),
  ]
    .filter(Boolean)
    .join(" ");
}

function findZoomSection(sliderEl) {
  if (sliderEl.closest(BOTTOM_BAR_SELECTOR)) return null;

  const ariaText = getAriaLabelText(sliderEl);
  if (ariaText && NON_ZOOM_ARIA_RE.test(ariaText) && !ZOOM_ARIA_RE.test(ariaText)) {
    return null;
  }

  let matchedSection = null;
  let matchedLabel = null;
  let node = sliderEl.parentElement;
  let depth = 0;

  while (
    node &&
    depth < 5 &&
    node !== document.body &&
    node !== document.documentElement
  ) {
    if (
      node.matches(
        '[data-slot="reader-shell"], [data-region="reader"], [data-slot="popover-content"], [role="dialog"]'
      )
    ) {
      break;
    }

    if (countTopLevelSliders(node) > 1) break;

    const labelEl = findLeafByRegex(node, ZOOM_LABEL_RE, { excludeButtons: true });
    if (labelEl) {
      matchedSection = node;
      matchedLabel = labelEl;
      const hasPct = Boolean(findLeafByRegex(node, PCT_RE, { excludeButtons: true }));
      const hasReset = Boolean(findResetButton(node));
      if (hasPct && hasReset) break;
      if ((hasPct || hasReset) && depth >= 2) break;
    } else if (!matchedSection && ZOOM_ARIA_RE.test(ariaText) && findResetButton(node)) {
      matchedSection = node;
    }

    node = node.parentElement;
    depth += 1;
  }

  if (!matchedSection) {
    if (ZOOM_ARIA_RE.test(ariaText) && sliderEl.parentElement) {
      return {
        section: sliderEl.parentElement,
        labelEl: null,
        headerRow: null,
        pctEl: findLeafByRegex(sliderEl.parentElement, PCT_RE, { excludeButtons: true }),
        resetBtn: findResetButton(sliderEl.parentElement),
      };
    }
    return null;
  }

  const pctEl = findLeafByRegex(matchedSection, PCT_RE, { excludeButtons: true });
  const resetBtn = findResetButton(matchedSection);

  let headerRow = null;
  if (matchedLabel) {
    let candidate = matchedLabel.parentElement;
    while (candidate && candidate !== matchedSection && !candidate.contains(sliderEl)) {
      headerRow = candidate;
      if (pctEl && candidate.contains(pctEl)) break;
      if (resetBtn && candidate.contains(resetBtn)) break;
      candidate = candidate.parentElement;
    }
    if (!headerRow && matchedLabel.parentElement && !matchedLabel.parentElement.contains(sliderEl)) {
      headerRow = matchedLabel.parentElement;
    }
  }

  return {
    section: matchedSection,
    labelEl: matchedLabel,
    headerRow,
    pctEl,
    resetBtn,
  };
}

function findPopoverBody(zoomSection) {
  let node = zoomSection?.parentElement;
  let depth = 0;

  while (
    node &&
    depth < 5 &&
    node !== document.body &&
    node !== document.documentElement
  ) {
    if (node.matches('[data-slot="reader-shell"], [data-region="reader"]')) break;

    const text = (node.textContent || "").toLowerCase();
    let keywordHits = 0;
    for (const kw of POPOVER_KEYWORDS) {
      if (text.includes(kw)) keywordHits += 1;
    }

    const elementChildren = Array.from(node.children).filter(
      (c) => !c.hasAttribute("data-bmr-root")
    );
    if (keywordHits >= 4 && elementChildren.length >= 4) {
      return node;
    }
    if (node.matches('[data-slot="popover-content"], [role="dialog"]')) {
      return keywordHits >= 3 ? node : null;
    }

    node = node.parentElement;
    depth += 1;
  }
  return null;
}

// ── UI Control Builders (General & Filters Tabs) ────────────────────────────
const IGNORED_CLONE_ATTRS = new Set([
  "id",
  "tabindex",
  "aria-hidden",
  "aria-label",
  "aria-labelledby",
  "aria-describedby",
  "aria-disabled",
  "disabled",
  "data-disabled",
  "name",
  "form",
  "value",
]);

function snapshotElementAttrs(el) {
  const attrs = {};
  if (!el) return attrs;
  for (const name of el.getAttributeNames()) {
    if (IGNORED_CLONE_ATTRS.has(name) || name.startsWith("data-bmr-")) continue;
    attrs[name] = el.getAttribute(name);
  }
  return attrs;
}

function findSwitchVisualNodes(container) {
  if (!container) return { root: null, thumb: null };
  const root = container.matches('[data-slot="switch"], [role="switch"]')
    ? container
    : container.querySelector('[data-slot="switch"], [role="switch"]');
  if (!root) return { root: null, thumb: null };
  const thumb =
    root.querySelector('[data-slot="switch-thumb"]') ||
    Array.from(root.children).find((c) => c instanceof HTMLElement && c.tagName !== "INPUT") ||
    null;
  return { root, thumb };
}

let cachedSwitchTemplate = undefined;
let switchTemplateCacheListener = false;

function invalidateSwitchTemplateCache() {
  cachedSwitchTemplate = undefined;
}

function getNativeSwitchTemplate() {
  if (!switchTemplateCacheListener && typeof window !== "undefined") {
    switchTemplateCacheListener = true;
    window.addEventListener(BRIDGE_PROBE_EVENT, invalidateSwitchTemplateCache);
  }
  if (cachedSwitchTemplate !== undefined) {
    return cachedSwitchTemplate;
  }

  // 1. Prefer real off & on ui.Switch probes rendered by assets/reader-bridge.mjs.
  const bridge = getReaderBridge();
  const offNodes = findSwitchVisualNodes(bridge?.switchOff);
  const onNodes = findSwitchVisualNodes(bridge?.switchOn);
  if (offNodes.root && onNodes.root) {
    cachedSwitchTemplate = {
      source: "probe",
      tagName: offNodes.root.tagName.toLowerCase(),
      offAttrs: snapshotElementAttrs(offNodes.root),
      onAttrs: snapshotElementAttrs(onNodes.root),
      thumbTag: (offNodes.thumb?.tagName || "span").toLowerCase(),
      thumbOffAttrs: snapshotElementAttrs(offNodes.thumb),
      thumbOnAttrs: snapshotElementAttrs(onNodes.thumb),
    };
    return cachedSwitchTemplate;
  }

  // 2. Fallback: clone any live native [data-slot="switch"] present anywhere in Caye.
  const live = Array.from(document.querySelectorAll('[data-slot="switch"]')).find(
    (el) => !el.closest("[data-bmr-root]")
  );
  if (live) {
    const thumb =
      live.querySelector('[data-slot="switch-thumb"]') ||
      Array.from(live.children).find((c) => c instanceof HTMLElement && c.tagName !== "INPUT") ||
      null;
    const baseAttrs = snapshotElementAttrs(live);
    const thumbBase = snapshotElementAttrs(thumb);
    const usesDataState = "data-state" in baseAttrs;
    const usesDataChecked = "data-checked" in baseAttrs || "data-unchecked" in baseAttrs;

    const offAttrs = { ...baseAttrs, "aria-checked": "false" };
    const onAttrs = { ...baseAttrs, "aria-checked": "true" };
    const thumbOffAttrs = { ...thumbBase };
    const thumbOnAttrs = { ...thumbBase };

    if (usesDataState) {
      offAttrs["data-state"] = "unchecked";
      onAttrs["data-state"] = "checked";
      thumbOffAttrs["data-state"] = "unchecked";
      thumbOnAttrs["data-state"] = "checked";
    }
    if (usesDataChecked || !usesDataState) {
      delete offAttrs["data-checked"];
      offAttrs["data-unchecked"] = "";
      delete onAttrs["data-unchecked"];
      onAttrs["data-checked"] = "";
      delete thumbOffAttrs["data-checked"];
      thumbOffAttrs["data-unchecked"] = "";
      delete thumbOnAttrs["data-unchecked"];
      thumbOnAttrs["data-checked"] = "";
    }

    cachedSwitchTemplate = {
      source: "live",
      tagName: live.tagName.toLowerCase(),
      offAttrs,
      onAttrs,
      thumbTag: (thumb?.tagName || "span").toLowerCase(),
      thumbOffAttrs,
      thumbOnAttrs,
    };
    return cachedSwitchTemplate;
  }

  return null;
}

function applyTemplateAttrs(el, prevAttrs, nextAttrs) {
  if (prevAttrs) {
    for (const key of Object.keys(prevAttrs)) {
      if (!(key in nextAttrs)) {
        el.removeAttribute(key);
      }
    }
  }
  for (const [key, val] of Object.entries(nextAttrs)) {
    el.setAttribute(key, val == null ? "" : val);
  }
}

function buildToggleRow({ label, hint, checked, disabled = false, onChange }) {
  const row = document.createElement("div");
  row.setAttribute("data-bmr-toggle-row", "");

  const copy = document.createElement("div");
  copy.setAttribute("data-bmr-toggle-copy", "");

  const labelEl = document.createElement("span");
  labelEl.setAttribute("data-bmr-label", "");
  labelEl.textContent = label;
  copy.appendChild(labelEl);

  if (hint) {
    const hintEl = document.createElement("span");
    hintEl.setAttribute("data-bmr-hint", "");
    hintEl.textContent = hint;
    copy.appendChild(hintEl);
  }

  let currentChecked = Boolean(checked);
  let currentDisabled = Boolean(disabled);
  let activeTemplate = null;
  let sw = null;
  let thumb = null;
  let appliedRootAttrs = null;
  let appliedThumbAttrs = null;

  function syncState() {
    if (!sw) return;
    if (activeTemplate) {
      const nextRoot = currentChecked ? activeTemplate.onAttrs : activeTemplate.offAttrs;
      const nextThumb = currentChecked ? activeTemplate.thumbOnAttrs : activeTemplate.thumbOffAttrs;
      applyTemplateAttrs(sw, appliedRootAttrs, nextRoot);
      appliedRootAttrs = nextRoot;
      if (thumb) {
        applyTemplateAttrs(thumb, appliedThumbAttrs, nextThumb);
        appliedThumbAttrs = nextThumb;
      }
    }
    sw.setAttribute("aria-checked", String(currentChecked));

    if (sw.tagName === "BUTTON") {
      sw.disabled = currentDisabled;
    } else {
      sw.tabIndex = currentDisabled ? -1 : 0;
    }
    if (currentDisabled) {
      sw.setAttribute("aria-disabled", "true");
      sw.setAttribute("data-disabled", "");
      if (thumb && activeTemplate) thumb.setAttribute("data-disabled", "");
    } else {
      sw.removeAttribute("aria-disabled");
      sw.removeAttribute("data-disabled");
      if (thumb) thumb.removeAttribute("data-disabled");
    }
  }

  function handleToggle() {
    if (currentDisabled) return;
    currentChecked = !currentChecked;
    syncState();
    onChange(currentChecked);
  }

  function mountSwitch(template) {
    const tag = template ? template.tagName : "button";
    const nextSw = document.createElement(tag);
    if (tag === "button") nextSw.type = "button";
    nextSw.setAttribute("role", "switch");
    nextSw.setAttribute("data-bmr-switch", "");
    nextSw.setAttribute("aria-label", label);
    if (template) {
      nextSw.setAttribute("data-bmr-native-switch", template.source);
    }

    const nextThumb = document.createElement(template ? template.thumbTag : "span");
    nextThumb.setAttribute("data-bmr-switch-thumb", "");
    nextSw.appendChild(nextThumb);

    nextSw.addEventListener("click", handleToggle);
    if (tag !== "button") {
      nextSw.addEventListener("keydown", (event) => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          handleToggle();
        }
      });
    }

    if (sw && sw.parentElement === row) {
      row.replaceChild(nextSw, sw);
    } else {
      row.appendChild(nextSw);
    }

    sw = nextSw;
    thumb = nextThumb;
    activeTemplate = template;
    appliedRootAttrs = null;
    appliedThumbAttrs = null;
    syncState();
  }

  row.appendChild(copy);
  mountSwitch(getNativeSwitchTemplate());

  return {
    row,
    setChecked(val) {
      currentChecked = Boolean(val);
      syncState();
    },
    setDisabled(val) {
      currentDisabled = Boolean(val);
      syncState();
    },
    refreshTemplate() {
      const next = getNativeSwitchTemplate();
      if (!next) return;
      if (activeTemplate && activeTemplate.source === next.source) return;
      mountSwitch(next);
    },
  };
}

function buildSegmentedControl({ options, value, ariaLabel, onChange }) {
  const group = document.createElement("div");
  group.setAttribute("data-bmr-seg", "");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", ariaLabel);

  const buttons = new Map();

  for (const opt of options) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("data-bmr-seg-btn", "");
    btn.setAttribute("aria-pressed", String(opt.value === value));

    if (opt.swatch) {
      const dot = document.createElement("span");
      dot.setAttribute("data-bmr-swatch", "");
      dot.style.backgroundColor = opt.swatch;
      btn.appendChild(dot);
    }

    const txt = document.createElement("span");
    txt.textContent = opt.label;
    btn.appendChild(txt);

    btn.addEventListener("click", () => {
      onChange(opt.value);
    });

    buttons.set(opt.value, btn);
    group.appendChild(btn);
  }

  return {
    group,
    setValue(nextVal) {
      for (const [val, btn] of buttons) {
        btn.setAttribute("aria-pressed", String(val === nextVal));
      }
    },
  };
}

function findNativeOnlyForTitleRow(popoverBody) {
  if (!popoverBody) return null;
  const labelEl = findLeafByRegex(popoverBody, /^only\s+for\s+this\s+title:?$/i, { excludeButtons: true });
  if (!labelEl) return null;

  let best = null;
  let container = labelEl.parentElement;
  for (let depth = 0; depth < 4 && container && container !== popoverBody; depth += 1) {
    if (container.closest("[data-bmr-root]")) return null;
    const text = (container.textContent || "").toLowerCase();
    if (
      text.includes("zoom") ||
      text.includes("reading direction") ||
      text.includes("scroll direction") ||
      text.includes("space between") ||
      text.includes("page shadow") ||
      text.includes("rotation") ||
      text.includes("mark last page") ||
      text.includes("layout")
    ) {
      break;
    }
    const sw = container.querySelector('[role="switch"], [data-slot="switch"], input[type="checkbox"]');
    if (sw && !sw.closest("[data-bmr-root]")) {
      best = container;
    }
    container = container.parentElement;
  }
  return best;
}

function findNativePageShadow(popoverBody) {
  if (!popoverBody) return null;
  const labelEl = findLeafByRegex(popoverBody, /^page\s+shadow:?$/i, { excludeButtons: true });
  if (!labelEl) return null;

  let container = labelEl.parentElement;
  for (let depth = 0; depth < 4 && container && container !== popoverBody; depth += 1) {
    if (container.closest("[data-bmr-root]")) return null;
    const text = (container.textContent || "").toLowerCase();
    if (
      text.includes("first page") ||
      text.includes("shift spread") ||
      text.includes("reading direction") ||
      text.includes("space between pages")
    ) {
      break;
    }

    const sw = container.querySelector('[role="switch"], [data-slot="switch"], input[type="checkbox"]');
    if (sw && !sw.closest("[data-bmr-root]")) {
      return {
        row: container,
        control: sw,
        readChecked: () => {
          if (sw.tagName === "INPUT") return Boolean(sw.checked);
          if (sw.getAttribute("aria-checked") === "true") return true;
          if (sw.getAttribute("data-state") === "checked") return true;
          if (sw.hasAttribute("data-checked")) return true;
          return false;
        },
        toggle: () => sw.click(),
      };
    }

    const btns = Array.from(container.querySelectorAll('button, [role="radio"], [role="tab"]')).filter(
      (b) => !b.closest("[data-bmr-root]")
    );
    const onBtn = btns.find((b) => /^(?:on|yes|show|enabled)$/i.test((b.textContent || "").trim()));
    const offBtn = btns.find((b) => /^(?:off|no|hide|disabled)$/i.test((b.textContent || "").trim()));
    if (onBtn && offBtn) {
      const isOn = () => {
        const onAct = readButtonActiveState(onBtn);
        if (onAct !== null) return onAct;
        const offAct = readButtonActiveState(offBtn);
        if (offAct !== null) return !offAct;
        const onBg = window.getComputedStyle(onBtn).backgroundColor;
        const offBg = window.getComputedStyle(offBtn).backgroundColor;
        if (onBg !== offBg) {
          const onClear = isColorTransparent(onBg);
          const offClear = isColorTransparent(offBg);
          if (!onClear && offClear) return true;
          if (!offClear && onClear) return false;
        }
        return false;
      };
      return {
        row: container,
        control: container,
        readChecked: isOn,
        toggle: () => (isOn() ? offBtn : onBtn).click(),
      };
    }

    container = container.parentElement;
  }

  return null;
}

function isSpreadModeActive(popoverBody) {
  if (findNativePageShadow(popoverBody)) return true;
  if (
    popoverBody &&
    findLeafByRegex(popoverBody, /^(?:first\s+page|shift\s+spreads?|page\s+shadow):?$/i, {
      excludeButtons: true,
    })
  ) {
    return true;
  }
  const pv = document.querySelector(PAGED_VIEW_SELECTOR);
  if (pv) {
    const imgs = Array.from(pv.querySelectorAll("img")).filter(
      (im) => !im.closest("[data-bmr-root]")
    );
    if (imgs.length === 2) return true;
  }
  return false;
}

function buildGeneralPanel(settingsStore, wakeLock, ctx) {
  const panel = document.createElement("div");
  panel.setAttribute("data-bmr-root", "");
  panel.setAttribute("data-bmr-tab-panel", "general");
  panel.setAttribute("role", "tabpanel");

  const initial = settingsStore.get();

  // 1. Background color
  const bgGroup = document.createElement("div");
  bgGroup.setAttribute("data-bmr-group", "");
  const bgLabel = document.createElement("span");
  bgLabel.setAttribute("data-bmr-label", "");
  bgLabel.textContent = "Background color";
  const bgSeg = buildSegmentedControl({
    ariaLabel: "Background color",
    value: initial.background,
    options: [
      { value: "auto", label: "Auto" },
      { value: "black", label: "Black", swatch: "#000000" },
      { value: "gray", label: "Gray", swatch: "#27272c" },
      { value: "white", label: "White", swatch: "#f4f4f1" },
    ],
    onChange: (value) => settingsStore.update({ background: value }),
  });
  bgGroup.appendChild(bgLabel);
  bgGroup.appendChild(bgSeg.group);

  // 2. Animate page transitions (true dual-page outgoing + incoming animations)
  const animGroup = document.createElement("div");
  animGroup.setAttribute("data-bmr-group", "");
  const animToggle = buildToggleRow({
    label: "Animate page transitions",
    checked: initial.animateTransitions,
    onChange: (checked) => settingsStore.update({ animateTransitions: checked }),
  });
  const animSub = document.createElement("div");
  animSub.setAttribute("data-bmr-subpanel", "");
  animSub.hidden = !initial.animateTransitions;
  const animSeg = buildSegmentedControl({
    ariaLabel: "Page transition animation style",
    value: initial.transitionStyle,
    options: [
      { value: "slide", label: "Slide" },
      { value: "stack", label: "Stack" },
      { value: "crossfade", label: "Fade" },
      { value: "zoom", label: "Zoom" },
    ],
    onChange: (value) => settingsStore.update({ transitionStyle: value }),
  });
  animSub.appendChild(animSeg.group);
  animGroup.appendChild(animToggle.row);
  animGroup.appendChild(animSub);

  // 3. Click / tap zones
  const zoneGroup = document.createElement("div");
  zoneGroup.setAttribute("data-bmr-group", "");
  const zoneLabel = document.createElement("span");
  zoneLabel.setAttribute("data-bmr-label", "");
  zoneLabel.textContent = "Click / tap zones";
  const zoneSeg = buildSegmentedControl({
    ariaLabel: "Click and tap zones",
    value: initial.tapZoneMode,
    options: [
      { value: "default", label: "Default" },
      { value: "left-right", label: "L / R" },
      { value: "l-shaped", label: "L-shape" },
      { value: "kindle-ish", label: "Kindle" },
    ],
    onChange: (value) => {
      settingsStore.update({ tapZoneMode: value });
      ctx?.tapZones?.showPreview();
    },
  });
  const zoneSub = document.createElement("div");
  zoneSub.setAttribute("data-bmr-subpanel", "");
  const zoneInvertToggle = buildToggleRow({
    label: "Invert zones",
    checked: initial.tapZoneInvert,
    onChange: (checked) => {
      settingsStore.update({ tapZoneInvert: checked });
      ctx?.tapZones?.showPreview();
    },
  });
  const zoneSmallerToggle = buildToggleRow({
    label: "Smaller edge zones",
    checked: initial.tapZoneSmaller,
    onChange: (checked) => {
      settingsStore.update({ tapZoneSmaller: checked });
      ctx?.tapZones?.showPreview();
    },
  });
  // 4. Page shadow (proxy for Caye's native Spread-mode Page shadow control)
  let activePageShadow = null;
  const pageShadowToggle = buildToggleRow({
    label: "Page shadow",
    checked: false,
    onChange: () => {
      if (!activePageShadow) return;
      activePageShadow.toggle();
      window.requestAnimationFrame(() => {
        if (activePageShadow) pageShadowToggle.setChecked(activePageShadow.readChecked());
      });
    },
  });
  pageShadowToggle.row.hidden = true;

  // 4b. Invert double pages (shown in Spread mode or when Split wide pages is enabled)
  const invertSpreadToggle = buildToggleRow({
    label: "Invert double pages",
    checked: initial.invertDoublePages,
    onChange: (checked) => settingsStore.update({ invertDoublePages: checked }),
  });
  invertSpreadToggle.row.hidden = true;
  let lastNativeSpread = false;

  // 4c. Split wide / double pages (Mihon dualPageSplit)
  const splitWideToggle = buildToggleRow({
    label: "Split wide pages",
    checked: initial.dualPageSplit,
    onChange: (checked) => settingsStore.update({ dualPageSplit: checked }),
  });

  // 4d. Navigate pan (Mihon navigateToPan) + invert sub-toggle
  const navPanToggle = buildToggleRow({
    label: "Pan before turning page",
    checked: initial.navigateToPan,
    onChange: (checked) => settingsStore.update({ navigateToPan: checked }),
  });
  const navPanSub = document.createElement("div");
  navPanSub.setAttribute("data-bmr-subpanel", "");
  navPanSub.hidden = !initial.navigateToPan;
  const navPanInvertToggle = buildToggleRow({
    label: "Invert pan direction",
    checked: initial.navigatePanInvert,
    onChange: (checked) => settingsStore.update({ navigatePanInvert: checked }),
  });
  navPanSub.appendChild(navPanInvertToggle.row);

  // 4e. Zoom start position (Mihon ZoomStartType)
  const zoomStartGroup = document.createElement("div");
  zoomStartGroup.setAttribute("data-bmr-group", "");
  const zoomStartLabel = document.createElement("span");
  zoomStartLabel.setAttribute("data-bmr-label", "");
  zoomStartLabel.textContent = "Zoom start position";
  const zoomStartSeg = buildSegmentedControl({
    ariaLabel: "Zoom start position",
    value: initial.zoomStart,
    options: [
      { value: "auto", label: "Auto" },
      { value: "left", label: "Left" },
      { value: "right", label: "Right" },
      { value: "center", label: "Center" },
    ],
    onChange: (value) => settingsStore.update({ zoomStart: value }),
  });
  zoomStartGroup.appendChild(zoomStartLabel);
  zoomStartGroup.appendChild(zoomStartSeg.group);

  // 5. Show page number
  const pageNumToggle = buildToggleRow({
    label: "Show page number",
    checked: initial.showPageNumber,
    onChange: (checked) => settingsStore.update({ showPageNumber: checked }),
  });

  // 6. Keep screen on
  const wakeSupported = wakeLock.isSupported();
  const wakeToggle = buildToggleRow({
    label: "Keep screen on",
    hint: wakeSupported ? undefined : "Not supported on this device",
    checked: wakeSupported && initial.keepScreenOn,
    disabled: !wakeSupported,
    onChange: (checked) => settingsStore.update({ keepScreenOn: checked }),
  });

  // 7. Auto-scroll (shows only the slider matching the active page mode)
  const autoScrollToggle = buildToggleRow({
    label: "Auto-scroll",
    checked: initial.autoScrollEnabled,
    onChange: (checked) => settingsStore.update({ autoScrollEnabled: checked }),
  });

  const autoScrollSub = document.createElement("div");
  autoScrollSub.setAttribute("data-bmr-subpanel", "");
  autoScrollSub.hidden = !initial.autoScrollEnabled;

  const scrollSpeedBlock = document.createElement("div");
  scrollSpeedBlock.setAttribute("data-bmr-subpanel", "");
  const scrollSpeedHeader = document.createElement("div");
  scrollSpeedHeader.setAttribute("data-bmr-slider-header", "");
  const scrollSpeedLabel = document.createElement("span");
  scrollSpeedLabel.setAttribute("data-bmr-hint", "");
  scrollSpeedLabel.textContent = "Scroll speed";
  const scrollSpeedResetBtn = document.createElement("button");
  scrollSpeedResetBtn.type = "button";
  scrollSpeedResetBtn.setAttribute("data-bmr-reset-btn", "");
  scrollSpeedResetBtn.textContent = "Reset";
  scrollSpeedResetBtn.disabled = initial.autoScrollSpeed === DEFAULT_SETTINGS.autoScrollSpeed;
  scrollSpeedResetBtn.addEventListener("click", () => {
    settingsStore.update({ autoScrollSpeed: DEFAULT_SETTINGS.autoScrollSpeed });
  });
  scrollSpeedHeader.appendChild(scrollSpeedLabel);
  scrollSpeedHeader.appendChild(scrollSpeedResetBtn);

  const autoScrollSpeedSlider = buildStepperSlider({
    value: initial.autoScrollSpeed,
    min: 10,
    max: 400,
    step: 1,
    buttonStep: 10,
    defaultValue: DEFAULT_SETTINGS.autoScrollSpeed,
    unit: "px/s",
    ariaLabel: "Auto-scroll speed",
    onChange: (val) => settingsStore.update({ autoScrollSpeed: val }),
  });
  scrollSpeedBlock.appendChild(scrollSpeedHeader);
  scrollSpeedBlock.appendChild(autoScrollSpeedSlider.el);

  const pageDelayBlock = document.createElement("div");
  pageDelayBlock.setAttribute("data-bmr-subpanel", "");
  const pageDelayHeader = document.createElement("div");
  pageDelayHeader.setAttribute("data-bmr-slider-header", "");
  const pageDelayLabel = document.createElement("span");
  pageDelayLabel.setAttribute("data-bmr-hint", "");
  pageDelayLabel.textContent = "Page delay";
  const pageDelayResetBtn = document.createElement("button");
  pageDelayResetBtn.type = "button";
  pageDelayResetBtn.setAttribute("data-bmr-reset-btn", "");
  pageDelayResetBtn.textContent = "Reset";
  pageDelayResetBtn.disabled = initial.autoScrollPageDelay === DEFAULT_SETTINGS.autoScrollPageDelay;
  pageDelayResetBtn.addEventListener("click", () => {
    settingsStore.update({ autoScrollPageDelay: DEFAULT_SETTINGS.autoScrollPageDelay });
  });
  pageDelayHeader.appendChild(pageDelayLabel);
  pageDelayHeader.appendChild(pageDelayResetBtn);

  const autoScrollDelaySlider = buildStepperSlider({
    value: initial.autoScrollPageDelay,
    min: 1,
    max: 60,
    step: 1,
    buttonStep: 5,
    defaultValue: DEFAULT_SETTINGS.autoScrollPageDelay,
    unit: "s",
    ariaLabel: "Auto-scroll page delay",
    onChange: (val) => settingsStore.update({ autoScrollPageDelay: val }),
  });
  pageDelayBlock.appendChild(pageDelayHeader);
  pageDelayBlock.appendChild(autoScrollDelaySlider.el);

  function syncAutoScrollMode() {
    const continuous = isReaderContinuousMode();
    scrollSpeedBlock.hidden = !continuous;
    pageDelayBlock.hidden = continuous;
    splitWideToggle.row.hidden = continuous;
    navPanToggle.row.hidden = continuous;
    navPanSub.hidden = continuous || !settingsStore.get().navigateToPan;
    zoomStartGroup.hidden = continuous;
    invertSpreadToggle.row.hidden = continuous || !(lastNativeSpread || settingsStore.get().dualPageSplit);
  }
  syncAutoScrollMode();

  autoScrollSub.appendChild(scrollSpeedBlock);
  autoScrollSub.appendChild(pageDelayBlock);

  // 8. Per-title reset button
  const resetTitleBtn = document.createElement("button");
  resetTitleBtn.type = "button";
  resetTitleBtn.setAttribute("data-bmr-subtle-btn", "");
  resetTitleBtn.textContent = "Use defaults for this title";
  resetTitleBtn.disabled = !settingsStore.hasTitleOverrides();
  resetTitleBtn.addEventListener("click", () => {
    settingsStore.resetCurrentTitle();
    resetTitleBtn.disabled = true;
  });

  zoneSub.appendChild(zoneInvertToggle.row);
  zoneSub.appendChild(zoneSmallerToggle.row);
  zoneSub.appendChild(pageShadowToggle.row);
  zoneSub.appendChild(splitWideToggle.row);
  zoneSub.appendChild(invertSpreadToggle.row);
  zoneSub.appendChild(navPanToggle.row);
  zoneSub.appendChild(navPanSub);
  zoneSub.appendChild(pageNumToggle.row);
  zoneSub.appendChild(wakeToggle.row);
  zoneSub.appendChild(autoScrollToggle.row);
  zoneSub.appendChild(autoScrollSub);

  zoneGroup.appendChild(zoneLabel);
  zoneGroup.appendChild(zoneSeg.group);
  zoneGroup.appendChild(zoneSub);

  panel.appendChild(bgGroup);
  panel.appendChild(animGroup);
  panel.appendChild(zoomStartGroup);
  panel.appendChild(zoneGroup);
  panel.appendChild(resetTitleBtn);

  const onProbeReady = () => {
    animToggle.refreshTemplate();
    zoneInvertToggle.refreshTemplate();
    zoneSmallerToggle.refreshTemplate();
    pageShadowToggle.refreshTemplate();
    splitWideToggle.refreshTemplate();
    invertSpreadToggle.refreshTemplate();
    navPanToggle.refreshTemplate();
    navPanInvertToggle.refreshTemplate();
    pageNumToggle.refreshTemplate();
    wakeToggle.refreshTemplate();
    autoScrollToggle.refreshTemplate();
  };
  window.addEventListener(BRIDGE_PROBE_EVENT, onProbeReady);
  window.addEventListener(BRIDGE_CONTEXT_EVENT, syncAutoScrollMode);

  const unsubscribe = settingsStore.subscribe((s) => {
    bgSeg.setValue(s.background);
    animToggle.setChecked(s.animateTransitions);
    animSub.hidden = !s.animateTransitions;
    animSeg.setValue(s.transitionStyle);
    zoomStartSeg.setValue(s.zoomStart);
    zoneSeg.setValue(s.tapZoneMode);
    zoneInvertToggle.setChecked(s.tapZoneInvert);
    zoneSmallerToggle.setChecked(s.tapZoneSmaller);
    splitWideToggle.setChecked(s.dualPageSplit);
    invertSpreadToggle.setChecked(s.invertDoublePages);
    navPanToggle.setChecked(s.navigateToPan);
    navPanInvertToggle.setChecked(s.navigatePanInvert);
    pageNumToggle.setChecked(s.showPageNumber);
    wakeToggle.setChecked(wakeSupported && s.keepScreenOn);
    autoScrollToggle.setChecked(s.autoScrollEnabled);
    autoScrollSub.hidden = !s.autoScrollEnabled;
    syncAutoScrollMode();
    autoScrollSpeedSlider.setValue(s.autoScrollSpeed);
    scrollSpeedResetBtn.disabled = s.autoScrollSpeed === DEFAULT_SETTINGS.autoScrollSpeed;
    autoScrollDelaySlider.setValue(s.autoScrollPageDelay);
    pageDelayResetBtn.disabled = s.autoScrollPageDelay === DEFAULT_SETTINGS.autoScrollPageDelay;
    resetTitleBtn.disabled = !settingsStore.hasTitleOverrides();
  });

  return {
    panel,
    syncAutoScrollMode,
    syncSpreadVisible(show) {
      lastNativeSpread = Boolean(show);
      invertSpreadToggle.row.hidden =
        isReaderContinuousMode() || !(lastNativeSpread || settingsStore.get().dualPageSplit);
    },
    syncPageShadow(nativeCtrl) {
      activePageShadow = nativeCtrl || null;
      if (activePageShadow) {
        pageShadowToggle.row.hidden = false;
        pageShadowToggle.setChecked(activePageShadow.readChecked());
      } else {
        pageShadowToggle.row.hidden = true;
      }
    },
    destroy() {
      window.removeEventListener(BRIDGE_PROBE_EVENT, onProbeReady);
      window.removeEventListener(BRIDGE_CONTEXT_EVENT, syncAutoScrollMode);
      contPadSlider.destroy();
      contGapSlider.destroy();
      autoScrollSpeedSlider.destroy();
      autoScrollDelaySlider.destroy();
      unsubscribe();
    },
  };
}

function buildReadingInlineControls(settingsStore, ctx) {
  const initial = settingsStore.get();

  // Crop borders — anchored before Mark last page as read
  const cropGroup = document.createElement("div");
  cropGroup.setAttribute("data-bmr-root", "");
  cropGroup.setAttribute("data-bmr-reading-item", "");
  cropGroup.setAttribute("data-bmr-reading-inline", "");
  const cropToggle = buildToggleRow({
    label: "Crop borders",
    checked: initial.cropBorders,
    onChange: (checked) => {
      settingsStore.update({ cropBorders: checked });
      ctx?.cropBorders?.apply();
    },
  });
  const cropStatus = document.createElement("div");
  cropStatus.setAttribute("data-bmr-status-line", "");
  cropGroup.appendChild(cropToggle.row);
  cropGroup.appendChild(cropStatus);

  function syncStatus() {
    const continuous = isReaderContinuousMode();
    cropToggle.setDisabled(continuous);
    const cs = ctx?.cropBorders?.getStatus();
    if (continuous) {
      cropStatus.removeAttribute("data-bmr-tone");
      cropStatus.textContent = "Disabled in Continuous / Webtoon mode";
    } else if (cs && settingsStore.get().cropBorders && cs.corsBlockedCount > 0) {
      cropStatus.setAttribute("data-bmr-tone", "warn");
      cropStatus.textContent = `${cs.corsBlockedCount} page(s) skipped (external host blocks CORS canvas reads)`;
    } else {
      cropStatus.removeAttribute("data-bmr-tone");
      cropStatus.textContent = "";
    }
  }

  const onProbeReady = () => {
    cropToggle.refreshTemplate();
  };
  window.addEventListener(BRIDGE_PROBE_EVENT, onProbeReady);
  window.addEventListener(BRIDGE_CONTEXT_EVENT, syncStatus);

  const unsubSettings = settingsStore.subscribe((s) => {
    cropToggle.setChecked(s.cropBorders);
    syncStatus();
  });

  const unsubCrop = ctx?.cropBorders ? ctx.cropBorders.subscribe(syncStatus) : () => {};

  syncStatus();

  return {
    cropGroup,
    destroy() {
      window.removeEventListener(BRIDGE_PROBE_EVENT, onProbeReady);
      window.removeEventListener(BRIDGE_CONTEXT_EVENT, syncStatus);
      unsubSettings();
      unsubCrop();
    },
  };
}

// ── Reusable Pill Stepper-Slider ────────────────────────────────────────────
function buildStepperSlider({
  value,
  min,
  max,
  step = 1,
  buttonStep = 5,
  defaultValue = null,
  unit = "",
  channel = false,
  fillBg = "",
  ariaLabel = "Value",
  onChange,
}) {
  const wrap = document.createElement("div");
  wrap.setAttribute("data-bmr-pill-stepper", "");
  if (channel) wrap.setAttribute("data-bmr-channel", "");
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", ariaLabel);

  const minusBtn = document.createElement("button");
  minusBtn.type = "button";
  minusBtn.setAttribute("data-bmr-step-btn", "minus");
  minusBtn.setAttribute("aria-label", `Decrease ${ariaLabel}`);
  minusBtn.title = `−${buttonStep}${unit} (Shift for −${step}${unit})`;
  minusBtn.appendChild(createSvg(["M3.5 8h9"]));

  const track = document.createElement("div");
  track.setAttribute("data-bmr-pill-track", "");
  track.title = `Drag to scrub · Click to type · Scroll for ±${step}${unit} (Shift for ±${buttonStep}${unit})`;
  if (fillBg) track.style.setProperty("--bmr-pill-fill-bg", fillBg);

  const fill = document.createElement("div");
  fill.setAttribute("data-bmr-pill-fill", "");
  track.appendChild(fill);

  const input = document.createElement("input");
  input.type = "number";
  input.inputMode = "numeric";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.setAttribute("data-bmr-pill-input", "");
  if (!unit) input.setAttribute("data-bmr-no-unit", "");
  input.setAttribute("aria-label", ariaLabel);
  track.appendChild(input);

  let unitEl = null;
  if (unit) {
    unitEl = document.createElement("span");
    unitEl.setAttribute("data-bmr-pill-unit", "");
    unitEl.textContent = unit;
    track.appendChild(unitEl);
  }

  const plusBtn = document.createElement("button");
  plusBtn.type = "button";
  plusBtn.setAttribute("data-bmr-step-btn", "plus");
  plusBtn.setAttribute("aria-label", `Increase ${ariaLabel}`);
  plusBtn.title = `+${buttonStep}${unit} (Shift for +${step}${unit})`;
  plusBtn.appendChild(createSvg(["M8 3.5v9M3.5 8h9"]));

  wrap.appendChild(minusBtn);
  wrap.appendChild(track);
  wrap.appendChild(plusBtn);

  let current = clampInt(value, min, max, defaultValue ?? min);
  let draftBeforeEdit = current;
  let holdDelayTimer = 0;
  let holdIntervalTimer = 0;

  function resizeInput(str) {
    const len = Math.max(unit ? 2 : 3, String(str).length);
    input.style.width = `${len}ch`;
  }

  function syncVisual(forceInput = false) {
    const pct = max > min ? clamp(((current - min) / (max - min)) * 100, 0, 100) : 0;
    track.style.setProperty("--bmr-pill-pct", `${pct.toFixed(2)}%`);
    if (forceInput || document.activeElement !== input) {
      const str = String(current);
      input.value = str;
      resizeInput(str);
    }
    minusBtn.disabled = current <= min;
    plusBtn.disabled = current >= max;
  }

  function emit(rawNext) {
    const next = clampInt(rawNext, min, max, current);
    if (next === current) {
      syncVisual(true);
      return;
    }
    current = next;
    syncVisual(true);
    if (typeof onChange === "function") onChange(current);
  }

  function stopHold() {
    if (holdDelayTimer) {
      window.clearTimeout(holdDelayTimer);
      holdDelayTimer = 0;
    }
    if (holdIntervalTimer) {
      window.clearInterval(holdIntervalTimer);
      holdIntervalTimer = 0;
    }
  }

  function attachStepButton(btn, dir) {
    let pointerHeld = false;
    const stepNow = (shiftKey) => emit(current + dir * (shiftKey ? step : buttonStep));

    const onPointerDown = (e) => {
      if (e.button !== 0 || btn.disabled) return;
      e.preventDefault();
      pointerHeld = true;
      stepNow(e.shiftKey);
      stopHold();
      holdDelayTimer = window.setTimeout(() => {
        holdDelayTimer = 0;
        holdIntervalTimer = window.setInterval(() => {
          if (btn.disabled) {
            stopHold();
            return;
          }
          stepNow(e.shiftKey);
        }, HOLD_INTERVAL_MS);
      }, HOLD_DELAY_MS);
    };
    const onPointerEnd = () => {
      pointerHeld = false;
      stopHold();
    };
    const onClick = (e) => {
      if (pointerHeld) return;
      // Keyboard activation (Enter / Space) fires click without pointerdown.
      if (e.detail === 0) stepNow(e.shiftKey);
    };

    btn.addEventListener("pointerdown", onPointerDown);
    btn.addEventListener("pointerup", onPointerEnd);
    btn.addEventListener("pointercancel", onPointerEnd);
    btn.addEventListener("pointerleave", onPointerEnd);
    btn.addEventListener("click", onClick);

    return () => {
      stopHold();
      btn.removeEventListener("pointerdown", onPointerDown);
      btn.removeEventListener("pointerup", onPointerEnd);
      btn.removeEventListener("pointercancel", onPointerEnd);
      btn.removeEventListener("pointerleave", onPointerEnd);
      btn.removeEventListener("click", onClick);
    };
  }

  const detachMinus = attachStepButton(minusBtn, -1);
  const detachPlus = attachStepButton(plusBtn, 1);

  // Horizontal drag scrubbing inside the pill track (click without drag focuses input).
  let scrubbing = false;
  let movedEnough = false;
  let dragStartX = 0;

  function valueFromClientX(clientX) {
    const rect = track.getBoundingClientRect();
    if (rect.width <= 1) return current;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    return Math.round(min + ratio * (max - min));
  }

  const onTrackPointerDown = (e) => {
    if (e.button !== 0) return;
    if (document.activeElement === input) return;
    scrubbing = true;
    movedEnough = false;
    dragStartX = e.clientX;
    if (typeof track.setPointerCapture === "function") {
      try {
        track.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures.
      }
    }
    e.preventDefault();
  };

  const onTrackPointerMove = (e) => {
    if (!scrubbing) return;
    if (!movedEnough && Math.abs(e.clientX - dragStartX) >= 3) {
      movedEnough = true;
      track.setAttribute("data-bmr-dragging", "");
    }
    if (movedEnough) {
      emit(valueFromClientX(e.clientX));
    }
  };

  const onTrackPointerEnd = (e) => {
    if (!scrubbing) return;
    scrubbing = false;
    track.removeAttribute("data-bmr-dragging");
    if (typeof track.releasePointerCapture === "function") {
      try {
        track.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore.
      }
    }
    if (!movedEnough) {
      draftBeforeEdit = current;
      input.focus();
      input.select();
    }
  };

  const onWheel = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const dir = e.deltaY < 0 ? 1 : e.deltaY > 0 ? -1 : 0;
    if (dir === 0) return;
    const delta = e.shiftKey ? buttonStep : step;
    emit(current + dir * delta);
  };

  const onInputFocus = () => {
    draftBeforeEdit = current;
    track.setAttribute("data-bmr-editing", "");
    input.select();
  };

  const onInputChange = () => {
    resizeInput(input.value || "0");
    const parsed = parseFinite(input.value);
    if (parsed !== null) {
      const next = clampInt(parsed, min, max, current);
      if (next !== current) {
        current = next;
        const pct = max > min ? clamp(((current - min) / (max - min)) * 100, 0, 100) : 0;
        track.style.setProperty("--bmr-pill-pct", `${pct.toFixed(2)}%`);
        minusBtn.disabled = current <= min;
        plusBtn.disabled = current >= max;
        if (typeof onChange === "function") onChange(current);
      }
    }
  };

  const onInputBlur = () => {
    track.removeAttribute("data-bmr-editing");
    const parsed = parseFinite(input.value);
    if (parsed !== null) {
      emit(parsed);
    } else {
      current = draftBeforeEdit;
      syncVisual(true);
    }
  };

  const onInputKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      input.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      current = draftBeforeEdit;
      syncVisual(true);
      input.blur();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const dir = e.key === "ArrowUp" ? 1 : -1;
      emit(current + dir * (e.shiftKey ? buttonStep : step));
    }
  };

  track.addEventListener("pointerdown", onTrackPointerDown);
  track.addEventListener("pointermove", onTrackPointerMove);
  track.addEventListener("pointerup", onTrackPointerEnd);
  track.addEventListener("pointercancel", onTrackPointerEnd);
  wrap.addEventListener("wheel", onWheel, { passive: false });
  input.addEventListener("focus", onInputFocus);
  input.addEventListener("input", onInputChange);
  input.addEventListener("blur", onInputBlur);
  input.addEventListener("keydown", onInputKeyDown);

  syncVisual(true);

  return {
    el: wrap,
    setValue(nextVal) {
      const safe = clampInt(nextVal, min, max, current);
      if (safe === current && document.activeElement !== input) {
        syncVisual(false);
        return;
      }
      current = safe;
      syncVisual(false);
    },
    destroy() {
      detachMinus();
      detachPlus();
      track.removeEventListener("pointerdown", onTrackPointerDown);
      track.removeEventListener("pointermove", onTrackPointerMove);
      track.removeEventListener("pointerup", onTrackPointerEnd);
      track.removeEventListener("pointercancel", onTrackPointerEnd);
      wrap.removeEventListener("wheel", onWheel);
      input.removeEventListener("focus", onInputFocus);
      input.removeEventListener("input", onInputChange);
      input.removeEventListener("blur", onInputBlur);
      input.removeEventListener("keydown", onInputKeyDown);
    },
  };
}

function buildFiltersPanel(settingsStore, profilesStore) {
  const panel = document.createElement("div");
  panel.setAttribute("data-bmr-root", "");
  panel.setAttribute("data-bmr-tab-panel", "filters");
  panel.setAttribute("role", "tabpanel");

  const initial = settingsStore.get();
  const destroyables = [];

  // ── 1. Custom brightness ────────────────────────────────────────────────
  const brightGroup = document.createElement("div");
  brightGroup.setAttribute("data-bmr-group", "");

  const brightToggle = buildToggleRow({
    label: "Custom brightness",
    checked: initial.customBrightnessEnabled,
    onChange: (checked) => settingsStore.update({ customBrightnessEnabled: checked }),
  });

  const brightSub = document.createElement("div");
  brightSub.setAttribute("data-bmr-subpanel", "");
  brightSub.hidden = !initial.customBrightnessEnabled;

  const brightHeader = document.createElement("div");
  brightHeader.setAttribute("data-bmr-slider-header", "");
  const brightSubLabel = document.createElement("span");
  brightSubLabel.setAttribute("data-bmr-hint", "");
  brightSubLabel.textContent = "Level (10% – 200%)";
  const brightResetBtn = document.createElement("button");
  brightResetBtn.type = "button";
  brightResetBtn.setAttribute("data-bmr-reset-btn", "");
  brightResetBtn.textContent = "Reset";
  brightResetBtn.disabled = initial.customBrightness === 100;
  brightResetBtn.addEventListener("click", () => {
    settingsStore.update({ customBrightness: 100 });
  });
  brightHeader.appendChild(brightSubLabel);
  brightHeader.appendChild(brightResetBtn);

  const brightSlider = buildStepperSlider({
    value: initial.customBrightness,
    min: 10,
    max: 200,
    step: 1,
    buttonStep: 5,
    defaultValue: 100,
    unit: "%",
    ariaLabel: "Brightness",
    onChange: (val) => settingsStore.update({ customBrightness: val }),
  });
  destroyables.push(brightSlider);

  brightSub.appendChild(brightHeader);
  brightSub.appendChild(brightSlider.el);
  brightGroup.appendChild(brightToggle.row);
  brightGroup.appendChild(brightSub);

  // ── 2. Custom color filter (RGBA + Blend Modes) ─────────────────────────
  const colorGroup = document.createElement("div");
  colorGroup.setAttribute("data-bmr-group", "");

  const colorToggle = buildToggleRow({
    label: "Custom color filter",
    checked: initial.colorFilterEnabled,
    onChange: (checked) => settingsStore.update({ colorFilterEnabled: checked }),
  });

  const colorSub = document.createElement("div");
  colorSub.setAttribute("data-bmr-subpanel", "");
  colorSub.style.gap = "8px";
  colorSub.hidden = !initial.colorFilterEnabled;

  // Live swatch preview bar + native color picker + Reset button
  const previewBar = document.createElement("div");
  previewBar.setAttribute("data-bmr-color-preview", "");

  const swatchBtn = document.createElement("div");
  swatchBtn.setAttribute("data-bmr-color-swatch-btn", "");
  swatchBtn.title = "Pick RGB color";
  const swatchFill = document.createElement("span");
  swatchFill.setAttribute("data-bmr-color-swatch-fill", "");
  const nativeColorInput = document.createElement("input");
  nativeColorInput.type = "color";
  nativeColorInput.setAttribute("data-bmr-color-native-input", "");
  nativeColorInput.setAttribute("aria-label", "Pick filter color");
  nativeColorInput.value = rgbToHex(initial.colorFilterR, initial.colorFilterG, initial.colorFilterB);
  nativeColorInput.addEventListener("input", () => {
    const rgb = hexToRgb(nativeColorInput.value);
    if (!rgb) return;
    settingsStore.update({
      colorFilterR: rgb.r,
      colorFilterG: rgb.g,
      colorFilterB: rgb.b,
    });
  });
  swatchBtn.appendChild(swatchFill);
  swatchBtn.appendChild(nativeColorInput);

  const colorHex = document.createElement("span");
  colorHex.setAttribute("data-bmr-color-hex", "");

  const colorResetBtn = document.createElement("button");
  colorResetBtn.type = "button";
  colorResetBtn.setAttribute("data-bmr-reset-btn", "");
  colorResetBtn.textContent = "Reset";
  colorResetBtn.addEventListener("click", () => {
    settingsStore.update({
      colorFilterR: DEFAULT_FILTER_COLOR.r,
      colorFilterG: DEFAULT_FILTER_COLOR.g,
      colorFilterB: DEFAULT_FILTER_COLOR.b,
      colorFilterA: DEFAULT_FILTER_COLOR.a,
      colorFilterBlend: DEFAULT_FILTER_COLOR.blend,
    });
  });

  previewBar.appendChild(swatchBtn);
  previewBar.appendChild(colorHex);
  previewBar.appendChild(colorResetBtn);
  colorSub.appendChild(previewBar);

  function buildChannelRow(letter, badgeColor, sliderCtrl) {
    const row = document.createElement("div");
    row.setAttribute("data-bmr-rgba-row", "");
    const badge = document.createElement("span");
    badge.setAttribute("data-bmr-channel-badge", "");
    badge.style.color = badgeColor;
    badge.textContent = letter;
    row.appendChild(badge);
    row.appendChild(sliderCtrl.el);
    return row;
  }

  const rSlider = buildStepperSlider({
    value: initial.colorFilterR,
    min: 0,
    max: 255,
    step: 1,
    buttonStep: 5,
    defaultValue: DEFAULT_FILTER_COLOR.r,
    channel: true,
    ariaLabel: "Red channel",
    fillBg: "rgba(239, 68, 68, 0.24)",
    onChange: (val) => settingsStore.update({ colorFilterR: val }),
  });
  const gSlider = buildStepperSlider({
    value: initial.colorFilterG,
    min: 0,
    max: 255,
    step: 1,
    buttonStep: 5,
    defaultValue: DEFAULT_FILTER_COLOR.g,
    channel: true,
    ariaLabel: "Green channel",
    fillBg: "rgba(34, 197, 94, 0.24)",
    onChange: (val) => settingsStore.update({ colorFilterG: val }),
  });
  const bSlider = buildStepperSlider({
    value: initial.colorFilterB,
    min: 0,
    max: 255,
    step: 1,
    buttonStep: 5,
    defaultValue: DEFAULT_FILTER_COLOR.b,
    channel: true,
    ariaLabel: "Blue channel",
    fillBg: "rgba(59, 130, 246, 0.26)",
    onChange: (val) => settingsStore.update({ colorFilterB: val }),
  });
  const aSlider = buildStepperSlider({
    value: initial.colorFilterA,
    min: 0,
    max: 100,
    step: 1,
    buttonStep: 5,
    defaultValue: DEFAULT_FILTER_COLOR.a,
    unit: "%",
    channel: true,
    ariaLabel: "Alpha opacity",
    fillBg: "rgba(244, 244, 245, 0.16)",
    onChange: (val) => settingsStore.update({ colorFilterA: val }),
  });
  destroyables.push(rSlider, gSlider, bSlider, aSlider);

  colorSub.appendChild(buildChannelRow("R", "#f87171", rSlider));
  colorSub.appendChild(buildChannelRow("G", "#4ade80", gSlider));
  colorSub.appendChild(buildChannelRow("B", "#60a5fa", bSlider));
  colorSub.appendChild(buildChannelRow("A", "var(--muted-foreground, #a1a1aa)", aSlider));

  // Blend mode selector (single rounded box with 2 rows of full-height pills)
  const blendWrap = document.createElement("div");
  blendWrap.setAttribute("data-bmr-group", "");
  blendWrap.style.marginTop = "4px";
  const blendLabel = document.createElement("span");
  blendLabel.setAttribute("data-bmr-label", "");
  blendLabel.textContent = "Blend mode";
  const blendSeg = buildSegmentedControl({
    ariaLabel: "Color filter blend mode",
    value: initial.colorFilterBlend,
    options: BLEND_MODES,
    onChange: (value) => settingsStore.update({ colorFilterBlend: value }),
  });
  blendSeg.group.setAttribute("data-bmr-seg-grid", "4x2");
  blendWrap.appendChild(blendLabel);
  blendWrap.appendChild(blendSeg.group);
  colorSub.appendChild(blendWrap);

  colorGroup.appendChild(colorToggle.row);
  colorGroup.appendChild(colorSub);

  // ── 3. Grayscale & Invert toggles ───────────────────────────────────────
  const grayscaleToggle = buildToggleRow({
    label: "Grayscale",
    checked: initial.grayscale,
    onChange: (checked) => settingsStore.update({ grayscale: checked }),
  });
  const invertToggle = buildToggleRow({
    label: "Invert colors",
    checked: initial.invert,
    onChange: (checked) => settingsStore.update({ invert: checked }),
  });

  // ── 4. Saved color filter profiles (scrollable box) ─────────────────────
  const profilesGroup = document.createElement("div");
  profilesGroup.setAttribute("data-bmr-group", "");
  profilesGroup.style.gap = "6px";

  const profilesHeader = document.createElement("div");
  profilesHeader.setAttribute("data-bmr-profiles-header", "");

  const profilesTitleWrap = document.createElement("div");
  profilesTitleWrap.setAttribute("data-bmr-profiles-title-wrap", "");
  const profilesLabel = document.createElement("span");
  profilesLabel.setAttribute("data-bmr-label", "");
  profilesLabel.textContent = "Saved profiles";
  const profilesCount = document.createElement("span");
  profilesCount.setAttribute("data-bmr-profiles-count", "");
  profilesTitleWrap.appendChild(profilesLabel);
  profilesTitleWrap.appendChild(profilesCount);

  const openSaveBtn = document.createElement("button");
  openSaveBtn.type = "button";
  openSaveBtn.setAttribute("data-bmr-mini-btn", "");
  openSaveBtn.textContent = "+ Save current";

  profilesHeader.appendChild(profilesTitleWrap);
  profilesHeader.appendChild(openSaveBtn);

  // Inline save form
  const saveForm = document.createElement("div");
  saveForm.setAttribute("data-bmr-profiles-form", "");
  saveForm.hidden = true;

  const saveSwatch = document.createElement("div");
  saveSwatch.setAttribute("data-bmr-profile-swatch", "");
  const saveSwatchFill = document.createElement("span");
  saveSwatch.appendChild(saveSwatchFill);

  const saveNameInput = document.createElement("input");
  saveNameInput.type = "text";
  saveNameInput.maxLength = 64;
  saveNameInput.placeholder = "Profile name...";
  saveNameInput.setAttribute("data-bmr-text-input", "");
  saveNameInput.setAttribute("aria-label", "New color filter profile name");

  const saveConfirmBtn = document.createElement("button");
  saveConfirmBtn.type = "button";
  saveConfirmBtn.setAttribute("data-bmr-mini-btn", "");
  saveConfirmBtn.textContent = "Save";

  const saveCancelBtn = document.createElement("button");
  saveCancelBtn.type = "button";
  saveCancelBtn.setAttribute("data-bmr-mini-btn", "");
  saveCancelBtn.setAttribute("data-bmr-variant", "ghost");
  saveCancelBtn.textContent = "Cancel";

  saveForm.appendChild(saveSwatch);
  saveForm.appendChild(saveNameInput);
  saveForm.appendChild(saveConfirmBtn);
  saveForm.appendChild(saveCancelBtn);

  const profilesError = document.createElement("div");
  profilesError.setAttribute("data-bmr-profiles-error", "");
  profilesError.setAttribute("role", "alert");

  const profilesBox = document.createElement("div");
  profilesBox.setAttribute("data-bmr-profiles-box", "");
  profilesBox.setAttribute("role", "list");
  profilesBox.setAttribute("aria-label", "Saved color filter profiles");

  let editingProfileId = null;
  let pendingDeleteId = null;
  let pendingDeleteTimer = 0;
  let dragSourceId = null;

  function setProfilesError(msg) {
    profilesError.textContent = msg || "";
  }

  function clearPendingDelete() {
    if (pendingDeleteTimer) {
      window.clearTimeout(pendingDeleteTimer);
      pendingDeleteTimer = 0;
    }
    pendingDeleteId = null;
  }

  function validateSaveForm() {
    if (!profilesStore || saveForm.hidden) {
      saveConfirmBtn.disabled = false;
      saveForm.removeAttribute("data-bmr-invalid");
      return true;
    }
    const s = settingsStore.get();
    const valConflict = profilesStore.findByValues({
      r: s.colorFilterR,
      g: s.colorFilterG,
      b: s.colorFilterB,
      a: s.colorFilterA,
      blend: s.colorFilterBlend,
    });
    if (valConflict) {
      saveConfirmBtn.disabled = true;
      saveForm.setAttribute("data-bmr-invalid", "");
      setProfilesError(`These exact values are already saved as "${valConflict.name}".`);
      return false;
    }
    const candidate = saveNameInput.value.trim();
    if (!candidate) {
      saveConfirmBtn.disabled = true;
      saveForm.removeAttribute("data-bmr-invalid");
      setProfilesError("");
      return false;
    }
    const nameConflict = profilesStore.findByName(candidate);
    if (nameConflict) {
      saveConfirmBtn.disabled = true;
      saveForm.setAttribute("data-bmr-invalid", "");
      setProfilesError(`A profile named "${nameConflict.name}" already exists.`);
      return false;
    }
    saveConfirmBtn.disabled = false;
    saveForm.removeAttribute("data-bmr-invalid");
    setProfilesError("");
    return true;
  }

  function closeSaveForm() {
    saveForm.hidden = true;
    saveForm.removeAttribute("data-bmr-invalid");
    saveConfirmBtn.disabled = false;
    saveNameInput.value = "";
    setProfilesError("");
  }

  function openSaveForm() {
    const s = settingsStore.get();
    editingProfileId = null;
    clearPendingDelete();
    setProfilesError("");
    saveSwatchFill.style.backgroundColor = `rgba(${s.colorFilterR}, ${s.colorFilterG}, ${s.colorFilterB}, ${(s.colorFilterA / 100).toFixed(2)})`;
    saveForm.hidden = false;
    saveNameInput.value = profilesStore ? profilesStore.getNextDefaultName() : "Profile 1";
    validateSaveForm();
    window.requestAnimationFrame(() => {
      saveNameInput.focus();
      saveNameInput.select();
    });
  }

  function submitSaveForm() {
    if (!profilesStore) return;
    if (!validateSaveForm()) {
      saveNameInput.focus();
      return;
    }
    const s = settingsStore.get();
    const name = saveNameInput.value.trim();
    const result = profilesStore.add({
      name,
      r: s.colorFilterR,
      g: s.colorFilterG,
      b: s.colorFilterB,
      a: s.colorFilterA,
      blend: s.colorFilterBlend,
    });
    if (!result || !result.ok) {
      validateSaveForm();
      saveNameInput.focus();
      return;
    }
    closeSaveForm();
    settingsStore.update({ colorFilterEnabled: true });
    window.requestAnimationFrame(() => {
      profilesBox.scrollTop = profilesBox.scrollHeight;
    });
  }

  openSaveBtn.addEventListener("click", () => {
    if (saveForm.hidden) openSaveForm();
    else closeSaveForm();
  });
  saveConfirmBtn.addEventListener("click", submitSaveForm);
  saveCancelBtn.addEventListener("click", closeSaveForm);
  saveNameInput.addEventListener("input", validateSaveForm);
  saveNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitSaveForm();
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeSaveForm();
    }
  });

  function isProfileMatchingSettings(p, s) {
    return (
      Boolean(s.colorFilterEnabled) &&
      p.r === s.colorFilterR &&
      p.g === s.colorFilterG &&
      p.b === s.colorFilterB &&
      p.a === s.colorFilterA &&
      p.blend === s.colorFilterBlend
    );
  }

  function clearDropIndicators() {
    for (const el of profilesBox.querySelectorAll("[data-bmr-drop-before], [data-bmr-drop-after]")) {
      el.removeAttribute("data-bmr-drop-before");
      el.removeAttribute("data-bmr-drop-after");
    }
  }

  function renderProfiles() {
    const list = profilesStore ? profilesStore.list() : [];
    const s = settingsStore.get();
    profilesCount.textContent = list.length > 0 ? `(${list.length})` : "";
    const prevScrollTop = profilesBox.scrollTop;
    profilesBox.textContent = "";

    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.setAttribute("data-bmr-profiles-empty", "");
      empty.textContent = "No saved profiles yet";
      profilesBox.appendChild(empty);
      return;
    }

    for (let i = 0; i < list.length; i += 1) {
      const p = list[i];
      const row = document.createElement("div");
      row.setAttribute("data-bmr-profile-row", "");
      row.setAttribute("role", "listitem");
      row.dataset.profileId = p.id;
      if (isProfileMatchingSettings(p, s)) {
        row.setAttribute("data-bmr-active", "");
      }

      if (editingProfileId === p.id) {
        const editInput = document.createElement("input");
        editInput.type = "text";
        editInput.maxLength = 64;
        editInput.value = p.name;
        editInput.setAttribute("data-bmr-profile-edit-input", "");
        editInput.setAttribute("aria-label", `Rename ${p.name}`);

        const validateEdit = () => {
          const nextName = editInput.value.trim();
          if (!nextName) {
            editInput.removeAttribute("data-bmr-invalid");
            confirmBtn.disabled = true;
            setProfilesError("");
            return false;
          }
          const conflict = profilesStore ? profilesStore.findByName(nextName, p.id) : null;
          if (conflict) {
            editInput.setAttribute("data-bmr-invalid", "");
            confirmBtn.disabled = true;
            setProfilesError(`A profile named "${conflict.name}" already exists.`);
            return false;
          }
          editInput.removeAttribute("data-bmr-invalid");
          confirmBtn.disabled = false;
          setProfilesError("");
          return true;
        };

        const commitRename = () => {
          const nextName = editInput.value.trim();
          if (!nextName || !profilesStore) {
            editingProfileId = null;
            setProfilesError("");
            renderProfiles();
            return;
          }
          const result = profilesStore.rename(p.id, nextName);
          if (!result || !result.ok) {
            validateEdit();
            editInput.focus();
            return;
          }
          editingProfileId = null;
          setProfilesError("");
          renderProfiles();
        };
        const cancelRename = () => {
          editingProfileId = null;
          setProfilesError("");
          renderProfiles();
        };

        editInput.addEventListener("input", validateEdit);
        editInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commitRename();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancelRename();
          }
        });

        const confirmBtn = document.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.setAttribute("data-bmr-icon-btn", "");
        confirmBtn.setAttribute("data-bmr-confirm", "");
        confirmBtn.setAttribute("aria-label", "Save name");
        confirmBtn.title = "Save name";
        confirmBtn.appendChild(createSvg(["M3 8.5l3.2 3.2L13 4.8"]));
        confirmBtn.addEventListener("click", commitRename);

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.setAttribute("data-bmr-icon-btn", "");
        cancelBtn.setAttribute("aria-label", "Cancel rename");
        cancelBtn.title = "Cancel";
        cancelBtn.appendChild(createSvg(["M4 4l8 8M12 4l-8 8"]));
        cancelBtn.addEventListener("click", cancelRename);

        row.appendChild(editInput);
        row.appendChild(confirmBtn);
        row.appendChild(cancelBtn);
        profilesBox.appendChild(row);
        window.requestAnimationFrame(() => {
          editInput.focus();
          editInput.select();
        });
        continue;
      }

      // Enable HTML5 drag-and-drop reordering in addition to Up/Down buttons.
      row.draggable = true;
      row.addEventListener("dragstart", (e) => {
        dragSourceId = p.id;
        row.setAttribute("data-bmr-dragging", "");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          try {
            e.dataTransfer.setData("text/plain", p.id);
          } catch {
            // Ignore.
          }
        }
      });
      row.addEventListener("dragend", () => {
        dragSourceId = null;
        row.removeAttribute("data-bmr-dragging");
        clearDropIndicators();
      });
      row.addEventListener("dragover", (e) => {
        if (!dragSourceId || dragSourceId === p.id) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        clearDropIndicators();
        const rect = row.getBoundingClientRect();
        const before = e.clientY < rect.top + rect.height / 2;
        row.setAttribute(before ? "data-bmr-drop-before" : "data-bmr-drop-after", "");
      });
      row.addEventListener("dragleave", () => {
        row.removeAttribute("data-bmr-drop-before");
        row.removeAttribute("data-bmr-drop-after");
      });
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        const fromId = dragSourceId;
        clearDropIndicators();
        dragSourceId = null;
        if (!fromId || fromId === p.id || !profilesStore) return;
        const curList = profilesStore.list();
        const fromIdx = curList.findIndex((item) => item.id === fromId);
        let toIdx = curList.findIndex((item) => item.id === p.id);
        if (fromIdx < 0 || toIdx < 0) return;
        const rect = row.getBoundingClientRect();
        const before = e.clientY < rect.top + rect.height / 2;
        if (!before && fromIdx > toIdx) toIdx += 1;
        if (before && fromIdx < toIdx) toIdx -= 1;
        profilesStore.reorder(fromIdx, toIdx);
      });

      const applyBtn = document.createElement("button");
      applyBtn.type = "button";
      applyBtn.setAttribute("data-bmr-profile-apply", "");
      applyBtn.title = `Apply ${p.name}`;

      const swatch = document.createElement("span");
      swatch.setAttribute("data-bmr-profile-swatch", "");
      const swatchInner = document.createElement("span");
      swatchInner.style.backgroundColor = `rgba(${p.r}, ${p.g}, ${p.b}, ${(p.a / 100).toFixed(2)})`;
      swatch.appendChild(swatchInner);

      const copy = document.createElement("span");
      copy.setAttribute("data-bmr-profile-copy", "");
      const nameEl = document.createElement("span");
      nameEl.setAttribute("data-bmr-profile-name", "");
      nameEl.textContent = p.name;
      const metaEl = document.createElement("span");
      metaEl.setAttribute("data-bmr-profile-meta", "");
      metaEl.textContent = `${BLEND_MODE_LABELS[p.blend] || "Default"} · ${p.a}%`;
      copy.appendChild(nameEl);
      copy.appendChild(metaEl);

      applyBtn.appendChild(swatch);
      applyBtn.appendChild(copy);
      applyBtn.addEventListener("click", () => {
        clearPendingDelete();
        settingsStore.update({
          colorFilterEnabled: true,
          colorFilterR: p.r,
          colorFilterG: p.g,
          colorFilterB: p.b,
          colorFilterA: p.a,
          colorFilterBlend: p.blend,
        });
      });

      const actions = document.createElement("div");
      actions.setAttribute("data-bmr-profile-actions", "");

      const upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.setAttribute("data-bmr-icon-btn", "");
      upBtn.setAttribute("aria-label", `Move ${p.name} up`);
      upBtn.title = "Move up";
      upBtn.disabled = i === 0;
      upBtn.appendChild(createSvg(["M4 10l4-4 4 4"]));
      upBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        clearPendingDelete();
        profilesStore?.move(p.id, -1);
      });

      const downBtn = document.createElement("button");
      downBtn.type = "button";
      downBtn.setAttribute("data-bmr-icon-btn", "");
      downBtn.setAttribute("aria-label", `Move ${p.name} down`);
      downBtn.title = "Move down";
      downBtn.disabled = i === list.length - 1;
      downBtn.appendChild(createSvg(["M4 6l4 4 4-4"]));
      downBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        clearPendingDelete();
        profilesStore?.move(p.id, 1);
      });

      const renameBtn = document.createElement("button");
      renameBtn.type = "button";
      renameBtn.setAttribute("data-bmr-icon-btn", "");
      renameBtn.setAttribute("aria-label", `Rename ${p.name}`);
      renameBtn.title = "Rename";
      renameBtn.appendChild(createSvg(["M10.5 3.2l2.3 2.3L6 12.3 3.2 12.8l.5-2.8 6.8-6.8z"]));
      renameBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeSaveForm();
        clearPendingDelete();
        setProfilesError("");
        editingProfileId = p.id;
        renderProfiles();
      });

      const isConfirmingDelete = pendingDeleteId === p.id;
      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.setAttribute("data-bmr-icon-btn", "");
      if (isConfirmingDelete) {
        deleteBtn.setAttribute("data-bmr-danger", "");
        deleteBtn.setAttribute("aria-label", `Confirm delete ${p.name}`);
        deleteBtn.title = "Click again to delete";
        deleteBtn.appendChild(createSvg(["M3 8.5l3.2 3.2L13 4.8"]));
      } else {
        deleteBtn.setAttribute("aria-label", `Delete ${p.name}`);
        deleteBtn.title = "Delete";
        deleteBtn.appendChild(
          createSvg(["M3.5 4.8h9M6.2 4.8V3.4h3.6v1.4M5 4.8l.6 7.8h4.8l.6-7.8"])
        );
      }
      deleteBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (pendingDeleteId === p.id) {
          clearPendingDelete();
          profilesStore?.remove(p.id);
        } else {
          clearPendingDelete();
          pendingDeleteId = p.id;
          renderProfiles();
          pendingDeleteTimer = window.setTimeout(() => {
            if (pendingDeleteId === p.id) {
              pendingDeleteId = null;
              pendingDeleteTimer = 0;
              renderProfiles();
            }
          }, 3000);
        }
      });

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(renameBtn);
      actions.appendChild(deleteBtn);

      row.appendChild(applyBtn);
      row.appendChild(actions);
      profilesBox.appendChild(row);
    }

    profilesBox.scrollTop = prevScrollTop;
  }

  profilesGroup.appendChild(profilesHeader);
  profilesGroup.appendChild(saveForm);
  profilesGroup.appendChild(profilesError);
  profilesGroup.appendChild(profilesBox);

  // Assemble Filters panel (uniform 14px gap across every row/section)
  panel.appendChild(brightGroup);
  panel.appendChild(colorGroup);
  panel.appendChild(grayscaleToggle.row);
  panel.appendChild(invertToggle.row);
  panel.appendChild(profilesGroup);

  function syncFromSettings(s) {
    brightToggle.setChecked(s.customBrightnessEnabled);
    brightSub.hidden = !s.customBrightnessEnabled;
    brightSlider.setValue(s.customBrightness);
    brightResetBtn.disabled = s.customBrightness === 100;

    colorToggle.setChecked(s.colorFilterEnabled);
    colorSub.hidden = !s.colorFilterEnabled;
    rSlider.setValue(s.colorFilterR);
    gSlider.setValue(s.colorFilterG);
    bSlider.setValue(s.colorFilterB);
    aSlider.setValue(s.colorFilterA);
    blendSeg.setValue(s.colorFilterBlend);

    const hex = rgbToHex(s.colorFilterR, s.colorFilterG, s.colorFilterB);
    if (document.activeElement !== nativeColorInput) {
      nativeColorInput.value = hex.toLowerCase();
    }
    const rgbaStr = `rgba(${s.colorFilterR}, ${s.colorFilterG}, ${s.colorFilterB}, ${(s.colorFilterA / 100).toFixed(2)})`;
    swatchFill.style.backgroundColor = rgbaStr;
    colorHex.textContent = `${hex} · ${s.colorFilterA}%`;
    colorResetBtn.disabled =
      s.colorFilterR === DEFAULT_FILTER_COLOR.r &&
      s.colorFilterG === DEFAULT_FILTER_COLOR.g &&
      s.colorFilterB === DEFAULT_FILTER_COLOR.b &&
      s.colorFilterA === DEFAULT_FILTER_COLOR.a &&
      s.colorFilterBlend === DEFAULT_FILTER_COLOR.blend;

    if (!saveForm.hidden) {
      saveSwatchFill.style.backgroundColor = rgbaStr;
      validateSaveForm();
    }

    grayscaleToggle.setChecked(s.grayscale);
    invertToggle.setChecked(s.invert);

    // Refresh active profile highlight without rebuilding rows (fast even with hundreds of profiles).
    updateActiveProfileHighlights(s);
  }

  function updateActiveProfileHighlights(s) {
    if (!s.colorFilterEnabled) {
      for (const row of profilesBox.querySelectorAll("[data-bmr-active]")) {
        row.removeAttribute("data-bmr-active");
      }
      return;
    }
    const list = profilesStore ? profilesStore.list() : [];
    const byId = new Map(list.map((p) => [p.id, p]));
    for (const row of profilesBox.querySelectorAll("[data-bmr-profile-row]")) {
      const p = byId.get(row.dataset.profileId);
      if (p && isProfileMatchingSettings(p, s)) {
        row.setAttribute("data-bmr-active", "");
      } else {
        row.removeAttribute("data-bmr-active");
      }
    }
  }

  const onProbeReady = () => {
    brightToggle.refreshTemplate();
    colorToggle.refreshTemplate();
    grayscaleToggle.refreshTemplate();
    invertToggle.refreshTemplate();
  };
  window.addEventListener(BRIDGE_PROBE_EVENT, onProbeReady);

  const unsubSettings = settingsStore.subscribe(syncFromSettings);
  const unsubProfiles = profilesStore
    ? profilesStore.subscribe(() => {
        renderProfiles();
        if (!saveForm.hidden) validateSaveForm();
      })
    : () => {};

  if (profilesStore) profilesStore.hydrate();
  syncFromSettings(initial);
  renderProfiles();

  return {
    panel,
    destroy() {
      clearPendingDelete();
      window.removeEventListener(BRIDGE_PROBE_EVENT, onProbeReady);
      unsubSettings();
      unsubProfiles();
      for (const d of destroyables) d.destroy();
    },
  };
}

// ── Native Typography Sync ──────────────────────────────────────────────────
const POPOVER_LABEL_RE = /^(?:layout|reading direction|scroll direction|fit|space between pages|zoom):?$/i;
const TYPO_VARS = [
  "--bmr-font-family",
  "--bmr-label-font-family",
  "--bmr-label-font-size",
  "--bmr-label-font-weight",
  "--bmr-label-line-height",
  "--bmr-label-letter-spacing",
  "--bmr-label-text-transform",
  "--bmr-label-color",
  "--bmr-hint-font-family",
  "--bmr-hint-font-size",
  "--bmr-hint-font-weight",
  "--bmr-btn-font-family",
  "--bmr-btn-font-size",
  "--bmr-btn-font-weight",
  "--bmr-btn-active-font-weight",
  "--bmr-btn-line-height",
  "--bmr-btn-letter-spacing",
  "--bmr-btn-text-transform",
  "--bmr-reset-font-family",
  "--bmr-reset-font-size",
  "--bmr-reset-font-weight",
  "--bmr-reset-line-height",
  "--bmr-reset-letter-spacing",
  "--bmr-value-font-family",
  "--bmr-value-font-size",
  "--bmr-value-font-weight",
  "--bmr-value-line-height",
  "--bmr-action-btn-height",
  "--bmr-action-btn-padding-x",
  "--bmr-action-btn-radius",
  "--bmr-action-btn-border",
  "--bmr-action-btn-bg",
  "--bmr-action-btn-color",
  "--bmr-action-btn-font-family",
  "--bmr-action-btn-font-size",
  "--bmr-action-btn-font-weight",
];

function syncPopoverTypography(popoverBody, zoomInfo) {
  if (!popoverBody) return;

  const setVar = (name, val) => {
    if (val && val !== "normal" && val !== "none" && val !== "") {
      popoverBody.style.setProperty(name, val);
    } else if (name.endsWith("text-transform") || name.endsWith("letter-spacing")) {
      popoverBody.style.setProperty(name, val || (name.endsWith("transform") ? "none" : "normal"));
    }
  };

  const bodyCs = window.getComputedStyle(popoverBody);
  if (bodyCs.fontFamily) {
    popoverBody.style.setProperty("--bmr-font-family", bodyCs.fontFamily);
  }

  const nativeItems = Array.from(popoverBody.children).filter(
    (el) => el.hasAttribute("data-bmr-reading-item") && !el.hasAttribute("data-bmr-root")
  );

  let labelSample = null;
  for (const item of nativeItems) {
    const found = findLeafByRegex(item, POPOVER_LABEL_RE, { excludeButtons: true });
    if (found) {
      labelSample = found;
      break;
    }
  }
  if (!labelSample && zoomInfo?.labelEl) labelSample = zoomInfo.labelEl;

  if (labelSample) {
    const cs = window.getComputedStyle(labelSample);
    popoverBody.style.setProperty("--bmr-label-font-family", cs.fontFamily);
    popoverBody.style.setProperty("--bmr-label-font-size", cs.fontSize);
    popoverBody.style.setProperty("--bmr-label-font-weight", cs.fontWeight);
    popoverBody.style.setProperty("--bmr-label-line-height", cs.lineHeight);
    setVar("--bmr-label-letter-spacing", cs.letterSpacing);
    setVar("--bmr-label-text-transform", cs.textTransform);
    if (cs.color) popoverBody.style.setProperty("--bmr-label-color", cs.color);

    const basePx = parseFloat(cs.fontSize);
    if (Number.isFinite(basePx) && basePx > 0) {
      popoverBody.style.setProperty("--bmr-hint-font-family", cs.fontFamily);
      popoverBody.style.setProperty("--bmr-hint-font-size", `${Math.max(10.5, basePx - 1)}px`);
      popoverBody.style.setProperty("--bmr-hint-font-weight", "400");
    }
  }

  // 2. Native option buttons (sample both inactive & active weights if available).
  let inactiveBtn = null;
  let activeBtn = null;
  for (const item of nativeItems) {
    for (const btn of item.querySelectorAll('button, [role="radio"], [role="tab"]')) {
      if (btn.closest("[data-bmr-root]")) continue;
      const txt = (btn.textContent || "").trim();
      if (!txt || RESET_LABEL_RE.test(txt) || txt.length > 24) continue;
      const isAct = readButtonActiveState(btn) === true;
      if (isAct && !activeBtn) activeBtn = btn;
      else if (!isAct && !inactiveBtn) inactiveBtn = btn;
      if (activeBtn && inactiveBtn) break;
    }
    if (activeBtn && inactiveBtn) break;
  }

  const sampleTextEl = (el) => {
    if (!el) return null;
    if (el.children.length === 1 && (el.firstElementChild.textContent || "").trim()) {
      return el.firstElementChild;
    }
    return el;
  };
  const btnSample = sampleTextEl(inactiveBtn || activeBtn);
  if (btnSample) {
    const cs = window.getComputedStyle(btnSample);
    popoverBody.style.setProperty("--bmr-btn-font-family", cs.fontFamily);
    popoverBody.style.setProperty("--bmr-btn-font-size", cs.fontSize);
    popoverBody.style.setProperty("--bmr-btn-font-weight", cs.fontWeight);
    popoverBody.style.setProperty("--bmr-btn-line-height", cs.lineHeight);
    setVar("--bmr-btn-letter-spacing", cs.letterSpacing);
    setVar("--bmr-btn-text-transform", cs.textTransform);
  }
  const activeSample = sampleTextEl(activeBtn);
  if (activeSample) {
    const actCs = window.getComputedStyle(activeSample);
    popoverBody.style.setProperty("--bmr-btn-active-font-weight", actCs.fontWeight);
  }

  // 3. Native Reset button.
  if (zoomInfo?.resetBtn) {
    const cs = window.getComputedStyle(zoomInfo.resetBtn);
    popoverBody.style.setProperty("--bmr-reset-font-family", cs.fontFamily);
    popoverBody.style.setProperty("--bmr-reset-font-size", cs.fontSize);
    popoverBody.style.setProperty("--bmr-reset-font-weight", cs.fontWeight);
    popoverBody.style.setProperty("--bmr-reset-line-height", cs.lineHeight);
    setVar("--bmr-reset-letter-spacing", cs.letterSpacing);
  }

  // 4. Native percentage value readout.
  if (zoomInfo?.pctEl) {
    const cs = window.getComputedStyle(zoomInfo.pctEl);
    popoverBody.style.setProperty("--bmr-value-font-family", cs.fontFamily);
    popoverBody.style.setProperty("--bmr-value-font-size", cs.fontSize);
    popoverBody.style.setProperty("--bmr-value-font-weight", cs.fontWeight);
    popoverBody.style.setProperty("--bmr-value-line-height", cs.lineHeight);
  }

  // 5. Native standalone action button (e.g. "Keys").
  const keysBtn = Array.from(popoverBody.querySelectorAll("button")).find(
    (b) => !b.closest("[data-bmr-root]") && /^keys$/i.test((b.textContent || "").trim())
  );
  if (keysBtn) {
    const cs = window.getComputedStyle(keysBtn);
    popoverBody.style.setProperty("--bmr-action-btn-height", cs.height);
    popoverBody.style.setProperty("--bmr-action-btn-padding-x", cs.paddingLeft || "12px");
    popoverBody.style.setProperty("--bmr-action-btn-radius", cs.borderRadius);
    if (cs.borderTopWidth && cs.borderTopWidth !== "0px") {
      popoverBody.style.setProperty(
        "--bmr-action-btn-border",
        `${cs.borderTopWidth} ${cs.borderTopStyle || "solid"} ${cs.borderTopColor}`
      );
    } else {
      popoverBody.style.setProperty("--bmr-action-btn-border", "0px solid transparent");
    }
    popoverBody.style.setProperty("--bmr-action-btn-bg", cs.backgroundColor);
    popoverBody.style.setProperty("--bmr-action-btn-color", cs.color);
    popoverBody.style.setProperty("--bmr-action-btn-font-family", cs.fontFamily);
    popoverBody.style.setProperty("--bmr-action-btn-font-size", cs.fontSize);
    popoverBody.style.setProperty("--bmr-action-btn-font-weight", cs.fontWeight);
  }

  return { vars: TYPO_VARS, keysBtn };
}

function isPluginOnlyChildListMutation(mutation) {
  if (mutation.type !== "childList") return false;
  if (mutation.addedNodes.length + mutation.removedNodes.length === 0) return false;
  for (const node of mutation.addedNodes) {
    if (!(node instanceof Element) || (!node.hasAttribute("data-bmr-root") && !node.closest("[data-bmr-root]"))) {
      return false;
    }
  }
  for (const node of mutation.removedNodes) {
    if (!(node instanceof Element) || (!node.hasAttribute("data-bmr-root") && !node.closest("[data-bmr-root]"))) {
      return false;
    }
  }
  return true;
}

// ── Popover Tab Enhancer ────────────────────────────────────────────────────
function enhanceSettingsPopover(popoverBody, settingsStore, wakeLock, ctx, zoomInfo) {
  if (!popoverBody || popoverBody.hasAttribute("data-bmr-popover-body")) {
    return () => {};
  }

  // Batch reads BEFORE mutating popoverBody so opening the menu incurs a single layout.
  const measuredWidth = popoverBody.getBoundingClientRect().width;
  const prevMinWidth = popoverBody.style.minWidth;

  popoverBody.setAttribute("data-bmr-popover-body", "");

  const taggedItems = new Set();
  function tagReadingItems() {
    for (const child of popoverBody.children) {
      if (child.hasAttribute("data-bmr-root")) continue;
      if (!child.hasAttribute("data-bmr-reading-item")) {
        child.setAttribute("data-bmr-reading-item", "");
      }
      taggedItems.add(child);
    }
  }
  tagReadingItems();

  // Sample native Caye typography (and locate Keys button) BEFORE hiding tabs or adding nodes.
  const typoResult = syncPopoverTypography(popoverBody, zoomInfo) || { vars: [], keysBtn: null };
  const typoVars = typoResult.vars || [];

  // Keep popover width fixed across tab switches.
  if (measuredWidth >= 220) {
    popoverBody.style.minWidth = `${Math.round(measuredWidth)}px`;
  }

  const tabBar = document.createElement("div");
  tabBar.setAttribute("data-bmr-root", "");
  tabBar.setAttribute("data-bmr-tab-bar", "");
  tabBar.setAttribute("role", "tablist");
  tabBar.setAttribute("aria-label", "Reader settings tabs");

  const tabs = [
    { id: "reading", label: "Reading" },
    { id: "general", label: "General" },
    { id: "filters", label: "Filters" },
  ];
  const tabButtons = new Map();

  // Lazy-build General and Filters panels so opening the menu on Reading is instant.
  let general = null;
  let filters = null;

  function ensureGeneralPanel() {
    if (general) return general;
    general = buildGeneralPanel(settingsStore, wakeLock, ctx);
    popoverBody.appendChild(general.panel);
    syncNativePageShadow();
    return general;
  }

  function ensureFiltersPanel() {
    if (filters) return filters;
    filters = buildFiltersPanel(settingsStore, ctx?.profilesStore);
    popoverBody.appendChild(filters.panel);
    return filters;
  }

  function applyActiveTab(tabId) {
    const safe = VALID_TABS.has(tabId) ? tabId : "reading";
    if (safe === "general") ensureGeneralPanel();
    else if (safe === "filters") ensureFiltersPanel();
    popoverBody.setAttribute("data-bmr-active-tab", safe);
    for (const [id, btn] of tabButtons) {
      btn.setAttribute("aria-selected", String(id === safe));
      btn.tabIndex = id === safe ? 0 : -1;
    }
    if (safe === "reading") {
      keysActions.realign();
    }
  }

  for (const t of tabs) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("role", "tab");
    btn.setAttribute("data-bmr-tab-btn", t.id);
    btn.textContent = t.label;
    btn.addEventListener("click", () => {
      settingsStore.update({ activeTab: t.id });
    });
    tabButtons.set(t.id, btn);
    tabBar.appendChild(btn);
  }

  const readingInline = buildReadingInlineControls(settingsStore, ctx);
  const keysActions = createKeysRowActions();

  let hiddenPageShadowRow = null;
  let hiddenOnlyForTitleRow = null;

  function findAnchorForMarkRead() {
    const markRe = /\bmark\b.*\bread\b/i;
    const leaf = findLeafByRegex(popoverBody, markRe);
    if (!leaf) return null;
    let node = leaf;
    while (node.parentElement && node.parentElement !== popoverBody) {
      const parent = node.parentElement;
      const parentText = (parent.textContent || "").toLowerCase();
      if (
        parentText.includes("zoom") ||
        parentText.includes("rotation") ||
        parentText.includes("space between")
      ) {
        return node;
      }
      node = parent;
    }
    return node;
  }

  function placeReadingInlineControls() {
    // Place Crop borders just before Mark last page as read.
    const markAnchor = findAnchorForMarkRead();
    if (markAnchor && markAnchor.parentElement) {
      if (readingInline.cropGroup.nextElementSibling !== markAnchor) {
        markAnchor.parentElement.insertBefore(readingInline.cropGroup, markAnchor);
      }
    } else if (!readingInline.cropGroup.isConnected) {
      popoverBody.appendChild(readingInline.cropGroup);
    }
  }

  function placeKeysActions(knownKeysBtn = null) {
    const btn =
      knownKeysBtn && knownKeysBtn.isConnected
        ? knownKeysBtn
        : Array.from(popoverBody.querySelectorAll("button")).find(
            (b) => !b.closest("[data-bmr-root]") && /^keys$/i.test((b.textContent || "").trim())
          );
    if (btn) keysActions.attach(btn);
  }

  function syncNativePageShadow() {
    const ctrl = findNativePageShadow(popoverBody);
    if (hiddenPageShadowRow && (!ctrl || ctrl.row !== hiddenPageShadowRow)) {
      hiddenPageShadowRow.removeAttribute("data-bmr-hidden-el");
      hiddenPageShadowRow = null;
    }
    if (ctrl) {
      ctrl.row.setAttribute("data-bmr-hidden-el", "");
      hiddenPageShadowRow = ctrl.row;
    }
    if (general) {
      general.syncPageShadow(ctrl);
      general.syncSpreadVisible(Boolean(ctrl) || isSpreadModeActive(popoverBody));
    }
  }

  function syncNativeOnlyForTitle() {
    const row = findNativeOnlyForTitleRow(popoverBody);
    if (hiddenOnlyForTitleRow && (!row || row !== hiddenOnlyForTitleRow)) {
      hiddenOnlyForTitleRow.removeAttribute("data-bmr-hidden-el");
      hiddenOnlyForTitleRow = null;
    }
    if (row) {
      row.setAttribute("data-bmr-hidden-el", "");
      hiddenOnlyForTitleRow = row;
    }
  }

  // Apply active tab attribute before mounting tabBar/panels so inactive tabs stay hidden.
  placeKeysActions(typoResult.keysBtn);
  const openingTab = settingsStore.getInitialTab();
  let lastStoreActiveTab = settingsStore.get().activeTab;
  applyActiveTab(openingTab);
  popoverBody.insertBefore(tabBar, popoverBody.firstChild);
  placeReadingInlineControls();
  syncNativePageShadow();
  syncNativeOnlyForTitle();

  const unsubscribe = settingsStore.subscribe((s) => {
    if (s.activeTab !== lastStoreActiveTab) {
      lastStoreActiveTab = s.activeTab;
      applyActiveTab(s.activeTab);
    }
  });

  const observer = new MutationObserver((mutations) => {
    let sawExternalChild = false;
    let sawExternalAttr = false;
    for (const m of mutations) {
      const target = m.target instanceof Element ? m.target : m.target?.parentElement;
      if (target && target.closest("[data-bmr-root]")) continue;
      if (isPluginOnlyChildListMutation(m)) continue;
      if (m.type === "childList") sawExternalChild = true;
      else if (m.type === "attributes") sawExternalAttr = true;
    }
    if (sawExternalChild) {
      tagReadingItems();
      placeReadingInlineControls();
      placeKeysActions();
      syncNativePageShadow();
      syncNativeOnlyForTitle();
      if (general) general.syncAutoScrollMode();
    } else if (sawExternalAttr) {
      syncNativePageShadow();
      syncNativeOnlyForTitle();
      if (general) general.syncAutoScrollMode();
    }
  });
  observer.observe(popoverBody, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-checked", "aria-pressed", "data-state", "data-checked", "data-unchecked"],
  });

  return () => {
    observer.disconnect();
    unsubscribe();
    if (hiddenPageShadowRow) {
      hiddenPageShadowRow.removeAttribute("data-bmr-hidden-el");
      hiddenPageShadowRow = null;
    }
    if (hiddenOnlyForTitleRow) {
      hiddenOnlyForTitleRow.removeAttribute("data-bmr-hidden-el");
      hiddenOnlyForTitleRow = null;
    }
    readingInline.destroy();
    keysActions.destroy();
    if (general) general.destroy();
    if (filters) filters.destroy();
    tabBar.remove();
    readingInline.cropGroup.remove();
    if (general) general.panel.remove();
    if (filters) filters.panel.remove();
    for (const child of taggedItems) {
      child.removeAttribute("data-bmr-reading-item");
    }
    popoverBody.removeAttribute("data-bmr-active-tab");
    popoverBody.removeAttribute("data-bmr-popover-body");
    for (const v of typoVars) popoverBody.style.removeProperty(v);
    popoverBody.style.minWidth = prevMinWidth;
  };
}

// ── Zoom Stepper Enhancer ───────────────────────────────────────────────────
function enhanceZoomSlider(sliderEl, zoomStore, settingsStore, wakeLock, ctx) {
  const info = findZoomSection(sliderEl);
  if (!info) return undefined;

  const { section, headerRow, pctEl, resetBtn } = info;
  const hostEl = sliderEl.parentElement;
  if (!hostEl) return undefined;

  // Upgrade containing popover into Reading | General | Filters tabs.
  const popoverBody = findPopoverBody(section);
  const detachPopover = popoverBody
    ? enhanceSettingsPopover(popoverBody, settingsStore, wakeLock, ctx, info)
    : () => {};

  function readNativeState() {
    const { rangeInput, thumb } = getSliderControls(sliderEl);
    const rawMin = parseFinite(rangeInput?.min) ?? parseFinite(thumb?.getAttribute("aria-valuemin"));
    const rawMax = parseFinite(rangeInput?.max) ?? parseFinite(thumb?.getAttribute("aria-valuemax"));
    const rawStepAttr = rangeInput?.step;
    const rawStep = rawStepAttr && rawStepAttr !== "any" ? parseFinite(rawStepAttr) : null;
    const rawValue = parseFinite(rangeInput?.value) ?? parseFinite(thumb?.getAttribute("aria-valuenow"));

    let displayPct = null;
    if (pctEl) {
      const m = (pctEl.textContent || "").trim().match(PCT_RE);
      if (m) displayPct = parseFinite(m[1]);
    }

    let scale = 1;
    if (rawMax !== null && rawMax <= 10) {
      scale = 100;
    } else if (
      displayPct !== null &&
      rawValue !== null &&
      rawValue > 0 &&
      rawValue <= 10 &&
      Math.abs(rawValue * 100 - displayPct) <= 2
    ) {
      scale = 100;
    }

    const minPct = Math.round((rawMin ?? (scale === 100 ? 0.5 : 50)) * scale);
    const maxPct = Math.round((rawMax ?? (scale === 100 ? 3 : 300)) * scale);
    const rawStepPct = rawStep !== null && rawStep > 0 ? Math.round(rawStep * scale * 100) / 100 : 1;
    const valuePct =
      rawValue !== null
        ? Math.round(rawValue * scale)
        : displayPct !== null
          ? Math.round(displayPct)
          : 100;

    const defaultPct = clamp(100, minPct, maxPct);

    return {
      rangeInput,
      thumb,
      scale,
      minPct,
      maxPct,
      rawStepPct,
      valuePct: clamp(valuePct, minPct, maxPct),
      defaultPct,
    };
  }

  function getActivePct(nativeState) {
    const custom = zoomStore.getTargetPct();
    if (custom !== null) {
      return clamp(Math.round(custom), nativeState.minPct, nativeState.maxPct);
    }
    return nativeState.valuePct;
  }

  let restoreStepRaf = 0;
  let restoreStepTarget = null;
  let restorePrevStep = null;

  function setInputViaNativeSetter(rangeInput, targetRaw, scale) {
    if (!rangeInput || !nativeRangeValueSetter) return false;
    if (restoreStepRaf) {
      window.cancelAnimationFrame(restoreStepRaf);
      restoreStepRaf = 0;
    } else {
      restoreStepTarget = rangeInput;
      restorePrevStep = rangeInput.getAttribute("step");
    }
    const prevValue = rangeInput.value;
    rangeInput.setAttribute("step", String(1 / scale));
    nativeRangeValueSetter.call(rangeInput, String(targetRaw));
    if (rangeInput._valueTracker && typeof rangeInput._valueTracker.setValue === "function") {
      rangeInput._valueTracker.setValue(prevValue);
    }
    rangeInput.dispatchEvent(new Event("input", { bubbles: true }));
    rangeInput.dispatchEvent(new Event("change", { bubbles: true }));
    restoreStepRaf = window.requestAnimationFrame(() => {
      restoreStepRaf = 0;
      const target = restoreStepTarget;
      const prev = restorePrevStep;
      restoreStepTarget = null;
      restorePrevStep = null;
      if (disposed || !target) return;
      if (prev === null) {
        target.removeAttribute("step");
      } else {
        target.setAttribute("step", prev);
      }
    });
    return true;
  }

  let verifyRafId = 0;
  let verifyFollowupId = 0;
  let disposed = false;

  const initialNative = readNativeState();
  zoomStore.setLastNativePct(initialNative.valuePct);
  zoomStore.setBounds(initialNative);
  // Latch when Caye's native zoom slider only supports coarse (>1%) steps.
  if (initialNative.rawStepPct > 1) {
    zoomStore.setNativeSnaps(true);
  }

  // Build pill stepper-slider UI (matching Brightness / RGBA / Auto-scroll).
  const stepper = document.createElement("div");
  stepper.setAttribute("data-bmr-root", "");
  stepper.setAttribute("data-bmr-pill-stepper", "");
  stepper.setAttribute("data-bmr-zoom-stepper", "");
  stepper.setAttribute("role", "group");
  stepper.setAttribute("aria-label", "Zoom controls");

  const minusBtn = document.createElement("button");
  minusBtn.type = "button";
  minusBtn.setAttribute("data-bmr-step-btn", "minus");
  minusBtn.setAttribute("aria-label", "Zoom out 5%");
  minusBtn.title = "Zoom out (−5%, Shift for −1%)";
  minusBtn.appendChild(createSvg(["M3.5 8h9"]));

  const track = document.createElement("div");
  track.setAttribute("data-bmr-pill-track", "");
  track.title = "Drag to scrub · Click to type · Scroll for ±1% (Shift for ±5%)";

  const fill = document.createElement("div");
  fill.setAttribute("data-bmr-pill-fill", "");
  track.appendChild(fill);

  const input = document.createElement("input");
  input.type = "number";
  input.inputMode = "numeric";
  input.step = "1";
  input.setAttribute("data-bmr-pill-input", "");
  input.setAttribute("aria-label", "Zoom percentage");

  const unit = document.createElement("span");
  unit.setAttribute("data-bmr-pill-unit", "");
  unit.textContent = "%";

  track.appendChild(input);
  track.appendChild(unit);

  const plusBtn = document.createElement("button");
  plusBtn.type = "button";
  plusBtn.setAttribute("data-bmr-step-btn", "plus");
  plusBtn.setAttribute("aria-label", "Zoom in 5%");
  plusBtn.title = "Zoom in (+5%, Shift for +1%)";
  plusBtn.appendChild(createSvg(["M8 3.5v9M3.5 8h9"]));

  stepper.appendChild(minusBtn);
  stepper.appendChild(track);
  stepper.appendChild(plusBtn);

  // Always replace native Reset visually so it stays interactive for custom 1% zoom.
  const hiddenNativeResets = new Set();
  function hideNativeResets() {
    const buttons = section.querySelectorAll("button");
    for (const btn of buttons) {
      if (btn.closest("[data-bmr-root]")) continue;
      if (RESET_LABEL_RE.test((btn.textContent || "").trim())) {
        if (!btn.hasAttribute("data-bmr-hidden-el")) {
          btn.setAttribute("data-bmr-hidden-el", "");
        }
        hiddenNativeResets.add(btn);
      }
    }
  }

  function getLiveResetButton() {
    for (const btn of hiddenNativeResets) {
      if (btn.isConnected && section.contains(btn)) return btn;
    }
    const buttons = section.querySelectorAll("button");
    for (const btn of buttons) {
      if (btn.closest("[data-bmr-root]")) continue;
      if (RESET_LABEL_RE.test((btn.textContent || "").trim())) return btn;
    }
    return resetBtn && resetBtn.isConnected ? resetBtn : null;
  }

  let headerResetBtn = null;
  if (headerRow) {
    headerResetBtn = document.createElement("button");
    headerResetBtn.type = "button";
    headerResetBtn.setAttribute("data-bmr-root", "");
    headerResetBtn.setAttribute("data-bmr-reset-btn", "");
    headerResetBtn.textContent = "Reset";
    hideNativeResets();
    headerRow.appendChild(headerResetBtn);
  } else if (resetBtn && resetBtn.parentElement) {
    headerResetBtn = document.createElement("button");
    headerResetBtn.type = "button";
    headerResetBtn.setAttribute("data-bmr-root", "");
    headerResetBtn.setAttribute("data-bmr-reset-btn", "");
    headerResetBtn.textContent = "Reset";
    hideNativeResets();
    resetBtn.parentElement.insertBefore(headerResetBtn, resetBtn);
  }

  if (pctEl) {
    pctEl.setAttribute("data-bmr-hidden-el", "");
  }

  hostEl.setAttribute("data-bmr-slider-host", "");
  sliderEl.setAttribute("data-bmr-hidden-slider", "");
  hostEl.insertBefore(stepper, sliderEl);

  function resizeInput(valStr) {
    const len = Math.max(2, String(valStr).length);
    input.style.width = `${len}ch`;
  }

  function syncUI(forceInput = false) {
    if (disposed) return;
    const state = readNativeState();
    const displayVal = getActivePct(state);

    input.min = String(state.minPct);
    input.max = String(state.maxPct);
    input.step = "1";

    if (forceInput || document.activeElement !== input) {
      const valStr = String(Math.round(displayVal));
      input.value = valStr;
      resizeInput(valStr);
    }

    const pct =
      state.maxPct > state.minPct
        ? clamp(((displayVal - state.minPct) / (state.maxPct - state.minPct)) * 100, 0, 100)
        : 0;
    track.style.setProperty("--bmr-pill-pct", `${pct.toFixed(2)}%`);

    minusBtn.disabled = displayVal <= state.minPct;
    plusBtn.disabled = displayVal >= state.maxPct;

    if (headerResetBtn) {
      const hasCustom = zoomStore.getTargetPct() !== null;
      const isAtDefault =
        Math.round(displayVal) === state.defaultPct &&
        state.valuePct === state.defaultPct &&
        !hasCustom;
      headerResetBtn.disabled = isAtDefault;
    }
  }

  function applyTargetPct(rawTargetPct) {
    const before = readNativeState();
    const targetPct = clamp(Math.round(rawTargetPct), before.minPct, before.maxPct);
    const targetRaw = Number((targetPct / before.scale).toFixed(4));

    if (verifyRafId) window.cancelAnimationFrame(verifyRafId);
    if (verifyFollowupId) window.clearTimeout(verifyFollowupId);

    // Apply fine zoom relative to native zoom when native slider snaps coarsely.
    if (zoomStore.doesNativeSnap()) {
      zoomStore.suppressExternal(250);
      if (targetPct === before.valuePct) {
        zoomStore.clearCustomZoom();
      } else {
        zoomStore.setCustomZoom(targetPct, before.valuePct);
      }
      syncUI(true);
      return targetPct;
    }

    zoomStore.suppressExternal(350);
    zoomStore.setCustomZoom(targetPct, before.valuePct);
    syncUI(true);

    const usedSetter = setInputViaNativeSetter(before.rangeInput, targetRaw, before.scale);
    if (!usedSetter) {
      zoomStore.setNativeSnaps(true);
      return targetPct;
    }

    verifyRafId = window.requestAnimationFrame(() => {
      verifyRafId = 0;
      if (disposed) return;

      verifyFollowupId = window.setTimeout(() => {
        verifyFollowupId = 0;
        if (disposed) return;

        const after = readNativeState();
        zoomStore.setLastNativePct(after.valuePct);

        if (after.valuePct === targetPct) {
          zoomStore.clearCustomZoom();
        } else {
          zoomStore.setNativeSnaps(true);
          zoomStore.setCustomZoom(targetPct, after.valuePct);
        }
        syncUI(document.activeElement !== input);
      }, 120);
    });

    return targetPct;
  }

  function stepBy(deltaDir, useFine) {
    const state = readNativeState();
    const base = getActivePct(state);
    const step = useFine ? FINE_STEP : BUTTON_STEP;
    const next = clamp(base + deltaDir * step, state.minPct, state.maxPct);
    if (next === base) {
      stopHold();
      return;
    }
    applyTargetPct(next);
  }

  function commitInput() {
    const parsed = parseFinite(input.value);
    if (parsed === null) {
      syncUI(true);
      return;
    }
    const applied = applyTargetPct(parsed);
    input.value = String(Math.round(applied));
    resizeInput(input.value);
  }

  let holdDelayTimer = 0;
  let holdIntervalTimer = 0;
  let holdTriggeredRepeat = false;

  function stopHold() {
    if (holdDelayTimer) {
      window.clearTimeout(holdDelayTimer);
      holdDelayTimer = 0;
    }
    if (holdIntervalTimer) {
      window.clearInterval(holdIntervalTimer);
      holdIntervalTimer = 0;
    }
  }

  function attachStepButton(btn, dir) {
    const onPointerDown = (event) => {
      if (event.button !== 0 || btn.disabled) return;
      event.preventDefault();
      stopHold();
      holdTriggeredRepeat = false;
      const fine = event.shiftKey;
      holdDelayTimer = window.setTimeout(() => {
        holdDelayTimer = 0;
        holdTriggeredRepeat = true;
        stepBy(dir, fine);
        holdIntervalTimer = window.setInterval(() => {
          if (btn.disabled || disposed) {
            stopHold();
            return;
          }
          stepBy(dir, fine);
        }, HOLD_INTERVAL_MS);
      }, HOLD_DELAY_MS);
    };

    const onClick = (event) => {
      if (holdTriggeredRepeat) {
        holdTriggeredRepeat = false;
        return;
      }
      if (btn.disabled) return;
      stepBy(dir, event.shiftKey);
    };

    btn.addEventListener("pointerdown", onPointerDown);
    btn.addEventListener("pointerup", stopHold);
    btn.addEventListener("pointerleave", stopHold);
    btn.addEventListener("pointercancel", stopHold);
    btn.addEventListener("blur", stopHold);
    btn.addEventListener("click", onClick);

    return () => {
      btn.removeEventListener("pointerdown", onPointerDown);
      btn.removeEventListener("pointerup", stopHold);
      btn.removeEventListener("pointerleave", stopHold);
      btn.removeEventListener("pointercancel", stopHold);
      btn.removeEventListener("blur", stopHold);
      btn.removeEventListener("click", onClick);
    };
  }

  const detachMinus = attachStepButton(minusBtn, -1);
  const detachPlus = attachStepButton(plusBtn, 1);

  // Horizontal drag scrubbing inside the pill track (click without drag focuses input).
  let scrubbing = false;
  let movedEnough = false;
  let dragStartX = 0;

  function valueFromClientX(clientX) {
    const state = readNativeState();
    const rect = track.getBoundingClientRect();
    if (rect.width <= 1) return getActivePct(state);
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    return Math.round(state.minPct + ratio * (state.maxPct - state.minPct));
  }

  const onTrackPointerDown = (event) => {
    if (event.button !== 0) return;
    if (document.activeElement === input) return;
    scrubbing = true;
    movedEnough = false;
    dragStartX = event.clientX;
    if (typeof track.setPointerCapture === "function") {
      try {
        track.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture failures.
      }
    }
    event.preventDefault();
  };

  const onTrackPointerMove = (event) => {
    if (!scrubbing) return;
    if (!movedEnough && Math.abs(event.clientX - dragStartX) >= 3) {
      movedEnough = true;
      track.setAttribute("data-bmr-dragging", "");
    }
    if (movedEnough) {
      applyTargetPct(valueFromClientX(event.clientX));
    }
  };

  const onTrackPointerEnd = (event) => {
    if (!scrubbing) return;
    scrubbing = false;
    track.removeAttribute("data-bmr-dragging");
    if (typeof track.releasePointerCapture === "function") {
      try {
        track.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore.
      }
    }
    if (!movedEnough) {
      input.focus();
      input.select();
    }
  };

  track.addEventListener("pointerdown", onTrackPointerDown);
  track.addEventListener("pointermove", onTrackPointerMove);
  track.addEventListener("pointerup", onTrackPointerEnd);
  track.addEventListener("pointercancel", onTrackPointerEnd);

  const onInputFocus = () => {
    track.setAttribute("data-bmr-editing", "");
    window.requestAnimationFrame(() => {
      if (document.activeElement === input) input.select();
    });
  };
  const onInputChange = () => {
    resizeInput(input.value);
  };
  const onInputBlur = () => {
    track.removeAttribute("data-bmr-editing");
    commitInput();
  };
  const onInputKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitInput();
      input.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      syncUI(true);
      input.blur();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      stepBy(1, !event.shiftKey);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      stepBy(-1, !event.shiftKey);
    }
  };

  let wheelAccum = 0;
  let lastWheelAt = 0;
  const WHEEL_TRACKPAD_THRESHOLD = 14;
  const WHEEL_DISCRETE_THRESHOLD = 40;
  const WHEEL_IDLE_RESET_MS = 220;

  const onStepperWheel = (event) => {
    if (event.deltaY === 0) return;
    event.preventDefault();
    event.stopPropagation();

    const now = Date.now();
    if (now - lastWheelAt > WHEEL_IDLE_RESET_MS) {
      wheelAccum = 0;
    }
    lastWheelAt = now;

    if (event.deltaMode !== 0 || Math.abs(event.deltaY) >= WHEEL_DISCRETE_THRESHOLD) {
      wheelAccum = 0;
      const dir = event.deltaY < 0 ? 1 : -1;
      stepBy(dir, !event.shiftKey);
      return;
    }

    if (wheelAccum !== 0 && Math.sign(event.deltaY) !== Math.sign(wheelAccum)) {
      wheelAccum = 0;
    }
    wheelAccum += event.deltaY;

    while (Math.abs(wheelAccum) >= WHEEL_TRACKPAD_THRESHOLD) {
      const dir = wheelAccum < 0 ? 1 : -1;
      wheelAccum += dir * WHEEL_TRACKPAD_THRESHOLD;
      stepBy(dir, !event.shiftKey);
    }
  };

  input.addEventListener("focus", onInputFocus);
  input.addEventListener("input", onInputChange);
  input.addEventListener("blur", onInputBlur);
  input.addEventListener("keydown", onInputKeyDown);
  stepper.addEventListener("wheel", onStepperWheel, { passive: false });

  const onHeaderResetPointerDown = (event) => {
    event.preventDefault();
  };

  function performReset() {
    stopHold();
    if (verifyRafId) {
      window.cancelAnimationFrame(verifyRafId);
      verifyRafId = 0;
    }
    if (verifyFollowupId) {
      window.clearTimeout(verifyFollowupId);
      verifyFollowupId = 0;
    }

    const state = readNativeState();
    const liveResetBtn = getLiveResetButton();
    const defaultRaw = Number((state.defaultPct / state.scale).toFixed(4));

    zoomStore.suppressExternal(400);
    zoomStore.clearCustomZoom();
    zoomStore.setLastNativePct(state.defaultPct);

    if (
      liveResetBtn &&
      !liveResetBtn.disabled &&
      liveResetBtn.getAttribute("aria-disabled") !== "true"
    ) {
      liveResetBtn.click();
    } else if (state.valuePct !== state.defaultPct) {
      setInputViaNativeSetter(state.rangeInput, defaultRaw, state.scale);
    }

    if (document.activeElement === input) {
      const valStr = String(Math.round(state.defaultPct));
      input.value = valStr;
      resizeInput(valStr);
      input.blur();
    }

    syncUI(true);
    window.requestAnimationFrame(() => {
      if (!disposed) syncUI(true);
    });
    window.setTimeout(() => {
      if (!disposed) syncUI(true);
    }, 60);
  }

  const onHeaderResetClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (headerResetBtn?.disabled) return;
    performReset();
  };

  if (headerResetBtn) {
    headerResetBtn.addEventListener("pointerdown", onHeaderResetPointerDown);
    headerResetBtn.addEventListener("click", onHeaderResetClick);
  }

  const activeControls = {
    stepBy: (dir, fine) => stepBy(dir, fine),
    reset: performReset,
  };
  zoomStore.setActiveControls(activeControls);

  const unsubZoom = zoomStore.subscribe(() => {
    syncUI(false);
  });

  const observer = new MutationObserver((mutations) => {
    let sawExternal = false;
    for (const m of mutations) {
      const target = m.target instanceof Element ? m.target : m.target?.parentElement;
      if (target && target.closest("[data-bmr-root]")) continue;
      sawExternal = true;
      break;
    }
    if (!sawExternal) return;

    hideNativeResets();

    const state = readNativeState();
    zoomStore.setBounds(state);
    const prevNative = zoomStore.getLastNativePct();
    if (
      prevNative !== null &&
      state.valuePct !== prevNative &&
      !zoomStore.isSuppressingExternal()
    ) {
      zoomStore.clearCustomZoom();
    }
    zoomStore.setLastNativePct(state.valuePct);
    syncUI(false);
  });
  observer.observe(section, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      "aria-valuenow",
      "aria-valuemin",
      "aria-valuemax",
      "aria-disabled",
      "value",
      "min",
      "max",
      "step",
      "disabled",
    ],
  });

  syncUI(true);

  return () => {
    disposed = true;
    zoomStore.setActiveControls(null);
    stopHold();
    if (verifyRafId) window.cancelAnimationFrame(verifyRafId);
    if (verifyFollowupId) window.clearTimeout(verifyFollowupId);
    if (restoreStepRaf) {
      window.cancelAnimationFrame(restoreStepRaf);
      restoreStepRaf = 0;
      if (restoreStepTarget) {
        if (restorePrevStep === null) restoreStepTarget.removeAttribute("step");
        else restoreStepTarget.setAttribute("step", restorePrevStep);
      }
      restoreStepTarget = null;
      restorePrevStep = null;
    }
    observer.disconnect();
    unsubZoom();

    detachMinus();
    detachPlus();
    track.removeEventListener("pointerdown", onTrackPointerDown);
    track.removeEventListener("pointermove", onTrackPointerMove);
    track.removeEventListener("pointerup", onTrackPointerEnd);
    track.removeEventListener("pointercancel", onTrackPointerEnd);
    input.removeEventListener("focus", onInputFocus);
    input.removeEventListener("input", onInputChange);
    input.removeEventListener("blur", onInputBlur);
    input.removeEventListener("keydown", onInputKeyDown);
    stepper.removeEventListener("wheel", onStepperWheel);
    if (headerResetBtn) {
      headerResetBtn.removeEventListener("pointerdown", onHeaderResetPointerDown);
      headerResetBtn.removeEventListener("click", onHeaderResetClick);
      headerResetBtn.remove();
    }

    stepper.remove();
    sliderEl.removeAttribute("data-bmr-hidden-slider");
    hostEl.removeAttribute("data-bmr-slider-host");
    if (pctEl) pctEl.removeAttribute("data-bmr-hidden-el");
    for (const btn of hiddenNativeResets) {
      btn.removeAttribute("data-bmr-hidden-el");
    }

    detachPopover();
  };
}

// ── Surface Entrypoint ──────────────────────────────────────────────────────
export default function surface({ page }) {
  const settingsStore = createSettingsStore();
  const profilesStore = createColorProfilesStore();
  const fitTracker = createFitModeTracker();
  const zoomStore = createZoomStore(fitTracker);
  const zoomKeys = createZoomKeyController(page, zoomStore);
  const wakeLock = createWakeLockController(page);
  const filters = createFiltersController(settingsStore);
  const cropBorders = createCropBordersController(settingsStore, filters, fitTracker);
  cropBorders.setZoomFactorGetter(() => zoomStore.getZoomFactor());
  const dualPageSplit = createDualPageSplitController(settingsStore, cropBorders, filters, fitTracker);
  const navController = createNavigatePanController(settingsStore, zoomStore, dualPageSplit, cropBorders);
  const preloader = createPagePreloader(settingsStore, cropBorders);
  const transitions = createPageTransitionController(settingsStore, cropBorders, preloader, filters, dualPageSplit);
  cropBorders.setPreloaderCheck(preloader.isDecoded);
  cropBorders.setSettledListener(() => {
    dualPageSplit.apply();
    zoomStore.reclampPan();
    transitions.check(true);
  });
  dualPageSplit.setSettledListener(() => {
    transitions.check(true);
  });
  dualPageSplit.setHalfStepListener((dir) => {
    // Feed synthetic half-step direction into transitions so part 1 <-> 2 animates with transitionStyle.
    const rtl = getBridgeDirection() ?? detectRtlFromDom() ?? false;
    const isNext = dir === "next";
    const side = isNext ? (rtl ? "left" : "right") : rtl ? "right" : "left";
    transitions.check(true, side);
  });
  const zoomStart = createZoomStartController(settingsStore);
  const tapZones = createTapZonesController(settingsStore, navController);
  const autoScroll = createAutoScrollController(page, settingsStore);
  const invertDoublePages = createInvertDoublePagesController(settingsStore);
  let lastInvertDouble = Boolean(settingsStore.get().invertDoublePages);
  let lastInvertTitleId = getCurrentSeriesId();

  function readerSettingsKey(s) {
    return READER_SETTING_KEYS.map((k) => String(s[k])).join("|");
  }
  let lastAppliedReaderKey = readerSettingsKey(settingsStore.get());

  const featureCtx = {
    cropBorders,
    tapZones,
    profilesStore,
  };

  function applyReaderSettings() {
    const s = settingsStore.get();
    const nextKey = readerSettingsKey(s);
    if (nextKey === lastAppliedReaderKey) return;
    lastAppliedReaderKey = nextKey;

    applyBackgroundAll(s.background);
    syncPageNumberVisibility(s.showPageNumber);
    wakeLock.sync(s.keepScreenOn);
    autoScroll.sync();
    filters.apply();
    const curTitleId = getCurrentSeriesId();
    const invertChanged = Boolean(s.invertDoublePages) !== lastInvertDouble;
    const sameTitle = curTitleId === lastInvertTitleId;
    const beforeInvertRects = invertChanged && sameTitle ? invertDoublePages.captureSpreadRects() : null;
    lastInvertDouble = Boolean(s.invertDoublePages);
    lastInvertTitleId = curTitleId;
    invertDoublePages.apply();
    dualPageSplit.apply();
    if (!s.cropBorders) {
      cropBorders.clearAll();
      cropBorders.apply();
    } else {
      cropBorders.apply();
    }
    zoomStore.reclampPan();
    if (beforeInvertRects) {
      invertDoublePages.playToggleFlip(beforeInvertRects);
    }
    if (!s.animateTransitions) {
      transitions.clear();
    } else {
      transitions.check(true);
    }
    zoomStart.apply(false);
    preloader.refresh();
  }

  const unsubSettings = settingsStore.subscribe(() => {
    applyReaderSettings();
  });
  const unsubZoomLayout = zoomStore.subscribe(() => {
    cropBorders.scheduleApply();
    dualPageSplit.scheduleApply();
  });
  zoomStore.setPanListener(() => cropBorders.apply());

  let bridgeUpdateRaf = 0;
  let resizeWinRaf = 0;
  let routeRaf = 0;
  const onBridgeUpdate = (event) => {
    fitTracker.onBridgeContext();
    settingsStore.setTitleId(getCurrentSeriesId());
    profilesStore.hydrate();
    autoScroll.onBridgeContext();
    dualPageSplit.onBridgeContext(event?.detail);
    cropBorders.onBridgeContext(event);
    transitions.onBridgeContext(event?.detail);
    if (bridgeUpdateRaf) return;
    bridgeUpdateRaf = window.requestAnimationFrame(() => {
      bridgeUpdateRaf = 0;
      filters.apply();
      invertDoublePages.apply();
      dualPageSplit.apply();
      zoomStore.syncSizing();
      zoomStart.apply(false);
      preloader.onBridgeContext();
    });
  };
  window.addEventListener(BRIDGE_CONTEXT_EVENT, onBridgeUpdate);

  // Watch reader root(s) so background, zoom, wake lock, page number,
  // transitions, preloader, and all page features attach automatically.
  const stopShellWatch = page.watch(READER_ROOT_SELECTOR, (shellEl) => {
    if (!(shellEl instanceof Element)) return;
    if (shellEl.matches('[data-region="reader"]') && shellEl.querySelector(READER_SHELL_SELECTOR)) {
      return;
    }

    const s = settingsStore.get();
    lastAppliedReaderKey = readerSettingsKey(s);
    zoomStore.applyToShell(shellEl);
    zoomKeys.refreshBindings();
    applyBackgroundToRoot(shellEl, s.background);
    applyDocumentReaderBg(s.background);
    syncPageNumberVisibility(s.showPageNumber);
    wakeLock.sync(s.keepScreenOn);
    autoScroll.sync();
    filters.apply();
    invertDoublePages.apply();
    dualPageSplit.apply();
    transitions.reset();
    zoomStart.reset();
    preloader.refresh();
    settingsStore.setTitleId(getCurrentSeriesId());
    profilesStore.hydrate();

    let pendingFrame = 0;
    let pendingPaged = false;
    let pendingPageNum = false;
    let pendingContinuous = false;
    const shellObserver = new MutationObserver((mutations) => {
      let sawPagedImgMutation = false;
      let sawPagedTreeMutation = false;
      let sawContinuousMutation = false;
      let sawPageNumMutation = false;
      const cropEnabled = settingsStore.get().cropBorders;
      const splitEnabled = settingsStore.get().dualPageSplit;
      for (const m of mutations) {
        const target = m.target instanceof Element ? m.target : m.target?.parentElement;
        if (target && target.closest("[data-bmr-root], [data-bmr-chapters-panel]")) continue;
        if (isPluginOnlyChildListMutation(m)) continue;

        if (m.type === "characterData") {
          if (target && target.closest(BOTTOM_BAR_SELECTOR)) {
            sawPageNumMutation = true;
          }
          continue;
        }

        if (target && target.closest(BOTTOM_BAR_SELECTOR)) {
          sawPageNumMutation = true;
        }
        const inPagedView = Boolean(
          target && (target.matches(PAGED_VIEW_SELECTOR) || target.closest(PAGED_VIEW_SELECTOR))
        );
        const inContinuousView = Boolean(
          target &&
            (target.matches('[data-slot="continuous-view"]') ||
              target.closest('[data-slot="continuous-view"]'))
        );
        if (m.type === "childList" && inPagedView) {
          sawPagedTreeMutation = true;
        } else if (m.type === "childList" && inContinuousView) {
          sawContinuousMutation = true;
        }
        if (
          m.type === "attributes" &&
          (m.attributeName === "src" || m.attributeName === "srcset") &&
          target instanceof HTMLImageElement
        ) {
          if (inPagedView) {
            if (splitEnabled) {
              dualPageSplit.markPendingOnSwap(target);
            }
            if (cropEnabled) {
              cropBorders.markPendingOnSwap(target);
            }
            sawPagedImgMutation = true;
          } else if (inContinuousView) {
            sawContinuousMutation = true;
          }
        } else if (m.type === "childList" && m.addedNodes.length > 0) {
          for (const node of m.addedNodes) {
            if (!(node instanceof Element) || node.closest("[data-bmr-root], [data-bmr-chapters-panel]")) {
              continue;
            }
            if (node.matches && node.matches(BOTTOM_BAR_SELECTOR)) {
              sawPageNumMutation = true;
            } else if (node.querySelector && node.querySelector(BOTTOM_BAR_SELECTOR)) {
              sawPageNumMutation = true;
            }
            if (node instanceof HTMLImageElement) {
              if (inPagedView) {
                if (splitEnabled) {
                  dualPageSplit.markPendingOnSwap(node);
                }
                if (cropEnabled) {
                  cropBorders.markPendingOnSwap(node);
                }
                sawPagedImgMutation = true;
              } else if (inContinuousView) {
                sawContinuousMutation = true;
              }
            } else if (node.querySelector) {
              const hasPagedDesc =
                inPagedView || (node.matches && node.matches(PAGED_VIEW_SELECTOR)) || Boolean(node.querySelector(PAGED_VIEW_SELECTOR));
              const hasContDesc =
                inContinuousView ||
                (node.matches && node.matches('[data-slot="continuous-view"]')) ||
                Boolean(node.querySelector('[data-slot="continuous-view"]'));
              if (hasPagedDesc) {
                sawPagedTreeMutation = true;
                const imgs = node.querySelectorAll("img");
                if (imgs.length > 0) {
                  if (splitEnabled || cropEnabled) {
                    for (const im of imgs) {
                      if (splitEnabled) dualPageSplit.markPendingOnSwap(im);
                      if (cropEnabled) cropBorders.markPendingOnSwap(im);
                    }
                  }
                  sawPagedImgMutation = true;
                }
              } else if (hasContDesc) {
                sawContinuousMutation = true;
              }
            }
          }
        }
      }
      if (!sawPagedImgMutation && !sawPagedTreeMutation && !sawContinuousMutation && !sawPageNumMutation) {
        return;
      }

      // Apply spread inversion, cached crops, seam fix, and transitions synchronously before paint.
      if (sawPagedImgMutation || sawPagedTreeMutation) {
        if (sawPagedImgMutation) invertDoublePages.stopAnimations();
        invertDoublePages.apply();
        zoomStore.syncSizing();
        dualPageSplit.apply();
        cropBorders.apply();
        transitions.check(true);
      } else if (sawPageNumMutation) {
        transitions.check(true);
      }

      pendingPaged = pendingPaged || sawPagedImgMutation || sawPagedTreeMutation;
      pendingContinuous = pendingContinuous || sawContinuousMutation;
      pendingPageNum = pendingPageNum || sawPageNumMutation;

      if (pendingFrame) return;
      pendingFrame = window.requestAnimationFrame(() => {
        pendingFrame = 0;
        const doPaged = pendingPaged;
        const doContinuous = pendingContinuous;
        const doPageNum = pendingPageNum;
        pendingPaged = false;
        pendingContinuous = false;
        pendingPageNum = false;
        const cur = settingsStore.get();
        if (doPageNum && !cur.showPageNumber) syncPageNumberVisibility(false);
        if (doPaged) {
          invertDoublePages.apply();
          zoomStore.syncSizing();
          dualPageSplit.apply();
        }
        if (doPaged) {
          cropBorders.apply();
          zoomStore.reclampPan();
        }
        if (doPaged || doPageNum) {
          transitions.check(true);
        }
        if (doPaged || doContinuous) {
          zoomStart.apply(false);
          preloader.refresh();
        }
      });
    });

    shellObserver.observe(shellEl, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["src", "srcset"],
    });

    return () => {
      if (pendingFrame) window.cancelAnimationFrame(pendingFrame);
      shellObserver.disconnect();
      shellEl.removeAttribute("data-bmr-custom-zoom");
      shellEl.removeAttribute("data-bmr-bg");
      shellEl.style.removeProperty("--bmr-zoom-factor");
      applyDocumentReaderBg("auto");
      filters.removeRoot(shellEl);
      filters.apply();
      wakeLock.sync(false);
      autoScroll.sync();
      invertDoublePages.clear();
      dualPageSplit.clearAll();
      cropBorders.clearAll();
      preloader.reset();
    };
  });

  // Reset per-file overrides when navigating to a different route/chapter.
  let lastRoute = String(page?.route || window.location.pathname || "");
  const offRoute =
    typeof page.onRoute === "function"
      ? page.onRoute((nextRoute) => {
          const r = String(nextRoute || window.location.pathname || "");
          if (r !== lastRoute) {
            lastRoute = r;
            zoomStore.clearCustomZoom();
            transitions.reset();
            dualPageSplit.reset();
            zoomStart.reset();
            autoScroll.reset();
            preloader.reset();
            settingsStore.setTitleId(getCurrentSeriesId());
            if (routeRaf) window.cancelAnimationFrame(routeRaf);
            routeRaf = window.requestAnimationFrame(() => {
              routeRaf = 0;
              lastAppliedReaderKey = "";
              applyReaderSettings();
            });
          }
        })
      : null;

  const onWindowResize = () => {
    if (resizeWinRaf) return;
    resizeWinRaf = window.requestAnimationFrame(() => {
      resizeWinRaf = 0;
      zoomStore.syncSizing();
      dualPageSplit.apply();
      cropBorders.apply();
    });
  };
  window.addEventListener("resize", onWindowResize);

  const stopZoomWatch = page.watch(SLIDER_SELECTOR, (el) => {
    if (!(el instanceof Element)) return;
    if (el.closest("[data-bmr-root]")) return;
    if (el.matches('input[type="range"]') && el.closest('[data-slot="slider"]')) return;
    if (!isInReader(page)) return;
    return enhanceZoomSlider(el, zoomStore, settingsStore, wakeLock, featureCtx);
  });

  return () => {
    if (bridgeUpdateRaf) window.cancelAnimationFrame(bridgeUpdateRaf);
    if (resizeWinRaf) window.cancelAnimationFrame(resizeWinRaf);
    if (routeRaf) window.cancelAnimationFrame(routeRaf);
    window.removeEventListener(BRIDGE_CONTEXT_EVENT, onBridgeUpdate);
    window.removeEventListener("resize", onWindowResize);
    cropBorders.setSettledListener(null);
    cropBorders.setPreloaderCheck(null);
    settingsStore.destroy();
    profilesStore.destroy();
    unsubSettings();
    unsubZoomLayout();
    zoomKeys.destroy();
    wakeLock.destroy();
    autoScroll.destroy();
    invertDoublePages.destroy();
    dualPageSplit.destroy();
    navController.destroy();
    filters.clear();
    transitions.destroy();
    preloader.destroy();
    tapZones.destroy();
    cropBorders.destroy();
    zoomStore.clearCustomZoom();
    zoomStore.destroy();
    fitTracker.destroy();
    syncPageNumberVisibility(true);
    applyBackgroundAll("auto");
    applyDocumentReaderBg("auto");
    if (typeof offRoute === "function") offRoute();
    if (typeof stopZoomWatch === "function") stopZoomWatch();
    if (typeof stopShellWatch === "function") stopShellWatch();
  };
}
