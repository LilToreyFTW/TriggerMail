import React from 'react';
import { Copy, ExternalLink, Gamepad2, Info, Plus, Timer } from 'lucide-react';
import type { Inbox, ZeroDropConfig } from '../types';
import { GAMING_PLATFORMS } from '../data/gamingPlatforms';

interface GamingHubProps {
  inboxes: Inbox[];
  activeInboxId: string;
  config: ZeroDropConfig;
  waitingSecondsLeft: number | null;
  onSelectInbox: (id: string) => void;
  onCreateDedicatedInbox: (platformId: string, platformName: string) => void;
  onCopyAndOpen: (address: string, signupUrl: string, platformName: string) => void;
  onListenForCode: () => void;
  onOpenSettings: () => void;
}

export const GamingHub: React.FC<GamingHubProps> = ({
  inboxes,
  activeInboxId,
  config,
  waitingSecondsLeft,
  onSelectInbox,
  onCreateDedicatedInbox,
  onCopyAndOpen,
  onListenForCode,
  onOpenSettings,
}) => {
  const activeInbox = inboxes.find((i) => i.id === activeInboxId) || inboxes[0] || null;

  return (
    <main className="detail-pane" style={{ gridColumn: 'span 2' }}>
      <div
        style={{
          padding: '18px 24px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-surface)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Gamepad2 size={20} color="#38bdf8" />
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>Gaming Signup Hub</h2>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            Pick an email address, open a gaming platform signup page, and listen for the verification code.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <select
            className="input mono"
            style={{ width: 'auto', minWidth: 260, fontSize: 12.5, padding: '7px 10px' }}
            value={activeInbox?.id || ''}
            onChange={(e) => onSelectInbox(e.target.value)}
          >
            {inboxes.map((inbox) => (
              <option key={inbox.id} value={inbox.id}>
                {inbox.address}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-emerald"
            disabled={!activeInbox || waitingSecondsLeft !== null}
            onClick={onListenForCode}
          >
            <Timer size={14} />
            {waitingSecondsLeft !== null
              ? `Listening (${waitingSecondsLeft}s)...`
              : 'Listen for Code (30s)'}
          </button>
        </div>
      </div>

      <div className="pane-scroll" style={{ padding: 24 }}>
        {config.mode === 'sandbox' && (
          <div
            style={{
              marginBottom: 18,
              padding: '12px 15px',
              borderRadius: 10,
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              fontSize: 12.5,
              color: 'var(--text-secondary)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Info size={16} color="#38bdf8" style={{ flexShrink: 0 }} />
              <span>
                Using shared <span className="mono" style={{ color: '#e2e8f0' }}>@{config.domain}</span>. If a platform blocks disposable domains or hits the 5-inbox/day limit, add a free ZeroDrop API key or your own Workspace domain.
              </span>
            </div>
            <button type="button" className="btn btn-sm" onClick={onOpenSettings}>
              Configure ZeroDrop
            </button>
          </div>
        )}

        <div className="hub-grid">
          {GAMING_PLATFORMS.map((p) => (
            <div key={p.id} className="hub-card">
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 10,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      padding: '4px 9px',
                      borderRadius: 6,
                      color: p.color,
                      background: p.bgTint,
                      border: `1px solid ${p.borderTint}`,
                    }}
                  >
                    {p.name}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onCreateDedicatedInbox(p.id, p.name)}
                    title={`Create a dedicated address tagged for ${p.name}`}
                  >
                    <Plus size={13} /> New Address
                  </button>
                </div>

                <p style={{ margin: '0 0 8px', fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {p.description}
                </p>
                <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Verification:</strong>{' '}
                  {p.verificationType}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  disabled={!activeInbox}
                  onClick={() => activeInbox && onCopyAndOpen(activeInbox.address, p.signupUrl, p.name)}
                >
                  <Copy size={13} /> Copy Email &amp; Sign Up <ExternalLink size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
};
