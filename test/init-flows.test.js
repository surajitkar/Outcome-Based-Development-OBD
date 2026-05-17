import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { init } from '../src/commands/init.js';

// Runs init in tmpDir with Obsidian and GitHub disabled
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

describe('init — settings.json permissions', () => {
  let tmpDir;
  before(() => { tmpDir = mkdtempSync(join(tmpdir(), 'obd-flow-')); });
  after(() => rmSync(tmpDir, { recursive: true, force: true }));

  it('always writes .claude/settings.json with permissions', async () => {
    await runInit(tmpDir, 'FlowTest');
    const settings = JSON.parse(readFileSync(join(tmpDir, '.claude', 'settings.json'), 'utf8'));
    assert.ok(settings.permissions);
    assert.ok(Array.isArray(settings.permissions.allow));
    assert.ok(settings.permissions.allow.includes('Bash(*)'));
  });

  it('settings.json does not contain mcpServers', async () => {
    const settings = JSON.parse(readFileSync(join(tmpDir, '.claude', 'settings.json'), 'utf8'));
    assert.equal(settings.mcpServers, undefined);
  });

  it('no .mcp.json created without GitHub', async () => {
    assert.equal(existsSync(join(tmpDir, '.mcp.json')), false);
  });

  it('no settings.local.json created without Obsidian', async () => {
    assert.equal(existsSync(join(tmpDir, '.claude', 'settings.local.json')), false);
  });

  it('scaffolds drafter.md agent', async () => {
    assert.ok(existsSync(join(tmpDir, '.claude', 'agents', 'drafter.md')));
  });

  it('builder.md includes Agent tool', async () => {
    const builder = readFileSync(join(tmpDir, '.claude', 'agents', 'builder.md'), 'utf8');
    assert.ok(builder.includes('- Agent'));
  });
});

describe('init — GitHub flow (simulated)', () => {
  let tmpDir;

  before(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'obd-github-flow-'));

    // Simulate: init ran, then GitHub was enabled manually
    // (we can't easily simulate the readline prompt in tests,
    // so we test the underlying functions directly)
    await runInit(tmpDir, 'GHTest');

    // Manually apply what the GitHub branch of init does
    const { mcpJson } = await import('../src/core/obsidian.js');
    const { readFileSync: rfs, writeFileSync: wfs } = await import('node:fs');

    writeFileSync(join(tmpDir, '.mcp.json'), mcpJson({ github: true }));

    const contract = rfs(join(tmpDir, 'contract.yaml'), 'utf8').replace(
      /^# tracker: github.*$/m,
      `tracker:\n  type: github\n  repo: myorg/myrepo`
    );
    wfs(join(tmpDir, 'contract.yaml'), contract);
  });

  after(() => rmSync(tmpDir, { recursive: true, force: true }));

  it('creates .mcp.json with github server', () => {
    assert.ok(existsSync(join(tmpDir, '.mcp.json')));
    const mcp = JSON.parse(readFileSync(join(tmpDir, '.mcp.json'), 'utf8'));
    assert.ok(mcp.mcpServers.github);
  });

  it('.mcp.json token is env var reference not literal', () => {
    const mcp = JSON.parse(readFileSync(join(tmpDir, '.mcp.json'), 'utf8'));
    assert.match(mcp.mcpServers.github.env.GITHUB_PERSONAL_ACCESS_TOKEN, /^\$\{.+\}$/);
  });

  it('contract.yaml has tracker.repo set', () => {
    const contract = readFileSync(join(tmpDir, 'contract.yaml'), 'utf8');
    assert.ok(contract.includes('repo: myorg/myrepo'));
  });

  it('.claude/settings.json still has only permissions (not MCP)', () => {
    const settings = JSON.parse(readFileSync(join(tmpDir, '.claude', 'settings.json'), 'utf8'));
    assert.equal(settings.mcpServers, undefined);
  });
});

describe('init — Obsidian flow (simulated)', () => {
  let tmpDir;
  let fakeVault;

  before(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'obd-obs-flow-'));
    fakeVault = mkdtempSync(join(tmpdir(), 'fake-vault-'));
    mkdirSync(join(fakeVault, '.obsidian'), { recursive: true });

    await runInit(tmpDir, 'ObsTest');

    // Manually apply what the Obsidian branch of init does
    const { localSettings, scaffoldVault } = await import('../src/core/obsidian.js');
    const { writeFileSync: wfs, readFileSync: rfs } = await import('node:fs');
    const { join: pjoin, dirname } = await import('node:path');

    const localPath = pjoin(tmpDir, '.claude', 'settings.local.json');
    wfs(localPath, localSettings({ obsidian: true }));

    scaffoldVault(fakeVault, 'ObsTest', [{ id: 'O1', description: 'First', verify: '' }]);

    const contract = rfs(pjoin(tmpDir, 'contract.yaml'), 'utf8').replace(
      /^# obsidian:.*\n#.*vault:.*\n#.*folder:.*$/m,
      `obsidian:\n  vault: ${fakeVault}\n  folder: obd/ObsTest`
    );
    wfs(pjoin(tmpDir, 'contract.yaml'), contract);
  });

  after(() => {
    rmSync(tmpDir, { recursive: true, force: true });
    rmSync(fakeVault, { recursive: true, force: true });
  });

  it('creates .claude/settings.local.json with obsidian MCP', () => {
    assert.ok(existsSync(join(tmpDir, '.claude', 'settings.local.json')));
    const local = JSON.parse(readFileSync(join(tmpDir, '.claude', 'settings.local.json'), 'utf8'));
    assert.ok(local.mcpServers.obsidian);
  });

  it('settings.local.json does not have permissions block', () => {
    const local = JSON.parse(readFileSync(join(tmpDir, '.claude', 'settings.local.json'), 'utf8'));
    assert.equal(local.permissions, undefined);
  });

  it('contract.yaml has obsidian.vault set', () => {
    const contract = readFileSync(join(tmpDir, 'contract.yaml'), 'utf8');
    assert.ok(contract.includes('vault:'));
    assert.ok(contract.includes('obd/ObsTest'));
  });

  it('scaffolds State.md in vault', () => {
    assert.ok(existsSync(join(fakeVault, 'obd', 'ObsTest', 'State.md')));
  });

  it('scaffolds outcome md files in vault', () => {
    assert.ok(existsSync(join(fakeVault, 'obd', 'ObsTest', 'outcomes', 'O1.md')));
  });
});
