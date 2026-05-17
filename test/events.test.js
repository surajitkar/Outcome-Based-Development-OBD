import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { appendEvent, readAllEvents } from '../src/core/events.js';

describe('events', () => {
  let tmpDir;
  before(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'obd-events-'));
    mkdirSync(join(tmpDir, '.obd'), { recursive: true });
  });
  after(() => rmSync(tmpDir, { recursive: true, force: true }));

  it('appendEvent creates events.jsonl and writes a JSON line', () => {
    appendEvent(tmpDir, 'loop_started', { contract: 'test', outcomes: 3 });
    assert.ok(existsSync(join(tmpDir, '.obd', 'events.jsonl')));
    const content = readFileSync(join(tmpDir, '.obd', 'events.jsonl'), 'utf8');
    assert.ok(content.includes('loop_started'));
    assert.ok(content.includes('test'));
  });

  it('appendEvent includes ts field', () => {
    const events = readAllEvents(tmpDir);
    assert.ok(events[0].ts);
    assert.doesNotThrow(() => new Date(events[0].ts));
  });

  it('readAllEvents returns all appended events in order', () => {
    appendEvent(tmpDir, 'builder_started', { id: 'O1', mode: 'solo', complexity_score: 0.3 });
    appendEvent(tmpDir, 'verifier_started', { id: 'O1', verify: 'echo ok' });
    const events = readAllEvents(tmpDir);
    assert.equal(events.length, 3);
    assert.equal(events[0].event, 'loop_started');
    assert.equal(events[1].event, 'builder_started');
    assert.equal(events[2].event, 'verifier_started');
  });

  it('readAllEvents returns [] when file does not exist', () => {
    const empty = mkdtempSync(join(tmpdir(), 'obd-ev-empty-'));
    mkdirSync(join(empty, '.obd'));
    try {
      assert.deepEqual(readAllEvents(empty), []);
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });

  it('appended events include all data fields', () => {
    const events = readAllEvents(tmpDir);
    const builder = events.find(e => e.event === 'builder_started');
    assert.equal(builder.id, 'O1');
    assert.equal(builder.mode, 'solo');
    assert.equal(builder.complexity_score, 0.3);
  });
});

describe('CLAUDE.md event logging section', () => {
  it('CLAUDE.md template includes event logging instructions', async () => {
    const { CLAUDE_MD } = await import('../src/templates/claudeMd.js');
    assert.ok(CLAUDE_MD.includes('Event Logging'));
    assert.ok(CLAUDE_MD.includes('events.jsonl'));
  });

  it('CLAUDE.md includes all required event types', async () => {
    const { CLAUDE_MD } = await import('../src/templates/claudeMd.js');
    const required = [
      'loop_started', 'outcome_started', 'builder_started',
      'worker_spawned', 'worker_done', 'builder_done',
      'verifier_started', 'verdict', 'failure_reasoner_started',
      'new_strategy', 'outcome_done', 'escalated', 'loop_done'
    ];
    required.forEach(ev => assert.ok(CLAUDE_MD.includes(ev), 'Missing event: ' + ev));
  });
});
