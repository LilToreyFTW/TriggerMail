import React, { useState } from 'react';
import {
  AlertTriangle,
  FlaskConical,
  KeyRound,
  RefreshCw,
  Search,
  Timer,
} from 'lucide-react';
import type { EmailMessage, Inbox } from '../types';
import { getPlatformMeta } from '../data/gamingPlatforms';

interface MessageListProps {
  inbox: Inbox | null;
  emails: EmailMessage[];
  selectedEmailId: string | null;
  searchQuery: string;
  liveMode: 'connecting' | 'sse' | 'polling';
  syncing: boolean;
  waitingSecondsLeft: number | null;
  heldReason: string | null;
  onSearchChange: (q: string) => void;
  onSelectEmail: (email: EmailMessage) => void;
  onSync: () => void;
  onWaitForCode: () => void;
  onSimulate: (platform: 'steam' | 'epic' | 'battlenet' | 'riot') => void;
  onOpenSettings: () => void;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

export const MessageList: React.FC<MessageListProps> = ({
  inbox,
  emails,
  selectedEmailId,
  searchQuery,
  liveMode,
  syncing,
  waitingSecondsLeft,
  heldReason,
  onSearchChange,
  onSelectEmail,
  onSync,
  onWaitForCode,
  onSimulate,
  onOpenSettings,
}) => {
  const [simMenuOpen, setSimMenuOpen] = useState(false);

  return (
    <section className="message-list-pane">
      <div
        style={{
          padding: '12px 14px',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className={liveMode !== 'connecting' ? 'live-dot' : ''}
              style={
                liveMode === 'connecting'
                  ? { width: 8, height: 8, borderRadius: '50%', background: '#64748b' }
                  : undefined
              }
            />
            <span style={{ fontSize: 12.5, fontWeight: 600 }}>
              {liveMode === 'sse'
                ? 'Live • ZeroDrop'
                : liveMode === 'polling'
                  ? 'Live • Auto-Sync'
                  : 'Connecting...'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!inbox || syncing}
              onClick={onSync}
              title="Check ZeroDrop for new emails"
            >
              <RefreshCw size={13} className={syncing ? 'spin' : ''} />
              {syncing ? 'Syncing' : 'Refresh'}
            </button>

            <button
              type="button"
              className="btn btn-emerald btn-sm"
              disabled={!inbox || waitingSecondsLeft !== null}
              onClick={onWaitForCode}
              title="Wait up to 30s using ZeroDrop waitForLatest"
            >
              <Timer size={13} />
              {waitingSecondsLeft !== null ? `Waiting (${waitingSecondsLeft}s)` : 'Wait 30s'}
            </button>

            <button
              type="button"
              className="btn btn-sm"
              disabled={!inbox}
              onClick={() => setSimMenuOpen((v) => !v)}
              title="Send a realistic test verification email"
            >
              <FlaskConical size={13} />
              Test
            </button>

            {simMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: 6,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-bright)',
                  borderRadius: 10,
                  padding: 6,
                  zIndex: 40,
                  minWidth: 165,
                  boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', padding: '4px 8px', fontWeight: 600 }}>
                  Simulate Gaming Email
                </div>
                {(
                  [
                    ['steam', 'Steam Guard (5-char)'],
                    ['epic', 'Epic Games (6-digit)'],
                    ['battlenet', 'Battle.net (6-digit)'],
                    ['riot', 'Riot Games (6-digit)'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className="nav-item"
                    style={{ padding: '7px 9px', fontSize: 12.5 }}
                    onClick={() => {
                      setSimMenuOpen(false);
                      onSimulate(id);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{ position: 'relative' }}>
          <Search
            size={14}
            color="#64748b"
            style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            className="input"
            style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7, fontSize: 13 }}
            placeholder="Search sender, subject, or OTP code..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        {heldReason && (
          <div
            style={{
              background: 'var(--amber-bg)',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              borderRadius: 8,
              padding: '9px 11px',
              fontSize: 12,
              color: '#fde68a',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
              <AlertTriangle size={14} /> ZeroDrop Held Notice
            </div>
            <div>{heldReason}</div>
            <button
              type="button"
              className="btn btn-sm"
              style={{ alignSelf: 'flex-start' }}
              onClick={onOpenSettings}
            >
              Add Free ZeroDrop API Key
            </button>
          </div>
        )}
      </div>

      <div className="pane-scroll">
        {emails.length === 0 ? (
          <div
            style={{
              padding: '44px 22px',
              textAlign: 'center',
              color: 'var(--text-secondary)',
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
              No emails yet
            </div>
            <div style={{ fontSize: 12.5, lineHeight: 1.55, marginBottom: 16 }}>
              Use your active address on Steam, Epic Games, or Battle.net — or click{' '}
              <strong>Test</strong> above to simulate an incoming verification email.
            </div>
          </div>
        ) : (
          emails.map((email) => {
            const p = getPlatformMeta(email.platform);
            const active = email.id === selectedEmailId;
            const snippet = (email.textBody || '').replace(/\s+/g, ' ').slice(0, 96);

            return (
              <button
                key={email.id}
                type="button"
                className={`message-card ${active ? 'active' : ''} ${!email.isRead ? 'unread' : ''}`}
                onClick={() => onSelectEmail(email)}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 5,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    {!email.isRead && (
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: '#38bdf8',
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: 5,
                        color: p.color,
                        background: p.bgTint,
                        border: `1px solid ${p.borderTint}`,
                        flexShrink: 0,
                      }}
                    >
                      {p.shortLabel}
                    </span>
                    <span
                      style={{
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {email.from.replace(/<[^>]+>/, '').trim() || email.from}
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                    {formatRelativeTime(email.receivedAt)}
                  </span>
                </div>

                <div
                  className="msg-subject"
                  style={{
                    fontSize: 13.5,
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginBottom: 4,
                  }}
                >
                  {email.subject}
                </div>

                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {snippet || 'No preview text'}
                </div>

                {(email.otp || email.isSimulated) && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                    {email.otp && (
                      <span className="otp-pill">
                        <KeyRound size={11} /> {email.otp}
                      </span>
                    )}
                    {email.isSimulated && (
                      <span
                        style={{
                          fontSize: 10.5,
                          padding: '2px 6px',
                          borderRadius: 5,
                          background: 'rgba(148, 163, 184, 0.14)',
                          color: '#94a3b8',
                        }}
                      >
                        Simulated
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
};
