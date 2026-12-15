import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  is_guest: number;
  created_at: string;
}

export interface SessionRow {
  token: string;
  user_id: string;
  created_at: string;
  expires_at: string;
}

export interface InboxRow {
  id: string;
  user_id: string;
  address: string;
  label: string;
  platform: string;
  created_at: string;
}

export interface InboxWithCounts extends InboxRow {
  unread_count: number;
  total_count: number;
}

export interface EmailRow {
  id: string;
  inbox_id: string;
  external_id: string;
  sender: string;
  recipient: string;
  subject: string;
  text_body: string;
  html_body: string;
  raw_body: string;
  otp: string | null;
  magic_link: string | null;
  platform: string;
  is_read: number;
  is_starred: number;
  is_simulated: number;
  received_at: string;
}

export interface EmailInsert {
  inboxId: string;
  externalId: string;
  sender: string;
  recipient: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  rawBody: string;
  otp: string | null;
  magicLink: string | null;
  platform: string;
  isSimulated?: boolean;
  receivedAt: string;
}

export interface AppDb {
  raw: DatabaseSync;
  close(): void;
  createUser(username: string, passwordHash: string, isGuest?: boolean): UserRow;
  ensureUser(id: string, username: string, isGuest: boolean): UserRow;
  getUserByUsername(username: string): UserRow | undefined;
  getUserById(id: string): UserRow | undefined;
  createSession(userId: string, ttlDays?: number, customToken?: string): SessionRow;
  getSessionWithUser(token: string): { session: SessionRow; user: UserRow } | undefined;
  deleteSession(token: string): void;
  createInbox(userId: string, address: string, label?: string, platform?: string): InboxRow;
  getInboxById(id: string): InboxRow | undefined;
  getInboxByAddress(address: string): InboxRow | undefined;
  getInboxesByUser(userId: string): InboxWithCounts[];
  updateInbox(id: string, userId: string, updates: { label?: string; platform?: string }): InboxRow | undefined;
  deleteInbox(id: string, userId: string): boolean;
  insertEmail(input: EmailInsert): { email: EmailRow; isNew: boolean };
  getEmailByIdForUser(emailId: string, userId: string): EmailRow | undefined;
  listEmailsForUser(
    userId: string,
    opts: { inboxId?: string; platform?: string; filter?: string; q?: string }
  ): EmailRow[];
  updateEmailFlags(
    emailId: string,
    userId: string,
    updates: { isRead?: boolean; isStarred?: boolean }
  ): EmailRow | undefined;
  deleteEmail(emailId: string, userId: string): boolean;
  getSetting(key: string): string | undefined;
  setSetting(key: string, value: string): void;
  deleteSetting(key: string): void;
}

export function createDb(dbPathInput?: string): AppDb {
  const dbPath =
    dbPathInput ||
    process.env.DB_PATH ||
    (process.env.VERCEL
      ? path.join(os.tmpdir(), 'triggermail.db')
      : path.join(process.cwd(), 'data', 'triggermail.db'));
  const dir = path.dirname(dbPath);
  if (dir && dir !== '.') {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      is_guest INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inboxes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      address TEXT UNIQUE NOT NULL,
      label TEXT DEFAULT '',
      platform TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS emails (
      id TEXT PRIMARY KEY,
      inbox_id TEXT NOT NULL REFERENCES inboxes(id) ON DELETE CASCADE,
      external_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      recipient TEXT NOT NULL,
      subject TEXT NOT NULL,
      text_body TEXT NOT NULL,
      html_body TEXT NOT NULL,
      raw_body TEXT NOT NULL,
      otp TEXT,
      magic_link TEXT,
      platform TEXT NOT NULL DEFAULT 'other',
      is_read INTEGER DEFAULT 0,
      is_starred INTEGER DEFAULT 0,
      is_simulated INTEGER DEFAULT 0,
      received_at TEXT NOT NULL,
      UNIQUE(inbox_id, external_id)
    );

    CREATE INDEX IF NOT EXISTS idx_emails_inbox_received ON emails(inbox_id, received_at DESC);
    CREATE INDEX IF NOT EXISTS idx_inboxes_user ON inboxes(user_id, created_at ASC);

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  return {
    raw: db,

    close() {
      db.close();
    },

    createUser(username: string, passwordHash: string, isGuest = false): UserRow {
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      db.prepare(
        `INSERT INTO users (id, username, password_hash, is_guest, created_at)
         VALUES (?, ?, ?, ?, ?)`
      ).run(id, username.toLowerCase(), passwordHash, isGuest ? 1 : 0, createdAt);
      return {
        id,
        username: username.toLowerCase(),
        password_hash: passwordHash,
        is_guest: isGuest ? 1 : 0,
        created_at: createdAt,
      };
    },

    ensureUser(id: string, username: string, isGuest: boolean): UserRow {
      const byId = this.getUserById(id);
      if (byId) return byId;
      const cleanName = username.toLowerCase();
      const byName = this.getUserByUsername(cleanName);
      if (byName) return byName;

      const createdAt = new Date().toISOString();
      db.prepare(
        `INSERT INTO users (id, username, password_hash, is_guest, created_at)
         VALUES (?, ?, ?, ?, ?)`
      ).run(id, cleanName, 'restored', isGuest ? 1 : 0, createdAt);
      return {
        id,
        username: cleanName,
        password_hash: 'restored',
        is_guest: isGuest ? 1 : 0,
        created_at: createdAt,
      };
    },

    getUserByUsername(username: string): UserRow | undefined {
      return db
        .prepare(`SELECT id, username, password_hash, is_guest, created_at FROM users WHERE username = ?`)
        .get(username.toLowerCase()) as UserRow | undefined;
    },

    getUserById(id: string): UserRow | undefined {
      return db
        .prepare(`SELECT id, username, password_hash, is_guest, created_at FROM users WHERE id = ?`)
        .get(id) as UserRow | undefined;
    },

    createSession(userId: string, ttlDays = 30, customToken?: string): SessionRow {
      const token = customToken || crypto.randomBytes(32).toString('hex');
      const now = new Date();
      const expires = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000);
      const createdAt = now.toISOString();
      const expiresAt = expires.toISOString();
      db.prepare(
        `INSERT OR REPLACE INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`
      ).run(token, userId, createdAt, expiresAt);
      return { token, user_id: userId, created_at: createdAt, expires_at: expiresAt };
    },

    getSessionWithUser(token: string) {
      const row = db
        .prepare(
          `SELECT s.token, s.user_id, s.created_at AS s_created_at, s.expires_at,
                  u.id, u.username, u.password_hash, u.is_guest, u.created_at AS u_created_at
           FROM sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.token = ?`
        )
        .get(token) as
        | (SessionRow & UserRow & { s_created_at: string; u_created_at: string })
        | undefined;

      if (!row) return undefined;
      if (new Date(row.expires_at).getTime() <= Date.now()) {
        db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
        return undefined;
      }

      return {
        session: {
          token: row.token,
          user_id: row.user_id,
          created_at: row.s_created_at,
          expires_at: row.expires_at,
        },
        user: {
          id: row.id,
          username: row.username,
          password_hash: row.password_hash,
          is_guest: row.is_guest,
          created_at: row.u_created_at,
        },
      };
    },

    deleteSession(token: string) {
      db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    },

    createInbox(userId: string, address: string, label = '', platform = ''): InboxRow {
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const normalized = address.trim().toLowerCase();
      db.prepare(
        `INSERT INTO inboxes (id, user_id, address, label, platform, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, userId, normalized, label.trim(), platform.trim().toLowerCase(), createdAt);
      return {
        id,
        user_id: userId,
        address: normalized,
        label: label.trim(),
        platform: platform.trim().toLowerCase(),
        created_at: createdAt,
      };
    },

    getInboxById(id: string): InboxRow | undefined {
      return db
        .prepare(`SELECT id, user_id, address, label, platform, created_at FROM inboxes WHERE id = ?`)
        .get(id) as InboxRow | undefined;
    },

    getInboxByAddress(address: string): InboxRow | undefined {
      return db
        .prepare(
          `SELECT id, user_id, address, label, platform, created_at FROM inboxes WHERE address = ?`
        )
        .get(address.trim().toLowerCase()) as InboxRow | undefined;
    },

    getInboxesByUser(userId: string): InboxWithCounts[] {
      return db
        .prepare(
          `SELECT i.id, i.user_id, i.address, i.label, i.platform, i.created_at,
                  COALESCE(SUM(CASE WHEN e.is_read = 0 THEN 1 ELSE 0 END), 0) AS unread_count,
                  COUNT(e.id) AS total_count
           FROM inboxes i
           LEFT JOIN emails e ON e.inbox_id = i.id
           WHERE i.user_id = ?
           GROUP BY i.id
           ORDER BY i.created_at ASC`
        )
        .all(userId) as unknown as InboxWithCounts[];
    },

    updateInbox(id: string, userId: string, updates: { label?: string; platform?: string }) {
      const existing = db
        .prepare(`SELECT id, user_id, address, label, platform, created_at FROM inboxes WHERE id = ? AND user_id = ?`)
        .get(id, userId) as InboxRow | undefined;
      if (!existing) return undefined;

      const label = updates.label !== undefined ? updates.label.trim() : existing.label;
      const platform =
        updates.platform !== undefined ? updates.platform.trim().toLowerCase() : existing.platform;

      db.prepare(`UPDATE inboxes SET label = ?, platform = ? WHERE id = ? AND user_id = ?`).run(
        label,
        platform,
        id,
        userId
      );
      return { ...existing, label, platform };
    },

    deleteInbox(id: string, userId: string): boolean {
      const result = db
        .prepare(`DELETE FROM inboxes WHERE id = ? AND user_id = ?`)
        .run(id, userId);
      return Number(result.changes) > 0;
    },

    insertEmail(input: EmailInsert): { email: EmailRow; isNew: boolean } {
      const id = crypto.randomUUID();
      const result = db
        .prepare(
          `INSERT INTO emails (
            id, inbox_id, external_id, sender, recipient, subject,
            text_body, html_body, raw_body, otp, magic_link, platform,
            is_read, is_starred, is_simulated, received_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
          ON CONFLICT(inbox_id, external_id) DO NOTHING`
        )
        .run(
          id,
          input.inboxId,
          input.externalId,
          input.sender,
          input.recipient,
          input.subject,
          input.textBody,
          input.htmlBody,
          input.rawBody,
          input.otp,
          input.magicLink,
          input.platform,
          input.isSimulated ? 1 : 0,
          input.receivedAt
        );

      const isNew = Number(result.changes) > 0;
      const row = db
        .prepare(`SELECT * FROM emails WHERE inbox_id = ? AND external_id = ?`)
        .get(input.inboxId, input.externalId) as unknown as EmailRow;

      return { email: row, isNew };
    },

    getEmailByIdForUser(emailId: string, userId: string): EmailRow | undefined {
      return db
        .prepare(
          `SELECT e.*
           FROM emails e
           JOIN inboxes i ON i.id = e.inbox_id
           WHERE e.id = ? AND i.user_id = ?`
        )
        .get(emailId, userId) as EmailRow | undefined;
    },

    listEmailsForUser(
      userId: string,
      opts: { inboxId?: string; platform?: string; filter?: string; q?: string }
    ): EmailRow[] {
      const conditions: string[] = ['i.user_id = ?'];
      const params: Array<string> = [userId];

      if (opts.inboxId && opts.inboxId !== 'all') {
        conditions.push('e.inbox_id = ?');
        params.push(opts.inboxId);
      }

      if (opts.platform && opts.platform !== 'all') {
        conditions.push('e.platform = ?');
        params.push(opts.platform.toLowerCase());
      }

      if (opts.filter === 'otp') {
        conditions.push('e.otp IS NOT NULL AND e.otp != ""');
      } else if (opts.filter === 'starred') {
        conditions.push('e.is_starred = 1');
      } else if (opts.filter === 'unread') {
        conditions.push('e.is_read = 0');
      }

      if (opts.q && opts.q.trim()) {
        const needle = `%${opts.q.trim().toLowerCase()}%`;
        conditions.push(
          '(LOWER(e.sender) LIKE ? OR LOWER(e.subject) LIKE ? OR LOWER(e.text_body) LIKE ? OR LOWER(COALESCE(e.otp, "")) LIKE ?)'
        );
        params.push(needle, needle, needle, needle);
      }

      const sql = `
        SELECT e.*
        FROM emails e
        JOIN inboxes i ON i.id = e.inbox_id
        WHERE ${conditions.join(' AND ')}
        ORDER BY e.received_at DESC
        LIMIT 250
      `;

      return db.prepare(sql).all(...params) as unknown as EmailRow[];
    },

    updateEmailFlags(
      emailId: string,
      userId: string,
      updates: { isRead?: boolean; isStarred?: boolean }
    ): EmailRow | undefined {
      const existing = this.getEmailByIdForUser(emailId, userId);
      if (!existing) return undefined;

      const isRead = updates.isRead !== undefined ? (updates.isRead ? 1 : 0) : existing.is_read;
      const isStarred =
        updates.isStarred !== undefined ? (updates.isStarred ? 1 : 0) : existing.is_starred;

      db.prepare(`UPDATE emails SET is_read = ?, is_starred = ? WHERE id = ?`).run(
        isRead,
        isStarred,
        emailId
      );

      return { ...existing, is_read: isRead, is_starred: isStarred };
    },

    deleteEmail(emailId: string, userId: string): boolean {
      const existing = this.getEmailByIdForUser(emailId, userId);
      if (!existing) return false;
      const result = db.prepare(`DELETE FROM emails WHERE id = ?`).run(emailId);
      return Number(result.changes) > 0;
    },

    getSetting(key: string): string | undefined {
      const row = db
        .prepare(`SELECT value FROM app_settings WHERE key = ?`)
        .get(key) as { value: string } | undefined;
      return row?.value;
    },

    setSetting(key: string, value: string): void {
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).run(key, value, now);
    },

    deleteSetting(key: string): void {
      db.prepare(`DELETE FROM app_settings WHERE key = ?`).run(key);
    },
  };
}
