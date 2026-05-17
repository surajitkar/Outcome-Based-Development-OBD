import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { CLAUDE_MD, BUILDER_MD, VERIFIER_MD, FAILURE_REASONER_MD, DRAFTER_MD, HOOK_LOG_AGENT_START } from '../templates/index.js';
import { claudeSettings } from '../core/index.js';

/**
 * Updates OBD framework files to the latest version.
 * Overwrites: agent files, CLAUDE.md, .claude/settings.json (framework-owned)
 * Creates if missing: .obd/events.jsonl, new agent files
 * Preserves: contract.yaml, state.json, memory.json, settings.local.json, .mcp.json
 */
export async function update() {
  const cwd = process.cwd();

  if (!existsSync(join(cwd, 'contract.yaml'))) {
    throw new Error(
      'No contract.yaml found — this does not look like an OBD project.\n' +
      'Run `obd init` first to scaffold a new project.'
    );
  }

  // Framework files — always written (overwrite if present, create if not)
  const frameworkFiles = {
    [join(cwd, 'CLAUDE.md')]: CLAUDE_MD,
    [join(cwd, '.claude', 'agents', 'builder.md')]: BUILDER_MD,
    [join(cwd, '.claude', 'agents', 'verifier.md')]: VERIFIER_MD,
    [join(cwd, '.claude', 'agents', 'failure-reasoner.md')]: FAILURE_REASONER_MD,
    [join(cwd, '.claude', 'agents', 'drafter.md')]: DRAFTER_MD,
    [join(cwd, '.claude', 'hooks', 'log-agent-start.js')]: HOOK_LOG_AGENT_START,
    [join(cwd, '.claude', 'settings.json')]: claudeSettings(),
  };

  // Create-only files — never overwrite if they exist with content
  const createOnlyFiles = {
    [join(cwd, '.obd', 'events.jsonl')]: '',
  };

  // User files that must be preserved — verify they exist but never touch
  const preservedFiles = [
    join(cwd, 'contract.yaml'),
    join(cwd, '.obd', 'state.json'),
    join(cwd, '.obd', 'memory.json'),
    join(cwd, '.claude', 'settings.local.json'),
    join(cwd, '.mcp.json'),
  ];

  const updated = [];
  const created = [];
  const preserved = [];

  // Apply framework file updates
  for (const [path, content] of Object.entries(frameworkFiles)) {
    const wasPresent = existsSync(path);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    if (wasPresent) updated.push(path);
    else created.push(path);
  }

  // Apply create-only files
  for (const [path, content] of Object.entries(createOnlyFiles)) {
    if (!existsSync(path)) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, content);
      created.push(path);
    }
  }

  // Report preservation
  for (const path of preservedFiles) {
    if (existsSync(path)) preserved.push(path);
  }

  // Report
  console.log('\nOBD update complete\n');

  if (updated.length) {
    console.log('  Updated:');
    updated.forEach(p => console.log('    ' + p.replace(cwd + '/', '')));
  }

  if (created.length) {
    console.log('\n  Created (new in this OBD version):');
    created.forEach(p => console.log('    ' + p.replace(cwd + '/', '')));
  }

  if (preserved.length) {
    console.log('\n  Preserved (your files, untouched):');
    preserved.forEach(p => console.log('    ' + p.replace(cwd + '/', '')));
  }

  console.log('');
}
