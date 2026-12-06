/* APOGEE · V3 — edit this file, then reload. No fonts, frameworks, or images need a network.
 * Wallpaper Engine user properties (project.json) override the matching values below at runtime.
 * In a browser preview, ?theme=graphite|ceramic, ?dock=0|0.225|0.28 and ?flow=0|1 override those values. */
window.WALLPAPER_CONFIG = {
  position: "top-right",       // top-left | top-right | bottom-right
  showDate: true,
  showWeekday: true,
  showWeather: true,
  showSystem: true,
  railStartup: true,            // Reveal ribbons from below, then draw the clock rule

  /* ---- APOGEE V3 tuning block ------------------------------------------------------ */
  theme: "graphite",            // graphite (深石墨, default) | ceramic (暖陶瓷白)
  dockWidth: 0.225,             // Left icon dock width as a fraction of the screen (0–0.35; 0 hides the dock)
  grainOpacity: 0.014,          // Matte grain layer opacity (0–0.05)
  wordmark: {
    scale: 1                    // 1 = 168px-wide nameplate above the clock rule at 2560×1440 (0.6–1.6)
  },
  railFlow: { enabled: true },  // Opening reflection and half-minute / minute cues (WE: railflow)
  railIntro: { staggerMs: 65, totalMs: 1800 },   // Delay between ribbons / total reveal duration
  // Optional per-theme colour overrides; any key from theme.js PALETTES, e.g.
  // palettes: { graphite: { bgLight: "#212529" }, ceramic: { ocean: "#7A98AD" } },
  palettes: {},
  /* ---------------------------------------------------------------------------------- */

  globe: {
    show: true,
    rotate: true,              // Separate from the static background setting
    rotationSeconds: 240,      // One full turn in four minutes
    opacity: 1,                // Solid globe (V2 used 0.84)
    centerX: 0.42,             // Remaining-canvas fraction used at dock=0.225; eases to 0.5 as dock → 0
    centerY: 0.53,             // Globe centre down the screen (fraction of height)
    size: 0.54,                // Globe diameter as a fraction of screen height (capped at 40vw)
    longitude: 105,            // Start centered on East Asia
    latitude: 20,
    maxFps: 30                 // GPU-rendered; also respects Wallpaper Engine's FPS cap
  },
  system: {
    endpoint: "http://127.0.0.1:8771/metrics", // Local companion; no remote telemetry
    refreshSeconds: 3
  },
  motion: false,               // Optional background grid breathing
  motionIntensity: 0.18,        // 0–1; optional very faint grid breathing only
  decorationOpacity: 1,         // 0–1; main-canvas grid strength (0 removes the grid)
  infoScale: 1,                // 0.65–1.5
  weather: {
    city: "",                  // e.g. "Shanghai"; nonempty city overrides coordinates
    countryCode: "",           // e.g. "CN"; helps disambiguate city names
    latitude: 39.9042,          // EXAMPLE location: Beijing; replace with your location
    longitude: 116.4074,
    refreshMinutes: 30,
    maxCacheHours: 6
  }
};
