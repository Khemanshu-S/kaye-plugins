/**
 * Better Manga Reader — `settings` surface for default reader settings.
 * Styled to match Caye's theme tokens and the reader popover controls.
 */

const BRIDGE_DEFAULTS_KEY = "defaults:v1";
const BRIDGE_PROFILES_KEY = "color-profiles:v1";
const BRIDGE_SORT_KEY = "chapters-sort:v1";
const DEFAULTS_EVENT = "bmr:defaults-changed";
const COLOR_PROFILES_EVENT = "bmr:color-profiles-changed";
const CHAPTERS_SORT_EVENT = "bmr:chapters-sort-changed";

const DEFAULT_READER_SETTINGS = {
  defaultTab: "last",
  background: "auto",
  animateTransitions: false,
  transitionStyle: "slide",
  tapZoneMode: "default",
  tapZoneInvert: false,
  tapZoneSmaller: false,
  invertDoublePages: false,
  dualPageSplit: false,
  cropBorders: false,
  navigateToPan: true,
  navigatePanInvert: false,
  zoomStart: "auto",
  showPageNumber: true,
  keepScreenOn: false,
  autoScrollEnabled: false,
  autoScrollSpeed: 60,
  autoScrollPageDelay: 5,
  customBrightnessEnabled: false,
  customBrightness: 100,
  colorFilterEnabled: false,
  colorFilterR: 255,
  colorFilterG: 180,
  colorFilterB: 80,
  colorFilterA: 25,
  colorFilterBlend: "multiply",
  grayscale: false,
  invert: false,
};

const VALID_DEFAULT_TABS = new Set(["last", "reading", "general", "filters"]);
const VALID_BACKGROUNDS = new Set(["auto", "black", "gray", "white"]);
const VALID_TRANSITION_STYLES = new Set(["slide", "stack", "crossfade", "zoom"]);
const VALID_TAP_ZONES = new Set(["default", "left-right", "l-shaped", "kindle-ish"]);
const VALID_ZOOM_STARTS = new Set(["auto", "left", "right", "center"]);
const BLEND_MODE_OPTIONS = [
  { value: "normal", label: "Default" },
  { value: "multiply", label: "Multiply" },
  { value: "screen", label: "Screen" },
  { value: "overlay", label: "Overlay" },
  { value: "lighten", label: "Lighten" },
  { value: "darken", label: "Darken" },
  { value: "color-dodge", label: "Dodge" },
  { value: "color-burn", label: "Burn" },
];
const VALID_BLEND_MODES = new Set(BLEND_MODE_OPTIONS.map((o) => o.value));

const RGBA_CHANNELS = [
  {
    key: "colorFilterR",
    badge: "R",
    label: "Red channel",
    min: 0,
    max: 255,
    buttonStep: 10,
    unit: "",
    color: "#f87171",
    fill: "rgba(248, 113, 113, 0.24)",
  },
  {
    key: "colorFilterG",
    badge: "G",
    label: "Green channel",
    min: 0,
    max: 255,
    buttonStep: 10,
    unit: "",
    color: "#4ade80",
    fill: "rgba(74, 222, 128, 0.22)",
  },
  {
    key: "colorFilterB",
    badge: "B",
    label: "Blue channel",
    min: 0,
    max: 255,
    buttonStep: 10,
    unit: "",
    color: "#60a5fa",
    fill: "rgba(96, 165, 250, 0.24)",
  },
  {
    key: "colorFilterA",
    badge: "A",
    label: "Opacity",
    min: 0,
    max: 100,
    buttonStep: 5,
    unit: "%",
    color: "var(--muted-foreground)",
    fill: "color-mix(in srgb, var(--primary, #f4f4f5) 18%, transparent)",
  },
];

export const styles = `
[data-bmr-s-page] {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 780px;
  width: 100%;
  box-sizing: border-box;
  color: var(--foreground, #f4f4f5);
  font-family: inherit;
}

/* ── Page header ──────────────────────────────────────────────────────── */
[data-bmr-s-header] {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

[data-bmr-s-header-copy] {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1 1 280px;
}

[data-bmr-s-title] {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.015em;
  color: var(--foreground, #f4f4f5);
}

[data-bmr-s-subtitle] {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.62));
}

[data-bmr-s-badge] {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 11px;
  border-radius: 9999px;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.12));
  background: var(--muted, rgba(255, 255, 255, 0.06));
  color: var(--muted-foreground, rgba(255, 255, 255, 0.72));
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex: 0 0 auto;
}

[data-bmr-s-badge][data-active="true"] {
  border-color: color-mix(in srgb, var(--primary, #f4f4f5) 35%, transparent);
  background: color-mix(in srgb, var(--primary, #f4f4f5) 12%, transparent);
  color: var(--foreground, #f4f4f5);
}

/* ── Section cards ────────────────────────────────────────────────────── */
[data-bmr-s-card] {
  display: flex;
  flex-direction: column;
  border-radius: calc(var(--radius, 12px) + 4px);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  background: var(--card, transparent);
  color: var(--card-foreground, var(--foreground, #f4f4f5));
  overflow: hidden;
  box-sizing: border-box;
}

[data-bmr-s-card-head] {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 18px 13px;
  border-bottom: 1px solid color-mix(in srgb, var(--border, rgba(255, 255, 255, 0.1)) 80%, transparent);
  background: color-mix(in srgb, var(--muted, rgba(255, 255, 255, 0.04)) 42%, transparent);
}

[data-bmr-s-card-icon] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  border-radius: calc(var(--radius, 10px) - 1px);
  background: var(--muted, rgba(255, 255, 255, 0.08));
  border: 1px solid color-mix(in srgb, var(--border, rgba(255, 255, 255, 0.1)) 80%, transparent);
  color: var(--foreground, #f4f4f5);
}

[data-bmr-s-card-icon] svg {
  width: 16px;
  height: 16px;
  pointer-events: none;
}

[data-bmr-s-card-copy] {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

[data-bmr-s-card-title] {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--foreground, #f4f4f5);
}

[data-bmr-s-card-desc] {
  margin: 0;
  font-size: 12px;
  line-height: 1.38;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.6));
}

[data-bmr-s-card-body] {
  display: flex;
  flex-direction: column;
}

/* ── Setting rows ─────────────────────────────────────────────────────── */
[data-bmr-s-row] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 13px 18px;
  border-top: 1px solid color-mix(in srgb, var(--border, rgba(255, 255, 255, 0.08)) 68%, transparent);
  box-sizing: border-box;
  flex-wrap: wrap;
}

[data-bmr-s-card-body] > [data-bmr-s-row]:first-child,
[data-bmr-s-card-body] > [data-bmr-s-stack]:first-child {
  border-top: 0;
}

[data-bmr-s-stack] {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 18px;
  border-top: 1px solid color-mix(in srgb, var(--border, rgba(255, 255, 255, 0.08)) 68%, transparent);
  box-sizing: border-box;
}

[data-bmr-s-row-copy] {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 180px;
  flex: 1 1 210px;
}

[data-bmr-s-label] {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.3;
  color: var(--foreground, #f4f4f5);
}

[data-bmr-s-hint] {
  font-size: 11.5px;
  line-height: 1.35;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.56));
}

[data-bmr-s-subpanel] {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 13px 18px 15px 22px;
  border-top: 1px solid color-mix(in srgb, var(--border, rgba(255, 255, 255, 0.08)) 60%, transparent);
  background: color-mix(in srgb, var(--muted, rgba(255, 255, 255, 0.04)) 36%, transparent);
  box-shadow: inset 3px 0 0 color-mix(in srgb, var(--primary, #f4f4f5) 45%, transparent);
  box-sizing: border-box;
  transition: opacity 140ms ease, box-shadow 140ms ease;
}

[data-bmr-s-subpanel][data-dimmed="true"] {
  opacity: 0.62;
  box-shadow: inset 3px 0 0 color-mix(in srgb, var(--border, #ffffff) 55%, transparent);
}

[data-bmr-s-subpanel][data-dimmed="true"]:hover,
[data-bmr-s-subpanel][data-dimmed="true"]:focus-within {
  opacity: 1;
}

[data-bmr-s-subrow] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

[data-bmr-s-slider-block] {
  display: flex;
  flex-direction: column;
  gap: 7px;
  width: 100%;
  box-sizing: border-box;
}

[data-bmr-s-slider-head] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

[data-bmr-s-slider-meta] {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

/* ── Reset ghost pill button ──────────────────────────────────────────── */
[data-bmr-s-reset-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  padding: 0 9px;
  margin: 0;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.62));
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: color 120ms ease, background-color 120ms ease, opacity 120ms ease;
}

[data-bmr-s-reset-btn]:hover:not(:disabled) {
  color: var(--foreground, #f4f4f5);
  background: var(--muted, rgba(255, 255, 255, 0.1));
}

[data-bmr-s-reset-btn]:disabled {
  opacity: 0.34;
  cursor: default;
}

[data-bmr-s-reset-btn]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: 1px;
}

/* ── Unified pill segmented control (matches reader popover) ──────────── */
[data-bmr-s-seg] {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 9999px;
  background: var(--muted, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  box-sizing: border-box;
  min-width: min(100%, 296px);
}

[data-bmr-s-seg][data-grid="4x2"] {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-radius: 17px;
  gap: 3px;
  padding: 3px;
  width: 100%;
  min-width: 0;
}

[data-bmr-s-seg][data-compact] {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-width: 0;
  padding: 2px;
}

[data-bmr-s-seg][data-cols="2"] {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-width: min(100%, 236px);
}

[data-bmr-s-seg-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 29px;
  padding: 0 10px;
  margin: 0;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.72));
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 130ms ease, color 130ms ease;
}

[data-bmr-s-seg][data-compact] [data-bmr-s-seg-btn] {
  height: 22px;
  padding: 0 8px;
  font-size: 11px;
}

[data-bmr-s-seg-btn]:hover:not([aria-pressed="true"]):not(:disabled) {
  color: var(--foreground, #f4f4f5);
  background: color-mix(in srgb, var(--foreground, #f4f4f5) 7%, transparent);
}

[data-bmr-s-seg-btn][aria-pressed="true"] {
  background: var(--primary, #f4f4f5);
  color: var(--primary-foreground, #141416);
}

[data-bmr-s-seg-btn]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: -1px;
}

[data-bmr-s-swatch] {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 9999px;
  flex: 0 0 9px;
  border: 1px solid rgba(128, 128, 128, 0.5);
  box-sizing: border-box;
}

/* ── Pill stepper-slider (matches reader zoom & filter steppers) ──────── */
[data-bmr-s-pill] {
  display: flex;
  align-items: center;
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

[data-bmr-s-pill]:focus-within {
  border-color: var(--ring, rgba(255, 255, 255, 0.45));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--ring, #ffffff) 22%, transparent);
}

[data-bmr-s-step-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 40px;
  height: 100%;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 9999px;
  background: var(--background, rgba(0, 0, 0, 0.25));
  color: var(--foreground, #f4f4f5);
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
  transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease, transform 90ms ease;
}

[data-bmr-s-step-btn]:hover:not(:disabled) {
  background: var(--primary, #f4f4f5);
  color: var(--primary-foreground, #141416);
}

[data-bmr-s-step-btn]:active:not(:disabled) {
  transform: scale(0.94);
}

[data-bmr-s-step-btn]:disabled {
  opacity: 0.32;
  cursor: not-allowed;
}

[data-bmr-s-step-btn]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: -2px;
}

[data-bmr-s-step-btn] svg {
  width: 14px;
  height: 14px;
  pointer-events: none;
}

[data-bmr-s-track] {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  padding: 0 10px;
  gap: 2px;
  border-radius: 9999px;
  overflow: hidden;
  cursor: ew-resize;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}

[data-bmr-s-track][data-editing="true"] {
  cursor: text;
}

[data-bmr-s-fill] {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-radius: 9999px 0 0 9999px;
  pointer-events: none;
}

[data-bmr-s-num] {
  position: relative;
  z-index: 1;
  width: 4ch;
  min-width: 2.5ch;
  max-width: 5.5ch;
  height: 100%;
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  color: var(--foreground, #f4f4f5);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  text-align: right;
  font-variant-numeric: tabular-nums;
  outline: none;
  box-shadow: none;
  -moz-appearance: textfield;
  appearance: textfield;
}

[data-bmr-s-num][data-no-unit="true"] {
  text-align: center;
}

[data-bmr-s-num]::-webkit-outer-spin-button,
[data-bmr-s-num]::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

[data-bmr-s-unit] {
  position: relative;
  z-index: 1;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.6));
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  pointer-events: none;
  user-select: none;
}

/* ── Auto-scroll dual slider grid ─────────────────────────────────────── */
[data-bmr-s-dual-grid] {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

@media (max-width: 600px) {
  [data-bmr-s-dual-grid] {
    grid-template-columns: 1fr;
  }
}

/* ── Tap zone split layout + live mini diagram ────────────────────────── */
[data-bmr-s-zones-layout] {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 210px;
  gap: 18px;
  align-items: center;
  padding: 15px 18px;
  box-sizing: border-box;
}

@media (max-width: 640px) {
  [data-bmr-s-zones-layout] {
    grid-template-columns: 1fr;
  }
}

[data-bmr-s-zones-controls] {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

[data-bmr-s-zones-preview-wrap] {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

[data-bmr-s-zones-preview-head] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

[data-bmr-s-zones-frame] {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: calc(var(--radius, 10px) + 1px);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.14));
  background: var(--background, rgba(0, 0, 0, 0.25));
  overflow: hidden;
  box-sizing: border-box;
}

[data-bmr-s-zone-box] {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border: 1.5px dashed rgba(255, 255, 255, 0.42);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--foreground, #ffffff);
  user-select: none;
  overflow: hidden;
  white-space: nowrap;
}

[data-bmr-s-zone-box][data-narrow="vertical"] span {
  writing-mode: vertical-rl;
  text-orientation: mixed;
  letter-spacing: 0.16em;
  font-size: 8.5px;
  line-height: 1;
}

[data-bmr-s-zone-box="prev"] {
  background: rgba(59, 130, 246, 0.26);
  border-color: rgba(96, 165, 250, 0.72);
}

[data-bmr-s-zone-box="next"] {
  background: rgba(34, 197, 94, 0.24);
  border-color: rgba(74, 222, 128, 0.7);
}

[data-bmr-s-zone-box="menu"] {
  background: rgba(234, 179, 8, 0.2);
  border-color: rgba(250, 204, 21, 0.65);
}

/* ── Color filter preview pill & RGBA rows ────────────────────────────── */
[data-bmr-s-color-preview] {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 5px 8px 5px 6px;
  border-radius: 9999px;
  background: var(--muted, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  box-sizing: border-box;
}

[data-bmr-s-color-swatch] {
  position: relative;
  display: inline-flex;
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.28);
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

[data-bmr-s-color-swatch-fill] {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

[data-bmr-s-color-input] {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  border: 0;
  padding: 0;
}

[data-bmr-s-color-readout] {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--foreground, #f4f4f5);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

[data-bmr-s-color-hex] {
  color: var(--muted-foreground, rgba(255, 255, 255, 0.62));
  text-transform: uppercase;
}

[data-bmr-s-rgba-grid] {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
}

@media (max-width: 600px) {
  [data-bmr-s-rgba-grid] {
    grid-template-columns: 1fr;
  }
}

[data-bmr-s-rgba-row] {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

[data-bmr-s-ch-badge] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 18px;
  width: 18px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  user-select: none;
}

/* ── Fallback switch (only when ui.Switch is unavailable) ─────────────── */
[data-bmr-s-switch] {
  position: relative;
  display: inline-flex;
  align-items: center;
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
  transition: background-color 140ms ease, border-color 140ms ease;
}

[data-bmr-s-switch][aria-checked="true"] {
  background: var(--primary, #f4f4f5);
  border-color: transparent;
}

[data-bmr-s-switch]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: 2px;
}

[data-bmr-s-switch-thumb] {
  display: block;
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  background: var(--background, #0e0e10);
  transform: translateX(0);
  transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), background-color 140ms ease;
}

[data-bmr-s-switch][aria-checked="true"] [data-bmr-s-switch-thumb] {
  background: var(--primary-foreground, var(--background, #0e0e10));
  transform: translateX(16px);
}

/* ── Action footer ────────────────────────────────────────────────────── */
[data-bmr-s-footer] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  border-radius: calc(var(--radius, 12px) + 2px);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  background: var(--card, transparent);
}

[data-bmr-s-status] {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  line-height: 1.3;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.65));
}

[data-bmr-s-status-dot] {
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background: #4ade80;
  flex: 0 0 7px;
}

[data-bmr-s-footer-actions] {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

[data-bmr-s-action-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  margin: 0;
  border-radius: 9999px;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.14));
  background: var(--muted, rgba(255, 255, 255, 0.06));
  color: var(--foreground, #f4f4f5);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease, opacity 120ms ease;
}

[data-bmr-s-action-btn]:hover:not(:disabled) {
  background: var(--accent, color-mix(in srgb, var(--foreground, #f4f4f5) 12%, transparent));
}

[data-bmr-s-action-btn]:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

[data-bmr-s-action-btn]:focus-visible {
  outline: 2px solid var(--ring, #f4f4f5);
  outline-offset: 2px;
}

[data-bmr-s-action-btn][data-danger="true"] {
  border-color: color-mix(in srgb, var(--destructive, #ef4444) 55%, transparent);
  background: color-mix(in srgb, var(--destructive, #ef4444) 16%, transparent);
  color: #f87171;
}

[data-bmr-s-action-btn][data-danger="true"]:hover:not(:disabled) {
  background: color-mix(in srgb, var(--destructive, #ef4444) 24%, transparent);
}

/* ── Saved color filter profiles manager ──────────────────────────────── */
[data-bmr-s-profiles-head] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

[data-bmr-s-profiles-title-wrap] {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

[data-bmr-s-profiles-count] {
  font-size: 11.5px;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.56));
  font-variant-numeric: tabular-nums;
}

[data-bmr-s-profiles-form] {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-radius: calc(var(--radius, 10px) + 2px);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.12));
  background: var(--background, rgba(0, 0, 0, 0.2));
}

[data-bmr-s-profiles-form][data-invalid="true"] {
  border-color: color-mix(in srgb, var(--destructive, #ef4444) 70%, transparent);
}

[data-bmr-s-text-input] {
  flex: 1 1 160px;
  min-width: 0;
  height: 30px;
  padding: 0 10px;
  margin: 0;
  border-radius: 8px;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.16));
  background: var(--muted, rgba(255, 255, 255, 0.06));
  color: var(--foreground, #f4f4f5);
  font-family: inherit;
  font-size: 12.5px;
  outline: none;
  box-sizing: border-box;
}

[data-bmr-s-text-input]:focus {
  border-color: var(--ring, rgba(255, 255, 255, 0.5));
}

[data-bmr-s-text-input][data-invalid="true"] {
  border-color: color-mix(in srgb, var(--destructive, #ef4444) 80%, transparent);
}

[data-bmr-s-profiles-error] {
  font-size: 11.5px;
  line-height: 1.35;
  color: #f87171;
}

[data-bmr-s-profiles-box] {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 240px;
  overflow-y: auto;
  padding: 6px;
  border-radius: calc(var(--radius, 10px) + 2px);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  background: color-mix(in srgb, var(--background, rgba(0, 0, 0, 0.25)) 60%, transparent);
  box-sizing: border-box;
}

[data-bmr-s-profiles-empty] {
  padding: 14px 10px;
  text-align: center;
  font-size: 12px;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.54));
}

[data-bmr-s-profile-row] {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 6px;
  border-radius: 9px;
  border: 1px solid transparent;
  transition: background-color 110ms ease, border-color 110ms ease;
}

[data-bmr-s-profile-row]:hover {
  background: var(--muted, rgba(255, 255, 255, 0.07));
}

[data-bmr-s-profile-row][data-active="true"] {
  border-color: color-mix(in srgb, var(--primary, #f4f4f5) 38%, transparent);
  background: color-mix(in srgb, var(--primary, #f4f4f5) 10%, transparent);
}

[data-bmr-s-profile-apply] {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1 1 auto;
  min-width: 0;
  padding: 2px 4px;
  margin: 0;
  border: 0;
  background: transparent;
  color: var(--foreground, #f4f4f5);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

[data-bmr-s-profile-swatch] {
  position: relative;
  display: inline-block;
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  overflow: hidden;
  background-image:
    linear-gradient(45deg, #555 25%, transparent 25%),
    linear-gradient(-45deg, #555 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #555 75%),
    linear-gradient(-45deg, transparent 75%, #555 75%);
  background-size: 8px 8px;
  background-position: 0 0, 0 4px, 4px -4px, -4px 0;
  background-color: #2b2b30;
}

[data-bmr-s-profile-swatch] > span {
  position: absolute;
  inset: 0;
}

[data-bmr-s-profile-copy] {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

[data-bmr-s-profile-name] {
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.25;
  color: var(--foreground, #f4f4f5);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

[data-bmr-s-profile-meta] {
  font-size: 11px;
  line-height: 1.2;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.56));
  font-variant-numeric: tabular-nums;
}

[data-bmr-s-profile-actions] {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
}

[data-bmr-s-icon-btn] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--muted-foreground, rgba(255, 255, 255, 0.68));
  cursor: pointer;
  transition: background-color 110ms ease, color 110ms ease, opacity 110ms ease;
}

[data-bmr-s-icon-btn]:hover:not(:disabled) {
  background: var(--muted, rgba(255, 255, 255, 0.14));
  color: var(--foreground, #f4f4f5);
}

[data-bmr-s-icon-btn]:disabled {
  opacity: 0.28;
  cursor: not-allowed;
}

[data-bmr-s-icon-btn][data-danger="true"] {
  background: rgba(239, 68, 68, 0.22);
  color: #f87171;
}

[data-bmr-s-icon-btn][data-confirm="true"] {
  background: rgba(34, 197, 94, 0.2);
  color: #4ade80;
}

[data-bmr-s-icon-btn] svg {
  width: 14px;
  height: 14px;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  [data-bmr-s-seg-btn],
  [data-bmr-s-step-btn],
  [data-bmr-s-reset-btn],
  [data-bmr-s-action-btn],
  [data-bmr-s-switch],
  [data-bmr-s-switch-thumb],
  [data-bmr-s-pill] {
    transition: none !important;
  }
}
`;

// ── Helpers ──────────────────────────────────────────────────────────────────

function clampInt(raw, min, max, fallback) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function rgbToHex(r, g, b) {
  const hex = (n) => clampInt(n, 0, 255, 0).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function hexToRgb(hex) {
  const m = String(hex || "").trim().match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return null;
  return {
    r: parseInt(m[1], 16),
    g: parseInt(m[2], 16),
    b: parseInt(m[3], 16),
  };
}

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
    boxes = [
      { left: 0, top: 0, width: 100, height: band, action: "prev" },
      { left: 0, top: band, width: edge, height: 100 - band * 2, action: "prev" },
      { left: edge, top: band, width: 100 - edge * 2, height: 100 - band * 2, action: "menu" },
      { left: 100 - edge, top: band, width: edge, height: 100 - band * 2, action: "next" },
      { left: 0, top: 100 - band, width: 100, height: band, action: "next" },
    ];
  } else if (mode === "kindle-ish") {
    boxes = [
      { left: 0, top: 0, width: 100, height: kindleTop, action: "menu" },
      { left: 0, top: kindleTop, width: edge, height: 100 - kindleTop, action: "prev" },
      { left: edge, top: kindleTop, width: 100 - edge, height: 100 - kindleTop, action: "next" },
    ];
  } else {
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

function sanitizeDefaults(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const rawStyle = s.transitionStyle === "fade" ? "crossfade" : s.transitionStyle;
  return {
    defaultTab: VALID_DEFAULT_TABS.has(s.defaultTab)
      ? s.defaultTab
      : DEFAULT_READER_SETTINGS.defaultTab,
    background: VALID_BACKGROUNDS.has(s.background) ? s.background : DEFAULT_READER_SETTINGS.background,
    animateTransitions:
      typeof s.animateTransitions === "boolean"
        ? s.animateTransitions
        : DEFAULT_READER_SETTINGS.animateTransitions,
    transitionStyle: VALID_TRANSITION_STYLES.has(rawStyle)
      ? rawStyle
      : DEFAULT_READER_SETTINGS.transitionStyle,
    tapZoneMode: VALID_TAP_ZONES.has(s.tapZoneMode)
      ? s.tapZoneMode
      : DEFAULT_READER_SETTINGS.tapZoneMode,
    tapZoneInvert:
      typeof s.tapZoneInvert === "boolean" ? s.tapZoneInvert : DEFAULT_READER_SETTINGS.tapZoneInvert,
    tapZoneSmaller:
      typeof s.tapZoneSmaller === "boolean" ? s.tapZoneSmaller : DEFAULT_READER_SETTINGS.tapZoneSmaller,
    invertDoublePages:
      typeof s.invertDoublePages === "boolean"
        ? s.invertDoublePages
        : DEFAULT_READER_SETTINGS.invertDoublePages,
    dualPageSplit:
      typeof s.dualPageSplit === "boolean"
        ? s.dualPageSplit
        : DEFAULT_READER_SETTINGS.dualPageSplit,
    cropBorders:
      typeof s.cropBorders === "boolean" ? s.cropBorders : DEFAULT_READER_SETTINGS.cropBorders,
    navigateToPan:
      typeof s.navigateToPan === "boolean"
        ? s.navigateToPan
        : DEFAULT_READER_SETTINGS.navigateToPan,
    navigatePanInvert:
      typeof s.navigatePanInvert === "boolean"
        ? s.navigatePanInvert
        : DEFAULT_READER_SETTINGS.navigatePanInvert,
    zoomStart: VALID_ZOOM_STARTS.has(s.zoomStart)
      ? s.zoomStart
      : DEFAULT_READER_SETTINGS.zoomStart,
    showPageNumber:
      typeof s.showPageNumber === "boolean"
        ? s.showPageNumber
        : DEFAULT_READER_SETTINGS.showPageNumber,
    keepScreenOn:
      typeof s.keepScreenOn === "boolean" ? s.keepScreenOn : DEFAULT_READER_SETTINGS.keepScreenOn,
    autoScrollEnabled:
      typeof s.autoScrollEnabled === "boolean"
        ? s.autoScrollEnabled
        : DEFAULT_READER_SETTINGS.autoScrollEnabled,
    autoScrollSpeed: clampInt(s.autoScrollSpeed, 10, 400, DEFAULT_READER_SETTINGS.autoScrollSpeed),
    autoScrollPageDelay: clampInt(
      s.autoScrollPageDelay,
      1,
      60,
      DEFAULT_READER_SETTINGS.autoScrollPageDelay
    ),
    customBrightnessEnabled:
      typeof s.customBrightnessEnabled === "boolean"
        ? s.customBrightnessEnabled
        : DEFAULT_READER_SETTINGS.customBrightnessEnabled,
    customBrightness: clampInt(s.customBrightness, 10, 200, DEFAULT_READER_SETTINGS.customBrightness),
    colorFilterEnabled:
      typeof s.colorFilterEnabled === "boolean"
        ? s.colorFilterEnabled
        : DEFAULT_READER_SETTINGS.colorFilterEnabled,
    colorFilterR: clampInt(s.colorFilterR, 0, 255, DEFAULT_READER_SETTINGS.colorFilterR),
    colorFilterG: clampInt(s.colorFilterG, 0, 255, DEFAULT_READER_SETTINGS.colorFilterG),
    colorFilterB: clampInt(s.colorFilterB, 0, 255, DEFAULT_READER_SETTINGS.colorFilterB),
    colorFilterA: clampInt(s.colorFilterA, 0, 100, DEFAULT_READER_SETTINGS.colorFilterA),
    colorFilterBlend: VALID_BLEND_MODES.has(s.colorFilterBlend)
      ? s.colorFilterBlend
      : DEFAULT_READER_SETTINGS.colorFilterBlend,
    grayscale: typeof s.grayscale === "boolean" ? s.grayscale : DEFAULT_READER_SETTINGS.grayscale,
    invert: typeof s.invert === "boolean" ? s.invert : DEFAULT_READER_SETTINGS.invert,
  };
}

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
    r: clampInt(raw.r, 0, 255, DEFAULT_READER_SETTINGS.colorFilterR),
    g: clampInt(raw.g, 0, 255, DEFAULT_READER_SETTINGS.colorFilterG),
    b: clampInt(raw.b, 0, 255, DEFAULT_READER_SETTINGS.colorFilterB),
    a: clampInt(raw.a, 0, 100, DEFAULT_READER_SETTINGS.colorFilterA),
    blend: VALID_BLEND_MODES.has(raw.blend) ? raw.blend : DEFAULT_READER_SETTINGS.colorFilterBlend,
  };
}

function normalizeProfileNameKey(name) {
  return String(name || "").trim().toLowerCase();
}

function colorProfileValueKey(entry) {
  const r = clampInt(entry?.r, 0, 255, DEFAULT_READER_SETTINGS.colorFilterR);
  const g = clampInt(entry?.g, 0, 255, DEFAULT_READER_SETTINGS.colorFilterG);
  const b = clampInt(entry?.b, 0, 255, DEFAULT_READER_SETTINGS.colorFilterB);
  const a = clampInt(entry?.a, 0, 100, DEFAULT_READER_SETTINGS.colorFilterA);
  const blend = VALID_BLEND_MODES.has(entry?.blend)
    ? entry.blend
    : DEFAULT_READER_SETTINGS.colorFilterBlend;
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
    if (seenIds.has(clean.id)) clean.id = `${clean.id}_${i}`;
    seenIds.add(clean.id);
    seenNames.add(nameKey);
    seenValues.add(valKey);
    out.push(clean);
  }
  return out;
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

// ── Surface ──────────────────────────────────────────────────────────────────

export default function surface(host) {
  const { React, ui, bridge } = host;
  const h = React.createElement;
  const { Switch } = ui || {};

  function Icon({ paths }) {
    return h(
      "svg",
      {
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.9,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": true,
      },
      paths.map((spec, idx) => h(spec.tag || "path", { ...spec, tag: undefined, key: idx }))
    );
  }

  function MinusIcon() {
    return h(
      "svg",
      { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", "aria-hidden": true },
      h("line", { x1: 3.5, y1: 8, x2: 12.5, y2: 8 })
    );
  }

  function PlusIcon() {
    return h(
      "svg",
      { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", "aria-hidden": true },
      h("line", { x1: 8, y1: 3.5, x2: 8, y2: 12.5 }),
      h("line", { x1: 3.5, y1: 8, x2: 12.5, y2: 8 })
    );
  }

  function Card({ iconPaths, title, description, children }) {
    return h(
      "section",
      { "data-bmr-s-card": "" },
      h(
        "div",
        { "data-bmr-s-card-head": "" },
        h("div", { "data-bmr-s-card-icon": "" }, h(Icon, { paths: iconPaths })),
        h(
          "div",
          { "data-bmr-s-card-copy": "" },
          h("h3", { "data-bmr-s-card-title": "" }, title),
          description ? h("p", { "data-bmr-s-card-desc": "" }, description) : null
        )
      ),
      h("div", { "data-bmr-s-card-body": "" }, children)
    );
  }

  function ToggleControl({ checked, label, onChange }) {
    if (Switch) {
      return h(Switch, {
        checked: Boolean(checked),
        onCheckedChange: (next) => onChange(Boolean(next)),
        "aria-label": label,
      });
    }
    return h(
      "button",
      {
        type: "button",
        role: "switch",
        "data-bmr-s-switch": "",
        "aria-checked": String(Boolean(checked)),
        "aria-label": label,
        onClick: () => onChange(!checked),
      },
      h("span", { "data-bmr-s-switch-thumb": "" })
    );
  }

  function Row({ label, description, control }) {
    return h(
      "div",
      { "data-bmr-s-row": "" },
      h(
        "div",
        { "data-bmr-s-row-copy": "" },
        h("span", { "data-bmr-s-label": "" }, label),
        description ? h("span", { "data-bmr-s-hint": "" }, description) : null
      ),
      control
    );
  }

  function ToggleRow({ label, description, checked, onChange }) {
    return h(Row, {
      label,
      description,
      control: h(ToggleControl, { checked, label, onChange }),
    });
  }

  function SubToggleRow({ label, description, checked, onChange }) {
    return h(
      "div",
      { "data-bmr-s-subrow": "" },
      h(
        "div",
        { "data-bmr-s-row-copy": "" },
        h("span", { "data-bmr-s-label": "" }, label),
        description ? h("span", { "data-bmr-s-hint": "" }, description) : null
      ),
      h(ToggleControl, { checked, label, onChange })
    );
  }

  function SegmentedControl({ options, value, ariaLabel, grid, compact, cols, onChange }) {
    return h(
      "div",
      {
        role: "group",
        "aria-label": ariaLabel,
        "data-bmr-s-seg": "",
        "data-grid": grid || undefined,
        "data-compact": compact ? "" : undefined,
        "data-cols": cols ? String(cols) : undefined,
      },
      options.map((opt) =>
        h(
          "button",
          {
            key: opt.value,
            type: "button",
            "data-bmr-s-seg-btn": "",
            "aria-pressed": String(opt.value === value),
            onClick: () => onChange(opt.value),
          },
          opt.swatch
            ? h("span", {
                "data-bmr-s-swatch": "",
                style: { backgroundColor: opt.swatch },
                "aria-hidden": true,
              })
            : null,
          opt.label
        )
      )
    );
  }

  function PillStepper({
    value,
    min,
    max,
    buttonStep = 5,
    unit = "",
    fillColor,
    ariaLabel,
    onChange,
  }) {
    const trackRef = React.useRef(null);
    const draggingRef = React.useRef(false);
    const [editing, setEditing] = React.useState(false);
    const [draft, setDraft] = React.useState(String(value));

    React.useEffect(() => {
      if (!editing) setDraft(String(value));
    }, [value, editing]);

    const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

    function valueFromClientX(clientX) {
      const el = trackRef.current;
      if (!el) return value;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return value;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      return clampInt(min + ratio * (max - min), min, max, value);
    }

    function step(dir, fine) {
      const delta = fine ? 1 : buttonStep;
      const next = clampInt(value + dir * delta, min, max, value);
      if (next !== value) onChange(next);
    }

    function commitDraft(raw) {
      const parsed = Number(String(raw).trim());
      if (Number.isFinite(parsed)) {
        const next = clampInt(parsed, min, max, value);
        onChange(next);
        setDraft(String(next));
      } else {
        setDraft(String(value));
      }
      setEditing(false);
    }

    return h(
      "div",
      { "data-bmr-s-pill": "" },
      h(
        "button",
        {
          type: "button",
          "data-bmr-s-step-btn": "",
          "aria-label": `Decrease ${ariaLabel}`,
          disabled: value <= min,
          onClick: (e) => step(-1, e.shiftKey),
        },
        h(MinusIcon)
      ),
      h(
        "div",
        {
          ref: trackRef,
          "data-bmr-s-track": "",
          "data-editing": editing ? "true" : "false",
          title: "Drag to adjust, scroll to nudge, or click to type",
          onPointerDown: (e) => {
            if (editing) return;
            if (e.target && e.target.tagName === "INPUT") return;
            draggingRef.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            onChange(valueFromClientX(e.clientX));
          },
          onPointerMove: (e) => {
            if (!draggingRef.current) return;
            onChange(valueFromClientX(e.clientX));
          },
          onPointerUp: (e) => {
            if (!draggingRef.current) return;
            draggingRef.current = false;
            e.currentTarget.releasePointerCapture?.(e.pointerId);
          },
          onPointerCancel: () => {
            draggingRef.current = false;
          },
          onWheel: (e) => {
            if (e.deltaY === 0) return;
            e.preventDefault();
            e.stopPropagation();
            const dir = e.deltaY < 0 ? 1 : -1;
            step(dir, !e.shiftKey);
          },
        },
        h("div", {
          "data-bmr-s-fill": "",
          style: {
            width: `${pct.toFixed(2)}%`,
            background: fillColor || "color-mix(in srgb, var(--primary, #f4f4f5) 16%, transparent)",
          },
        }),
        h("input", {
          type: "text",
          inputMode: "numeric",
          "data-bmr-s-num": "",
          "data-no-unit": unit ? undefined : "true",
          "aria-label": ariaLabel,
          value: editing ? draft : String(value),
          onFocus: (e) => {
            setEditing(true);
            setDraft(String(value));
            e.target.select();
          },
          onChange: (e) => {
            const val = e.target.value;
            setDraft(val);
            const num = Number(val);
            if (val.trim() !== "" && Number.isFinite(num) && num >= min && num <= max) {
              onChange(Math.round(num));
            }
          },
          onBlur: (e) => commitDraft(e.target.value),
          onKeyDown: (e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              setDraft(String(value));
              setEditing(false);
              e.currentTarget.blur();
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              step(1, !e.shiftKey);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              step(-1, !e.shiftKey);
            }
          },
        }),
        unit ? h("span", { "data-bmr-s-unit": "" }, unit) : null
      ),
      h(
        "button",
        {
          type: "button",
          "data-bmr-s-step-btn": "",
          "aria-label": `Increase ${ariaLabel}`,
          disabled: value >= max,
          onClick: (e) => step(1, e.shiftKey),
        },
        h(PlusIcon)
      )
    );
  }

  function SliderBlock({ label, hint, value, defaultValue, min, max, buttonStep, unit, ariaLabel, onChange }) {
    return h(
      "div",
      { "data-bmr-s-slider-block": "" },
      h(
        "div",
        { "data-bmr-s-slider-head": "" },
        h(
          "div",
          { "data-bmr-s-slider-meta": "" },
          h("span", { "data-bmr-s-label": "" }, label),
          hint ? h("span", { "data-bmr-s-hint": "" }, hint) : null
        ),
        h(
          "button",
          {
            type: "button",
            "data-bmr-s-reset-btn": "",
            disabled: value === defaultValue,
            onClick: () => onChange(defaultValue),
          },
          "Reset"
        )
      ),
      h(PillStepper, { value, min, max, buttonStep, unit, ariaLabel, onChange })
    );
  }

  function TapZonePreview({ mode, smaller, invert }) {
    const [previewRtl, setPreviewRtl] = React.useState(false);
    const boxes = getZoneBoxes(mode, smaller, invert, previewRtl);

    return h(
      "div",
      { "data-bmr-s-zones-preview-wrap": "" },
      h(
        "div",
        { "data-bmr-s-zones-preview-head": "" },
        h("span", { "data-bmr-s-hint": "" }, "Layout preview"),
        h(SegmentedControl, {
          ariaLabel: "Preview reading direction",
          compact: true,
          value: previewRtl ? "rtl" : "ltr",
          options: [
            { value: "ltr", label: "LTR" },
            { value: "rtl", label: "RTL" },
          ],
          onChange: (val) => setPreviewRtl(val === "rtl"),
        })
      ),
      h(
        "div",
        { "data-bmr-s-zones-frame": "", role: "img", "aria-label": `Tap zone preview for ${mode}` },
        boxes.map((b, i) => {
          const isNarrowVertical = b.width < 18 && b.height >= 40;
          const label = b.action.charAt(0).toUpperCase() + b.action.slice(1);
          return h(
            "div",
            {
              key: i,
              "data-bmr-s-zone-box": b.action,
              "data-narrow": isNarrowVertical ? "vertical" : undefined,
              title: `${label} (${Math.round(b.width)}% × ${Math.round(b.height)}%)`,
              style: {
                left: `${b.left}%`,
                top: `${b.top}%`,
                width: `${b.width}%`,
                height: `${b.height}%`,
              },
            },
            h("span", null, b.action)
          );
        })
      )
    );
  }

  function ConfirmActionButton({ label, confirmLabel, disabled, onConfirm }) {
    const [armed, setArmed] = React.useState(false);
    const timerRef = React.useRef(0);

    React.useEffect(() => {
      return () => {
        if (timerRef.current) window.clearTimeout(timerRef.current);
      };
    }, []);

    React.useEffect(() => {
      if (disabled && armed) setArmed(false);
    }, [disabled, armed]);

    return h(
      "button",
      {
        type: "button",
        "data-bmr-s-action-btn": "",
        "data-danger": armed ? "true" : undefined,
        disabled,
        onClick: () => {
          if (!armed) {
            setArmed(true);
            if (timerRef.current) window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(() => setArmed(false), 3800);
            return;
          }
          if (timerRef.current) window.clearTimeout(timerRef.current);
          setArmed(false);
          onConfirm();
        },
      },
      armed ? confirmLabel : label
    );
  }

  return function DefaultsSettingsPage() {
    const [settings, setSettings] = React.useState(() => ({ ...DEFAULT_READER_SETTINGS }));
    const settingsRef = React.useRef(settings);
    settingsRef.current = settings;
    const [chaptersSort, setChaptersSort] = React.useState("desc");
    const [profiles, setProfiles] = React.useState([]);
    const [saveFormOpen, setSaveFormOpen] = React.useState(false);
    const [saveName, setSaveName] = React.useState("");
    const [editingId, setEditingId] = React.useState(null);
    const [editName, setEditName] = React.useState("");
    const [profileError, setProfileError] = React.useState("");
    const [pendingDeleteId, setPendingDeleteId] = React.useState(null);
    const [savedTitles, setSavedTitles] = React.useState(0);
    const [status, setStatus] = React.useState("");
    const statusTimerRef = React.useRef(0);
    const deleteTimerRef = React.useRef(0);

    // Hydrate strictly from account-scoped bridge.storage (IndexedDB).
    React.useEffect(() => {
      let alive = true;
      (async () => {
        const storage = bridge?.storage;
        if (!storage) return;
        try {
          const [rawDefaults, rawSort, rawProfiles, keys] = await Promise.all([
            typeof storage.get === "function" ? storage.get(BRIDGE_DEFAULTS_KEY).catch(() => null) : null,
            typeof storage.get === "function" ? storage.get(BRIDGE_SORT_KEY).catch(() => null) : null,
            typeof storage.get === "function" ? storage.get(BRIDGE_PROFILES_KEY).catch(() => null) : null,
            typeof storage.keys === "function" ? storage.keys().catch(() => null) : null,
          ]);
          if (!alive) return;
          const parsed = readCayeValue(rawDefaults);
          const nextSettings = parsed ? sanitizeDefaults(parsed) : { ...DEFAULT_READER_SETTINGS };
          settingsRef.current = nextSettings;
          setSettings(nextSettings);
          setChaptersSort(rawSort && rawSort.kind === "text" && rawSort.text === "asc" ? "asc" : "desc");
          if (rawProfiles && rawProfiles.kind === "text" && typeof rawProfiles.text === "string" && rawProfiles.text.trim()) {
            try {
              setProfiles(sanitizeColorProfilesList(JSON.parse(rawProfiles.text)));
            } catch {
              setProfiles([]);
            }
          }
          if (Array.isArray(keys)) {
            setSavedTitles(keys.filter((k) => typeof k === "string" && k.startsWith("title:")).length);
          }
        } catch {
          // Non-fatal.
        }
      })();
      const onProfilesChanged = (event) => {
        if (Array.isArray(event?.detail)) {
          setProfiles(sanitizeColorProfilesList(event.detail));
        }
      };
      const onSortChanged = (event) => {
        setChaptersSort(event?.detail === "asc" ? "asc" : "desc");
      };
      window.addEventListener(COLOR_PROFILES_EVENT, onProfilesChanged);
      window.addEventListener(CHAPTERS_SORT_EVENT, onSortChanged);
      return () => {
        alive = false;
        window.removeEventListener(COLOR_PROFILES_EVENT, onProfilesChanged);
        window.removeEventListener(CHAPTERS_SORT_EVENT, onSortChanged);
        if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
        if (deleteTimerRef.current) window.clearTimeout(deleteTimerRef.current);
      };
    }, [bridge?.storage]);

    function flashStatus(msg) {
      setStatus(msg);
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => setStatus(""), 2800);
    }

    function persistDefaults(next, msg) {
      window.dispatchEvent(new CustomEvent(DEFAULTS_EVENT, { detail: { defaults: next } }));
      if (bridge?.storage?.set) {
        Promise.resolve(bridge.storage.set(BRIDGE_DEFAULTS_KEY, toCayeObjectValue(next))).catch(() => {});
      }
      flashStatus(msg);
    }

    function update(patch) {
      const next = sanitizeDefaults({ ...settingsRef.current, ...patch });
      settingsRef.current = next;
      setSettings(next);
      persistDefaults(next, "Saved");
    }

    function updateChaptersSort(order) {
      const safe = order === "asc" ? "asc" : "desc";
      setChaptersSort(safe);
      if (bridge?.storage?.set) {
        Promise.resolve(bridge.storage.set(BRIDGE_SORT_KEY, { kind: "text", text: safe })).catch(() => {});
      }
      window.dispatchEvent(new CustomEvent(CHAPTERS_SORT_EVENT, { detail: safe }));
      flashStatus("Saved");
    }

    function persistProfiles(nextList, msg) {
      setProfiles(nextList);
      window.dispatchEvent(new CustomEvent(COLOR_PROFILES_EVENT, { detail: nextList }));
      if (bridge?.storage?.set) {
        Promise.resolve(
          bridge.storage.set(BRIDGE_PROFILES_KEY, { kind: "text", text: JSON.stringify(nextList) })
        ).catch(() => {});
      }
      if (msg) flashStatus(msg);
    }

    function nextDefaultProfileName(list) {
      const used = new Set(list.map((p) => normalizeProfileNameKey(p.name)));
      let n = 1;
      while (used.has(`profile ${n}`)) n += 1;
      return `Profile ${n}`;
    }

    function currentFilterValues(s) {
      return {
        r: s.colorFilterR,
        g: s.colorFilterG,
        b: s.colorFilterB,
        a: s.colorFilterA,
        blend: s.colorFilterBlend,
      };
    }

    function openSaveProfile() {
      setEditingId(null);
      setPendingDeleteId(null);
      setProfileError("");
      setSaveName(nextDefaultProfileName(profiles));
      setSaveFormOpen(true);
    }

    function saveCurrentProfile() {
      const vals = currentFilterValues(settingsRef.current);
      const valKey = colorProfileValueKey(vals);
      const valConflict = profiles.find((p) => colorProfileValueKey(p) === valKey);
      if (valConflict) {
        setProfileError(`These exact values are already saved as "${valConflict.name}".`);
        return;
      }
      const trimmed = saveName.trim().slice(0, 64);
      if (!trimmed) {
        setProfileError("Enter a profile name.");
        return;
      }
      const nameKey = normalizeProfileNameKey(trimmed);
      const nameConflict = profiles.find((p) => normalizeProfileNameKey(p.name) === nameKey);
      if (nameConflict) {
        setProfileError(`A profile named "${nameConflict.name}" already exists.`);
        return;
      }
      const entry = sanitizeColorProfile(
        {
          id: `cp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          name: trimmed,
          ...vals,
        },
        profiles.length
      );
      if (!entry) return;
      persistProfiles([...profiles, entry], "Profile saved");
      setSaveFormOpen(false);
      setSaveName("");
      setProfileError("");
    }

    function commitProfileRename(id) {
      const trimmed = editName.trim().slice(0, 64);
      if (!trimmed) {
        setEditingId(null);
        setProfileError("");
        return;
      }
      const nameKey = normalizeProfileNameKey(trimmed);
      const conflict = profiles.find((p) => p.id !== id && normalizeProfileNameKey(p.name) === nameKey);
      if (conflict) {
        setProfileError(`A profile named "${conflict.name}" already exists.`);
        return;
      }
      const next = profiles.map((p) => (p.id === id ? { ...p, name: trimmed } : p));
      persistProfiles(next, "Profile renamed");
      setEditingId(null);
      setProfileError("");
    }

    function moveProfile(id, delta) {
      const idx = profiles.findIndex((p) => p.id === id);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= profiles.length) return;
      const next = [...profiles];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      persistProfiles(next, "Saved");
    }

    function resetDefaults() {
      const next = { ...DEFAULT_READER_SETTINGS };
      settingsRef.current = next;
      setSettings(next);
      persistDefaults(next, "Defaults restored");
    }

    async function clearAllTitleOverrides() {
      const storage = bridge?.storage;
      if (storage?.keys && storage?.delete) {
        try {
          const keys = await storage.keys();
          if (Array.isArray(keys)) {
            await Promise.all(
              keys
                .filter((key) => typeof key === "string" && key.startsWith("title:"))
                .map((key) => Promise.resolve(storage.delete(key)).catch(() => {}))
            );
          }
        } catch {
          // Non-fatal.
        }
      }
      setSavedTitles(0);
      window.dispatchEvent(
        new CustomEvent(DEFAULTS_EVENT, { detail: { defaults: settings, clearedTitles: true } })
      );
      flashStatus("Cleared all title overrides");
    }

    const rgbaStr = `rgba(${settings.colorFilterR}, ${settings.colorFilterG}, ${settings.colorFilterB}, ${(settings.colorFilterA / 100).toFixed(2)})`;
    const hexStr = rgbToHex(settings.colorFilterR, settings.colorFilterG, settings.colorFilterB);
    const colorChanged =
      settings.colorFilterR !== DEFAULT_READER_SETTINGS.colorFilterR ||
      settings.colorFilterG !== DEFAULT_READER_SETTINGS.colorFilterG ||
      settings.colorFilterB !== DEFAULT_READER_SETTINGS.colorFilterB ||
      settings.colorFilterA !== DEFAULT_READER_SETTINGS.colorFilterA ||
      settings.colorFilterBlend !== DEFAULT_READER_SETTINGS.colorFilterBlend;

    return h(
      "div",
      { "data-bmr-s-page": "" },

      // Page header
      h(
        "div",
        { "data-bmr-s-header": "" },
        h(
          "div",
          { "data-bmr-s-header-copy": "" },
          h("h2", { "data-bmr-s-title": "" }, "Default Reader Settings"),
          h(
            "p",
            { "data-bmr-s-subtitle": "" },
            "Default values for Better Manga Reader controls only. Built-in app settings (layout, direction, fit, rotation, zoom, and page shadow) stay controlled by Caye."
          )
        ),
        h(
          "span",
          { "data-bmr-s-badge": "", "data-active": savedTitles > 0 ? "true" : "false" },
          savedTitles === 0
            ? "All titles use defaults"
            : `${savedTitles} custom ${savedTitles === 1 ? "title" : "titles"}`
        )
      ),

      // 1. Display & Transitions
      h(
        Card,
        {
          title: "Display & Transitions",
          description: "Menu tab, background tone, page turn animations, HUD visibility, and auto-scroll defaults.",
          iconPaths: [
            { tag: "rect", x: 2, y: 3, width: 20, height: 14, rx: 2 },
            { d: "M8 21h8" },
            { d: "M12 17v4" },
          ],
        },
        h(Row, {
          label: "Default reader menu tab",
          description: "Which tab opens first in the reader settings popover",
          control: h(SegmentedControl, {
            ariaLabel: "Default reader menu tab",
            value: settings.defaultTab,
            options: [
              { value: "last", label: "Last" },
              { value: "reading", label: "Reading" },
              { value: "general", label: "General" },
              { value: "filters", label: "Filters" },
            ],
            onChange: (value) => update({ defaultTab: value }),
          }),
        }),
        h(Row, {
          label: "Background color",
          description: "Floating bars stay dark over the White background",
          control: h(SegmentedControl, {
            ariaLabel: "Default background color",
            value: settings.background,
            options: [
              { value: "auto", label: "Auto" },
              { value: "black", label: "Black", swatch: "#000000" },
              { value: "gray", label: "Gray", swatch: "#27272c" },
              { value: "white", label: "White", swatch: "#f4f4f1" },
            ],
            onChange: (value) => update({ background: value }),
          }),
        }),
        h(ToggleRow, {
          label: "Animate page transitions",
          description: "Smooth outgoing and incoming animations in paged and spread modes",
          checked: settings.animateTransitions,
          onChange: (checked) => update({ animateTransitions: checked }),
        }),
        h(
          "div",
          { "data-bmr-s-subpanel": "", "data-dimmed": settings.animateTransitions ? "false" : "true" },
          h(
            "div",
            { "data-bmr-s-subrow": "" },
            h(
              "div",
              { "data-bmr-s-row-copy": "" },
              h("span", { "data-bmr-s-label": "" }, "Transition style"),
              !settings.animateTransitions
                ? h("span", { "data-bmr-s-hint": "" }, "Used when page transitions are enabled")
                : null
            ),
            h(SegmentedControl, {
              ariaLabel: "Default page transition style",
              value: settings.transitionStyle,
              options: [
                { value: "slide", label: "Slide" },
                { value: "stack", label: "Stack" },
                { value: "crossfade", label: "Fade" },
                { value: "zoom", label: "Zoom" },
              ],
              onChange: (value) => update({ transitionStyle: value }),
            })
          )
        ),
        h(ToggleRow, {
          label: "Show page number",
          description: "Displays the bottom Page X of Y indicator while reading",
          checked: settings.showPageNumber,
          onChange: (checked) => update({ showPageNumber: checked }),
        }),
        h(ToggleRow, {
          label: "Keep screen on",
          description: "Uses the Screen Wake Lock API while the reader is open",
          checked: settings.keepScreenOn,
          onChange: (checked) => update({ keepScreenOn: checked }),
        }),
        h(ToggleRow, {
          label: "Auto-scroll",
          description: "Smooth vertical scroll in continuous mode or auto-advance in paged/spread modes",
          checked: settings.autoScrollEnabled,
          onChange: (checked) => update({ autoScrollEnabled: checked }),
        }),
        h(
          "div",
          { "data-bmr-s-subpanel": "", "data-dimmed": settings.autoScrollEnabled ? "false" : "true" },
          h(
            "div",
            { "data-bmr-s-dual-grid": "" },
            h(SliderBlock, {
              label: "Scroll speed",
              hint: "Continuous",
              value: settings.autoScrollSpeed,
              defaultValue: DEFAULT_READER_SETTINGS.autoScrollSpeed,
              min: 10,
              max: 400,
              buttonStep: 10,
              unit: "px/s",
              ariaLabel: "auto-scroll speed",
              onChange: (val) => update({ autoScrollSpeed: val }),
            }),
            h(SliderBlock, {
              label: "Page delay",
              hint: "Paged & spread",
              value: settings.autoScrollPageDelay,
              defaultValue: DEFAULT_READER_SETTINGS.autoScrollPageDelay,
              min: 1,
              max: 60,
              buttonStep: 5,
              unit: "s",
              ariaLabel: "auto-scroll page delay",
              onChange: (val) => update({ autoScrollPageDelay: val }),
            })
          )
        )
      ),

      // 2. Click / Tap Zones
      h(
        Card,
        {
          title: "Click / Tap Zones",
          description: "Navigation hit areas for paged reading. Automatically mirrors in RTL mode.",
          iconPaths: [
            { tag: "rect", x: 3, y: 3, width: 18, height: 18, rx: 3 },
            { d: "M9 3v18" },
            { d: "M15 3v18" },
          ],
        },
        h(
          "div",
          { "data-bmr-s-zones-layout": "" },
          h(
            "div",
            { "data-bmr-s-zones-controls": "" },
            h(SegmentedControl, {
              ariaLabel: "Default click and tap zones",
              value: settings.tapZoneMode,
              options: [
                { value: "default", label: "Default" },
                { value: "left-right", label: "L / R" },
                { value: "l-shaped", label: "L-shape" },
                { value: "kindle-ish", label: "Kindle" },
              ],
              onChange: (value) => update({ tapZoneMode: value }),
            }),
            h(SubToggleRow, {
              label: "Invert zones",
              description: "Swaps previous and next tap regions",
              checked: settings.tapZoneInvert,
              onChange: (checked) => update({ tapZoneInvert: checked }),
            }),
            h(SubToggleRow, {
              label: "Smaller edge zones",
              description: "Widens the center menu tap region",
              checked: settings.tapZoneSmaller,
              onChange: (checked) => update({ tapZoneSmaller: checked }),
            })
          ),
          h(TapZonePreview, {
            mode: settings.tapZoneMode,
            smaller: settings.tapZoneSmaller,
            invert: settings.tapZoneInvert,
          })
        )
      ),

      // 3. Pages & Chapters
      h(
        Card,
        {
          title: "Pages & Chapters",
          description: "Plugin-added page controls and chapter list defaults.",
          iconPaths: [
            { d: "M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" },
            { d: "M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" },
          ],
        },
        h(Row, {
          label: "Chapter list sort order",
          description: "Default order used in the reader Chapters picker",
          control: h(SegmentedControl, {
            ariaLabel: "Default chapter list sort order",
            cols: 2,
            value: chaptersSort,
            options: [
              { value: "desc", label: "Newest first" },
              { value: "asc", label: "Oldest first" },
            ],
            onChange: updateChaptersSort,
          }),
        }),
        h(ToggleRow, {
          label: "Split wide pages",
          description: "Splits landscape double-page scans into two halves in reading order (single-page mode)",
          checked: settings.dualPageSplit,
          onChange: (checked) => update({ dualPageSplit: checked }),
        }),
        h(ToggleRow, {
          label: "Invert double pages",
          description: "Swaps left and right page order in spread mode and split wide pages",
          checked: settings.invertDoublePages,
          onChange: (checked) => update({ invertDoublePages: checked }),
        }),
        h(ToggleRow, {
          label: "Pan before turning page",
          description: "Steps vertically down each column before moving to the next column and turning the page",
          checked: settings.navigateToPan,
          onChange: (checked) => update({ navigateToPan: checked }),
        }),
        settings.navigateToPan
          ? h(
              "div",
              { "data-bmr-s-subpanel": "" },
              h(SubToggleRow, {
                label: "Invert pan direction",
                description: "Starts on the opposite horizontal side of the page",
                checked: settings.navigatePanInvert,
                onChange: (checked) => update({ navigatePanInvert: checked }),
              })
            )
          : null,
        h(Row, {
          label: "Zoom start position",
          description: "Initial horizontal position when opening an overflowing page",
          control: h(SegmentedControl, {
            ariaLabel: "Default zoom start position",
            cols: 4,
            value: settings.zoomStart,
            options: [
              { value: "auto", label: "Auto" },
              { value: "left", label: "Left" },
              { value: "right", label: "Right" },
              { value: "center", label: "Center" },
            ],
            onChange: (value) => update({ zoomStart: value }),
          }),
        }),
        h(ToggleRow, {
          label: "Crop borders",
          description: "Automatically trims white or black page margins (disabled in Continuous / Webtoon mode)",
          checked: settings.cropBorders,
          onChange: (checked) => update({ cropBorders: checked }),
        })
      ),

      // 4. Filters
      h(
        Card,
        {
          title: "Filters",
          description: "Default brightness, RGBA color tint, grayscale, invert, and saved color filter profiles.",
          iconPaths: [
            { tag: "circle", cx: 12, cy: 12, r: 9 },
            { d: "M12 3a9 9 0 0 0 0 18z", fill: "currentColor", opacity: 0.25 },
            { d: "M12 3v18" },
          ],
        },
        h(ToggleRow, {
          label: "Custom brightness",
          description: settings.customBrightnessEnabled
            ? `Active at ${settings.customBrightness}%`
            : "Adjust page brightness from 10% to 200%",
          checked: settings.customBrightnessEnabled,
          onChange: (checked) => update({ customBrightnessEnabled: checked }),
        }),
        h(
          "div",
          { "data-bmr-s-subpanel": "", "data-dimmed": settings.customBrightnessEnabled ? "false" : "true" },
          h(SliderBlock, {
            label: "Brightness",
            hint: settings.customBrightnessEnabled ? undefined : "Used when enabled",
            value: settings.customBrightness,
            defaultValue: DEFAULT_READER_SETTINGS.customBrightness,
            min: 10,
            max: 200,
            buttonStep: 5,
            unit: "%",
            ariaLabel: "brightness",
            onChange: (val) => update({ customBrightness: val }),
          })
        ),
        h(ToggleRow, {
          label: "Custom color filter",
          description: settings.colorFilterEnabled
            ? `${rgbaStr} · ${(BLEND_MODE_OPTIONS.find((m) => m.value === settings.colorFilterBlend) || {}).label || "Multiply"}`
            : "Apply a tinted overlay with custom blend mode",
          checked: settings.colorFilterEnabled,
          onChange: (checked) => update({ colorFilterEnabled: checked }),
        }),
        h(
          "div",
          { "data-bmr-s-subpanel": "", "data-dimmed": settings.colorFilterEnabled ? "false" : "true" },
          h(
            "div",
            { "data-bmr-s-color-preview": "" },
            h(
              "div",
              { "data-bmr-s-color-swatch": "", title: "Pick color" },
              h("span", {
                "data-bmr-s-color-swatch-fill": "",
                style: { backgroundColor: rgbaStr },
              }),
              h("input", {
                type: "color",
                "data-bmr-s-color-input": "",
                value: hexStr,
                "aria-label": "Pick default color filter color",
                onChange: (e) => {
                  const rgb = hexToRgb(e.target.value);
                  if (rgb) update({ colorFilterR: rgb.r, colorFilterG: rgb.g, colorFilterB: rgb.b });
                },
              })
            ),
            h(
              "div",
              { "data-bmr-s-color-readout": "" },
              h("span", null, rgbaStr),
              h("span", { "data-bmr-s-color-hex": "" }, hexStr)
            ),
            h(
              "button",
              {
                type: "button",
                "data-bmr-s-reset-btn": "",
                disabled: !colorChanged,
                onClick: () =>
                  update({
                    colorFilterR: DEFAULT_READER_SETTINGS.colorFilterR,
                    colorFilterG: DEFAULT_READER_SETTINGS.colorFilterG,
                    colorFilterB: DEFAULT_READER_SETTINGS.colorFilterB,
                    colorFilterA: DEFAULT_READER_SETTINGS.colorFilterA,
                    colorFilterBlend: DEFAULT_READER_SETTINGS.colorFilterBlend,
                  }),
              },
              "Reset"
            )
          ),
          h(
            "div",
            { "data-bmr-s-rgba-grid": "" },
            RGBA_CHANNELS.map((ch) =>
              h(
                "div",
                { key: ch.key, "data-bmr-s-rgba-row": "" },
                h("span", { "data-bmr-s-ch-badge": "", style: { color: ch.color } }, ch.badge),
                h(PillStepper, {
                  value: settings[ch.key],
                  min: ch.min,
                  max: ch.max,
                  buttonStep: ch.buttonStep,
                  unit: ch.unit,
                  fillColor: ch.fill,
                  ariaLabel: ch.label,
                  onChange: (val) => update({ [ch.key]: val }),
                })
              )
            )
          ),
          h(
            "div",
            { "data-bmr-s-slider-block": "" },
            h("span", { "data-bmr-s-label": "" }, "Blend mode"),
            h(SegmentedControl, {
              ariaLabel: "Default color filter blend mode",
              grid: "4x2",
              value: settings.colorFilterBlend,
              options: BLEND_MODE_OPTIONS,
              onChange: (value) => update({ colorFilterBlend: value }),
            })
          )
        ),
        h(ToggleRow, {
          label: "Grayscale",
          description: "Converts reader pages to monochrome",
          checked: settings.grayscale,
          onChange: (checked) => update({ grayscale: checked }),
        }),
        h(ToggleRow, {
          label: "Invert colors",
          description: "Useful for light-background pages at night",
          checked: settings.invert,
          onChange: (checked) => update({ invert: checked }),
        }),
        h(
          "div",
          { "data-bmr-s-stack": "" },
          h(
            "div",
            { "data-bmr-s-profiles-head": "" },
            h(
              "div",
              { "data-bmr-s-profiles-title-wrap": "" },
              h("span", { "data-bmr-s-label": "" }, "Saved profiles"),
              profiles.length > 0
                ? h("span", { "data-bmr-s-profiles-count": "" }, `(${profiles.length})`)
                : null
            ),
            h(
              "button",
              {
                type: "button",
                "data-bmr-s-action-btn": "",
                style: { height: "28px", padding: "0 12px", fontSize: "11.5px" },
                onClick: () => {
                  if (saveFormOpen) {
                    setSaveFormOpen(false);
                    setProfileError("");
                  } else {
                    openSaveProfile();
                  }
                },
              },
              saveFormOpen ? "Cancel" : "+ Save current"
            )
          ),
          saveFormOpen
            ? h(
                "div",
                {
                  "data-bmr-s-profiles-form": "",
                  "data-invalid": profileError ? "true" : undefined,
                },
                h(
                  "span",
                  { "data-bmr-s-profile-swatch": "" },
                  h("span", { style: { backgroundColor: rgbaStr } })
                ),
                h("input", {
                  type: "text",
                  maxLength: 64,
                  placeholder: "Profile name...",
                  value: saveName,
                  "data-bmr-s-text-input": "",
                  "aria-label": "New color filter profile name",
                  onChange: (e) => {
                    setSaveName(e.target.value);
                    setProfileError("");
                  },
                  onKeyDown: (e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      saveCurrentProfile();
                    } else if (e.key === "Escape") {
                      setSaveFormOpen(false);
                      setProfileError("");
                    }
                  },
                }),
                h(
                  "button",
                  {
                    type: "button",
                    "data-bmr-s-action-btn": "",
                    style: { height: "30px", padding: "0 12px" },
                    onClick: saveCurrentProfile,
                  },
                  "Save"
                )
              )
            : null,
          profileError
            ? h("div", { "data-bmr-s-profiles-error": "", role: "alert" }, profileError)
            : null,
          h(
            "div",
            { "data-bmr-s-profiles-box": "", role: "list", "aria-label": "Saved color filter profiles" },
            profiles.length === 0
              ? h("div", { "data-bmr-s-profiles-empty": "" }, "No saved profiles yet")
              : profiles.map((p, i) => {
                  const isActive =
                    settings.colorFilterEnabled &&
                    p.r === settings.colorFilterR &&
                    p.g === settings.colorFilterG &&
                    p.b === settings.colorFilterB &&
                    p.a === settings.colorFilterA &&
                    p.blend === settings.colorFilterBlend;
                  const pRgba = `rgba(${p.r}, ${p.g}, ${p.b}, ${(p.a / 100).toFixed(2)})`;
                  const blendLabel =
                    (BLEND_MODE_OPTIONS.find((m) => m.value === p.blend) || {}).label || "Default";
                  if (editingId === p.id) {
                    return h(
                      "div",
                      { key: p.id, "data-bmr-s-profile-row": "", role: "listitem" },
                      h("input", {
                        type: "text",
                        maxLength: 64,
                        value: editName,
                        "data-bmr-s-text-input": "",
                        "aria-label": `Rename ${p.name}`,
                        onChange: (e) => {
                          setEditName(e.target.value);
                          setProfileError("");
                        },
                        onKeyDown: (e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            commitProfileRename(p.id);
                          } else if (e.key === "Escape") {
                            setEditingId(null);
                            setProfileError("");
                          }
                        },
                      }),
                      h(
                        "button",
                        {
                          type: "button",
                          "data-bmr-s-icon-btn": "",
                          "data-confirm": "true",
                          "aria-label": "Save name",
                          onClick: () => commitProfileRename(p.id),
                        },
                        h(Icon, { paths: [{ d: "M4 12.5l5 5L20 6.5" }] })
                      ),
                      h(
                        "button",
                        {
                          type: "button",
                          "data-bmr-s-icon-btn": "",
                          "aria-label": "Cancel rename",
                          onClick: () => {
                            setEditingId(null);
                            setProfileError("");
                          },
                        },
                        h(Icon, { paths: [{ d: "M6 6l12 12" }, { d: "M18 6L6 18" }] })
                      )
                    );
                  }
                  const confirmingDelete = pendingDeleteId === p.id;
                  return h(
                    "div",
                    {
                      key: p.id,
                      "data-bmr-s-profile-row": "",
                      "data-active": isActive ? "true" : undefined,
                      role: "listitem",
                    },
                    h(
                      "button",
                      {
                        type: "button",
                        "data-bmr-s-profile-apply": "",
                        title: `Apply ${p.name} as default`,
                        onClick: () => {
                          setPendingDeleteId(null);
                          update({
                            colorFilterEnabled: true,
                            colorFilterR: p.r,
                            colorFilterG: p.g,
                            colorFilterB: p.b,
                            colorFilterA: p.a,
                            colorFilterBlend: p.blend,
                          });
                        },
                      },
                      h(
                        "span",
                        { "data-bmr-s-profile-swatch": "" },
                        h("span", { style: { backgroundColor: pRgba } })
                      ),
                      h(
                        "span",
                        { "data-bmr-s-profile-copy": "" },
                        h("span", { "data-bmr-s-profile-name": "" }, p.name),
                        h("span", { "data-bmr-s-profile-meta": "" }, `${blendLabel} · ${p.a}%`)
                      )
                    ),
                    h(
                      "div",
                      { "data-bmr-s-profile-actions": "" },
                      h(
                        "button",
                        {
                          type: "button",
                          "data-bmr-s-icon-btn": "",
                          disabled: i === 0,
                          "aria-label": `Move ${p.name} up`,
                          onClick: () => moveProfile(p.id, -1),
                        },
                        h(Icon, { paths: [{ d: "M6 15l6-6 6 6" }] })
                      ),
                      h(
                        "button",
                        {
                          type: "button",
                          "data-bmr-s-icon-btn": "",
                          disabled: i === profiles.length - 1,
                          "aria-label": `Move ${p.name} down`,
                          onClick: () => moveProfile(p.id, 1),
                        },
                        h(Icon, { paths: [{ d: "M6 9l6 6 6-6" }] })
                      ),
                      h(
                        "button",
                        {
                          type: "button",
                          "data-bmr-s-icon-btn": "",
                          "aria-label": `Rename ${p.name}`,
                          onClick: () => {
                            setSaveFormOpen(false);
                            setPendingDeleteId(null);
                            setProfileError("");
                            setEditingId(p.id);
                            setEditName(p.name);
                          },
                        },
                        h(Icon, { paths: [{ d: "M16 4l4 4L8 20l-4 1 1-4L16 4z" }] })
                      ),
                      h(
                        "button",
                        {
                          type: "button",
                          "data-bmr-s-icon-btn": "",
                          "data-danger": confirmingDelete ? "true" : undefined,
                          "aria-label": confirmingDelete ? `Confirm delete ${p.name}` : `Delete ${p.name}`,
                          title: confirmingDelete ? "Click again to delete" : "Delete",
                          onClick: () => {
                            if (confirmingDelete) {
                              if (deleteTimerRef.current) window.clearTimeout(deleteTimerRef.current);
                              setPendingDeleteId(null);
                              persistProfiles(
                                profiles.filter((item) => item.id !== p.id),
                                "Profile deleted"
                              );
                            } else {
                              setPendingDeleteId(p.id);
                              if (deleteTimerRef.current) window.clearTimeout(deleteTimerRef.current);
                              deleteTimerRef.current = window.setTimeout(() => setPendingDeleteId(null), 3000);
                            }
                          },
                        },
                        h(Icon, {
                          paths: confirmingDelete
                            ? [{ d: "M4 12.5l5 5L20 6.5" }]
                            : [
                                { d: "M4 7h16" },
                                { d: "M9 7V4h6v3" },
                                { d: "M6 7l1 13h10l1-13" },
                              ],
                        })
                      )
                    )
                  );
                })
          )
        )
      ),

      // Footer
      h(
        "div",
        { "data-bmr-s-footer": "" },
        h(
          "span",
          { "data-bmr-s-status": "" },
          status
            ? h(React.Fragment, null, h("span", { "data-bmr-s-status-dot": "" }), status)
            : savedTitles > 0
              ? `${savedTitles} title${savedTitles === 1 ? "" : "s"} currently override defaults`
              : "Saved separately per account on this browser"
        ),
        h(
          "div",
          { "data-bmr-s-footer-actions": "" },
          h(ConfirmActionButton, {
            label: "Clear title overrides",
            confirmLabel: "Confirm clear?",
            disabled: savedTitles === 0,
            onConfirm: clearAllTitleOverrides,
          }),
          h(ConfirmActionButton, {
            label: "Reset defaults",
            confirmLabel: "Confirm reset?",
            disabled: false,
            onConfirm: resetDefaults,
          })
        )
      )
    );
  };
}
