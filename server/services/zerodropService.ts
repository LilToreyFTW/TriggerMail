import {
  ZeroDrop,
  ZeroDropAuthError,
  ZeroDropHeldError,
  ZeroDropNetworkError,
  ZeroDropTimeoutError,
  type ZeroDropEmail,
} from 'zerodrop-client';
import type { AppDb, EmailRow } from '../db';
import {
  detectGamingPlatform,
  extractEnhancedMagicLink,
  extractEnhancedOtp,
  parseRawEmail,
} from './emailParser';

const DEFAULT_BASE_URL = 'https://zerodrop.dev';
const FREE_DOMAIN = 'zerodrop-sandbox.online';
const HANDLE_REGEX = /^[a-z0-9][a-z0-9._-]{1,31}$/;

export interface ZeroDropConfigSummary {
  hasApiKey: boolean;
  maskedApiKey: string | null;
  prefix: string | null;
  domain: string;
  mode: 'workspace' | 'private' | 'sandbox';
  baseUrl: string;
}

export interface InboxEvent {
  type: 'email' | 'held' | 'connected';
  payload: unknown;
}

interface RawInboxItem {
  id?: string;
  from?: string;
  to?: string;
  subject?: string;
  raw?: string;
  receivedAt?: string | number;
  otp?: string | null;
  magicLink?: string | null;
  held?: boolean;
  reason?: string;
}

function maskKey(key: string): string {
  if (key.length <= 12) return '****';
  return `${key.slice(0, 8)}...${key.slice(-4)}`;
}

export class ZeroDropService {
  private db: AppDb;
  private baseUrl: string;
  private apiKey: string | undefined;
  private client!: ZeroDrop;

  private subscribers = new Map<string, Set<(ev: InboxEvent) => void>>();
  private pollTimers = new Map<string, NodeJS.Timeout>();
  private activeSyncs = new Set<string>();

  constructor(db: AppDb, baseUrl = process.env.ZERODROP_BASE_URL || DEFAULT_BASE_URL) {
    this.db = db;
    this.baseUrl = baseUrl;
    this.reloadClient();
  }

  reloadClient(): void {
    const dbKey = this.db.getSetting('zerodrop_api_key');
    const dbDomain = this.db.getSetting('zerodrop_domain');

    const apiKey = (dbKey !== undefined ? dbKey : process.env.ZERODROP_API_KEY)?.trim() || undefined;
    const domain = (dbDomain !== undefined ? dbDomain : process.env.ZERODROP_DOMAIN)?.trim() || undefined;

    this.apiKey = apiKey;
    this.client = new ZeroDrop(apiKey, {
      baseUrl: this.baseUrl,
      domain,
    });
  }

  validateAndUpdateSettings(opts: {
    apiKey?: string;
    domain?: string;
    clearApiKey?: boolean;
    clearDomain?: boolean;
  }): ZeroDropConfigSummary {
    const currentDbKey = this.db.getSetting('zerodrop_api_key');
    const currentDbDomain = this.db.getSetting('zerodrop_domain');

    let nextKey =
      opts.clearApiKey === true
        ? ''
        : opts.apiKey !== undefined
          ? opts.apiKey.trim()
          : (currentDbKey !== undefined ? currentDbKey : process.env.ZERODROP_API_KEY || '').trim();

    let nextDomain =
      opts.clearDomain === true
        ? ''
        : opts.domain !== undefined
          ? opts.domain.trim().toLowerCase()
          : (currentDbDomain !== undefined ? currentDbDomain : process.env.ZERODROP_DOMAIN || '').trim();

    // Validate using ZeroDrop's own validation rules before saving
    new ZeroDrop(nextKey || undefined, {
      baseUrl: this.baseUrl,
      domain: nextDomain || undefined,
    });

    if (opts.clearApiKey) {
      this.db.setSetting('zerodrop_api_key', '');
    } else if (opts.apiKey !== undefined) {
      this.db.setSetting('zerodrop_api_key', nextKey);
    }

    if (opts.clearDomain) {
      this.db.setSetting('zerodrop_domain', '');
    } else if (opts.domain !== undefined) {
      this.db.setSetting('zerodrop_domain', nextDomain);
    }

    this.reloadClient();
    return this.getConfigSummary();
  }

  getConfigSummary(): ZeroDropConfigSummary {
    const hasApiKey = Boolean(this.apiKey);
    const prefix = this.client.prefix;
    const domain = this.client.domain;
    const mode: ZeroDropConfigSummary['mode'] =
      domain !== FREE_DOMAIN && hasApiKey
        ? 'workspace'
        : hasApiKey && prefix
          ? 'private'
          : 'sandbox';

    return {
      hasApiKey,
      maskedApiKey: this.apiKey ? maskKey(this.apiKey) : null,
      prefix,
      domain,
      mode,
      baseUrl: this.baseUrl,
    };
  }

  generateRandomAddress(): string {
    return this.client.generateInbox();
  }

  buildCustomAddress(rawHandle: string): string {
    let handle = rawHandle.trim().toLowerCase();
    if (handle.includes('@')) {
      handle = handle.split('@')[0];
    }

    if (!HANDLE_REGEX.test(handle)) {
      throw new Error(
        'Email handle must be 2–32 characters using lowercase letters, numbers, dots, underscores, or hyphens.'
      );
    }

    const prefix = this.client.prefix;
    const domain = this.client.domain;

    // On shared zerodrop-sandbox.online with an API key, private inboxes must carry the key prefix
    if (prefix && domain === FREE_DOMAIN && !handle.startsWith(`${prefix}-`)) {
      handle = `${prefix}-${handle}`;
    }

    return `${handle}@${domain}`;
  }

  resolveInboxName(address: string): string {
    const local = address.split('@')[0].toLowerCase();
    const prefix = this.client.prefix;
    const domain = this.client.domain;
    if (!address.includes('@') || !prefix || domain === FREE_DOMAIN) {
      return local;
    }
    const addrDomain = address.split('@').pop()!.toLowerCase().replace(/\.$/, '');
    if (addrDomain !== domain || local.startsWith(`${prefix}-`)) {
      return local;
    }
    return `${prefix}-${local}`;
  }

  async persistRawOrSdkEmail(
    inboxId: string,
    recipientAddress: string,
    input: {
      externalId: string;
      from: string;
      to: string;
      subject: string;
      rawBody: string;
      fallbackBody?: string;
      otp?: string | null;
      magicLink?: string | null;
      receivedAt: Date | string | number;
      isSimulated?: boolean;
    }
  ): Promise<{ email: EmailRow; isNew: boolean }> {
    const parsed = await parseRawEmail(input.rawBody, input.fallbackBody || '');
    const subject = input.subject || parsed.subject || '(No Subject)';
    const sender = input.from || parsed.from || 'unknown@sender';
    const recipient = input.to || recipientAddress;
    const platform = detectGamingPlatform(sender, subject, parsed.textBody || input.rawBody);
    const otp = extractEnhancedOtp(platform, input.otp ?? null, subject, parsed.textBody);
    const magicLink = extractEnhancedMagicLink(
      input.magicLink ?? null,
      parsed.textBody,
      parsed.htmlBody
    );

    const receivedAtIso =
      input.receivedAt instanceof Date
        ? input.receivedAt.toISOString()
        : new Date(input.receivedAt || Date.now()).toISOString();

    return this.db.insertEmail({
      inboxId,
      externalId: input.externalId,
      sender,
      recipient,
      subject,
      textBody: parsed.textBody,
      htmlBody: parsed.htmlBody,
      rawBody: input.rawBody,
      otp,
      magicLink,
      platform,
      isSimulated: input.isSimulated,
      receivedAt: receivedAtIso,
    });
  }

  async persistZeroDropEmail(
    inboxId: string,
    recipientAddress: string,
    zdEmail: ZeroDropEmail
  ): Promise<{ email: EmailRow; isNew: boolean }> {
    return this.persistRawOrSdkEmail(inboxId, recipientAddress, {
      externalId: zdEmail.id,
      from: zdEmail.from,
      to: zdEmail.to || recipientAddress,
      subject: zdEmail.subject,
      rawBody: zdEmail.rawBody || zdEmail.body,
      fallbackBody: zdEmail.body,
      otp: zdEmail.otp,
      magicLink: zdEmail.magicLink,
      receivedAt: zdEmail.receivedAt,
      isSimulated: false,
    });
  }

  async syncInbox(
    inboxId: string,
    address: string
  ): Promise<{ newEmails: EmailRow[]; heldReason: string | null }> {
    const inboxName = this.resolveInboxName(address);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/inbox/${encodeURIComponent(inboxName)}?source=sdk`, {
        headers,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'fetch failed';
      throw new ZeroDropNetworkError(msg);
    }

    if (res.status === 401) {
      let detail: string | undefined;
      try {
        const errData = (await res.json()) as { error?: string };
        detail = errData?.error;
      } catch {
        detail = undefined;
      }
      throw new ZeroDropAuthError(detail);
    }

    if (!res.ok) {
      throw new ZeroDropNetworkError(`API returned ${res.status}`);
    }

    const data = (await res.json()) as { emails?: RawInboxItem[] };
    const items = Array.isArray(data.emails) ? data.emails : [];

    const newEmails: EmailRow[] = [];
    let heldReason: string | null = null;

    for (const item of items) {
      if (item.held === true) {
        heldReason =
          typeof item.reason === 'string' && item.reason.trim()
            ? item.reason.trim()
            : 'ZeroDrop held an email due to the daily free sandbox sender limit. Add a free API key at zerodrop.dev/keys.';
        continue;
      }

      if (!item.id) continue;
      const saved = await this.persistRawOrSdkEmail(inboxId, address, {
        externalId: item.id,
        from: item.from || '',
        to: item.to || address,
        subject: item.subject || '',
        rawBody: item.raw || '',
        otp: item.otp ?? null,
        magicLink: item.magicLink ?? null,
        receivedAt: item.receivedAt || Date.now(),
        isSimulated: false,
      });

      if (saved.isNew) {
        newEmails.push(saved.email);
      }
    }

    return { newEmails, heldReason };
  }

  async waitForNextEmail(
    inboxId: string,
    address: string,
    timeoutMs = 30000
  ): Promise<{ email: EmailRow; isNew: boolean }> {
    const zdEmail = await this.client.waitForLatest(address, { timeout: timeoutMs });
    const saved = await this.persistZeroDropEmail(inboxId, address, zdEmail);
    return saved;
  }

  emitInboxEvent(inboxId: string, event: InboxEvent): void {
    const subs = this.subscribers.get(inboxId);
    if (!subs) return;
    for (const cb of subs) {
      try {
        cb(event);
      } catch {
        // Ignore individual stream listener errors
      }
    }
  }

  subscribeInbox(
    inboxId: string,
    address: string,
    onEvent: (event: InboxEvent) => void
  ): () => void {
    let subs = this.subscribers.get(inboxId);
    if (!subs) {
      subs = new Set();
      this.subscribers.set(inboxId, subs);
    }
    subs.add(onEvent);

    if (!this.pollTimers.has(inboxId)) {
      const runPoll = async () => {
        if (this.activeSyncs.has(inboxId)) return;
        this.activeSyncs.add(inboxId);
        try {
          const { newEmails, heldReason } = await this.syncInbox(inboxId, address);
          for (const email of newEmails) {
            this.emitInboxEvent(inboxId, { type: 'email', payload: email });
          }
          if (heldReason) {
            this.emitInboxEvent(inboxId, { type: 'held', payload: { reason: heldReason } });
          }
        } catch {
          // Transient network errors during background polling are tolerated
        } finally {
          this.activeSyncs.delete(inboxId);
        }
      };

      void runPoll();
      const timer = setInterval(() => {
        void runPoll();
      }, 3500);
      this.pollTimers.set(inboxId, timer);
    }

    return () => {
      const current = this.subscribers.get(inboxId);
      if (!current) return;
      current.delete(onEvent);
      if (current.size === 0) {
        this.subscribers.delete(inboxId);
        const timer = this.pollTimers.get(inboxId);
        if (timer) {
          clearInterval(timer);
          this.pollTimers.delete(inboxId);
        }
      }
    };
  }
}

export {
  ZeroDropTimeoutError,
  ZeroDropHeldError,
  ZeroDropAuthError,
  ZeroDropNetworkError,
};
