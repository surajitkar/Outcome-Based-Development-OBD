import { existsSync } from 'node:fs';
import { loadContract, loadState } from '../core/index.js';

const ICONS = { done: '✓', 'in-progress': '⟳', pending: '○', failed: '✗', escalated: '!' };

export async function status() {
  const cwd = process.cwd();

  if (!existsSync(`${cwd}/contract.yaml`)) throw new Error('No contract.yaml found. Run: obd init');
  if (!existsSync(`${cwd}/.obd/state.json`)) throw new Error('No .obd/state.json found. Run: obd init');

  const contract = loadContract(`${cwd}/contract.yaml`);
  const state = loadState(`${cwd}/.obd/state.json`);

  console.log(`\nOBD Status — ${contract.name}\n`);

  let totalMust = 0;
  let doneMust = 0;

  for (const tier of ['must', 'should', 'nice']) {
    const items = contract?.outcomes?.[tier] ?? [];
    if (!items.length) continue;

    console.log(`${tier.toUpperCase()} outcomes:`);
    for (const outcome of items) {
      const s = state.outcomes[outcome.id] ?? { status: 'pending', attempts: 0 };
      const icon = ICONS[s.status] ?? '○';
      const attempts = s.attempts ?? 0;
      const attemptStr = `${attempts} attempt${attempts !== 1 ? 's' : ''}`;
      const suffix = s.status === 'in-progress' ? `(${attemptStr}, in-progress)` : `(${attemptStr})`;
      console.log(`  ${icon} ${outcome.id}  ${outcome.description}  ${suffix}`);

      if (tier === 'must') {
        totalMust++;
        if (s.status === 'done') doneMust++;
      }
    }
    console.log('');
  }

  if (totalMust) {
    console.log(`Progress: ${doneMust}/${totalMust} must outcomes complete`);
  }
  console.log('');
}
