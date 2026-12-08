// Module Worker: one task per Worker, so every task runs in a fresh JavaScript engine instance.
import { runTask, timerResolutionUs } from './bench-core.mjs';

self.onmessage = async ({ data: { id, quick } }) => {
  try {
    const resolution = timerResolutionUs();
    const result = await runTask(id, { quick });
    self.postMessage({ ok: true, result: { ...result, timerResolutionUs: resolution, crossOriginIsolated: self.crossOriginIsolated } });
  } catch (error) {
    self.postMessage({ ok: false, id, error: String(error?.stack ?? error) });
  }
};
