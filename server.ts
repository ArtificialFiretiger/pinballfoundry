import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createMcpRouter } from './server/mcp.ts';
import { workspaceStore } from './server/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  // MCP API endpoints (Streamable HTTP + Legacy SSE)
  app.use('/api', createMcpRouter());

  // Live two-way workspace sync endpoints for browser editor UI
  app.get('/api/table/state', (_req, res) => {
    res.json(workspaceStore.getSnapshot());
  });

  app.post('/api/table/state', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid table sync payload' });
      return;
    }
    const snap = workspaceStore.syncFromBrowser({
      table: body.table,
      savedTables: body.savedTables,
      decalLibrary: body.decalLibrary,
      soundLibrary: body.soundLibrary,
      clientId: typeof body.clientId === 'string' ? body.clientId : undefined,
    });
    res.json({ version: snap.version });
  });

  app.get('/api/table/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(
      `event: table\ndata: ${JSON.stringify(workspaceStore.getSnapshot())}\n\n`
    );

    const unsubscribe = workspaceStore.subscribe((snapshot) => {
      res.write(`event: table\ndata: ${JSON.stringify(snapshot)}\n\n`);
    });

    const keepalive = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepalive);
      unsubscribe();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Pinball Foundry server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
