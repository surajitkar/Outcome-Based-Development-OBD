import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mode } from '../src/commands/mode.js';

let tmpDir, origCwd;
const modeFile = () => join(tmpDir, '.obd', 'builder_mode');

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'obd-mode-'));
  origCwd = process.cwd();
  process.chdir(tmpDir);
});

afterEach(() => {
  process.chdir(origCwd);
  rmSync(tmpDir, { recursive: true, force: true });
});

describe('obd mode', () => {
  it('sets builder mode to coordinator', async () => {
    await mode(['coordinator']);
    assert.equal(readFileSync(modeFile(), 'utf8').trim(), 'coordinator');
  });

  it('sets builder mode to solo', async () => {
    await mode(['solo']);
    assert.equal(readFileSync(modeFile(), 'utf8').trim(), 'solo');
  });

  it('clears mode with "default"', async () => {
    await mode(['coordinator']);
    assert.ok(existsSync(modeFile()));
    await mode(['default']);
    assert.equal(existsSync(modeFile()), false);
  });

  it('clears mode with "clear" or "unset"', async () => {
    await mode(['coordinator']);
    await mode(['clear']);
    assert.equal(existsSync(modeFile()), false);
    await mode(['solo']);
    await mode(['unset']);
    assert.equal(existsSync(modeFile()), false);
  });

  it('rejects invalid mode values', async () => {
    await assert.rejects(() => mode(['parallel']), /Invalid mode/);
    await assert.rejects(() => mode(['turbo']), /Invalid mode/);
  });

  it('no-arg call when set shows current value', async () => {
    await mode(['coordinator']);
    await assert.doesNotReject(() => mode([]));
  });

  it('no-arg call when unset reports not set', async () => {
    await assert.doesNotReject(() => mode([]));
    assert.equal(existsSync(modeFile()), false);
  });

  it('clearing an already-unset mode does not error', async () => {
    await assert.doesNotReject(() => mode(['default']));
  });

  it('creates .obd/ directory if it does not exist', async () => {
    assert.equal(existsSync(join(tmpDir, '.obd')), false);
    await mode(['coordinator']);
    assert.ok(existsSync(join(tmpDir, '.obd')));
    assert.ok(existsSync(modeFile()));
  });

  it('overwrites existing mode value', async () => {
    await mode(['solo']);
    await mode(['coordinator']);
    assert.equal(readFileSync(modeFile(), 'utf8').trim(), 'coordinator');
  });
});
