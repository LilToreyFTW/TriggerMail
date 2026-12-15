import React, { useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  Inbox as InboxIcon,
  KeyRound,
  LogOut,
  Mail,
  Plus,
  Settings,
  Star,
  Trash2,
} from 'lucide-react';
import type { EmailMessage, FilterKind, Inbox, User, ZeroDropConfig } from '../types';
import { GAMING_PLATFORMS, getPlatformMeta } from '../data/gamingPlatforms';

interface SidebarProps {
  user: User;
  config: ZeroDropConfig;
  inboxes: Inbox[];
  activeInboxId: string;
  activeFilter: FilterKind;
  activePlatform: string;
  activeView: 'mail' | 'hub';
  emails: EmailMessage[];
  onSelectInbox: (id: string) => void;
  onSelectFilter: (filter: FilterKind) => void;
  onSelectPlatform: (platform: string) => void;
  onSelectView: (view: 'mail' | 'hub') => void;
  onOpenCreateInbox: () => void;
  onDeleteInbox: (inbox: Inbox) => void;
  onOpenSettings: () => void;
  onLogout: () => void;
  onCopyAddress: (address: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  config,
  inboxes,
  activeInboxId,
  activeFilter,
  activePlatform,
  activeView,
  emails,
  onSelectInbox,
  onSelectFilter,
  onSelectPlatform,
  onSelectView,
  onOpenCreateInbox,
  onDeleteInbox,
  onOpenSettings,
  onLogout,
  onCopyAddress,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const activeInbox = inboxes.find((i) => i.id === activeInboxId) || inboxes[0] || null;

  const platformCounts = emails.reduce<Record<string, number>>((acc, e) => {
    acc[e.platform] = (acc[e.platform] || 0) + 1;
    return acc;
  }, {});

  const handleCopy = (id: string, address: string) => {
    onCopyAddress(address);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const modeLabel =
    config.mode === 'workspace'
      ? 'Workspace'
      : config.mode === 'private'
        ? 'Private Key'
        : 'Sandbox';

  return (
    <aside className="sidebar">
      <div
        style={{
          padding: '14px 14px 10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div className="brand-row">
          <div className="brand-badge" style={{ width: 32, height: 32, borderRadius: 8 }}>
            <Mail size={17} />
          </div>
          <div>
            <div style={{ fontSize: 15.5, fontWeight: 700, letterSpacing: '-0.01em' }}>
              TriggerMail
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>ZeroDrop Powered</div>
          </div>
        </div>
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: 99,
            background:
              config.mode === 'sandbox' ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.14)',
            color: config.mode === 'sandbox' ? '#fbbf24' : '#34d399',
            border: `1px solid ${
              config.mode === 'sandbox' ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'
            }`,
          }}
        >
          {modeLabel}
        </span>
      </div>

      {activeInbox && (
        <div className="active-address-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
            }}
          >
            <span style={{ fontSize: 11, fontWeight: 600, color: '#7dd3fc', textTransform: 'uppercase' }}>
              Active Email Address
            </span>
            {activeInbox.platform && (
              <span style={{ fontSize: 10.5, color: getPlatformMeta(activeInbox.platform).color }}>
                {getPlatformMeta(activeInbox.platform).name}
              </span>
            )}
          </div>
          <div
            className="mono"
            style={{
              fontSize: 12,
              color: '#ffffff',
              wordBreak: 'break-all',
              lineHeight: 1.4,
              marginBottom: 8,
            }}
          >
            {activeInbox.address}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ width: '100%' }}
            onClick={() => handleCopy('active', activeInbox.address)}
          >
            {copiedId === 'active' ? <Check size={13} /> : <Copy size={13} />}
            {copiedId === 'active' ? 'Copied to Clipboard!' : 'Copy Email Address'}
          </button>
        </div>
      )}

      <div className="pane-scroll" style={{ padding: '4px 10px 12px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '6px 4px',
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: 'var(--text-muted)',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
            }}
          >
            My Email Addresses ({inboxes.length})
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onOpenCreateInbox}
            title="Create new email address"
            style={{ padding: '3px 7px', color: '#38bdf8' }}
          >
            <Plus size={14} /> New
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {inboxes.map((inbox) => {
            const isSelected = activeView === 'mail' && inbox.id === activeInboxId;
            return (
              <div
                key={inbox.id}
                className={`inbox-item ${isSelected ? 'active' : ''}`}
                style={{ padding: '6px 8px' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectInbox(inbox.id);
                    onSelectView('mail');
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    textAlign: 'left',
                    background: 'transparent',
                    border: 'none',
                    color: 'inherit',
                    padding: 0,
                  }}
                >
                  <div
                    className="mono"
                    style={{
                      fontSize: 11.5,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {inbox.address}
                  </div>
                  {(inbox.label || inbox.platform) && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {inbox.label || getPlatformMeta(inbox.platform).name}
                    </div>
                  )}
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  {inbox.unreadCount > 0 && (
                    <span className="badge-count badge-unread">{inbox.unreadCount}</span>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: 4 }}
                    title="Copy address"
                    onClick={() => handleCopy(inbox.id, inbox.address)}
                  >
                    {copiedId === inbox.id ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                  </button>
                  {inboxes.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 4 }}
                      title="Delete address"
                      onClick={() => onDeleteInbox(inbox)}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ height: 1, background: 'var(--border)', margin: '12px 4px' }} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <button
            type="button"
            className={`nav-item ${activeView === 'mail' && activeFilter === 'all' && activePlatform === 'all' ? 'active' : ''}`}
            onClick={() => {
              onSelectView('mail');
              onSelectFilter('all');
              onSelectPlatform('all');
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <InboxIcon size={15} /> All Mail
            </span>
            <span className="badge-count">{emails.length}</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeView === 'mail' && activeFilter === 'otp' ? 'active' : ''}`}
            onClick={() => {
              onSelectView('mail');
              onSelectFilter('otp');
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <KeyRound size={15} /> Verification Codes
            </span>
            <span className="badge-count">{emails.filter((e) => Boolean(e.otp)).length}</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeView === 'mail' && activeFilter === 'starred' ? 'active' : ''}`}
            onClick={() => {
              onSelectView('mail');
              onSelectFilter('starred');
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Star size={15} /> Starred
            </span>
            <span className="badge-count">{emails.filter((e) => e.isStarred).length}</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeView === 'hub' ? 'active' : ''}`}
            onClick={() => onSelectView('hub')}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Gamepad2 size={15} color="#38bdf8" /> Gaming Signup Hub
            </span>
            <span
              style={{
                fontSize: 10.5,
                padding: '2px 6px',
                borderRadius: 6,
                background: 'rgba(56, 189, 248, 0.16)',
                color: '#38bdf8',
                fontWeight: 600,
              }}
            >
              12
            </span>
          </button>
        </div>

        <div style={{ height: 1, background: 'var(--border)', margin: '12px 4px' }} />

        <div
          style={{
            padding: '4px 4px 6px',
            fontSize: 11,
            fontWeight: 700,
            color: 'var(--text-muted)',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
          }}
        >
          Gaming Filters
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, padding: '0 2px' }}>
          <button
            type="button"
            className={`btn btn-sm ${activePlatform === 'all' ? 'btn-primary' : ''}`}
            onClick={() => {
              onSelectView('mail');
              onSelectPlatform('all');
            }}
          >
            All
          </button>
          {GAMING_PLATFORMS.slice(0, 6).map((p) => {
            const count = platformCounts[p.id] || 0;
            const selected = activePlatform === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onSelectView('mail');
                  onSelectPlatform(selected ? 'all' : p.id);
                }}
                style={{
                  borderColor: selected ? p.color : 'var(--border)',
                  background: selected ? p.bgTint : 'var(--bg-elevated)',
                  color: selected ? p.color : 'var(--text-secondary)',
                }}
              >
                {p.name}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      <div
        style={{
          padding: '10px 12px',
          borderTop: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {user.username}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {user.isGuest ? 'Guest session' : 'Registered account'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenSettings}
            title="ZeroDrop Settings"
          >
            <Settings size={14} />
          </button>
          <button type="button" className="btn btn-sm" onClick={onLogout} title="Sign Out">
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
};
