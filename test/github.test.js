import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectGitHubRepo, githubMcpConfig } from '../src/core/github.js';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execSync } from 'node:child_process';

describe('detectGitHubRepo', () => {
  it('returns null when not in a git repo', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'obd-github-'));
    const orig = process.cwd();
    try {
      process.chdir(tmp);
      assert.equal(detectGitHubRepo(), null);
    } finally {
      process.chdir(orig);
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('returns owner/repo from https remote', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'obd-github-'));
    const orig = process.cwd();
    try {
      process.chdir(tmp);
      execSync('git init', { stdio: 'pipe' });
      execSync('git remote add origin https://github.com/myorg/myrepo.git', { stdio: 'pipe' });
      assert.equal(detectGitHubRepo(), 'myorg/myrepo');
    } finally {
      process.chdir(orig);
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('returns owner/repo from SSH remote', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'obd-github-'));
    const orig = process.cwd();
    try {
      process.chdir(tmp);
      execSync('git init', { stdio: 'pipe' });
      execSync('git remote add origin git@github.com:myorg/myrepo.git', { stdio: 'pipe' });
      assert.equal(detectGitHubRepo(), 'myorg/myrepo');
    } finally {
      process.chdir(orig);
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('returns null for non-GitHub remotes', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'obd-github-'));
    const orig = process.cwd();
    try {
      process.chdir(tmp);
      execSync('git init', { stdio: 'pipe' });
      execSync('git remote add origin https://gitlab.com/myorg/myrepo.git', { stdio: 'pipe' });
      assert.equal(detectGitHubRepo(), null);
    } finally {
      process.chdir(orig);
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('handles repos without .git suffix', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'obd-github-'));
    const orig = process.cwd();
    try {
      process.chdir(tmp);
      execSync('git init', { stdio: 'pipe' });
      execSync('git remote add origin https://github.com/myorg/myrepo', { stdio: 'pipe' });
      assert.equal(detectGitHubRepo(), 'myorg/myrepo');
    } finally {
      process.chdir(orig);
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('githubMcpConfig', () => {
  it('returns correct npx command structure', () => {
    const config = githubMcpConfig();
    assert.equal(config.command, 'npx');
    assert.ok(Array.isArray(config.args));
    assert.ok(config.args.includes('@modelcontextprotocol/server-github'));
  });

  it('includes GITHUB_PERSONAL_ACCESS_TOKEN env var reference', () => {
    const config = githubMcpConfig();
    assert.ok(config.env.GITHUB_PERSONAL_ACCESS_TOKEN);
    assert.match(config.env.GITHUB_PERSONAL_ACCESS_TOKEN, /^\$\{.+\}$/);
  });
});
