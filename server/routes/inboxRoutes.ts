import { Router } from 'express';
import { createRequireAuth, type AuthenticatedRequest } from '../auth';
import type { AppDb } from '../db';
import type { ZeroDropService } from '../services/zerodropService';
import { serializeInbox } from './authRoutes';

export function createInboxRoutes(deps: { db: AppDb; zerodrop: ZeroDropService }): Router {
  const router = Router();
  const { db, zerodrop } = deps;
  const requireAuth = createRequireAuth(db);

  router.use(requireAuth);

  router.get('/', (req: AuthenticatedRequest, res) => {
    const inboxes = db.getInboxesByUser(req.authUser!.id).map(serializeInbox);
    res.json({ inboxes });
  });

  router.post('/', (req: AuthenticatedRequest, res) => {
    const { mode = 'random', handle, label = '', platform = '' } = req.body ?? {};
    let address: string;

    try {
      if (mode === 'custom') {
        if (typeof handle !== 'string' || !handle.trim()) {
          res.status(400).json({ error: 'Custom handle is required when mode is custom.' });
          return;
        }
        address = zerodrop.buildCustomAddress(handle);
      } else {
        address = zerodrop.generateRandomAddress();
      }
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid address.' });
      return;
    }

    if (db.getInboxByAddress(address)) {
      res.status(409).json({ error: `Address ${address} is already in use.` });
      return;
    }

    const inbox = db.createInbox(
      req.authUser!.id,
      address,
      typeof label === 'string' ? label : '',
      typeof platform === 'string' ? platform : ''
    );

    res.status(201).json({ inbox: serializeInbox(inbox) });
  });

  router.post('/restore', (req: AuthenticatedRequest, res) => {
    const items = Array.isArray(req.body?.inboxes) ? req.body.inboxes : [];
    const userId = req.authUser!.id;

    for (const item of items.slice(0, 25)) {
      const rawAddress = typeof item?.address === 'string' ? item.address.trim().toLowerCase() : '';
      if (!rawAddress || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawAddress)) continue;
      if (db.getInboxByAddress(rawAddress)) continue;

      try {
        db.createInbox(
          userId,
          rawAddress,
          typeof item?.label === 'string' ? item.label : '',
          typeof item?.platform === 'string' ? item.platform : ''
        );
      } catch {
        // Ignore individual restore conflicts
      }
    }

    const inboxes = db.getInboxesByUser(userId).map(serializeInbox);
    res.json({ inboxes });
  });

  router.patch('/:id', (req: AuthenticatedRequest, res) => {
    const { label, platform } = req.body ?? {};
    const updated = db.updateInbox(String(req.params.id), req.authUser!.id, {
      label: typeof label === 'string' ? label : undefined,
      platform: typeof platform === 'string' ? platform : undefined,
    });

    if (!updated) {
      res.status(404).json({ error: 'Inbox not found.' });
      return;
    }

    const all = db.getInboxesByUser(req.authUser!.id);
    const full = all.find((i) => i.id === updated.id);
    res.json({ inbox: serializeInbox(full || updated) });
  });

  router.delete('/:id', (req: AuthenticatedRequest, res) => {
    const deleted = db.deleteInbox(String(req.params.id), req.authUser!.id);
    if (!deleted) {
      res.status(404).json({ error: 'Inbox not found.' });
      return;
    }
    res.json({ ok: true });
  });

  return router;
}
