import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Gamepad2,
  KeyRound,
  MailOpen,
  Star,
  Trash2,
} from 'lucide-react';
import type { EmailMessage, Inbox } from '../types';
import { getPlatformMeta } from '../data/gamingPlatforms';

interface MessageDetailProps {
  email: EmailMessage | null;
  activeInbox: Inbox | null;
  onToggleStar: (email: EmailMessage) => void;
  onToggleRead: (email: EmailMessage) => void;
  onDelete: (email: EmailMessage) => void;
  onOpenHub: () => void;
  onCopyText: (text: string, label: string) => void;
}

export const MessageDetail: React.FC<MessageDetailProps> = ({
  email,
  activeInbox,
  onToggleStar,
  onToggleRead,
  onDelete,
  onOpenHub,
  onCopyText,
}) => {
  const [viewMode, setViewMode] = useState<'formatted' | 'text' | 'raw'>('formatted');
  const [copiedOtp, setCopiedOtp] = useState(false);

  if (!email) {
    return (
      <main className="detail-pane" style={{ alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <div
          style={{
            maxWidth: 460,
            width: '100%',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 16,
            padding: 26,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: 'rgba(56, 189, 248, 0.14)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#38bdf8',
              marginBottom: 14,
            }}
          >
            <Gamepad2 size={24} />
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Ready for Gaming Sign-Ups</h2>
          <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            Copy your TriggerMail address below and paste it into Steam, Epic Games, Battle.net, or
            any sign-up form. Incoming emails and verification codes appear here automatically.
          </p>

          {activeInbox && (
            <div
              style={{
                background: '#0d121c',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                marginBottom: 16,
              }}
            >
              <span className="mono" style={{ fontSize: 12.5, wordBreak: 'break-all', textAlign: 'left' }}>
                {activeInbox.address}
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onCopyText(activeInbox.address, 'Email address')}
              >
                <Copy size={13} /> Copy
              </button>
            </div>
          )}

          <button type="button" className="btn" onClick={onOpenHub}>
            <Gamepad2 size={15} color="#38bdf8" /> Open Gaming Signup Hub
          </button>
        </div>
      </main>
    );
  }

  const platform = getPlatformMeta(email.platform);
  const hasHtml = Boolean(email.htmlBody && email.htmlBody.trim());

  const handleCopyOtp = () => {
    if (!email.otp) return;
    onCopyText(email.otp, 'Verification code');
    setCopiedOtp(true);
    setTimeout(() => setCopiedOtp(false), 1800);
  };

  return (
    <main className="detail-pane">
      <div
        style={{
          padding: '16px 20px 14px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-surface)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '3px 8px',
                  borderRadius: 6,
                  color: platform.color,
                  background: platform.bgTint,
                  border: `1px solid ${platform.borderTint}`,
                }}
              >
                {platform.name}
              </span>
              {email.isSimulated && (
                <span
                  style={{
                    fontSize: 11,
                    padding: '3px 8px',
                    borderRadius: 6,
                    background: 'rgba(148, 163, 184, 0.14)',
                    color: '#cbd5e1',
                  }}
                >
                  Simulated Test Email
                </span>
              )}
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {new Date(email.receivedAt).toLocaleString()}
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, lineHeight: 1.3 }}>
              {email.subject}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToggleStar(email)}
              title={email.isStarred ? 'Unstar' : 'Star'}
            >
              <Star size={14} fill={email.isStarred ? '#fbbf24' : 'none'} color={email.isStarred ? '#fbbf24' : 'currentColor'} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToggleRead(email)}
              title={email.isRead ? 'Mark unread' : 'Mark read'}
            >
              <MailOpen size={14} />
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onDelete(email)}
              title="Delete email"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <div
          style={{
            marginTop: 10,
            fontSize: 12.5,
            color: 'var(--text-secondary)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px 18px',
          }}
        >
          <span>
            <strong style={{ color: 'var(--text-primary)' }}>From:</strong> {email.from}
          </span>
          <span>
            <strong style={{ color: 'var(--text-primary)' }}>To:</strong>{' '}
            <span className="mono">{email.to}</span>
          </span>
        </div>
      </div>

      <div className="pane-scroll" style={{ paddingBottom: 24 }}>
        {email.otp && (
          <div className="otp-hero-box">
            <div>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: '#34d399',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 4,
                }}
              >
                <KeyRound size={14} /> Auto-Extracted Verification Code
              </div>
              <div className="otp-hero-code">{email.otp}</div>
            </div>
            <button type="button" className="btn btn-emerald" onClick={handleCopyOtp}>
              {copiedOtp ? <Check size={15} /> : <Copy size={15} />}
              {copiedOtp ? 'Copied Code!' : 'Copy Code'}
            </button>
          </div>
        )}

        {email.magicLink && (
          <div className="magic-hero-box">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#7dd3fc', marginBottom: 3 }}>
                Verification / Confirm Link Detected
              </div>
              <div
                className="mono"
                style={{
                  fontSize: 11.5,
                  color: 'var(--text-secondary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {email.magicLink}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onCopyText(email.magicLink!, 'Verification link')}
              >
                <Copy size={13} /> Copy Link
              </button>
              <a
                href={email.magicLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-sm"
                style={{ textDecoration: 'none' }}
              >
                <ExternalLink size={13} /> Open Verification Link
              </a>
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '14px 20px 10px',
          }}
        >
          {(['formatted', 'text', 'raw'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`btn btn-sm ${viewMode === mode ? 'btn-primary' : ''}`}
              onClick={() => setViewMode(mode)}
            >
              {mode === 'formatted' ? 'Formatted' : mode === 'text' ? 'Plain Text' : 'Raw Source'}
            </button>
          ))}
        </div>

        <div style={{ padding: '0 20px' }}>
          {viewMode === 'formatted' && hasHtml ? (
            <iframe
              title="Email body"
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              srcDoc={email.htmlBody}
              style={{
                width: '100%',
                minHeight: 460,
                border: '1px solid var(--border)',
                borderRadius: 12,
                background: '#ffffff',
              }}
            />
          ) : viewMode === 'raw' ? (
            <pre
              className="mono"
              style={{
                margin: 0,
                padding: 16,
                background: '#0d121c',
                border: '1px solid var(--border)',
                borderRadius: 12,
                fontSize: 12,
                lineHeight: 1.55,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                color: '#cbd5e1',
              }}
            >
              {email.rawBody || email.textBody}
            </pre>
          ) : (
            <div
              style={{
                padding: 18,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                fontSize: 13.5,
                lineHeight: 1.65,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                color: '#e2e8f0',
              }}
            >
              {email.textBody || '(Empty message body)'}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
