(() => {
  "use strict";
  const config = window.WALLPAPER_CONFIG || {};
  const settings = Object.assign({ endpoint: "http://127.0.0.1:8771/metrics", refreshSeconds: 3 }, config.system);
  const $ = id => document.getElementById(id);
  const base = Math.max(2, Number(settings.refreshSeconds) || 3);
  let enabled = config.showSystem !== false, enginePaused = false, connected = false, failures = 0,
    timer, controller, generation = 0;
  const isActive = () => enabled && !enginePaused && !document.hidden;
  const updateVisibility = () => { $("system-readout").hidden = !(enabled && connected); };
  function render(data) {
    const valid = value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
    const cpu = data && valid(data.cpuPercent) ? Math.round(data.cpuPercent) : "--";
    const ram = data && valid(data.memoryPercent) ? Math.round(data.memoryPercent) : "--";
    // Only validated numbers enter markup; never show made-up fallback values.
    $("cpu-usage").innerHTML = `${cpu}<small>%</small>`;
    $("ram-usage").innerHTML = `${ram}<small>%</small>`;
    const setMeter = (id, value) => {
      const meter = $(id);
      if (!meter || !meter.style) return;
      const pct = typeof value === "number" ? Math.min(100, Math.max(0, value)) : 0;
      meter.style.width = `${pct}%`;
      if (meter.dataset) meter.dataset.high = pct >= 80 ? "true" : "false";
    };
    setMeter("cpu-meter", cpu);
    setMeter("ram-meter", ram);
    const hasMemory = data && Number.isFinite(data.memoryUsedBytes) && Number.isFinite(data.memoryTotalBytes) &&
      data.memoryUsedBytes >= 0 && data.memoryTotalBytes > 0 && data.memoryUsedBytes <= data.memoryTotalBytes;
    $("ram-detail").textContent = hasMemory ? `${(data.memoryUsedBytes / 2 ** 30).toFixed(1)} / ${(data.memoryTotalBytes / 2 ** 30).toFixed(1)} GiB` : "-- / -- GiB";
  }
  async function poll() {
    clearTimeout(timer);
    if (!isActive()) return;
    const run = ++generation;
    const active = controller = new AbortController();
    const timeout = setTimeout(() => active.abort(), 2500);
    let delay = base;
    try {
      const response = await fetch(settings.endpoint, { signal: active.signal, cache: "no-store", credentials: "omit" });
      if (!response.ok) throw new Error("Unavailable");
      const data = await response.json();
      const age = Date.now() - data.timestamp;
      if (!Number.isFinite(age) || age < -5000 || age > 15000) throw new Error("Stale reading");
      const valid = value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
      if (!valid(data.cpuPercent) && !valid(data.memoryPercent)) throw new Error("Invalid readings");
      if (run === generation) { failures = 0; connected = true; render(data); }
    } catch (_) {
      if (run === generation) {
        ++failures; if (failures >= 2) connected = false;
        delay = Math.min(30, base * 2 ** (failures - 1));
        render(null);
      }
    } finally {
      clearTimeout(timeout);
      if (run === generation) {
        updateVisibility();
        if (isActive()) timer = setTimeout(poll, delay * 1000);
      }
    }
  }
  function sync() {
    ++generation; clearTimeout(timer); if (controller) controller.abort();
    updateVisibility();
    if (isActive()) poll();
  }
  const previous = window.wallpaperPropertyListener || {};
  window.wallpaperPropertyListener = Object.assign({}, previous, {
    applyUserProperties(properties) {
      if (previous.applyUserProperties) previous.applyUserProperties.call(previous, properties);
      if (properties.showsystem) { enabled = Boolean(properties.showsystem.value); sync(); }
    },
    setPaused(value) {
      if (previous.setPaused) previous.setPaused.call(previous, value);
      enginePaused = Boolean(value); sync();
    }
  });
  document.addEventListener("visibilitychange", sync);
  sync();
})();
