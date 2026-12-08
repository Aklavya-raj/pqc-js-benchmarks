"""Extract the P1 environment, checking agreement across the archived measurements."""
from datetime import datetime
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = 'node v8 openssl platform release cpuModel cpus affinity pkg curves'.split()
PAPER = 'paper Section VI-B, not recorded by the harness'


def extract():
    results = ROOT / 'results'
    files = sorted(results.glob('*.json')) + sorted((results / 'ops').glob('*.json'))
    reference = None
    dates = []
    for path in files:
        data = json.loads(path.read_bytes())
        if path == results / 'negative.json' and 'env' not in data:
            continue  # The negative test records only its three outcomes.
        try:
            env = data['env']
            fields = {key: env[key] for key in FIELDS}
            date = env['date']
            datetime.fromisoformat(date.replace('Z', '+00:00'))
        except (KeyError, ValueError) as error:
            raise SystemExit(f'{path}: invalid or missing environment field {error}')
        if reference is None:
            reference = fields
        for key, value in fields.items():
            if value != reference[key]:
                raise SystemExit(f'{path}: {key} = {value!r}, expected {reference[key]!r}')
        dates.append(date)
    if not dates:
        raise SystemExit('No environment records found')
    print(f'OK: {len(dates)} environment records agree')
    return {
        **reference, 'earliest': min(dates), 'latest': max(dates),
        **{k: {'value': v, 'source': PAPER} for k, v in {
            'os': 'Ubuntu 24.04', 'cpuid': 'family 6, model 173', 'machine': 'cloud VM, 4 vCPUs',
        }.items()},
    }


def markdown(env):
    return '\n'.join([
        f"{env['cpuModel']}, {env['cpus']} logical CPUs, pinned to core {env['affinity']}.",
        f"Kernel `{env['release']}` ({env['platform']}).",
        f"Node.js {env['node']}, V8 {env['v8']}, OpenSSL {env['openssl']}.",
        f"`@noble/post-quantum` {env['pkg']} and `@noble/curves` {env['curves']}.",
        f"Recorded from {env['earliest']} through {env['latest']}.",
        '',
        f"Section VI-B of the paper supplies the machine description ({env['machine']['value']}), "
        f"operating system ({env['os']['value']}) and CPUID ({env['cpuid']['value']}).",
    ])


if __name__ == '__main__':
    env = extract()
    target = ROOT / 'environment'
    target.mkdir(exist_ok=True)
    (target / 'P1.json').write_text(json.dumps(env, indent=2) + '\n')
    (target / 'P1.md').write_text('# Measurement platform (P1)\n\n' + markdown(env) + '\n')
