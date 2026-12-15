import crypto from 'node:crypto';
import { Router } from 'express';
import {
  clearSessionCookie,
  createRequireAuth,
  createSessionForUser,
  hashPassword,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  toPublicUser,
  verifyPassword,
  type AuthenticatedRequest,
} from '../auth';
import type { AppDb, InboxWithCounts } from '../db';
import type { ZeroDropService } from '../services/zerodropService';

export function serializeInbox(row: InboxWithCounts | {
  id: string;
  user_id: string;
  address: string;
  label: string;
  platform: string;
  created_at: string;
  unread_count?: number;
  total_count?: number;
}) {
  return {
    id: row.id,
    address: row.address,
    label: row.label,
    platform: row.platform,
    createdAt: row.created_at,
    unreadCount: Number(row.unread_count ?? 0),
    totalCount: Number(row.total_count ?? 0),
  };
}

export function createAuthRoutes(deps: { db: AppDb; zerodrop: ZeroDropService }): Router {
  const router = Router();
  const { db, zerodrop } = deps;
  const requireAuth = createRequireAuth(db);

  router.post('/register', (req, res) => {
    const { username, password, customHandle, platform } = req.body ?? {};
    if (typeof username !== 'string' || !/^[a-zA-Z0-9_.-]{3,24}$/.test(username.trim())) {
      res.status(400).json({
        error: 'Username must be 3–24 characters using letters, numbers, dots, underscores, or hyphens.',
      });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (db.getUserByUsername(cleanUsername)) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }

    let initialAddress: string;
    try {
      initialAddress =
        typeof customHandle === 'string' && customHandle.trim()
          ? zerodrop.buildCustomAddress(customHandle.trim())
          : zerodrop.generateRandomAddress();
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid email handle.' });
      return;
    }

    if (db.getInboxByAddress(initialAddress)) {
      res.status(409).json({ error: `The email address ${initialAddress} is already claimed.` });
      return;
    }

    const user = db.createUser(cleanUsername, hashPassword(password), false);
    const label =
      typeof customHandle === 'string' && customHandle.trim() ? 'Primary Gaming Email' : 'Instant Inbox';
    db.createInbox(
      user.id,
      initialAddress,
      label,
      typeof platform === 'string' ? platform : ''
    );

    const token = createSessionForUser(db, user);
    setSessionCookie(res, token);

    res.status(201).json({
      user: toPublicUser(user),
      inboxes: db.getInboxesByUser(user.id).map(serializeInbox),
      config: zerodrop.getConfigSummary(),
    });
  });

  router.post('/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const user = db.getUserByUsername(username.trim().toLowerCase());
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = createSessionForUser(db, user);
    setSessionCookie(res, token);

    res.json({
      user: toPublicUser(user),
      inboxes: db.getInboxesByUser(user.id).map(serializeInbox),
      config: zerodrop.getConfigSummary(),
    });
  });

  router.post('/guest', (_req, res) => {
    const suffix = crypto.randomBytes(4).toString('hex');
    const guestUsername = `guest_${suffix}`;
    const guestPassword = crypto.randomBytes(16).toString('hex');
    const address = zerodrop.generateRandomAddress();

    const user = db.createUser(guestUsername, hashPassword(guestPassword), true);
    db.createInbox(user.id, address, 'Instant Guest Inbox', '');

    const token = createSessionForUser(db, user);
    setSessionCookie(res, token);

    res.status(201).json({
      user: toPublicUser(user),
      inboxes: db.getInboxesByUser(user.id).map(serializeInbox),
      config: zerodrop.getConfigSummary(),
    });
  });

  router.post('/logout', (req: AuthenticatedRequest, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof token === 'string' && token) {
      db.deleteSession(token);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    res.json({
      user,
      inboxes: db.getInboxesByUser(user.id).map(serializeInbox),
      config: zerodrop.getConfigSummary(),
    });
  });

  return router;
}
