import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AppDb, UserRow } from './db';

export const SESSION_COOKIE_NAME = 'triggermail_session';

export interface AuthUser {
  id: string;
  username: string;
  isGuest: boolean;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
  sessionToken?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHash] = parts;
  if (!salt || !originalHash) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHash, 'hex');
  if (computed.length !== original.length) return false;
  return crypto.timingSafeEqual(computed, original);
}

export function toPublicUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    username: row.username,
    isGuest: row.is_guest === 1,
  };
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(process.env.VERCEL),
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(process.env.VERCEL),
    path: '/',
  });
}

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || 'triggermail-session-secret-v1';
}

export function createSignedSessionToken(user: AuthUser, ttlDays = 30): string {
  const exp = Date.now() + ttlDays * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({ id: user.id, username: user.username, isGuest: user.isGuest, exp }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySignedSessionToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      id?: string;
      username?: string;
      isGuest?: boolean;
      exp?: number;
    };
    if (!parsed.id || !parsed.username || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return {
      id: parsed.id,
      username: parsed.username,
      isGuest: Boolean(parsed.isGuest),
    };
  } catch {
    return null;
  }
}

export function createSessionForUser(db: AppDb, user: UserRow, ttlDays = 30): string {
  const token = createSignedSessionToken(toPublicUser(user), ttlDays);
  db.createSession(user.id, ttlDays, token);
  return token;
}

export function createRequireAuth(db: AppDb) {
  return function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const found = db.getSessionWithUser(token);
    if (found) {
      req.authUser = toPublicUser(found.user);
      req.sessionToken = token;
      next();
      return;
    }

    // Recover session seamlessly across serverless cold starts when cookie carries valid HMAC token
    const verified = verifySignedSessionToken(token);
    if (!verified) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }

    const hydrated = db.ensureUser(verified.id, verified.username, verified.isGuest);
    db.createSession(hydrated.id, 30, token);
    req.authUser = toPublicUser(hydrated);
    req.sessionToken = token;
    next();
  };
}
