// Local-only CPU / physical memory bridge. Uses Node built-ins; no packages.
"use strict";
const http = require('node:http');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
function snapshot(cpus = os.cpus()) {
  return cpus.reduce((sum, cpu) => {
    sum.idle += cpu.times.idle;
    sum.total += Object.values(cpu.times).reduce((a, b) => a + b, 0);
    return sum;
  }, { idle: 0, total: 0 });
}
function cpuPercent(before, after) {
  const total = after.total - before.total, idle = after.idle - before.idle;
  return total > 0 && idle >= 0 && idle <= total ? Math.max(0, Math.min(100, 100 * (1 - idle / total))) : null;
}
module.exports = { snapshot, cpuPercent };
if (require.main === module) {
  const port = 8771;
  let previous = snapshot();
  let metrics = { cpuPercent: null, timestamp: Date.now() };
  function sample(first = false) {
    const current = snapshot(), total = os.totalmem(), free = os.freemem();
    const used = Math.max(0, Math.min(total, total - free));
    metrics = { cpuPercent: first ? null : cpuPercent(previous, current),
      memoryPercent: total > 0 ? used / total * 100 : null,
      memoryUsedBytes: used, memoryTotalBytes: total, timestamp: Date.now() };
    previous = current;
  }
  sample(true);
  const interval = setInterval(sample, 3000);
  const publicFiles = new Set(['index.html','style.css','config.js','script.js','system.js','earth.js','rails.js','assets/earth-land.js','assets/vendor/internmap.min.js','assets/vendor/d3-array.min.js','assets/vendor/d3-geo.min.js']);
  const server = http.createServer((req, res) => {
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) { res.writeHead(403).end(); return; }
    const origin = req.headers.origin;
    if (origin && origin !== 'null') {
      try {
        const u = new URL(origin);
        if (u.protocol !== 'http:' || !['localhost','127.0.0.1'].includes(u.hostname)) throw new Error();
      } catch (_) { res.writeHead(403).end(); return; }
    }
    if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    // CEF versions that preflight a local network request.
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Private-Network','true');
      res.writeHead(204).end(); return;
    }
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    const route = req.url.split('?')[0];
    if (route === '/metrics') {
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.end(JSON.stringify(metrics)); return;
    }
    const file = route === '/' ? 'index.html' : route.slice(1);
    if (!publicFiles.has(file) && !['assets/earth-texture.js','earth-fallback.js'].includes(file) && !/^assets\/rail-[1-5]\.svg$/.test(file)) { res.writeHead(404).end(); return; }
    fs.readFile(path.join(__dirname, file), (error, data) => {
      if (error) { res.writeHead(404).end(); return; }
      res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.css') ? 'text/css' : file.endsWith('.svg') ? 'image/svg+xml' : 'text/javascript');
      res.end(data);
    });
  });
  server.on('error', error => {
    clearInterval(interval);
    console.error(error.code === 'EADDRINUSE' ? 'Port 8771 is in use. Check the existing monitor at http://127.0.0.1:8771/metrics' : error.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    console.log('APOGEE monitor: http://127.0.0.1:8771');
    console.log('Local CPU / RAM only. First CPU sample arrives in 3 seconds. Ctrl+C stops.');
  });
  process.on('SIGINT', () => { clearInterval(interval); server.close(); });
}
