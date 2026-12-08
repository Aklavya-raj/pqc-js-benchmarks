// Node.js reference on the same machine as the browsers (platform P2): npm run p2:node
// Runs every bench-core task in a fresh child process (node browser/run-node.mjs --task <id>)
// and writes results/p2/node.json (P2_QUICK=1: N = 20, results-local/p2-quick/node.json).
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTask, timerResolutionUs, TASKS } from './bench-core.mjs';
import { writeNew } from './server.mjs';

const self = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(self), '..');
const quick = process.env.P2_QUICK === '1';
const taskIndex = process.argv.indexOf('--task');

if (taskIndex !== -1) {
  const id = process.argv[taskIndex + 1];
  const resolution = timerResolutionUs();
  const result = await runTask(id, { quick });
  process.stdout.write(JSON.stringify({ ...result, timerResolutionUs: resolution }));
} else {
  const recorded = JSON.parse(execFileSync(process.execPath, [path.join(root, 'harness', 'record_env.mjs')], { encoding: 'utf8' }));
  const env = { ...recorded, cpuModel: os.cpus()[0].model, totalmem: os.totalmem(), versions: process.versions, quick };
  const tasks = [];
  for (const [i, id] of TASKS.entries()) {
    process.stderr.write(`[${i + 1}/${TASKS.length}] ${id} ... `);
    const out = execFileSync(process.execPath, [self, '--task', id], { encoding: 'utf8', env: process.env, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] });
    const r = JSON.parse(out);
    tasks.push(r);
    process.stderr.write(r.unsupported ? `unsupported (${r.unsupported})\n` : `median ${r.stats.median.toFixed(2)} us\n`);
  }
  const resolutions = tasks.map((t) => t.timerResolutionUs).filter((v) => v != null);
  env.timerResolutionUs = resolutions.length ? Math.max(...resolutions) : null;
  const dir = quick ? path.join(root, 'results-local', 'p2-quick') : path.join(root, 'results', 'p2');
  const file = writeNew(dir, 'node', JSON.stringify({ env, tasks }, null, 1) + '\n');
  console.log(`wrote ${path.relative(root, file)}`);
}
