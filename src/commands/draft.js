import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { loadContract } from '../core/index.js';

export async function draft(args = []) {
  const godspeed = args.includes('--godspeed');
  const issueIdx = args.findIndex(a => a === '--issue');
  const issueNumber = issueIdx !== -1 ? args[issueIdx + 1] : null;

  const cwd = process.cwd();

  if (!existsSync(`${cwd}/contract.yaml`)) {
    throw new Error('No contract.yaml found. Run: obd init first');
  }

  if (issueNumber && !process.env.GITHUB_PERSONAL_ACCESS_TOKEN) {
    throw new Error(
      'GITHUB_PERSONAL_ACCESS_TOKEN is not set.\n' +
      'Export it in your shell before running obd draft --issue.'
    );
  }

  console.log('\nStarting OBD drafter...');
  if (issueNumber) {
    const contract = loadContract(`${cwd}/contract.yaml`);
    const repo = contract.tracker?.repo;
    if (!repo) {
      throw new Error(
        'No tracker.repo found in contract.yaml.\n' +
        'Run obd init in a GitHub repo to configure it automatically.'
      );
    }
    console.log(`  Pulling issue #${issueNumber} from ${repo}`);
  }
  if (godspeed) console.log('  Godspeed mode — fully autonomous.');
  console.log('');

  const issuePart = issueNumber
    ? `Fetch GitHub issue #${issueNumber} from this repo using the GitHub MCP tool. Use the issue title, description, and acceptance criteria as the source of truth for the outcomes. `
    : '';

  const trigger = `${issuePart}Run the drafter agent. Read the existing codebase, ${issueNumber ? 'use the issue details to define outcomes,' : 'ask me what I want to build,'} then write contract.yaml with real machine-verifiable outcomes. When done, show me a summary and ask if I want to start building.`;

  const claudeArgs = godspeed
    ? ['--dangerously-skip-permissions', trigger]
    : [trigger];

  const child = spawn('claude', claudeArgs, { stdio: 'inherit', cwd });
  child.on('error', err => {
    if (err.code === 'ENOENT') {
      console.error('Error: claude CLI not found. Install Claude Code first: https://claude.ai/code');
    } else {
      console.error(`Error launching claude: ${err.message}`);
    }
    process.exit(1);
  });
  child.on('exit', code => process.exit(code ?? 0));
}
