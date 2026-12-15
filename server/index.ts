import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createDb, type AppDb } from './db';
import { ZeroDropService } from './services/zerodropService';
import { createAuthRoutes } from './routes/authRoutes';
import { createInboxRoutes } from './routes/inboxRoutes';
import { createEmailRoutes } from './routes/emailRoutes';
import { createSettingsRoutes } from './routes/settingsRoutes';

export interface AppInstance {
  app: express.Express;
  db: AppDb;
  zerodrop: ZeroDropService;
}

export function createApp(options?: { dbPath?: string; zerodropBaseUrl?: string }): AppInstance {
  const db = createDb(options?.dbPath);
  const zerodrop = new ZeroDropService(db, options?.zerodropBaseUrl);

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'triggermail', config: zerodrop.getConfigSummary() });
  });

  app.use('/api/auth', createAuthRoutes({ db, zerodrop }));
  app.use('/api/inboxes', createInboxRoutes({ db, zerodrop }));
  app.use('/api', createEmailRoutes({ db, zerodrop }));
  app.use('/api/settings', createSettingsRoutes({ db, zerodrop }));

  const distDir = path.resolve(process.cwd(), 'dist');
  if (!process.env.VERCEL && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, db, zerodrop };
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3001);
  const { app } = createApp();
  app.listen(port, () => {
    console.log(`TriggerMail server listening on http://localhost:${port}`);
  });
}
