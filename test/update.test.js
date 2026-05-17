import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { update } from '../src/commands/update.js';

async function runUpdate(tmpDir) {
  const orig = process.cwd();
  process.chdir(tmpDir);
  try {
    await update();
  } finally {
    process.chdir(orig);
  }
}

describe('obd update', () => {
  let tmpDir;
  const customContract = 'name: MyCustomProject\ngoal: dont overwrite me\n';
  const customState = { contract_id: 'preserved', custom_field: 'do not touch', outcomes: { O1: { status: 'done', attempts: 99 } } };
  const customMemory = { O1: [{ attempt: 1, custom: 'preserve me' }] };

  before(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'obd-update-'));
    // Simulate an old OBD project with user data
    mkdirSync(join(tmpDir, '.claude', 'agents'), { recursive: true });
    mkdirSync(join(tmpDir, '.obd'), { recursive: true });
    writeFileSync(join(tmpDir, 'contract.yaml'), customContract);
    writeFileSync(join(tmpDir, 'CLAUDE.md'), 'OLD VERSION');
    writeFileSync(join(tmpDir, '.claude', 'agents', 'builder.md'), 'OLD BUILDER');
    writeFileSync(join(tmpDir, '.obd', 'state.json'), JSON.stringify(customState));
    writeFileSync(join(tmpDir, '.obd', 'memory.json'), JSON.stringify(customMemory));
    writeFileSync(join(tmpDir, '.claude', 'settings.local.json'), '{"custom":"local"}');
  });

  after(() => rmSync(tmpDir, { recursive: true, force: true }));

  it('updates CLAUDE.md to current version', async () => {
    await runUpdate(tmpDir);
    const content = readFileSync(join(tmpDir, 'CLAUDE.md'), 'utf8');
    assert.ok(content.includes('OBD Project'));
    assert.ok(content.includes('Event Logging'));
    assert.ok(!content.includes('OLD VERSION'));
  });

  it('updates existing agent files', () => {
    const builder = readFileSync(join(tmpDir, '.claude', 'agents', 'builder.md'), 'utf8');
    assert.ok(builder.includes('First Principles'));
    assert.ok(builder.includes('- Agent'));
    assert.ok(!builder.includes('OLD BUILDER'));
  });

  it('creates missing agent files (e.g. drafter)', () => {
    assert.ok(existsSync(join(tmpDir, '.claude', 'agents', 'drafter.md')));
    const drafter = readFileSync(join(tmpDir, '.claude', 'agents', 'drafter.md'), 'utf8');
    assert.ok(drafter.includes('drafter'));
  });

  it('creates missing verifier and failure-reasoner', () => {
    assert.ok(existsSync(join(tmpDir, '.claude', 'agents', 'verifier.md')));
    assert.ok(existsSync(join(tmpDir, '.claude', 'agents', 'failure-reasoner.md')));
  });

  it('creates .claude/settings.json with permissions', () => {
    assert.ok(existsSync(join(tmpDir, '.claude', 'settings.json')));
    const settings = JSON.parse(readFileSync(join(tmpDir, '.claude', 'settings.json'), 'utf8'));
    assert.ok(Array.isArray(settings.permissions.allow));
  });

  it('creates .obd/events.jsonl if missing', () => {
    assert.ok(existsSync(join(tmpDir, '.obd', 'events.jsonl')));
  });

  it('PRESERVES contract.yaml exactly', () => {
    const content = readFileSync(join(tmpDir, 'contract.yaml'), 'utf8');
    assert.equal(content, customContract);
  });

  it('PRESERVES .obd/state.json including custom fields', () => {
    const state = JSON.parse(readFileSync(join(tmpDir, '.obd', 'state.json'), 'utf8'));
    assert.equal(state.contract_id, 'preserved');
    assert.equal(state.custom_field, 'do not touch');
    assert.equal(state.outcomes.O1.attempts, 99);
  });

  it('PRESERVES .obd/memory.json including custom history', () => {
    const memory = JSON.parse(readFileSync(join(tmpDir, '.obd', 'memory.json'), 'utf8'));
    assert.equal(memory.O1[0].custom, 'preserve me');
  });

  it('PRESERVES .claude/settings.local.json', () => {
    const local = JSON.parse(readFileSync(join(tmpDir, '.claude', 'settings.local.json'), 'utf8'));
    assert.equal(local.custom, 'local');
  });

  it('errors when no contract.yaml present', async () => {
    const empty = mkdtempSync(join(tmpdir(), 'obd-up-empty-'));
    const orig = process.cwd();
    process.chdir(empty);
    try {
      await assert.rejects(() => update(), /No contract\.yaml/);
    } finally {
      process.chdir(orig);
      rmSync(empty, { recursive: true, force: true });
    }
  });

  it('does not overwrite existing events.jsonl if it has content', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'obd-up-ev-'));
    mkdirSync(join(dir, '.obd'), { recursive: true });
    writeFileSync(join(dir, 'contract.yaml'), 'name: test\n');
    writeFileSync(join(dir, '.obd', 'events.jsonl'), '{"event":"existing"}\n');
    writeFileSync(join(dir, '.obd', 'state.json'), '{}');
    writeFileSync(join(dir, '.obd', 'memory.json'), '{}');
    const orig = process.cwd();
    process.chdir(dir);
    try {
      await update();
      const content = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8');
      assert.ok(content.includes('existing'));
    } finally {
      process.chdir(orig);
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
