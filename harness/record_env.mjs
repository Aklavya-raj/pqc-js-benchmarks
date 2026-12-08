// Extend the harness record with OS and CPUID details when Linux exposes them.
import { readFileSync } from 'node:fs';
import { env } from './common.mjs';

function optionalText(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EACCES') return '';
    throw error;
  }
}

const cpuinfo = optionalText('/proc/cpuinfo');
const cpuNumber = pattern => {
  const value = pattern.exec(cpuinfo)?.[1];
  return value === undefined ? null : Number(value);
};
const prettyName = optionalText('/etc/os-release').match(/^PRETTY_NAME=(.*)$/m)?.[1];
console.log(JSON.stringify({
  ...env(),
  os: prettyName?.replace(/^["']|["']$/g, '') ?? null,
  cpuFamily: cpuNumber(/^cpu family\s*:\s*(\d+)/m),
  cpuModelNumber: cpuNumber(/^model\s*:\s*(\d+)/m),
}, null, 2));
