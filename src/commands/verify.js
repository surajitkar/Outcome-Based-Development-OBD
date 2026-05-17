import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { loadContract, findOutcome, loadState, saveState } from '../core/index.js';

export async function verify([id]) {
  if (!id) throw new Error('Usage: obd verify <id>');

  const cwd = process.cwd();
  if (!existsSync(`${cwd}/contract.yaml`)) throw new Error('No contract.yaml found. Run: obd init');
  if (!existsSync(`${cwd}/.obd/state.json`)) throw new Error('No .obd/state.json found. Run: obd init');

  const contract = loadContract(`${cwd}/contract.yaml`);
  const outcome = findOutcome(contract, id);
  if (!outcome) throw new Error(`Unknown outcome ID: ${id}`);
  if (!outcome.verify) throw new Error(`Outcome ${id} has no verify command defined.`);

  console.log(`\nRunning verify for ${id}: ${outcome.verify}\n`);

  const result = spawnSync(outcome.verify, { shell: true, stdio: 'inherit', cwd });

  const state = loadState(`${cwd}/.obd/state.json`);
  if (!state.outcomes[id]) state.outcomes[id] = { status: 'pending', attempts: 0 };

  if (result.status === 0) {
    state.outcomes[id].status = 'done';
    saveState(`${cwd}/.obd/state.json`, state);
    console.log(`\n  PASS — ${id} marked done.\n`);
  } else {
    state.outcomes[id].status = 'failed';
    saveState(`${cwd}/.obd/state.json`, state);
    console.log(`\n  FAIL — exit code ${result.status ?? '?'}\n`);
    process.exitCode = 1;
  }
}
