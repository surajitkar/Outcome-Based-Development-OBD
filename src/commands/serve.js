import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { dashboardHtml } from '../templates/dashboardHtml.js';
import { readAllEvents, watchEvents } from '../core/events.js';
import { loadState } from '../core/state.js';
import { loadContract } from '../core/contract.js';

const DEFAULT_PORT = 4242;

export async function serve(args = []) {
  const cwd = process.cwd();
  const portArg = args.find(a => a.startsWith('--port='));
  const port = portArg ? parseInt(portArg.split('=')[1]) : DEFAULT_PORT;

  if (!existsSync(`${cwd}/contract.yaml`)) {
    throw new Error('No contract.yaml found. Run: obd init');
  }

  // All connected SSE clients
  const clients = new Set();

  // Watch event log and broadcast to all clients
  const stopWatching = watchEvents(cwd, (event) => {
    const data = 'data: ' + JSON.stringify(event) + '\n\n';
    clients.forEach(res => {
      try { res.write(data); } catch {}
    });
  });

  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');

    // Dashboard HTML
    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(dashboardHtml());
      return;
    }

    // SSE stream — live events
    if (url.pathname === '/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      res.write(':\n\n'); // SSE comment to establish connection
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }

    // API — all events (for initial timeline load)
    if (url.pathname === '/api/events') {
      const events = readAllEvents(cwd);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(events));
      return;
    }

    // API — current state
    if (url.pathname === '/api/state') {
      try {
        const state = loadState(`${cwd}/.obd/state.json`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(state));
      } catch {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ outcomes: {} }));
      }
      return;
    }

    // API — contract
    if (url.pathname === '/api/contract') {
      try {
        const contract = loadContract(`${cwd}/contract.yaml`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(contract));
      } catch {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({}));
      }
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });

  server.listen(port, '127.0.0.1', () => {
    console.log('\nOBD Dashboard running at http://localhost:' + port);
    console.log('Open in your browser while obd run is active.\n');
    console.log('Press Ctrl+C to stop.\n');
  });

  // Clean shutdown
  process.on('SIGINT', () => {
    stopWatching();
    clients.forEach(res => { try { res.end(); } catch {} });
    server.close(() => process.exit(0));
  });
}
