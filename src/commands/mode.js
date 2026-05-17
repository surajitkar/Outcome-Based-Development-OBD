import { existsSync, writeFileSync, readFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';

const VALID = ['solo', 'coordinator'];

export async function mode([value]) {
  const cwd = process.cwd();
  const modeFile = join(cwd, '.obd', 'builder_mode');

  // No arg → show current
  if (!value) {
    if (existsSync(modeFile)) {
      const current = readFileSync(modeFile, 'utf8').trim();
      console.log(`\nProject builder mode: ${current}`);
      console.log('  All outcomes will be built in this mode.');
      console.log('  Run `obd mode default` to clear (falls back to solo).\n');
    } else {
      console.log('\nProject builder mode: (not set — defaults to solo)\n');
    }
    return;
  }

  // Clear
  if (value === 'default' || value === 'clear' || value === 'unset') {
    if (existsSync(modeFile)) {
      unlinkSync(modeFile);
      console.log('\nCleared project builder mode. Builder will use solo (default).\n');
    } else {
      console.log('\nProject builder mode was already unset.\n');
    }
    return;
  }

  // Set
  if (!VALID.includes(value)) {
    throw new Error(
      `Invalid mode: "${value}".\n` +
      `Valid values: ${VALID.join(', ')}, default`
    );
  }

  mkdirSync(dirname(modeFile), { recursive: true });
  writeFileSync(modeFile, value + '\n');
  console.log(`\nProject builder mode set: ${value}`);
  console.log('  All outcomes will now be built in this mode.');
  console.log('  Run `obd mode default` to clear (falls back to solo).\n');
}
