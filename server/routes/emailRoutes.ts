import { Router } from 'express';
import { createRequireAuth, type AuthenticatedRequest } from '../auth';
import type { AppDb, EmailRow } from '../db';
import { sanitizeHtmlForSandbox } from '../services/emailParser';
import { buildSimulatedEmail, type SimulatedPlatform } from '../services/testEmailTemplates';
import {
  ZeroDropAuthError,
  ZeroDropHeldError,
  ZeroDropNetworkError,
  ZeroDropTimeoutError,
  type ZeroDropService,
} from '../services/zerodropService';

export function serializeEmail(row: EmailRow) {
  return {
    id: row.id,
    inboxId: row.inbox_id,
    externalId: row.external_id,
    from: row.sender,
    to: row.recipient,
    subject: row.subject,
    textBody: row.text_body,
    htmlBody: row.html_body ? sanitizeHtmlForSandbox(row.html_body) : '',
    rawBody: row.raw_body,
    otp: row.otp,
    magicLink: row.magic_link,
    platform: row.platform,
    isRead: row.is_read === 1,
    isStarred: row.is_starred === 1,
    isSimulated: row.is_simulated === 1,
    receivedAt: row.received_at,
  };
}

export function createEmailRoutes(deps: { db: AppDb; zerodrop: ZeroDropService }): Router {
  const router = Router();
  const { db, zerodrop } = deps;
  const requireAuth = createRequireAuth(db);

  router.use(requireAuth);

  router.get('/emails', (req: AuthenticatedRequest, res) => {
    const inboxId = typeof req.query.inboxId === 'string' ? req.query.inboxId : undefined;
    const platform = typeof req.query.platform === 'string' ? req.query.platform : undefined;
    const filter = typeof req.query.filter === 'string' ? req.query.filter : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;

    if (inboxId && inboxId !== 'all') {
      const inbox = db.getInboxById(inboxId);
      if (!inbox || inbox.user_id !== req.authUser!.id) {
        res.status(404).json({ error: 'Inbox not found.' });
        return;
      }
    }

    const emails = db
      .listEmailsForUser(req.authUser!.id, { inboxId, platform, filter, q })
      .map(serializeEmail);

    res.json({ emails });
  });

  router.get('/emails/:id', (req: AuthenticatedRequest, res) => {
    const email = db.getEmailByIdForUser(String(req.params.id), req.authUser!.id);
    if (!email) {
      res.status(404).json({ error: 'Email not found.' });
      return;
    }

    if (req.query.markRead === 'true' && email.is_read === 0) {
      const updated = db.updateEmailFlags(email.id, req.authUser!.id, { isRead: true });
      res.json({ email: serializeEmail(updated || email) });
      return;
    }

    res.json({ email: serializeEmail(email) });
  });

  router.patch('/emails/:id', (req: AuthenticatedRequest, res) => {
    const { isRead, isStarred } = req.body ?? {};
    const updated = db.updateEmailFlags(String(req.params.id), req.authUser!.id, {
      isRead: typeof isRead === 'boolean' ? isRead : undefined,
      isStarred: typeof isStarred === 'boolean' ? isStarred : undefined,
    });

    if (!updated) {
      res.status(404).json({ error: 'Email not found.' });
      return;
    }

    res.json({ email: serializeEmail(updated) });
  });

  router.delete('/emails/:id', (req: AuthenticatedRequest, res) => {
    const deleted = db.deleteEmail(String(req.params.id), req.authUser!.id);
    if (!deleted) {
      res.status(404).json({ error: 'Email not found.' });
      return;
    }
    res.json({ ok: true });
  });

  router.post('/inboxes/:id/sync', async (req: AuthenticatedRequest, res) => {
    const inbox = db.getInboxById(String(req.params.id));
    if (!inbox || inbox.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Inbox not found.' });
      return;
    }

    try {
      const { newEmails, heldReason } = await zerodrop.syncInbox(inbox.id, inbox.address);
      const emails = db
        .listEmailsForUser(req.authUser!.id, { inboxId: inbox.id })
        .map(serializeEmail);

      res.json({
        newCount: newEmails.length,
        newEmails: newEmails.map(serializeEmail),
        heldReason,
        emails,
      });
    } catch (err) {
      if (err instanceof ZeroDropAuthError) {
        res.status(401).json({ error: err.message });
        return;
      }
      if (err instanceof ZeroDropNetworkError) {
        res.status(502).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Sync failed.' });
    }
  });

  router.post('/inboxes/:id/wait', async (req: AuthenticatedRequest, res) => {
    const inbox = db.getInboxById(String(req.params.id));
    if (!inbox || inbox.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Inbox not found.' });
      return;
    }

    const requestedTimeout = Number(req.body?.timeoutMs ?? 30000);
    const timeoutMs = Number.isFinite(requestedTimeout)
      ? Math.min(60000, Math.max(5000, requestedTimeout))
      : 30000;

    try {
      const { email, isNew } = await zerodrop.waitForNextEmail(inbox.id, inbox.address, timeoutMs);
      const serialized = serializeEmail(email);
      if (isNew) {
        zerodrop.emitInboxEvent(inbox.id, { type: 'email', payload: email });
      }
      res.json({ status: 'received', email: serialized, isNew });
    } catch (err) {
      if (err instanceof ZeroDropTimeoutError) {
        res.json({ status: 'timeout', message: err.message });
        return;
      }
      if (err instanceof ZeroDropHeldError) {
        res.json({ status: 'held', message: err.message });
        return;
      }
      if (err instanceof ZeroDropAuthError) {
        res.status(401).json({ error: err.message });
        return;
      }
      if (err instanceof ZeroDropNetworkError) {
        res.status(502).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Wait failed.' });
    }
  });

  router.get('/inboxes/:id/stream', (req: AuthenticatedRequest, res) => {
    if (process.env.VERCEL) {
      res.status(501).json({ error: 'SSE not supported in serverless runtime; use polling.' });
      return;
    }

    const inbox = db.getInboxById(String(req.params.id));
    if (!inbox || inbox.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Inbox not found.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent('connected', { inboxId: inbox.id, address: inbox.address });

    const unsubscribe = zerodrop.subscribeInbox(inbox.id, inbox.address, (ev) => {
      if (ev.type === 'email') {
        sendEvent('email', serializeEmail(ev.payload as EmailRow));
      } else if (ev.type === 'held') {
        sendEvent('held', ev.payload);
      }
    });

    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
      res.end();
    });
  });

  router.post('/inboxes/:id/simulate', async (req: AuthenticatedRequest, res) => {
    const inbox = db.getInboxById(String(req.params.id));
    if (!inbox || inbox.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Inbox not found.' });
      return;
    }

    const platformRaw = String(req.body?.platform || 'steam').toLowerCase();
    const allowed: SimulatedPlatform[] = ['steam', 'epic', 'battlenet', 'riot'];
    const platform: SimulatedPlatform = allowed.includes(platformRaw as SimulatedPlatform)
      ? (platformRaw as SimulatedPlatform)
      : 'steam';

    const sim = buildSimulatedEmail(platform, inbox.address);
    const { email } = await zerodrop.persistRawOrSdkEmail(inbox.id, inbox.address, {
      externalId: sim.id,
      from: sim.from,
      to: sim.to,
      subject: sim.subject,
      rawBody: sim.raw,
      receivedAt: sim.receivedAt,
      isSimulated: true,
    });

    zerodrop.emitInboxEvent(inbox.id, { type: 'email', payload: email });
    res.status(201).json({ email: serializeEmail(email) });
  });

  return router;
}
