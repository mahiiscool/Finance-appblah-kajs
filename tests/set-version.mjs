// Writes the newest version in changelog.json into every file that carries it. Run it after adding a changelog entry: node tests/set-version.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), v = Math.max(...JSON.parse(fs.readFileSync(path.join(root, 'changelog.json'), 'utf8')).map((x) => x.v));
for (const f of ['sw.js', 'index.html', 'styles.css', 'core.js', 'app.js']) {
  const p = path.join(root, f), was = fs.readFileSync(p, 'utf8'), now = was.replace(/money-v\d+/, 'money-v' + v);
  if (!/money-v\d+/.test(was)) throw new Error(f + ' has no version in it');
  if (now !== was) fs.writeFileSync(p, now);
}
console.log('Version ' + v);
