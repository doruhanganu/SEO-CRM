// Static checks with no dependencies:
// 1. every JS file under app/ parses as an ES module (node --check);
// 2. every relative import points to a file that exists;
// 3. the app never uses innerHTML/outerHTML/insertAdjacentHTML/document.write (all DOM goes through ui/dom.js);
// 4. the app makes no network calls (fetch/XMLHttpRequest/WebSocket/EventSource/sendBeacon).
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../app/', import.meta.url)));
const problems = [];

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

const banned = [
  [/\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write/, 'raw HTML injection; build nodes with ui/dom.js'],
  [/\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|EventSource|sendBeacon/, 'network access; the app is offline-only'],
];

for (const file of await walk(root)) {
  const rel = file.slice(root.length + 1);
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    problems.push(`${rel}: does not parse\n${err.stderr}`);
  }
  const src = await readFile(file, 'utf8');
  for (const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]/g)) {
    if (!existsSync(resolve(dirname(file), m[1]))) problems.push(`${rel}: missing import ${m[1]}`);
  }
  src.split('\n').forEach((line, i) => {
    if (line.trim().startsWith('//')) return;
    for (const [re, why] of banned) if (re.test(line)) problems.push(`${rel}:${i + 1}: ${why}`);
  });
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('check: ok');
