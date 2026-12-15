import { Router } from 'express';
import { createRequireAuth } from '../auth';
import type { AppDb } from '../db';
import type { ZeroDropService } from '../services/zerodropService';

export function createSettingsRoutes(deps: { db: AppDb; zerodrop: ZeroDropService }): Router {
  const router = Router();
  const { db, zerodrop } = deps;
  const requireAuth = createRequireAuth(db);

  router.use(requireAuth);

  router.get('/', (_req, res) => {
    res.json({ config: zerodrop.getConfigSummary() });
  });

  router.put('/', (req, res) => {
    const { apiKey, domain, clearApiKey, clearDomain } = req.body ?? {};
    try {
      const config = zerodrop.validateAndUpdateSettings({
        apiKey: typeof apiKey === 'string' ? apiKey : undefined,
        domain: typeof domain === 'string' ? domain : undefined,
        clearApiKey: clearApiKey === true,
        clearDomain: clearDomain === true,
      });
      res.json({ config });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid ZeroDrop settings.',
      });
    }
  });

  return router;
}
