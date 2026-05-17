import { existsSync, appendFileSync, readFileSync, watchFile, unwatchFile } from 'node:fs';
import { join } from 'node:path';

const EVENTS_FILE = '.obd/events.jsonl';

/** Append a structured event to .obd/events.jsonl */
export function appendEvent(cwd, type, data = {}) {
  const path = join(cwd, EVENTS_FILE);
  const event = JSON.stringify({ ts: new Date().toISOString(), event: type, ...data });
  appendFileSync(path, event + '\n');
}

/** Read all events from .obd/events.jsonl. Returns [] if file doesn't exist. */
export function readAllEvents(cwd) {
  const path = join(cwd, EVENTS_FILE);
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => { try { return JSON.parse(line); } catch { return null; } })
    .filter(Boolean);
}

/**
 * Watch .obd/events.jsonl for new lines.
 * Calls onEvent(parsedEvent) for each new line appended.
 * Returns a stop() function.
 */
export function watchEvents(cwd, onEvent) {
  const path = join(cwd, EVENTS_FILE);
  let lastSize = existsSync(path) ? readFileSync(path).length : 0;

  watchFile(path, { interval: 250 }, () => {
    if (!existsSync(path)) return;
    const content = readFileSync(path, 'utf8');
    const newContent = content.slice(lastSize);
    lastSize = content.length;
    newContent.split('\n').filter(Boolean).forEach(line => {
      try { onEvent(JSON.parse(line)); } catch {}
    });
  });

  return () => unwatchFile(path);
}
