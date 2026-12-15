import React, { useState } from 'react';
import { Gamepad2, Mail, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { api, type AuthPayload } from '../api';
import { GAMING_PLATFORMS } from '../data/gamingPlatforms';

interface AuthViewProps {
  onSuccess: (payload: AuthPayload) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onSuccess }) => {
  const [tab, setTab] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [customHandle, setCustomHandle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const previewHandle = customHandle.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload =
        tab === 'register'
          ? await api.register({
              username: username.trim(),
              password,
              customHandle: previewHandle || undefined,
            })
          : await api.login({ username: username.trim(), password });
      onSuccess(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGuest() {
    setError(null);
    setLoading(true);
    try {
      const payload = await api.guestLogin();
      onSuccess(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create guest inbox.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <div className="auth-hero">
          <div>
            <div className="brand-row">
              <div className="brand-badge">
                <Mail size={20} />
              </div>
              <div>
                <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>
                  TriggerMail
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Instant Gaming Email &amp; Verification Inbox
                </div>
              </div>
            </div>

            <h1
              style={{
                fontSize: 30,
                lineHeight: 1.18,
                marginTop: 26,
                marginBottom: 14,
                fontWeight: 700,
                letterSpacing: '-0.025em',
              }}
            >
              Create email addresses ready for Steam, Epic Games, Battle.net &amp; more.
            </h1>

            <p style={{ color: 'var(--text-secondary)', fontSize: 14.5, lineHeight: 1.6, margin: 0 }}>
              Generate instant or custom email addresses powered by ZeroDrop, receive real
              sign-up emails in real time, and grab auto-extracted verification codes and confirm
              links with one click.
            </p>

            <div className="platform-chips">
              {GAMING_PLATFORMS.slice(0, 8).map((p) => (
                <span
                  key={p.id}
                  className="platform-chip"
                  style={{
                    color: p.color,
                    background: p.bgTint,
                    borderColor: p.borderTint,
                  }}
                >
                  {p.name}
                </span>
              ))}
            </div>
          </div>

          <div
            style={{
              marginTop: 28,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              paddingTop: 20,
              borderTop: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Zap size={18} color="#38bdf8" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Live OTP Extraction</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  Steam Guard, 6-digit codes &amp; magic links surface automatically.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <ShieldCheck size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Saved History</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  Keep your addresses &amp; verification emails stored in your account.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-card">
          <div className="tabs-row">
            <button
              type="button"
              className={`tab-btn ${tab === 'register' ? 'active' : ''}`}
              onClick={() => {
                setTab('register');
                setError(null);
              }}
            >
              Create Account
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'login' ? 'active' : ''}`}
              onClick={() => {
                setTab('login');
                setError(null);
              }}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label
                style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}
              >
                Username
              </label>
              <input
                className="input"
                type="text"
                placeholder="e.g. cyber_gamer"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={24}
                autoComplete="username"
              />
            </div>

            <div>
              <label
                style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}
              >
                Password
              </label>
              <input
                className="input"
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
              />
            </div>

            {tab === 'register' && (
              <div>
                <label
                  style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}
                >
                  Custom Email Handle <span style={{ color: 'var(--text-muted)' }}>(optional)</span>
                </label>
                <input
                  className="input mono"
                  type="text"
                  placeholder="Leave blank for instant ZeroDrop address"
                  value={customHandle}
                  onChange={(e) => setCustomHandle(e.target.value)}
                />
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 6 }}>
                  {previewHandle ? (
                    <>
                      Your email:{' '}
                      <span className="mono" style={{ color: '#38bdf8' }}>
                        {previewHandle}@zerodrop-sandbox.online
                      </span>
                    </>
                  ) : (
                    'Blank generates a unique random address automatically.'
                  )}
                </div>
              </div>
            )}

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

            <button className="btn btn-primary" type="submit" disabled={loading} style={{ padding: '10px 14px' }}>
              <Gamepad2 size={16} />
              {loading
                ? 'Please wait...'
                : tab === 'register'
                  ? 'Create Account & Email Address'
                  : 'Sign In to Inbox'}
            </button>
          </form>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              margin: '18px 0',
              color: 'var(--text-muted)',
              fontSize: 12,
            }}
          >
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            <span>or jump right in</span>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          </div>

          <button
            type="button"
            className="btn"
            style={{ width: '100%', padding: '10px 14px' }}
            disabled={loading}
            onClick={handleGuest}
          >
            <Sparkles size={16} color="#38bdf8" />
            Instant Guest Inbox (1-Click ZeroDrop Address)
          </button>
        </div>
      </div>
    </div>
  );
};
