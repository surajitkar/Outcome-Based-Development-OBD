#!/usr/bin/env node
import { init } from './commands/init.js';
import { update } from './commands/update.js';
import { mode } from './commands/mode.js';
import { draft } from './commands/draft.js';
import { run } from './commands/run.js';
import { status } from './commands/status.js';
import { verify } from './commands/verify.js';
import { reset } from './commands/reset.js';
import { open } from './commands/open.js';
import { serve } from './commands/serve.js';

const [,, command, ...args] = process.argv;

const commands = { init, update, mode, draft, run, status, verify, reset, open, serve };

if (!command || command === '--help' || command === '-h') {
  console.log(`OBD — Outcome-Based Development CLI

Usage: obd <command> [args]

Commands:
  init [name]            Scaffold OBD files in current directory
  update                 Refresh framework files to latest version (preserves contract + state)
  mode [solo|coord.|default]  Force Builder mode for this project (overrides all flags)
  draft                  Let Claude interview you and write contract.yaml
  draft --issue <n>      Pull GitHub issue #n and use it to write contract.yaml
  draft --godspeed       Autonomous mode (no permission prompts)
  run                    Start the OBD build loop
  run --godspeed         Same, fully autonomous (no permission prompts)
  status                 Show outcome progress from .obd/state.json
  verify <id>            Run the verify command for a specific outcome
  reset <id>             Clear attempt history for an outcome
  open                   Open the OBD State.md in Obsidian
  serve                  Start real-time dashboard at http://localhost:4242
  serve --port=<n>       Same on a custom port
`);
  process.exit(0);
}

if (command === '--version' || command === '-v') {
  const pkg = JSON.parse(
    (await import('node:fs')).readFileSync(
      new URL('../package.json', import.meta.url), 'utf8'
    )
  );
  console.log(pkg.version);
  process.exit(0);
}

if (!commands[command]) {
  console.error(`Unknown command: ${command}`);
  console.error(`Run 'obd --help' for usage.`);
  process.exit(1);
}

try {
  await commands[command](args);
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
