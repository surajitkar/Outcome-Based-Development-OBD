import { existsSync } from 'node:fs';
import { loadState, saveState, loadMemory, saveMemory } from '../core/index.js';

export async function reset([id]) {
  if (!id) throw new Error('Usage: obd reset <id>');

  const cwd = process.cwd();
  if (!existsSync(`${cwd}/.obd/state.json`)) throw new Error('No .obd/state.json found. Run: obd init');

  const state = loadState(`${cwd}/.obd/state.json`);
  if (!state.outcomes[id]) throw new Error(`Unknown outcome ID: ${id}`);

  state.outcomes[id] = { status: 'pending', attempts: 0 };
  saveState(`${cwd}/.obd/state.json`, state);

  const memory = loadMemory(`${cwd}/.obd/memory.json`);
  memory[id] = [];
  saveMemory(`${cwd}/.obd/memory.json`, memory);

  console.log(`\nReset ${id}: status=pending, attempt history cleared.\n`);
}
