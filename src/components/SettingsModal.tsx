import React, { useState } from 'react';
import { ExternalLink, KeyRound, X } from 'lucide-react';
import { api } from '../api';
import type { ZeroDropConfig } from '../types';

interface SettingsModalProps {
  config: ZeroDropConfig;
  onClose: () => void;
  onUpdated: (config: ZeroDropConfig) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  config,
  onClose,
  onUpdated,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [domain, setDomain] = useState(
    config.domain !== 'zerodrop-sandbox.online' ? config.domain : ''
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload: {
        apiKey?: string;
        domain?: string;
        clearDomain?: boolean;
      } = {};
      if (apiKey.trim()) payload.apiKey = apiKey.trim();
      if (domain.trim()) {
        payload.domain = domain.trim();
      } else if (config.domain !== 'zerodrop-sandbox.online') {
        payload.clearDomain = true;
      }

      const res = await api.updateSettings(payload);
      onUpdated(res.config);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetSandbox() {
    setError(null);
    setSaving(true);
    try {
      const res = await api.updateSettings({ clearApiKey: true, clearDomain: true });
      setApiKey('');
      setDomain('');
      onUpdated(res.config);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset settings.');
    } finally {
      setSaving(false);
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
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={18} color="#38bdf8" />
            <h3 style={{ margin: 0, fontSize: 17 }}>ZeroDrop Configuration</h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: '#0d121c',
            border: '1px solid var(--border)',
            fontSize: 12.5,
            marginBottom: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div>
            <strong>Mode:</strong>{' '}
            <span style={{ color: '#38bdf8' }}>{config.mode.toUpperCase()}</span>
          </div>
          <div>
            <strong>Active Domain:</strong> <span className="mono">{config.domain}</span>
          </div>
          <div>
            <strong>API Key:</strong>{' '}
            <span className="mono">{config.maskedApiKey || 'None (Free Sandbox)'}</span>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <label style={{ fontSize: 12.5, fontWeight: 600 }}>ZeroDrop API Key</label>
              <a
                href="https://zerodrop.dev/keys"
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: 11.5, color: '#38bdf8', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                Get free key <ExternalLink size={11} />
              </a>
            </div>
            <input
              className="input mono"
              type="password"
              placeholder={config.hasApiKey ? 'Leave blank to keep existing key' : 'zd_xxxx_...'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 5 }}>
              A free key lifts the 5-inboxes/day/sender limit and keeps your inboxes private.
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                Custom Workspace Domain <span style={{ color: 'var(--text-muted)' }}>(optional)</span>
              </label>
              <a
                href="https://zerodrop.dev"
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: 11.5, color: '#38bdf8', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                ZeroDrop Workspaces <ExternalLink size={11} />
              </a>
            </div>
            <input
              className="input mono"
              placeholder="e.g. mail.mygamingdomain.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
            />
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 5 }}>
              Useful if a gaming platform rejects shared sandbox domains.
            </div>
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

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleResetSandbox} disabled={saving}>
              Reset to Sandbox
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
