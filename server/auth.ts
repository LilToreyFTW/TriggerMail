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
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
}

export function createRequireAuth(db: AppDb) {
  return function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const found = db.getSessionWithUser(token);
    if (!found) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }

    req.authUser = toPublicUser(found.user);
    req.sessionToken = token;
    next();
  };
}
