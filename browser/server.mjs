// Static server for the P2 browser run: npm run p2:serve  ->  http://localhost:8080/?autorun=1
// Sends COOP/COEP/CORP on every response so the page and its Workers are cross-origin isolated,
// serves browser/ at / and the installed @noble packages under /node_modules/@noble/, and rewrites
// bare '@noble/' module specifiers so module Workers need no bundler or import map.
// POST /results stores one run as results/p2/<browser>.json (quick runs: results-local/p2-quick/).
import { createServer } from 'node:http';
import { mkdirSync, openSync, readFileSync, statSync, writeSync, closeSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browserDir = path.join(root, 'browser');
const nobleDir = path.join(root, 'node_modules', '@noble');
const port = Number(process.env.PORT ?? 8080);
const MAX_BODY = 64 * 1024 * 1024;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.map': 'application/json; charset=utf-8' };
const ISOLATION = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'no-store' };

// '@noble/x' -> '/node_modules/@noble/x' in static import/export ... from, side-effect imports and import().
export const rewriteSpecifiers = (src) => src.replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])@noble\//g, '$1$2/node_modules/@noble/');

export function browserName(ua = '') {
  if (/Edg\//.test(ua) || /OPR\//.test(ua)) return 'other';
  if (/Firefox\//.test(ua)) return 'firefox';
  if (/Chrome\/|Chromium\//.test(ua)) return 'chrome';
  if (/Safari\//.test(ua)) return 'safari';
  return 'other';
}

// Writes <dir>/<base>.json, or <base>-2.json, <base>-3.json ... without ever overwriting.
export function writeNew(dir, base, text) {
  mkdirSync(dir, { recursive: true });
  for (let k = 1; ; k++) {
    const file = path.join(dir, k === 1 ? `${base}.json` : `${base}-${k}.json`);
    let fd;
    try { fd = openSync(file, 'wx'); } catch (error) { if (error.code === 'EEXIST') continue; throw error; }
    try { writeSync(fd, text); } finally { closeSync(fd); }
    return file;
  }
}

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { ...ISOLATION, 'Content-Type': type });
  res.end(body);
}

// Maps a URL path to a file inside browser/ or node_modules/@noble/, or null.
function resolveFile(urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch { return null; }
  const [base, sub] = rel.startsWith('/node_modules/@noble/') ? [nobleDir, rel.slice('/node_modules/@noble/'.length)] : [browserDir, rel === '/' ? 'index.html' : rel.slice(1)];
  const file = path.resolve(base, sub);
  if (file !== base && !file.startsWith(base + path.sep)) return null; // no path traversal
  try { return statSync(file).isFile() ? file : null; } catch { return null; }
}

async function saveResults(req, res) {
  let size = 0; const chunks = [];
  for await (const chunk of req) { size += chunk.length; if (size > MAX_BODY) return send(res, 413, 'body too large'); chunks.push(chunk); }
  let doc;
  try { doc = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(res, 400, 'invalid JSON'); }
  if (!doc?.env || !Array.isArray(doc.tasks)) return send(res, 400, 'expected { env, tasks }');
  const dir = doc.env.quick ? path.join(root, 'results-local', 'p2-quick') : path.join(root, 'results', 'p2');
  const file = writeNew(dir, browserName(req.headers['user-agent']), JSON.stringify(doc, null, 1) + '\n');
  const shown = path.relative(root, file);
  console.log(`saved ${shown}`);
  send(res, 200, JSON.stringify({ file: shown }), TYPES['.json']);
}

const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (req.method === 'POST' && pathname === '/results') return void saveResults(req, res).catch((e) => send(res, 500, String(e)));
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
  const file = resolveFile(pathname);
  if (!file) return send(res, 404, 'not found');
  const ext = path.extname(file);
  let body = readFileSync(file);
  if (ext === '.js' || ext === '.mjs') body = rewriteSpecifiers(body.toString('utf8'));
  res.writeHead(200, { ...ISOLATION, 'Content-Type': TYPES[ext] ?? 'application/octet-stream' });
  res.end(req.method === 'HEAD' ? undefined : body);
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(port, 'localhost', () => console.log(`P2 server on http://localhost:${port}/  (open /?autorun=1; Ctrl+C to stop)`));
}
