export interface User {
  id: string;
  username: string;
  isGuest: boolean;
}

export interface Inbox {
  id: string;
  address: string;
  label: string;
  platform: string;
  createdAt: string;
  unreadCount: number;
  totalCount: number;
}

export interface EmailMessage {
  id: string;
  inboxId: string;
  externalId: string;
  from: string;
  to: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  rawBody: string;
  otp: string | null;
  magicLink: string | null;
  platform: string;
  isRead: boolean;
  isStarred: boolean;
  isSimulated: boolean;
  receivedAt: string;
}

export interface ZeroDropConfig {
  hasApiKey: boolean;
  maskedApiKey: string | null;
  prefix: string | null;
  domain: string;
  mode: 'workspace' | 'private' | 'sandbox';
  baseUrl: string;
}

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  otp?: string | null;
}

export type FilterKind = 'all' | 'otp' | 'starred';
