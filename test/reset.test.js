import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

function writeFixtures(dir) {
  mkdirSync(join(dir, '.obd'), { recursive: true });
  writeFileSync(join(dir, '.obd', 'state.json'), JSON.stringify({
    contract_id: 'test',
    started_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    outcomes: { O1: { status: 'done', attempts: 3 } },
  }, null, 2));
  writeFileSync(join(dir, '.obd', 'memory.json'), JSON.stringify({
    O1: [{ attempt: 1, strategy: 'tried something', verdict: 'fail' }],
  }, null, 2));
}

describe('obd reset', () => {
  let tmpDir;

  before(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'obd-reset-'));
    writeFixtures(tmpDir);
  });

  after(() => rmSync(tmpDir, { recursive: true, force: true }));

  it('resets outcome status to pending and clears memory', async () => {
    const orig = process.cwd();
    process.chdir(tmpDir);
    try {
      const { reset } = await import('../src/commands/reset.js');
      await reset(['O1']);

      const state = JSON.parse(readFileSync(join(tmpDir, '.obd', 'state.json'), 'utf8'));
      assert.equal(state.outcomes.O1.status, 'pending');
      assert.equal(state.outcomes.O1.attempts, 0);

      const memory = JSON.parse(readFileSync(join(tmpDir, '.obd', 'memory.json'), 'utf8'));
      assert.deepEqual(memory.O1, []);
    } finally {
      process.chdir(orig);
    }
  });

  it('throws for unknown outcome ID', async () => {
    const orig = process.cwd();
    process.chdir(tmpDir);
    try {
      const { reset } = await import('../src/commands/reset.js');
      await assert.rejects(() => reset(['UNKNOWN']), /Unknown outcome ID/);
    } finally {
      process.chdir(orig);
    }
  });

  it('throws when no id provided', async () => {
    const orig = process.cwd();
    process.chdir(tmpDir);
    try {
      const { reset } = await import('../src/commands/reset.js');
      await assert.rejects(() => reset([]), /Usage/);
    } finally {
      process.chdir(orig);
    }
  });
});
