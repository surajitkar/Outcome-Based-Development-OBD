import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { HOOK_LOG_AGENT_START } from '../src/templates/hookScript.js';
import { claudeSettings } from '../src/core/obsidian.js';

describe('claudeSettings hooks config', () => {
  it('includes PreToolUse hook for Task matcher', () => {
    const settings = JSON.parse(claudeSettings());
    assert.ok(settings.hooks);
    assert.ok(Array.isArray(settings.hooks.PreToolUse));
    const taskHook = settings.hooks.PreToolUse.find(h => h.matcher === 'Task');
    assert.ok(taskHook);
    assert.ok(taskHook.hooks[0].command.includes('log-agent-start.js'));
  });

  it('hook is a command-type hook', () => {
    const settings = JSON.parse(claudeSettings());
    const taskHook = settings.hooks.PreToolUse[0];
    assert.equal(taskHook.hooks[0].type, 'command');
  });
});

describe('log-agent-start hook script', () => {
  function runHook(payload, cwd) {
    const tmpHook = join(cwd, 'hook.mjs');
    writeFileSync(tmpHook, HOOK_LOG_AGENT_START);
    return spawnSync('node', [tmpHook], {
      input: JSON.stringify(payload),
      cwd,
      encoding: 'utf8',
    });
  }

  function setupProject() {
    const dir = mkdtempSync(join(tmpdir(), 'obd-hook-'));
    mkdirSync(join(dir, '.obd'), { recursive: true });
    writeFileSync(join(dir, '.obd', 'events.jsonl'), '');
    writeFileSync(join(dir, '.obd', 'state.json'), JSON.stringify({
      contract_id: 'test',
      outcomes: { O1: { status: 'pending', attempts: 0 }, O2: { status: 'in-progress', attempts: 2 } },
    }));
    return dir;
  }

  it('emits builder_started for Task tool with builder subagent', () => {
    const dir = setupProject();
    try {
      runHook({
        hook_event_name: 'PreToolUse',
        tool_name: 'Task',
        tool_input: {
          subagent_type: 'builder',
          prompt: 'Work on O1 — POST /login returns JWT',
        },
      }, dir);
      const events = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8')
        .split('\n').filter(Boolean).map(JSON.parse);
      assert.equal(events.length, 1);
      assert.equal(events[0].event, 'builder_started');
      assert.equal(events[0].id, 'O1');
      assert.equal(events[0].auto_emitted, true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('emits verifier_started for verifier subagent', () => {
    const dir = setupProject();
    try {
      runHook({
        tool_name: 'Task',
        tool_input: { subagent_type: 'verifier', prompt: 'Verify O1' },
      }, dir);
      const events = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8')
        .split('\n').filter(Boolean).map(JSON.parse);
      assert.equal(events[0].event, 'verifier_started');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('emits failure_reasoner_started for failure-reasoner subagent', () => {
    const dir = setupProject();
    try {
      runHook({
        tool_name: 'Task',
        tool_input: { subagent_type: 'failure-reasoner', prompt: 'Diagnose O2' },
      }, dir);
      const events = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8')
        .split('\n').filter(Boolean).map(JSON.parse);
      assert.equal(events[0].event, 'failure_reasoner_started');
      assert.equal(events[0].id, 'O2');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('emits drafter_started for drafter subagent', () => {
    const dir = setupProject();
    try {
      runHook({
        tool_name: 'Task',
        tool_input: { subagent_type: 'drafter', prompt: 'Draft contract' },
      }, dir);
      const events = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8')
        .split('\n').filter(Boolean).map(JSON.parse);
      assert.equal(events[0].event, 'drafter_started');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('ignores non-Task tools', () => {
    const dir = setupProject();
    try {
      runHook({
        tool_name: 'Bash',
        tool_input: { command: 'ls' },
      }, dir);
      const content = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8');
      assert.equal(content, '');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('ignores Task with unknown subagent type', () => {
    const dir = setupProject();
    try {
      runHook({
        tool_name: 'Task',
        tool_input: { subagent_type: 'general-purpose', prompt: 'Do something' },
      }, dir);
      const content = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8');
      assert.equal(content, '');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reads attempt count from state.json and increments by 1', () => {
    const dir = setupProject();
    try {
      runHook({
        tool_name: 'Task',
        tool_input: { subagent_type: 'builder', prompt: 'O2 retry' },
      }, dir);
      const events = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8')
        .split('\n').filter(Boolean).map(JSON.parse);
      assert.equal(events[0].attempt, 3); // O2 has attempts=2, next is 3
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('does not throw if state.json missing — never blocks tool call', () => {
    const dir = mkdtempSync(join(tmpdir(), 'obd-hook-nostate-'));
    mkdirSync(join(dir, '.obd'));
    writeFileSync(join(dir, '.obd', 'events.jsonl'), '');
    try {
      const result = runHook({
        tool_name: 'Task',
        tool_input: { subagent_type: 'builder', prompt: 'O1' },
      }, dir);
      assert.equal(result.status, 0);
      const events = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8')
        .split('\n').filter(Boolean).map(JSON.parse);
      assert.equal(events[0].event, 'builder_started');
      assert.equal(events[0].attempt, undefined); // no state, no attempt number
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('omits id when no outcome ID in prompt', () => {
    const dir = setupProject();
    try {
      runHook({
        tool_name: 'Task',
        tool_input: { subagent_type: 'drafter', prompt: 'Help me design something' },
      }, dir);
      const events = readFileSync(join(dir, '.obd', 'events.jsonl'), 'utf8')
        .split('\n').filter(Boolean).map(JSON.parse);
      assert.equal(events[0].id, undefined);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
