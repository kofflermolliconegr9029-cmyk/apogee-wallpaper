/* APOGEE · V3 — dual theme (graphite default, ceramic switchable).
 * Runs synchronously in <head> so the first paint already uses the chosen theme.
 * Order of precedence: Wallpaper Engine properties > ?theme= / ?dock= URL parameters > config.js.
 * The ribbons read CSS variables; the globe updates its palette on the `apogee:theme` event. */
(() => {
  "use strict";
  const root = window.WALLPAPER_CONFIG || {};
  const clamp = (v, a, b, f) => Number.isFinite(Number(v)) ? Math.max(a, Math.min(b, Number(v))) : f;
  const PALETTES = {
    graphite: {
      bgLight: "#212529", bgDeep: "#1B1F23", background: "#1E2226",
      dock: "#181B1F", dockSeam: "rgba(180, 190, 200, 0.12)", dockShadow: "rgba(0, 0, 0, 0.42)",
      gridRgb: "150, 160, 172", gridMajorAlpha: 0.05, gridMinorAlpha: 0.028,
      ink: "#EAE6DE", quietInk: "#9C978E", mark: "#EAE6DE", markO: "#C8744B", markSheen: "#F3DFC4",
      rule: "rgba(234, 230, 222, 0.18)", ruleAccent: "#C8744B",
      meter: "#CFC9BE", meterTrack: "rgba(234, 230, 222, 0.12)", meterHigh: "#D0784C", divider: "rgba(234, 230, 222, 0.2)",
      rail1: "#4A6680", rail2: "#64806D", rail3: "#D9C7A6", rail4: "#C5954D",
      rail5: "#C5613A", railAmber: "#D99A58", flowColor: "#FFF4E2", flowAlpha: 0.16,
      globeShadow: "rgba(0, 0, 0, 0.5)",
      // Globe (sRGB hex); consumed by earth.js / earth-fallback.js
      ocean: "#2B4356", oceanDeep: "#13202B", land: "#DDD7CA", landShade: "#857E71",
      coast: "#0E1820", graticule: "#9FB2C2", graticuleAlpha: 0.05, rim: "#0B1218", ambient: 0.30
    },
    ceramic: {
      bgLight: "#F6F5F2", bgDeep: "#EFECE8", background: "#F3F1EE",
      dock: "#DCDCD9", dockSeam: "#C6C7C9", dockShadow: "rgba(40, 40, 42, 0.14)",
      gridRgb: "128, 127, 124", gridMajorAlpha: 0.10, gridMinorAlpha: 0.055,
      ink: "#22262A", quietInk: "#525860", mark: "#2A2E33", markO: "#B86942", markSheen: "#FFFFFF",
      rule: "rgba(42, 46, 51, 0.22)", ruleAccent: "#B86942",
      meter: "#2A2E33", meterTrack: "rgba(80, 80, 82, 0.18)", meterHigh: "#B86942", divider: "rgba(42, 46, 51, 0.24)",
      rail1: "#395570", rail2: "#4D6B57", rail3: "#3A3D42", rail4: "#B88236",
      rail5: "#C2542D", railAmber: "#C78143", flowColor: "#FFFFFF", flowAlpha: 0.2,
      globeShadow: "rgba(32, 33, 35, 0.30)",
      ocean: "#2F4F6B", oceanDeep: "#15283A", land: "#DDD9D0", landShade: "#868278",
      coast: "#13222F", graticule: "#C9D6E0", graticuleAlpha: 0.08, rim: "#101D29", ambient: 0.34
    }
  };
  const CSS = {
    bgLight: "--bg-light", bgDeep: "--bg-deep", background: "--background", dock: "--dock",
    dockSeam: "--dock-seam", dockShadow: "--dock-shadow", gridRgb: "--grid-rgb",
    gridMajorAlpha: "--grid-major-a", gridMinorAlpha: "--grid-minor-a", ink: "--ink", quietInk: "--quiet-ink",
    mark: "--mark", markO: "--mark-o", markSheen: "--mark-sheen", rule: "--rule", ruleAccent: "--rule-accent",
    meter: "--meter", meterTrack: "--meter-track", meterHigh: "--meter-high", divider: "--divider",
    rail1: "--rail1", rail2: "--rail2", rail3: "--rail3", rail4: "--rail4",
    rail5: "--rail5", railAmber: "--rail-amber", globeShadow: "--globe-shadow", flowColor: "--flow-color", flowAlpha: "--flow-a"
  };
  const overrides = root.palettes || {};
  // At the default dock (0.225) the globe sits 0.42 of the way across the remaining canvas
  // (historical V3 composition). As the dock shrinks, that fraction eases toward 0.5 so that
  // dock=0 places the globe on the true centre of the full canvas:
  //   remainCx(dock) = 0.5 + (centerX - 0.5) * (dock / 0.225)
  //   globeX         = dock + (1 - dock) * remainCx(dock)
  const DEFAULT_DOCK = 0.225;
  const defaultCx = clamp((root.globe || {}).centerX, 0.2, 0.8, 0.42);
  const state = {
    name: "graphite",
    dockWidth: clamp(root.dockWidth, 0, 0.35, 0.225),
    grain: clamp(root.grainOpacity, 0, 0.05, 0.014),
    markScale: clamp((root.wordmark || {}).scale, 0.6, 1.6, 1)
  };
  const valid = n => Object.prototype.hasOwnProperty.call(PALETTES, n);
  if (valid(root.theme)) state.name = root.theme;
  try {
    const q = new URLSearchParams(location.search);
    const qt = q.get("theme");
    if (qt && valid(qt.toLowerCase())) state.name = qt.toLowerCase();
    if (q.has("dock")) state.dockWidth = clamp(q.get("dock"), 0, 0.35, state.dockWidth);
  } catch (_) { /* file:// without search */ }

  function palette(name) { return Object.assign({}, PALETTES[name], overrides[name] || {}); }
  function apply() {
    const p = palette(state.name), el = document.documentElement, s = el.style;
    el.dataset.theme = state.name;
    for (const [key, prop] of Object.entries(CSS)) if (p[key] !== undefined) s.setProperty(prop, String(p[key]));
    const dockOn = state.dockWidth > 0;
    el.dataset.dock = dockOn ? "on" : "off";
    s.setProperty("--dock-width", dockOn ? `${(state.dockWidth * 100).toFixed(3)}vw` : "0px");
    s.setProperty("--seam", dockOn ? "1px" : "0px");
    // remainCx eases from 0.5 (dock=0, full-canvas centre) to config centerX at the default dock.
    const remainCx = 0.5 + (defaultCx - 0.5) * (state.dockWidth / DEFAULT_DOCK);
    s.setProperty("--dock-remain-cx", remainCx.toFixed(5));
    s.setProperty("--grain-opacity", String(state.grain));
    s.setProperty("--mark-scale", String(state.markScale));
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = state.name === "graphite" ? "dark" : "light";
    window.APOGEE_THEME = { name: state.name, palette: p, dockWidth: state.dockWidth };
    document.dispatchEvent(new CustomEvent("apogee:theme", { detail: window.APOGEE_THEME }));
  }
  window.APOGEE_SET_THEME = name => { if (valid(name)) { state.name = name; apply(); } };
  apply();

  // Register after the deferred scripts (script.js replaces the listener object), chaining the rest.
  function register() {
    const previous = window.wallpaperPropertyListener || {};
    window.wallpaperPropertyListener = Object.assign({}, previous, {
      applyUserProperties(p) {
        let changed = false;
        if (p.theme && valid(String(p.theme.value))) { state.name = String(p.theme.value); changed = true; }
        if (p.dockwidth) { state.dockWidth = clamp(p.dockwidth.value, 0, 0.35, state.dockWidth); changed = true; }
        if (p.grain) { state.grain = clamp(p.grain.value, 0, 0.05, state.grain); changed = true; }
        if (p.wordmarkscale) { state.markScale = clamp(p.wordmarkscale.value, 0.6, 1.6, state.markScale); changed = true; }
        if (changed) apply();
        if (previous.applyUserProperties) previous.applyUserProperties.call(previous, p);
      }
    });
  }
  document.addEventListener("DOMContentLoaded", register, { once: true });
})();
