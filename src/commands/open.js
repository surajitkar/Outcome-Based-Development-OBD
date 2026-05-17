import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { basename } from 'node:path';
import { loadContract } from '../core/index.js';

export async function open() {
  const cwd = process.cwd();

  if (!existsSync(`${cwd}/contract.yaml`)) {
    throw new Error('No contract.yaml found. Run: obd init');
  }

  const contract = loadContract(`${cwd}/contract.yaml`);
  const obsidian = contract.obsidian;

  if (!obsidian?.vault || !obsidian?.folder) {
    throw new Error(
      'Obsidian is not configured in contract.yaml.\n' +
      'Run obd init in a directory where an Obsidian vault is detected, or\n' +
      'add an obsidian: section to contract.yaml manually.'
    );
  }

  const vaultName = basename(obsidian.vault);
  const filePath = `${obsidian.folder}/State.md`;

  // Obsidian URI scheme: obsidian://open?vault=VaultName&file=path/to/file
  const uri = `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${encodeURIComponent(filePath)}`;

  console.log(`Opening Obsidian: ${obsidian.vault}/${filePath}`);

  // macOS: open, Linux: xdg-open, Windows: start
  const opener = process.platform === 'win32' ? 'start'
    : process.platform === 'linux' ? 'xdg-open'
    : 'open';

  const child = spawn(opener, [uri], { stdio: 'ignore', detached: true });
  child.unref();
}
