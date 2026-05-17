import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { loadContract } from '../core/index.js';

export async function run(args = []) {
  const godspeed = args.includes('--godspeed');
  const cwd = process.cwd();

  if (!existsSync(`${cwd}/contract.yaml`)) {
    throw new Error('No contract.yaml found. Run: obd init');
  }
  if (!existsSync(`${cwd}/.obd/state.json`)) {
    throw new Error('No .obd/state.json found. Run: obd init');
  }

  const contract = loadContract(`${cwd}/contract.yaml`);
  console.log(`Starting OBD session: ${contract.name}`);

  if (godspeed) {
    console.log('Godspeed mode — autonomous, no permission prompts.\n');
  } else {
    console.log('Claude Code will read CLAUDE.md and .claude/agents/ automatically.\n');
  }

  const trigger = 'Start the OBD loop. Read contract.yaml and .obd/state.json, then begin working on the next pending outcome.';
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
