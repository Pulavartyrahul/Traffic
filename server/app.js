import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApiRouter } from './routes/api.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp(db, config) {
  const app = express();

  app.disable('x-powered-by');

  // Lightweight security & CORS headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Access-Control-Allow-Origin', config.corsOrigin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  });

  // Strict request body size limit
  app.use(express.json({ limit: config.jsonLimit || '256kb' }));

  app.use('/api', createApiRouter(db));
  app.use('/api', notFoundHandler);

  // Serve built React static bundle in production when dist exists
  if (config.isProduction && config.distDir && fs.existsSync(config.distDir)) {
    app.use(express.static(config.distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(config.distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
