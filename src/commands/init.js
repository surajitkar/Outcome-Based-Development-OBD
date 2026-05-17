import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { CONTRACT_YAML, CLAUDE_MD, BUILDER_MD, VERIFIER_MD, FAILURE_REASONER_MD, DRAFTER_MD, HOOK_LOG_AGENT_START } from '../templates/index.js';
import {
  initialState, initialMemory,
  detectVault, promptYesNo, scaffoldVault,
  claudeSettings, mcpJson, localSettings,
  detectGitHubRepo,
} from '../core/index.js';

export async function init([name]) {
  const cwd = process.cwd();
  const projectName = name ?? cwd.split('/').pop();
  const today = new Date().toISOString().slice(0, 10);

  const contractPath = join(cwd, 'contract.yaml');
  const settingsPath = join(cwd, '.claude', 'settings.json');

  const files = {
    [contractPath]: CONTRACT_YAML.replace(/{name}/g, projectName).replace('{date}', today),
    [join(cwd, 'CLAUDE.md')]: CLAUDE_MD,
    [join(cwd, '.claude', 'agents', 'builder.md')]: BUILDER_MD,
    [join(cwd, '.claude', 'agents', 'verifier.md')]: VERIFIER_MD,
    [join(cwd, '.claude', 'agents', 'failure-reasoner.md')]: FAILURE_REASONER_MD,
    [join(cwd, '.claude', 'agents', 'drafter.md')]: DRAFTER_MD,
    [join(cwd, '.obd', 'state.json')]: JSON.stringify(initialState(projectName), null, 2),
    [join(cwd, '.obd', 'memory.json')]: JSON.stringify(initialMemory(), null, 2),
    [join(cwd, '.obd', 'events.jsonl')]: '',
    [join(cwd, '.claude', 'hooks', 'log-agent-start.js')]: HOOK_LOG_AGENT_START,
    // .claude/settings.json — permissions + hooks, safe to commit
    [settingsPath]: claudeSettings(),
  };

  const conflicts = Object.keys(files).filter(existsSync);
  if (conflicts.length) {
    throw new Error(
      'Some files already exist (delete them first or use a different directory):\n' +
      conflicts.map(f => `  ${f}`).join('\n')
    );
  }

  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }

  console.log(`\nOBD initialised: ${projectName}`);
  console.log('  Files created:');
  for (const path of Object.keys(files)) {
    console.log(`    ${path.replace(cwd + '/', '')}`);
  }
  console.log('  Tool permissions pre-approved in .claude/settings.json');

  // GitHub Issues MCP — detect if we're in a GitHub repo
  const githubRepo = process.env.OBD_NO_OBSIDIAN ? null : detectGitHubRepo();
  if (githubRepo) {
    console.log(`\nDetected GitHub repo: ${githubRepo}`);
    const yes = await promptYesNo('Enable GitHub Issues integration?');
    if (yes) {
      // Write .mcp.json (project-level, committed — token is env var ref)
      const mcpPath = join(cwd, '.mcp.json');
      writeFileSync(mcpPath, mcpJson({ github: true }));
      console.log(`  GitHub MCP written to .mcp.json`);

      // Write tracker into contract.yaml
      const updated = readFileSync(contractPath, 'utf8').replace(
        /^# tracker: github.*$/m,
        `tracker:\n  type: github\n  repo: ${githubRepo}`
      );
      writeFileSync(contractPath, updated);
      console.log(`  Repo ${githubRepo} written to contract.yaml`);
      console.log(`  Set GITHUB_PERSONAL_ACCESS_TOKEN in your env before obd draft --issue`);
    }
  }

  // Obsidian — local only (localhost), goes in settings.local.json
  const vault = process.env.OBD_NO_OBSIDIAN ? null : detectVault();
  if (vault) {
    console.log(`\nFound Obsidian vault at: ${vault}`);
    const yes = await promptYesNo('Add OBD integration?');
    if (yes) {
      const placeholderOutcomes = [{ id: 'O1', description: 'First outcome', verify: '' }];
      const obsidianFolder = scaffoldVault(vault, projectName, placeholderOutcomes);
      console.log(`  Obsidian folder created: ${obsidianFolder}`);

      // .claude/settings.local.json — local only, gitignored
      const localPath = join(cwd, '.claude', 'settings.local.json');
      writeFileSync(localPath, localSettings({ obsidian: true }));
      console.log(`  Obsidian MCP written to .claude/settings.local.json (local only)`);

      // Write vault path into contract.yaml
      const relativeFolder = `obd/${projectName}`;
      const updated = readFileSync(contractPath, 'utf8').replace(
        /^# obsidian:.*\n#.*vault:.*\n#.*folder:.*$/m,
        `obsidian:\n  vault: ${vault}\n  folder: ${relativeFolder}`
      );
      writeFileSync(contractPath, updated);
      console.log(`  Vault path written to contract.yaml`);
      console.log(`  Run 'obd open' to view progress in Obsidian`);
    }
  }

  console.log('\n  Next steps:');
  console.log('    obd draft                — let Claude build contract.yaml for you');
  console.log('    obd draft --issue <n>    — pull a GitHub issue and build from it');
  console.log('    obd run --godspeed       — start building, fully autonomous\n');
}
