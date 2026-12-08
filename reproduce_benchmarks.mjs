// Run from any directory. Child processes use the same Node binary as this driver.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, realpathSync, statSync, writeFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const root = import.meta.dirname;
const harness = path.join(root, 'harness');
const node = process.execPath;

function canonical(dir) {
  if (existsSync(dir)) return realpathSync(dir);
  return path.join(canonical(path.dirname(dir)), path.basename(dir));
}

function run(command, args, { cwd = harness, capture = false, env = process.env } = {}) {
  console.log('+', [command, ...args].map(arg => /\s/.test(arg) ? JSON.stringify(arg) : arg).join(' '));
  const child = spawnSync(command, args, {
    cwd, env, encoding: 'utf8', stdio: ['inherit', capture ? 'pipe' : 'inherit', 'inherit'],
  });
  if (child.error) throw child.error;
  if (child.status !== 0) throw new Error(`${command} failed (${child.signal ?? child.status})`);
  return child.stdout;
}

function main() {
  const { values } = parseArgs({ options: {
    out: { type: 'string', default: path.join(root, 'results-local') },
    core: { type: 'string', default: process.env.CORE ?? '2' },
    quick: { type: 'boolean', default: false },
    render: { type: 'boolean', default: false },
  } });
  const { core, quick } = values;
  if (!/^\d+$/.test(core)) throw new Error('--core requires a non-negative integer');
  const out = canonical(path.resolve(values.out));
  const archives = ['results', 'figures'].map(name => statSync(path.join(root, name), { bigint: true }));
  // A path can refer to the same directory through a symlink or case-insensitive alias.
  for (let dir = out; ; dir = path.dirname(dir)) {
    const entry = statSync(dir, { bigint: true, throwIfNoEntry: false });
    if (entry && archives.some(a => a.dev === entry.dev && a.ino === entry.ino)) {
      throw new Error(`Refusing to write inside committed results/ or figures/: ${out}`);
    }
    if (dir === path.dirname(dir)) break;
  }
  mkdirSync(out, { recursive: true });
  if (readdirSync(out).length) throw new Error(`Choose a new or empty --out directory: ${out}`);

  const pinned = spawnSync('taskset', ['--version'], { stdio: 'ignore' }).status === 0;
  if (!pinned) console.warn('Warning: taskset is unavailable. Processes will run without CPU pinning.');
  const measure = (args, options) => pinned
    ? run('taskset', ['-c', core, node, ...args], options)
    : run(node, args, options);
  const filename = name => path.join(out, name);

  writeFileSync(filename('environment.json'), measure(['record_env.mjs'], { capture: true }));
  run('./make_instrumented.sh', [], { cwd: root });
  const report = run(node, ['check_ntt16.mjs'], { capture: true });
  console.log(report.trim());
  const { mulMismatches, vectorMismatches } = JSON.parse(report);
  if (mulMismatches !== 0 || vectorMismatches !== 0) throw new Error('NTT mismatch check failed');
  writeFileSync(filename('negative.json'), run(node, ['negative.mjs'], { capture: true }));

  if (quick) {
    console.log('Quick smoke test: skipped run_all.sh. No operation timings will be collected.');
  } else if (pinned) {
    run('./run_all.sh', [out], { env: {
      ...process.env, CORE: core, PATH: path.dirname(node) + path.delimiter + process.env.PATH,
    } });
  } else {
    // run_all.sh requires taskset. Use its task list and one fresh process per task.
    const tasks = run(node, ['bench_ops.mjs', '-', 'list'], { capture: true }).trim().split('\n');
    mkdirSync(filename('ops'));
    for (const [index, task] of tasks.entries()) {
      const file = String(index + 1).padStart(2, '0') + '.json';
      run(node, ['bench_ops.mjs', path.join(out, 'ops', file), task]);
    }
  }
  const count = quick ? '200' : '10000';
  measure(['attempts.mjs', count, filename('attempts.json')]);
  measure(['sign_latency.mjs', count, filename('sign_latency.json')]);
  for (const kind of ['kem', 'dsa']) {
    for (let index = 0; index < (quick ? 1 : 10); index++) {
      const line = measure(['--expose-gc', 'memory.mjs', kind, '100'], { capture: true });
      appendFileSync(filename('memory.jsonl'), line);
    }
  }
  run('python3', ['analyze.py', out]);
  if (values.render && !quick) {
    run('python3', ['make_tables.py', out, path.join(root, 'tables-local')]);
    run('python3', ['make_figures.py', out, path.join(root, 'figures-local')]);
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
