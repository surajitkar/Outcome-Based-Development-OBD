import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { init } from '../src/commands/init.js';

async function runInit(tmpDir, name) {
  const orig = process.cwd();
  process.chdir(tmpDir);
  process.env.OBD_NO_OBSIDIAN = '1';
  try {
    await init(name ? [name] : []);
  } finally {
    delete process.env.OBD_NO_OBSIDIAN;
    process.chdir(orig);
  }
}

describe('obd init', () => {
  let tmpDir;

  before(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'obd-test-'));
  });

  after(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('creates all 7 expected files', async () => {
    await runInit(tmpDir, 'TestProject');

    const expected = [
      'contract.yaml',
      'CLAUDE.md',
      '.claude/agents/builder.md',
      '.claude/agents/verifier.md',
      '.claude/agents/failure-reasoner.md',
      '.obd/state.json',
      '.obd/memory.json',
    ];
    for (const f of expected) {
      assert.ok(existsSync(join(tmpDir, f)), `Missing: ${f}`);
    }
  });

  it('injects project name into contract.yaml', () => {
    const content = readFileSync(join(tmpDir, 'contract.yaml'), 'utf8');
    assert.ok(content.includes('TestProject'));
  });

  it('state.json has correct shape', () => {
    const state = JSON.parse(readFileSync(join(tmpDir, '.obd/state.json'), 'utf8'));
    assert.equal(state.contract_id, 'TestProject');
    assert.deepEqual(state.outcomes, {});
    assert.ok(state.started_at);
  });

  it('memory.json is empty object', () => {
    const memory = JSON.parse(readFileSync(join(tmpDir, '.obd/memory.json'), 'utf8'));
    assert.deepEqual(memory, {});
  });

  it('throws on conflict without overwriting', async () => {
    await assert.rejects(
      () => runInit(tmpDir, 'TestProject'),
      /already exist/
    );
  });
});
