// Runs every task in order, each in a new module Worker, then POSTs one JSON document to /results.
import { TASKS } from './bench-core.mjs';

const params = new URLSearchParams(location.search);
const quick = params.get('quick') === '1';
const $ = (id) => document.getElementById(id);
const fmt = (v) => (v === undefined ? '' : v.toFixed(2));

function runInWorker(id) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { worker.terminate(); data.ok ? resolve(data.result) : reject(new Error(`${data.id}: ${data.error}`)); };
    worker.onerror = (event) => { worker.terminate(); reject(new Error(`${id}: ${event.message || 'worker error'}`)); };
    worker.postMessage({ id, quick });
  });
}

function addRow(r) {
  const tr = document.createElement('tr');
  const cells = r.unsupported
    ? [r.id, '', '', '', `unsupported: ${r.unsupported}`]
    : [r.id, fmt(r.stats.median), fmt(r.stats.iqr), fmt(r.stats.p95), `B=${r.B}, N=${r.N}`];
  cells.forEach((text, i) => { const td = document.createElement('td'); td.textContent = text; if (i >= 1 && i <= 3) td.className = 'num'; tr.append(td); });
  $('rows').append(tr);
}

async function run() {
  $('run').disabled = true;
  const tasks = [];
  try {
    for (const [i, id] of TASKS.entries()) {
      $('status').textContent = `Running ${i + 1}/${TASKS.length}: ${id}`;
      const r = await runInWorker(id);
      tasks.push(r); addRow(r);
    }
    const workerIsolated = tasks.every((t) => t.crossOriginIsolated !== false);
    const resolutions = tasks.map((t) => t.timerResolutionUs).filter((v) => v != null);
    const env = {
      userAgent: navigator.userAgent,
      userAgentData: navigator.userAgentData ? { brands: navigator.userAgentData.brands, platform: navigator.userAgentData.platform, mobile: navigator.userAgentData.mobile } : null,
      hardwareConcurrency: navigator.hardwareConcurrency,
      crossOriginIsolated: { page: self.crossOriginIsolated, worker: workerIsolated },
      timerResolutionUs: resolutions.length ? Math.max(...resolutions) : null,
      quick,
      date: new Date().toISOString(),
    };
    $('status').textContent = 'Saving results...';
    const res = await fetch('/results', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ env, tasks }) });
    if (!res.ok) throw new Error(`saving failed: ${res.status} ${await res.text()}`);
    $('status').textContent = `done: saved ${(await res.json()).file}`;
  } catch (error) {
    $('status').textContent = `failed: ${error.message}`;
    $('run').disabled = false;
  }
}

if (!self.crossOriginIsolated) {
  $('warning').style.display = 'block';
  $('warning').textContent = 'This page is not cross-origin isolated (COOP/COEP headers missing), so timers are coarse. Open it through npm run p2:serve at http://localhost:8080/. Nothing will run.';
  $('run').disabled = true;
} else {
  $('run').addEventListener('click', run);
  if (params.get('autorun') === '1') run();
}
