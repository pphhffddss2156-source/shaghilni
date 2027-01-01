import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import 'dotenv/config';
import { createApiApp } from './server/app.ts';
import { db } from './server/db.ts';

async function startServer() {
  const app = createApiApp();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd && !process.env.DATA_DIR) {
    console.warn(
      'SHAGHILNI warning: DATA_DIR is not set in production. Point DATA_DIR to a mounted persistent disk (e.g. /var/data) to preserve SQLite data and uploads across restarts.'
    );
  }

  app.get('/sw.js', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    res.type('application/javascript; charset=utf-8');
    next();
  });

  app.get('/manifest.json', (_req, res, next) => {
    res.type('application/manifest+json; charset=utf-8');
    next();
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`SHAGHILNI server listening on http://localhost:${port}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`SHAGHILNI received ${signal}, shutting down gracefully...`);
    server.close(() => {
      try {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
        db.close();
      } catch {
        // ignore if already closed
      }
      process.exit(0);
    });
    setTimeout(() => {
      try {
        db.close();
      } catch {
        // ignore
      }
      process.exit(0);
    }, 8000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start SHAGHILNI server:', err);
  process.exit(1);
});
