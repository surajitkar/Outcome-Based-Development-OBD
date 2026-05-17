import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { claudeSettings, mcpJson, localSettings } from '../src/core/obsidian.js';

describe('claudeSettings', () => {
  it('returns permissions only — no mcpServers', () => {
    const result = JSON.parse(claudeSettings());
    assert.ok(result.permissions);
    assert.ok(Array.isArray(result.permissions.allow));
    assert.ok(result.permissions.allow.includes('Bash(*)'));
    assert.ok(result.permissions.allow.includes('Read(*)'));
    assert.ok(result.permissions.allow.includes('Write(*)'));
    assert.equal(result.mcpServers, undefined);
  });
});

describe('mcpJson', () => {
  it('returns null when no integrations enabled', () => {
    assert.equal(mcpJson(), null);
    assert.equal(mcpJson({}), null);
    assert.equal(mcpJson({ github: false }), null);
  });

  it('includes github MCP server when github=true', () => {
    const result = JSON.parse(mcpJson({ github: true }));
    assert.ok(result.mcpServers.github);
    assert.equal(result.mcpServers.github.command, 'npx');
    assert.ok(result.mcpServers.github.args.includes('@modelcontextprotocol/server-github'));
    assert.ok(result.mcpServers.github.env.GITHUB_PERSONAL_ACCESS_TOKEN);
  });

  it('token is an env var reference, not a literal value', () => {
    const result = JSON.parse(mcpJson({ github: true }));
    const token = result.mcpServers.github.env.GITHUB_PERSONAL_ACCESS_TOKEN;
    assert.match(token, /^\$\{.+\}$/);
  });
});

describe('localSettings', () => {
  it('returns null when no integrations enabled', () => {
    assert.equal(localSettings(), null);
    assert.equal(localSettings({}), null);
    assert.equal(localSettings({ obsidian: false }), null);
  });

  it('includes obsidian MCP server when obsidian=true', () => {
    const result = JSON.parse(localSettings({ obsidian: true }));
    assert.ok(result.mcpServers.obsidian);
    assert.equal(result.mcpServers.obsidian.type, 'http');
  });

  it('obsidian points to local REST API endpoint', () => {
    const result = JSON.parse(localSettings({ obsidian: true }));
    assert.match(result.mcpServers.obsidian.url, /127\.0\.0\.1:27124/);
  });

  it('obsidian config includes Bearer authorization header', () => {
    const result = JSON.parse(localSettings({ obsidian: true }));
    const auth = result.mcpServers.obsidian.headers?.Authorization;
    assert.match(auth, /^Bearer /);
  });

  it('accepts a custom Obsidian token', () => {
    const result = JSON.parse(localSettings({ obsidian: true, obsidianToken: 'abc123' }));
    assert.equal(result.mcpServers.obsidian.headers.Authorization, 'Bearer abc123');
  });

  it('uses placeholder token when none provided', () => {
    const result = JSON.parse(localSettings({ obsidian: true }));
    assert.match(result.mcpServers.obsidian.headers.Authorization, /REPLACE_WITH_TOKEN/);
  });

  it('does not include permissions block', () => {
    const result = JSON.parse(localSettings({ obsidian: true }));
    assert.equal(result.permissions, undefined);
  });
});
