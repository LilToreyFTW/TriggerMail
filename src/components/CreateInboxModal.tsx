import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { api } from '../api';
import { GAMING_PLATFORMS } from '../data/gamingPlatforms';
import type { Inbox, ZeroDropConfig } from '../types';

interface CreateInboxModalProps {
  config: ZeroDropConfig;
  onClose: () => void;
  onCreated: (inbox: Inbox) => void;
}

export const CreateInboxModal: React.FC<CreateInboxModalProps> = ({
  config,
  onClose,
  onCreated,
}) => {
  const [mode, setMode] = useState<'random' | 'custom'>('random');
  const [handle, setHandle] = useState('');
  const [label, setLabel] = useState('');
  const [platform, setPlatform] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const cleanHandle = handle.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const previewLocal =
    config.prefix &&
    config.domain === 'zerodrop-sandbox.online' &&
    cleanHandle &&
    !cleanHandle.startsWith(`${config.prefix}-`)
      ? `${config.prefix}-${cleanHandle}`
      : cleanHandle;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { inbox } = await api.createInbox({
        mode,
        handle: mode === 'custom' ? cleanHandle : undefined,
        label,
        platform,
      });
      onCreated(inbox);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create email address.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 17 }}>Create Email Address</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="tabs-row">
          <button
            type="button"
            className={`tab-btn ${mode === 'random' ? 'active' : ''}`}
            onClick={() => setMode('random')}
          >
            Instant Random
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'custom' ? 'active' : ''}`}
            onClick={() => setMode('custom')}
          >
            Custom Handle
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {mode === 'custom' ? (
            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                Desired Handle
              </label>
              <input
                className="input mono"
                placeholder="e.g. my.steam.alt"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                required
              />
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 6 }}>
                Result:{' '}
                <span className="mono" style={{ color: '#38bdf8' }}>
                  {previewLocal || '<handle>'}@{config.domain}
                </span>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: 12,
                borderRadius: 8,
                background: '#0d121c',
                border: '1px solid var(--border)',
                fontSize: 12.5,
                color: 'var(--text-secondary)',
              }}
            >
              Calls <span className="mono">mail.generateInbox()</span> to mint a fresh unique
              address on <span className="mono">@{config.domain}</span> instantly.
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
              Gaming Platform <span style={{ color: 'var(--text-muted)' }}>(optional)</span>
            </label>
            <select
              className="input"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
            >
              <option value="">General / Any Platform</option>
              {GAMING_PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
              Label <span style={{ color: 'var(--text-muted)' }}>(optional)</span>
            </label>
            <input
              className="input"
              placeholder="e.g. Main Steam Account"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          {error && (
            <div
              style={{
                background: 'var(--rose-bg)',
                border: '1px solid rgba(244, 63, 94, 0.4)',
                color: '#fda4af',
                padding: '9px 12px',
                borderRadius: 8,
                fontSize: 12.5,
              }}
            >
              {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Sparkles size={14} />
              {loading ? 'Creating...' : 'Create Address'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
