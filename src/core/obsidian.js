import { existsSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { createInterface } from 'node:readline';
import { githubMcpConfig } from './github.js';

const SEARCH_ROOTS = [
  join(homedir(), 'Documents'),
  homedir(),
  join(homedir(), 'Library', 'Mobile Documents', 'iCloud~md~obsidian', 'Documents'),
];

/** Returns the first directory that contains a .obsidian folder, or null. */
export function detectVault() {
  for (const root of SEARCH_ROOTS) {
    if (!existsSync(root)) continue;
    try {
      const entries = readdirSync(root, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const candidate = join(root, entry.name);
        if (existsSync(join(candidate, '.obsidian'))) return candidate;
      }
    } catch {
      // permission denied or other fs error — skip
    }
  }
  return null;
}

/** Prompts the user with a yes/no question. Returns Promise<boolean>. */
export function promptYesNo(question) {
  return new Promise(resolve => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question(`${question} (y/n) `, answer => {
      rl.close();
      resolve(answer.trim().toLowerCase() === 'y');
    });
  });
}

/**
 * Creates the Obsidian folder structure for the project.
 * {vault}/obd/{projectName}/State.md
 * {vault}/obd/{projectName}/outcomes/{id}.md  (one per outcome)
 */
export function scaffoldVault(vaultPath, projectName, outcomes) {
  const folder = join(vaultPath, 'obd', projectName);
  const outcomesDir = join(folder, 'outcomes');
  mkdirSync(outcomesDir, { recursive: true });

  writeFileSync(join(folder, 'State.md'), buildStateMd(projectName, outcomes));

  for (const outcome of outcomes) {
    writeFileSync(
      join(outcomesDir, `${outcome.id}.md`),
      buildOutcomeMd(outcome)
    );
  }

  return folder;
}

/**
 * Builds .claude/settings.json — permissions + event-logging hooks.
 * Committed to git, shared with the whole team.
 */
export function claudeSettings() {
  return JSON.stringify({
    permissions: {
      allow: ['Bash(*)', 'Read(*)', 'Write(*)', 'Edit(*)', 'Glob(*)', 'Grep(*)'],
    },
    hooks: {
      PreToolUse: [
        {
          matcher: 'Task',
          hooks: [
            {
              type: 'command',
              command: 'node .claude/hooks/log-agent-start.js',
            },
          ],
        },
      ],
    },
  }, null, 2);
}

/**
 * Builds .mcp.json — project-level MCP servers.
 * Committed to git. Safe because tokens are env var references, not values.
 */
export function mcpJson({ github = false } = {}) {
  const mcpServers = {};
  if (github) mcpServers.github = githubMcpConfig();
  return Object.keys(mcpServers).length
    ? JSON.stringify({ mcpServers }, null, 2)
    : null;
}

/**
 * Builds .claude/settings.local.json — local-only MCP servers.
 * Gitignored. Used for Obsidian since it runs on localhost with a per-machine token.
 *
 * Obsidian config uses the Local REST API plugin's HTTPS endpoint.
 * The Bearer token is unique per Obsidian install — find it in:
 *   Obsidian → Settings → Local REST API → API Key
 * Token defaults to a placeholder the user must replace.
 */
export function localSettings({ obsidian = false, obsidianToken = 'REPLACE_WITH_TOKEN_FROM_OBSIDIAN_REST_API_PLUGIN' } = {}) {
  const mcpServers = {};
  if (obsidian) {
    mcpServers.obsidian = {
      type: 'http',
      url: 'https://127.0.0.1:27124/mcp',
      headers: {
        Authorization: `Bearer ${obsidianToken}`,
      },
    };
  }
  return Object.keys(mcpServers).length
    ? JSON.stringify({ mcpServers }, null, 2)
    : null;
}

function buildStateMd(projectName, outcomes) {
  const rows = outcomes.map(o =>
    `| ${o.id} | ${o.description} | ○ pending | 0 |`
  ).join('\n');

  return `# OBD State — ${projectName}

> Auto-updated by the OBD orchestrator loop.

| ID | Description | Status | Attempts |
|----|-------------|--------|----------|
${rows}
`;
}

function buildOutcomeMd(outcome) {
  return `# ${outcome.id} — ${outcome.description}

**Verify:** \`${outcome.verify || 'not set'}\`
**Status:** ○ pending
**Attempts:** 0

## Attempt History

_No attempts yet._
`;
}
