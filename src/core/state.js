import { readFileSync, writeFileSync } from 'node:fs';

export function initialState(contractId) {
  const now = new Date().toISOString();
  return { contract_id: contractId, started_at: now, updated_at: now, outcomes: {} };
}

export function loadState(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

export function saveState(filePath, state) {
  state.updated_at = new Date().toISOString();
  writeFileSync(filePath, JSON.stringify(state, null, 2));
}
