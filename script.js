(() => {
  "use strict";
  const input = window.WALLPAPER_CONFIG || {};
  const config = Object.assign({ position: "top-right", showDate: true, showWeekday: true,
    showWeather: true, motion: false, motionIntensity: .18, decorationOpacity: .64, infoScale: 1 }, input);
  config.weather = Object.assign({ city: "", countryCode: "", latitude: 39.9042,
    longitude: 116.4074, refreshMinutes: 30, maxCacheHours: 6 }, input.weather);
  let customWeather = { ...config.weather }, weatherSelection = "custom";
  function selectWeatherLocation() {
    const coordinates = weatherSelection.split(',').map(Number);
    const preset = coordinates.length === 2 && coordinates.every(Number.isFinite) &&
      Math.abs(coordinates[0]) <= 90 && Math.abs(coordinates[1]) <= 180;
    config.weather = preset ? { ...customWeather, city: "", countryCode: "", latitude: coordinates[0], longitude: coordinates[1] } : { ...customWeather };
  }
  const $ = id => document.getElementById(id);
  const clamp = (v, min, max, fallback) => Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : fallback;
  let clockTimer, weatherTimer, controller, generation = 0, enginePaused = false;
  let lastHalfMinute = null;
  const memoryCache = new Map();
  const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const pad = n => String(n).padStart(2, "0");
  const paused = () => enginePaused || document.hidden;
  const setText = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
  function clock() {
    clearTimeout(clockTimer);
    const now = new Date();
    const hh = pad(now.getHours()), mm = pad(now.getMinutes()), ss = pad(now.getSeconds());
    setText("hours", hh); setText("minutes", mm); setText("seconds", ss);
    $("clock").dateTime = `${hh}:${mm}:${ss}`;
    $("clock").setAttribute("aria-label", `${hh}:${mm}:${ss}`);
    const halfMinute = Math.floor(now.getTime() / 30000);
    if (lastHalfMinute !== null && halfMinute === lastHalfMinute + 1 && now.getSeconds() % 30 === 0 && !paused()) {
      if (now.getSeconds() === 0) document.dispatchEvent(new Event("apogee:minute"));
      else document.dispatchEvent(new CustomEvent("apogee:half-minute", { detail: now.getMinutes() }));
    }
    lastHalfMinute = halfMinute;
    setText("date", `${now.getFullYear()} / ${pad(now.getMonth() + 1)} / ${pad(now.getDate())}`);
    $("date").dateTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    setText("weekday", weekdays[now.getDay()].slice(0, 3));
    $("weekday").setAttribute("aria-label", weekdays[now.getDay()]);
    // Align to the local second boundary; resample Date after delays or resume.
    if (!paused()) clockTimer = setTimeout(clock, 1000 - now.getMilliseconds() + 10);
  }
  const icons = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/>',
    moon: '<path d="M19 15.5A8 8 0 0 1 8.5 5 8 8 0 1 0 19 15.5Z"/>',
    cloud: '<path d="M6 18h12a4 4 0 0 0 .3-8A6.5 6.5 0 0 0 6 9a4.5 4.5 0 0 0 0 9Z"/>',
    rain: '<path d="M5 15a4 4 0 0 1 1-7 6 6 0 0 1 11.5 1A3.5 3.5 0 0 1 19 16M8 17l-1 3m6-3-1 3m6-3-1 3"/>',
    snow: '<path d="M12 3v18M4 7l16 10M4 17 20 7M9 5l3 2 3-2M9 19l3-2 3 2"/>',
    fog: '<path d="M4 8h16M2 12h18M5 16h17"/>',
    storm: '<path d="M5 15a4 4 0 0 1 1-7 6 6 0 0 1 11.5 1A3.5 3.5 0 0 1 19 16M13 12l-4 6h4l-2 5"/>'
  };
  function condition(code, day) {
    if (code === 0) return ["CLEAR", day === 0 ? "moon" : "sun"];
    if (code === 1 || code === 2) return ["PARTLY CLOUDY", "cloud"];
    if (code === 3) return ["CLOUDY", "cloud"];
    if ([45, 48].includes(code)) return ["FOG", "fog"];
    if ([51, 53, 55, 56, 57].includes(code)) return ["DRIZZLE", "rain"];
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ["RAIN", "rain"];
    if ([71, 73, 75, 77, 85, 86].includes(code)) return ["SNOW", "snow"];
    if ([95, 96, 99].includes(code)) return ["THUNDERSTORM", "storm"];
    return ["--", null];
  }
  function renderWeather(data) {
    const [label, icon] = data ? condition(data.code, data.day) : ["--", null];
    $("temperature").textContent = data ? `${Math.round(data.temperature)}°C` : "--°C";
    $("condition").textContent = label;
    $("weather-icon").innerHTML = icons[icon] || "";
    $("weather-icon").style.visibility = icon ? "visible" : "hidden";
    $("weather").setAttribute("aria-label", data ? `${Math.round(data.temperature)} degrees Celsius, ${label}` : "Weather unavailable");
  }
  function cacheKey() {
    const w = config.weather;
    return `quiet-orbit:v1:${JSON.stringify([w.city.trim(), w.countryCode, w.latitude, w.longitude])}`;
  }
  function readCache(key) {
    let d = memoryCache.get(key);
    if (!d) {
      try { d = JSON.parse(localStorage.getItem(key)); } catch (_) { /* optional storage */ }
    }
    try {
      const age = d ? Date.now() - d.time : Infinity;
      return d && Number.isFinite(d.temperature) && Number.isFinite(d.code) && age >= 0 &&
        age < clamp(config.weather.maxCacheHours, 0, 24, 6) * 3600000 ? d : null;
    } catch (_) { return null; } // Storage may be disabled in file:// or wallpaper hosts.
  }
  async function fetchJSON(url, signal) {
    const res = await fetch(url, { signal, cache: "no-store" });
    if (!res.ok) throw new Error("Weather unavailable");
    return res.json();
  }
  async function updateWeather() {
    clearTimeout(weatherTimer);
    if (controller) controller.abort();
    const run = ++generation;
    const key = cacheKey();
    renderWeather(readCache(key));
    if (!config.showWeather || paused()) return;
    const active = controller = new AbortController();
    const timeout = setTimeout(() => active.abort(), 12000);
    try {
      const w = { ...config.weather };
      let lat = Number(w.latitude), lon = Number(w.longitude);
      if (w.city.trim()) {
        const params = new URLSearchParams({ name: w.city.trim(), count: "1", language: "en", format: "json" });
        if (w.countryCode.trim()) params.set("countryCode", w.countryCode.trim().toUpperCase());
        const geo = await fetchJSON(`https://geocoding-api.open-meteo.com/v1/search?${params}`, active.signal);
        if (!geo.results || !geo.results.length) throw new Error("Unknown city");
        lat = geo.results[0].latitude; lon = geo.results[0].longitude;
      }
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error("Invalid location");
      const params = new URLSearchParams({ latitude: String(lat), longitude: String(lon),
        current: "temperature_2m,weather_code,is_day", temperature_unit: "celsius", timezone: "auto" });
      const result = await fetchJSON(`https://api.open-meteo.com/v1/forecast?${params}`, active.signal);
      const c = result.current;
      if (!c || !Number.isFinite(c.temperature_2m) || !Number.isFinite(c.weather_code)) throw new Error("Invalid weather");
      if (run !== generation) return;
      const data = { temperature: c.temperature_2m, code: c.weather_code, day: c.is_day, time: Date.now() };
      memoryCache.set(key, data);
      try { localStorage.setItem(key, JSON.stringify(data)); } catch (_) { /* optional cache */ }
      renderWeather(data);
    } catch (_) {
      if (run === generation) renderWeather(readCache(key));
    } finally {
      clearTimeout(timeout);
      if (run === generation && config.showWeather && !paused()) {
        weatherTimer = setTimeout(updateWeather, clamp(config.weather.refreshMinutes, 5, 180, 30) * 60000);
      }
    }
  }
  function appearance() {
    document.body.dataset.position = ["top-left", "top-right", "bottom-right"].includes(config.position) ? config.position : "top-right";
    $("date").hidden = !config.showDate; $("weekday").hidden = !config.showWeekday;
    document.querySelector(".calendar").hidden = !config.showDate && !config.showWeekday;
    $("weather").hidden = !config.showWeather;
    document.body.classList.toggle("motion-off", !config.motion || Number(config.motionIntensity) === 0);
    const style = document.documentElement.style;
    style.setProperty("--motion-opacity", clamp(config.motionIntensity, 0, 1, .18));
    style.setProperty("--decoration-opacity", clamp(config.decorationOpacity, 0, 1, .64));
    style.setProperty("--info-scale", clamp(config.infoScale, .65, 1.5, 1));
  }
  function autoScale() {
    document.documentElement.style.setProperty("--auto-scale",
      clamp(Math.min(window.innerWidth / 2560, window.innerHeight / 1440), 1, 2, 1));
  }
  function activity() {
    document.body.classList.toggle("paused", paused());
    clearTimeout(clockTimer); clearTimeout(weatherTimer);
    if (paused()) { lastHalfMinute = null; ++generation; if (controller) controller.abort(); }
    else { clock(); updateWeather(); }
  }
  // Wallpaper Engine sends partial property updates; preserve all omitted values.
  window.wallpaperPropertyListener = {
    applyUserProperties(properties) {
      const previous = JSON.stringify([config.showWeather, config.weather]);
      const fields = { position: "position", showdate: "showDate", showweekday: "showWeekday",
        showweather: "showWeather", motion: "motion", intensity: "motionIntensity",
        decorations: "decorationOpacity", infoscale: "infoScale" };
      for (const [key, field] of Object.entries(fields)) {
        if (properties[key]) config[field] = properties[key].value;
      }
      for (const key of ["city", "latitude", "longitude", "countryCode"]) {
        const prop = properties[key.toLowerCase()];
        if (!prop) continue;
        if (["city", "countryCode"].includes(key)) { customWeather[key] = String(prop.value); continue; }
        const value = Number(prop.value);
        if (String(prop.value).trim() !== "" && Number.isFinite(value)) customWeather[key] = value;
      }
      if (properties.weatherlocation) weatherSelection = String(properties.weatherlocation.value);
      selectWeatherLocation();
      appearance();
      if (previous !== JSON.stringify([config.showWeather, config.weather])) updateWeather();
    },
    setPaused(value) { enginePaused = Boolean(value); activity(); }
  };
  document.addEventListener("visibilitychange", activity);
  window.addEventListener("online", () => { if (!paused()) updateWeather(); });
  window.addEventListener("resize", autoScale);
  appearance(); autoScale(); clock(); updateWeather();
})();
