import type { EmailMessage, Inbox, User, ZeroDropConfig } from './types';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`
    );
  }

  return data as T;
}

export interface AuthPayload {
  user: User;
  inboxes: Inbox[];
  config: ZeroDropConfig;
}

export const api = {
  getMe: () => request<AuthPayload>('/api/auth/me'),

  register: (body: {
    username: string;
    password: string;
    customHandle?: string;
    platform?: string;
  }) =>
    request<AuthPayload>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { username: string; password: string }) =>
    request<AuthPayload>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  guestLogin: () =>
    request<AuthPayload>('/api/auth/guest', {
      method: 'POST',
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  listInboxes: () => request<{ inboxes: Inbox[] }>('/api/inboxes'),

  createInbox: (body: {
    mode: 'random' | 'custom';
    handle?: string;
    label?: string;
    platform?: string;
  }) =>
    request<{ inbox: Inbox }>('/api/inboxes', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateInbox: (id: string, body: { label?: string; platform?: string }) =>
    request<{ inbox: Inbox }>(`/api/inboxes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteInbox: (id: string) =>
    request<{ ok: boolean }>(`/api/inboxes/${id}`, {
      method: 'DELETE',
    }),

  restoreInboxes: (inboxes: Array<{ address: string; label?: string; platform?: string }>) =>
    request<{ inboxes: Inbox[] }>('/api/inboxes/restore', {
      method: 'POST',
      body: JSON.stringify({ inboxes }),
    }),

  listEmails: (params: {
    inboxId?: string;
    platform?: string;
    filter?: string;
    q?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params.inboxId) sp.set('inboxId', params.inboxId);
    if (params.platform && params.platform !== 'all') sp.set('platform', params.platform);
    if (params.filter && params.filter !== 'all') sp.set('filter', params.filter);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    return request<{ emails: EmailMessage[] }>(`/api/emails?${sp.toString()}`);
  },

  updateEmail: (id: string, body: { isRead?: boolean; isStarred?: boolean }) =>
    request<{ email: EmailMessage }>(`/api/emails/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteEmail: (id: string) =>
    request<{ ok: boolean }>(`/api/emails/${id}`, {
      method: 'DELETE',
    }),

  syncInbox: (inboxId: string) =>
    request<{
      newCount: number;
      newEmails: EmailMessage[];
      heldReason: string | null;
      emails: EmailMessage[];
    }>(`/api/inboxes/${inboxId}/sync`, {
      method: 'POST',
    }),

  waitForInbox: (inboxId: string, timeoutMs = 30000) =>
    request<
      | { status: 'received'; email: EmailMessage; isNew: boolean }
      | { status: 'timeout'; message: string }
      | { status: 'held'; message: string }
    >(`/api/inboxes/${inboxId}/wait`, {
      method: 'POST',
      body: JSON.stringify({ timeoutMs }),
    }),

  simulateEmail: (inboxId: string, platform: 'steam' | 'epic' | 'battlenet' | 'riot') =>
    request<{ email: EmailMessage }>(`/api/inboxes/${inboxId}/simulate`, {
      method: 'POST',
      body: JSON.stringify({ platform }),
    }),

  getSettings: () => request<{ config: ZeroDropConfig }>('/api/settings'),

  updateSettings: (body: {
    apiKey?: string;
    domain?: string;
    clearApiKey?: boolean;
    clearDomain?: boolean;
  }) =>
    request<{ config: ZeroDropConfig }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};

export function subscribeToInboxStream(
  inboxId: string,
  handlers: {
    onConnected?: () => void;
    onEmail: (email: EmailMessage) => void;
    onHeld?: (reason: string) => void;
    onError?: () => void;
  }
): () => void {
  const es = new EventSource(`/api/inboxes/${encodeURIComponent(inboxId)}/stream`, {
    withCredentials: true,
  });

  es.addEventListener('connected', () => {
    handlers.onConnected?.();
  });

  es.addEventListener('email', (event) => {
    try {
      const email = JSON.parse((event as MessageEvent).data) as EmailMessage;
      handlers.onEmail(email);
    } catch {
      // ignore malformed SSE JSON
    }
  });

  es.addEventListener('held', (event) => {
    try {
      const payload = JSON.parse((event as MessageEvent).data) as { reason?: string };
      if (payload.reason) {
        handlers.onHeld?.(payload.reason);
      }
    } catch {
      // ignore
    }
  });

  es.onerror = () => {
    handlers.onError?.();
  };

  return () => {
    es.close();
  };
}
