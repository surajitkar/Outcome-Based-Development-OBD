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
    assert.equal(result.mcpServers.obsidian.command, 'npx');
    assert.ok(result.mcpServers.obsidian.args.includes('mcp-remote'));
  });

  it('obsidian points to localhost', () => {
    const result = JSON.parse(localSettings({ obsidian: true }));
    const args = result.mcpServers.obsidian.args.join(' ');
    assert.match(args, /localhost/);
  });

  it('does not include permissions block', () => {
    const result = JSON.parse(localSettings({ obsidian: true }));
    assert.equal(result.permissions, undefined);
  });
});
