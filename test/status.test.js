import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

function writeFixtures(dir, stateOverrides = {}) {
  const contract = `\
name: StatusTest
outcomes:
  must:
    - id: O1
      description: First outcome
      verify: echo ok
      depends_on: []
  should:
    - id: O2
      description: Second outcome
      verify: echo ok
      depends_on: []
`;
  const state = {
    contract_id: 'StatusTest',
    started_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    outcomes: { O1: { status: 'done', attempts: 2 }, ...stateOverrides },
  };

  writeFileSync(join(dir, 'contract.yaml'), contract);
  mkdirSync(join(dir, '.obd'), { recursive: true });
  writeFileSync(join(dir, '.obd', 'state.json'), JSON.stringify(state, null, 2));
}

describe('obd status', () => {
  let tmpDir;

  before(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'obd-status-'));
    writeFixtures(tmpDir);
  });

  after(() => rmSync(tmpDir, { recursive: true, force: true }));

  it('runs without throwing', async () => {
    const orig = process.cwd();
    process.chdir(tmpDir);
    try {
      const { status } = await import('../src/commands/status.js');
      await assert.doesNotReject(() => status());
    } finally {
      process.chdir(orig);
    }
  });
});
