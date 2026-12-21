// Runs every test suite against the app in this folder's parent. Usage: node tests/run-all.mjs
// Needs Node 22 or newer and Google Chrome. Exits with 1 if anything fails, so never push when it fails.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const ports = Array.from({ length: 12 }, (_, i) => 18765 + i);
const servers = ports.map((p) => http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res);
}).listen(p, '127.0.0.1'));
const suites = fs.readdirSync(here).filter((f) => /^suite-.*\.mjs$/.test(f)).sort();
// A few suites run at once, each in its own Chrome with its own saved data. TEST_JOBS=1 runs them one at a time.
const jobs = Math.max(1, +(process.env.TEST_JOBS || Math.min(4, os.cpus().length))), queue = suites.slice(), debug = 9300 + Math.floor(Math.random() * 500), failed = [];
const runOne = (s) => new Promise((done) => {
  const c = spawn(process.execPath, [path.join(here, s)], { env: Object.assign({}, process.env, { TEST_PORTS: ports.join(','), TEST_DEBUG_PORT: String(debug + suites.indexOf(s)) }) });
  let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
  c.on('close', (code) => { if (code !== 0) failed.push(s); console.log('\n== ' + s + '\n' + out + (code !== 0 ? '!! ' + s + ' FAILED' : '')); done(); });
});
await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) await runOne(queue.shift()); }));
const bad = failed.length;
servers.forEach((x) => x.close());
console.log(bad ? `\n${bad} suite(s) failed: ${failed.sort().join(', ')}. Do not push.` : '\nAll suites passed.');
process.exit(bad ? 1 : 0);
