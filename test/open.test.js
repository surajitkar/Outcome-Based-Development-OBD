import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { open } from '../src/commands/open.js';

function writeContract(dir, extra = '') {
  mkdirSync(join(dir, '.obd'), { recursive: true });
  writeFileSync(join(dir, 'contract.yaml'), `name: OpenTest\n${extra}`);
}

describe('obd open', () => {
  let tmpDir;
  before(() => { tmpDir = mkdtempSync(join(tmpdir(), 'obd-open-')); });
  after(() => rmSync(tmpDir, { recursive: true, force: true }));

  it('throws when no contract.yaml found', async () => {
    const orig = process.cwd();
    const emptyDir = mkdtempSync(join(tmpdir(), 'obd-open-empty-'));
    process.chdir(emptyDir);
    try {
      await assert.rejects(() => open(), /No contract\.yaml found/);
    } finally {
      process.chdir(orig);
      rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  it('throws when obsidian not configured in contract.yaml', async () => {
    const orig = process.cwd();
    process.chdir(tmpDir);
    writeContract(tmpDir);
    try {
      await assert.rejects(() => open(), /Obsidian is not configured/);
    } finally {
      process.chdir(orig);
    }
  });

  it('throws when obsidian section is missing vault', async () => {
    const orig = process.cwd();
    const dir = mkdtempSync(join(tmpdir(), 'obd-open-nov-'));
    process.chdir(dir);
    writeContract(dir, 'obsidian:\n  folder: obd/test\n');
    try {
      await assert.rejects(() => open(), /Obsidian is not configured/);
    } finally {
      process.chdir(orig);
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
