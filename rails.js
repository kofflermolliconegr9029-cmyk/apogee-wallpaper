/* A soft reflection follows each centreline, alternating inner ribbons with the orange minute cue. */
(() => {
  'use strict';
  const flow = document.getElementById('rail-flow');
  const positions = Array.from(document.querySelectorAll('.light-position'));
  if (!flow || positions.length !== 5) return;

  const config = window.WALLPAPER_CONFIG || {};
  const intro = config.railIntro || {};
  const query = new URLSearchParams(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = query.has('flow') ? !/^(0|false|off|no)$/i.test(query.get('flow')) : config.railFlow?.enabled !== false;
  let enginePaused = false, ready = false;
  let animations = [];
  const base = Array.from(document.querySelectorAll('.rail-base use'));
  const shuttle = document.querySelector('.rule-shuttle');
  const paused = () => enginePaused || document.hidden;
  const allowed = () => enabled && !reduced.matches && typeof positions[0].animate === 'function';
  const clamp = (value, min, max, fallback) => Number.isFinite(Number(value))
    ? Math.max(min, Math.min(max, Number(value))) : fallback;

  // Sample arc length once. Straight runs and the quadratic bend share the same speed.
  const frames = positions.map((_, i) => {
    const path = document.getElementById('ribbon-' + (i + 1));
    const length = path.getTotalLength();
    return Array.from({ length: 81 }, (_, step) => {
      const t = step / 80;
      const p = path.getPointAtLength(length * t);
      const fade = Math.min(1, t / .12, (1 - t) / .17);
      return { transform: 'translate(' + p.x + 'px,' + p.y + 'px)', opacity: fade * fade * (3 - 2 * fade) };
    });
  });
  function finish() {
    for (const a of animations) { a.onfinish = null; a.cancel(); }
    animations = [];
    flow.removeAttribute('data-on');
    if (ready) return;
    for (const ribbon of base) ribbon.style.removeProperty('stroke-dasharray');
    ready = true;
    document.body.classList.remove('rails-running');
    document.body.classList.add('rails-ready');
    document.dispatchEvent(new Event('quiet-orbit:rails-ready'));
  }

  function openRails() {
    if (animations.length) return;
    const stagger = clamp(intro.staggerMs, 0, 150, 65);
    const total = clamp(intro.totalMs, 1000, 5000, 1800);
    document.body.classList.add('rails-running');
    animations = base.map((ribbon, i) => {
      const path = document.querySelector(ribbon.getAttribute('href'));
      const length = Math.ceil(path.getTotalLength()) + 1;
      ribbon.style.strokeDasharray = length + ' ' + length;
      // The positive offset reveals the path from its lower end through the bend.
      return ribbon.animate([{ strokeDashoffset: length + 'px' }, { strokeDashoffset: '0px' }], {
        duration: total - stagger * (base.length - 1), delay: i * stagger,
        easing: 'cubic-bezier(.32,0,.42,1)', fill: 'both'
      });
    });
    const pass = shuttle.animate([
      { transform: 'translateX(-100%)' },
      { transform: 'translateX(0%)' }
    ], { delay: total, duration: 360, easing: 'cubic-bezier(.25,.05,.3,1)', fill: 'both' });
    animations.push(pass);
    pass.onfinish = finish;
  }

  function play(track) {
    if (animations.length || paused() || !allowed()) return;
    flow.setAttribute('data-on', '1');
    const pass = positions[track].animate(frames[track], { duration: 3600 });
    animations = [pass];
    pass.onfinish = finish;
  }

  function sync() {
    document.body.classList.toggle('rails-page-hidden', document.hidden);
    if (!allowed()) { finish(); return; }
    if (paused()) {
      if (ready && animations.length) finish(); // A minute cue expires while away.
      else for (const a of animations) if (a.playState === 'running') a.pause();
      return;
    }
    for (const a of animations) if (a.playState === 'paused') a.play();
    if (!ready && document.readyState === 'complete') {
      if (config.railStartup === false) finish();
      else openRails();
    }
  }

  const previous = window.wallpaperPropertyListener || {};
  window.wallpaperPropertyListener = Object.assign({}, previous, {
    applyUserProperties(p) {
      previous.applyUserProperties?.call(previous, p);
      if (p.railflow) { enabled = Boolean(p.railflow.value); sync(); }
    },
    setPaused(value) {
      enginePaused = Boolean(value);
      previous.setPaused?.call(previous, value);
      sync();
    }
  });
  document.addEventListener('apogee:minute', () => { if (ready) play(4); });
  document.addEventListener('apogee:half-minute', event => { if (ready) play(event.detail % 4); });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  window.addEventListener('load', sync, { once: true });
  sync();
})();
