// Runs every test suite against the app in this folder's parent. Usage: node tests/run-all.mjs
// Needs Node 22 or newer and Google Chrome. Exits with 1 if anything fails, so never push when it fails.
import http from 'node:http';
import fs from 'node:fs';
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
let bad = 0;
for (const s of suites) {
  console.log('\n== ' + s);
  const code = await new Promise((r) => { const c = spawn(process.execPath, [path.join(here, s)], { stdio: 'inherit', env: Object.assign({}, process.env, { TEST_PORTS: ports.join(',') }) }); c.on('exit', r); });
  if (code !== 0) { bad++; console.log('!! ' + s + ' FAILED'); }
}
servers.forEach((x) => x.close());
console.log(bad ? `\n${bad} suite(s) failed. Do not push.` : '\nAll suites passed.');
process.exit(bad ? 1 : 0);
