import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gamepad2, Inbox as InboxIcon, Mail, Menu } from 'lucide-react';
import { api, subscribeToInboxStream, type AuthPayload } from './api';
import { AuthView } from './components/AuthView';
import { CreateInboxModal } from './components/CreateInboxModal';
import { GamingHub } from './components/GamingHub';
import { MessageDetail } from './components/MessageDetail';
import { MessageList } from './components/MessageList';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import type { EmailMessage, FilterKind, Inbox, ToastItem, User, ZeroDropConfig } from './types';

export function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [config, setConfig] = useState<ZeroDropConfig | null>(null);
  const [inboxes, setInboxes] = useState<Inbox[]>([]);
  const [activeInboxId, setActiveInboxId] = useState<string>('');
  const [emails, setEmails] = useState<EmailMessage[]>([]);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<FilterKind>('all');
  const [activePlatform, setActivePlatform] = useState<string>('all');
  const [activeView, setActiveView] = useState<'mail' | 'hub'>('mail');
  const [searchQuery, setSearchQuery] = useState('');

  const [liveMode, setLiveMode] = useState<'connecting' | 'sse' | 'polling'>('connecting');
  const [syncing, setSyncing] = useState(false);
  const [waitingSecondsLeft, setWaitingSecondsLeft] = useState<number | null>(null);
  const [heldReason, setHeldReason] = useState<string | null>(null);

  const [showCreateInbox, setShowCreateInbox] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [mobilePane, setMobilePane] = useState<'sidebar' | 'list' | 'detail'>('list');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const waitTimerRef = useRef<number | null>(null);

  const addToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    },
    []
  );

  const copyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        addToast({
          title: `${label} copied`,
          message: text,
          type: 'success',
        });
      } catch {
        addToast({
          title: `Copy ${label}`,
          message: text,
          type: 'info',
        });
      }
    },
    [addToast]
  );

  const applyAuthPayload = useCallback((payload: AuthPayload) => {
    setUser(payload.user);
    setConfig(payload.config);
    setSelectedEmailId(null);
    setHeldReason(null);

    if (payload.inboxes.length > 0) {
      setInboxes(payload.inboxes);
      setActiveInboxId(payload.inboxes[0].id);
      return;
    }

    setInboxes([]);
    setActiveInboxId('');

    let saved: Array<{ address: string; label?: string; platform?: string }> = [];
    try {
      const raw = localStorage.getItem(`triggermail_inboxes_${payload.user.username}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) saved = parsed;
      }
    } catch {
      saved = [];
    }

    if (saved.length > 0) {
      void api
        .restoreInboxes(saved)
        .then((res) => {
          if (res.inboxes.length > 0) {
            setInboxes(res.inboxes);
            setActiveInboxId(res.inboxes[0].id);
          }
        })
        .catch(() => {
          // ignore recovery error
        });
    } else {
      void api
        .createInbox({ mode: 'random', label: 'Instant Inbox' })
        .then((res) => {
          setInboxes([res.inbox]);
          setActiveInboxId(res.inbox.id);
        })
        .catch(() => {
          // ignore
        });
    }
  }, []);

  useEffect(() => {
    if (!user || inboxes.length === 0) return;
    try {
      localStorage.setItem(
        `triggermail_inboxes_${user.username}`,
        JSON.stringify(
          inboxes.map((i) => ({ address: i.address, label: i.label, platform: i.platform }))
        )
      );
    } catch {
      // ignore storage quota errors
    }
  }, [user, inboxes]);

  useEffect(() => {
    api
      .getMe()
      .then((payload) => {
        applyAuthPayload(payload);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setBooting(false);
      });
  }, [applyAuthPayload]);

  const refreshInboxes = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.listInboxes();
      setInboxes(res.inboxes);
    } catch {
      // ignore transient errors
    }
  }, [user]);

  const refreshEmails = useCallback(async () => {
    if (!user || !activeInboxId) {
      setEmails([]);
      return;
    }
    try {
      const res = await api.listEmails({ inboxId: activeInboxId });
      setEmails(res.emails);
    } catch {
      // ignore
    }
  }, [user, activeInboxId]);

  useEffect(() => {
    void refreshEmails();
  }, [refreshEmails]);

  // Live ZeroDrop SSE stream with automatic polling fallback (for serverless runtimes like Vercel)
  useEffect(() => {
    if (!user || !activeInboxId) {
      setLiveMode('connecting');
      return;
    }

    let cancelled = false;
    let pollTimer: number | null = null;
    let pollingStarted = false;
    let unsubscribeSse = () => {};

    setLiveMode('connecting');
    setHeldReason(null);

    const handleIncomingEmail = (incoming: EmailMessage) => {
      setEmails((prev) => {
        const exists = prev.some((e) => e.id === incoming.id);
        if (exists) return prev;
        return [incoming, ...prev];
      });
      setSelectedEmailId((prev) => prev || incoming.id);
      void refreshInboxes();
      addToast({
        title: 'New Email Received',
        message: `${incoming.subject} (${incoming.from})`,
        type: 'success',
        otp: incoming.otp,
      });
    };

    const startPollingFallback = () => {
      if (cancelled || pollingStarted) return;
      pollingStarted = true;
      unsubscribeSse();
      setLiveMode('polling');

      const pollOnce = async () => {
        if (cancelled) return;
        try {
          const res = await api.syncInbox(activeInboxId);
          if (cancelled) return;
          if (res.heldReason) setHeldReason(res.heldReason);
          if (res.newCount > 0) {
            setEmails(res.emails);
            setSelectedEmailId((prev) => prev || res.newEmails[0]?.id || null);
            void refreshInboxes();
            const first = res.newEmails[0];
            if (first) {
              addToast({
                title: 'New Email Received',
                message: `${first.subject} (${first.from})`,
                type: 'success',
                otp: first.otp,
              });
            }
          }
        } catch {
          // ignore transient poll errors
        }
      };

      void pollOnce();
      pollTimer = window.setInterval(() => {
        void pollOnce();
      }, 4000);
    };

    unsubscribeSse = subscribeToInboxStream(activeInboxId, {
      onConnected: () => {
        if (!cancelled && !pollingStarted) setLiveMode('sse');
      },
      onEmail: handleIncomingEmail,
      onHeld: (reason) => {
        setHeldReason(reason);
      },
      onError: () => {
        startPollingFallback();
      },
    });

    return () => {
      cancelled = true;
      unsubscribeSse();
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
      }
      setLiveMode('connecting');
    };
  }, [user, activeInboxId, addToast, refreshInboxes]);

  useEffect(() => {
    return () => {
      if (waitTimerRef.current) {
        window.clearInterval(waitTimerRef.current);
      }
    };
  }, []);

  const activeInbox = useMemo(
    () => inboxes.find((i) => i.id === activeInboxId) || inboxes[0] || null,
    [inboxes, activeInboxId]
  );

  const filteredEmails = useMemo(() => {
    return emails.filter((e) => {
      if (activeFilter === 'otp' && !e.otp) return false;
      if (activeFilter === 'starred' && !e.isStarred) return false;
      if (activePlatform !== 'all' && e.platform !== activePlatform) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hit =
          e.from.toLowerCase().includes(q) ||
          e.subject.toLowerCase().includes(q) ||
          e.textBody.toLowerCase().includes(q) ||
          (e.otp || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [emails, activeFilter, activePlatform, searchQuery]);

  const selectedEmail = useMemo(
    () => emails.find((e) => e.id === selectedEmailId) || null,
    [emails, selectedEmailId]
  );

  async function handleSelectEmail(email: EmailMessage) {
    setSelectedEmailId(email.id);
    setMobilePane('detail');
    if (!email.isRead) {
      setEmails((prev) =>
        prev.map((item) => (item.id === email.id ? { ...item, isRead: true } : item))
      );
      try {
        await api.updateEmail(email.id, { isRead: true });
        void refreshInboxes();
      } catch {
        // ignore
      }
    }
  }

  async function handleSync() {
    if (!activeInbox) return;
    setSyncing(true);
    try {
      const res = await api.syncInbox(activeInbox.id);
      setEmails(res.emails);
      setHeldReason(res.heldReason);
      await refreshInboxes();
      if (res.newCount > 0) {
        addToast({
          title: `${res.newCount} new email${res.newCount > 1 ? 's' : ''}`,
          message: res.newEmails[0]?.subject || 'Inbox updated',
          type: 'success',
          otp: res.newEmails[0]?.otp,
        });
      } else {
        addToast({
          title: 'Inbox up to date',
          message: 'Checked ZeroDrop — no new messages yet.',
          type: 'info',
        });
      }
    } catch (err) {
      addToast({
        title: 'Sync error',
        message: err instanceof Error ? err.message : 'Failed to sync inbox.',
        type: 'error',
      });
    } finally {
      setSyncing(false);
    }
  }

  async function handleWaitForCode() {
    if (!activeInbox || waitingSecondsLeft !== null) return;
    setWaitingSecondsLeft(30);
    if (waitTimerRef.current) window.clearInterval(waitTimerRef.current);
    waitTimerRef.current = window.setInterval(() => {
      setWaitingSecondsLeft((prev) => (prev && prev > 1 ? prev - 1 : prev));
    }, 1000);

    try {
      const res = await api.waitForInbox(activeInbox.id, 30000);
      if (res.status === 'received') {
        await refreshEmails();
        await refreshInboxes();
        setSelectedEmailId(res.email.id);
        setActiveView('mail');
        setMobilePane('detail');
        addToast({
          title: 'Email Arrived!',
          message: res.email.subject,
          type: 'success',
          otp: res.email.otp,
        });
      } else if (res.status === 'held') {
        setHeldReason(res.message);
        addToast({
          title: 'ZeroDrop Held Email',
          message: res.message,
          type: 'warning',
        });
      } else {
        addToast({
          title: 'No email arrived within 30s',
          message: 'Make sure the gaming site sent to your active address, then try again.',
          type: 'info',
        });
      }
    } catch (err) {
      addToast({
        title: 'Wait failed',
        message: err instanceof Error ? err.message : 'Could not wait for email.',
        type: 'error',
      });
    } finally {
      if (waitTimerRef.current) {
        window.clearInterval(waitTimerRef.current);
        waitTimerRef.current = null;
      }
      setWaitingSecondsLeft(null);
    }
  }

  async function handleSimulate(platform: 'steam' | 'epic' | 'battlenet' | 'riot') {
    if (!activeInbox) return;
    try {
      const { email } = await api.simulateEmail(activeInbox.id, platform);
      setEmails((prev) => (prev.some((e) => e.id === email.id) ? prev : [email, ...prev]));
      setSelectedEmailId(email.id);
      setMobilePane('detail');
      void refreshInboxes();
    } catch (err) {
      addToast({
        title: 'Simulation failed',
        message: err instanceof Error ? err.message : 'Could not simulate email.',
        type: 'error',
      });
    }
  }

  async function handleToggleStar(email: EmailMessage) {
    const next = !email.isStarred;
    setEmails((prev) => prev.map((e) => (e.id === email.id ? { ...e, isStarred: next } : e)));
    try {
      await api.updateEmail(email.id, { isStarred: next });
    } catch {
      // revert on error
      setEmails((prev) => prev.map((e) => (e.id === email.id ? { ...e, isStarred: !next } : e)));
    }
  }

  async function handleToggleRead(email: EmailMessage) {
    const next = !email.isRead;
    setEmails((prev) => prev.map((e) => (e.id === email.id ? { ...e, isRead: next } : e)));
    try {
      await api.updateEmail(email.id, { isRead: next });
      void refreshInboxes();
    } catch {
      setEmails((prev) => prev.map((e) => (e.id === email.id ? { ...e, isRead: !next } : e)));
    }
  }

  async function handleDeleteEmail(email: EmailMessage) {
    try {
      await api.deleteEmail(email.id);
      setEmails((prev) => prev.filter((e) => e.id !== email.id));
      if (selectedEmailId === email.id) {
        setSelectedEmailId(null);
      }
      void refreshInboxes();
    } catch (err) {
      addToast({
        title: 'Delete failed',
        message: err instanceof Error ? err.message : 'Could not delete email.',
        type: 'error',
      });
    }
  }

  async function handleDeleteInbox(inbox: Inbox) {
    if (inboxes.length <= 1) return;
    try {
      await api.deleteInbox(inbox.id);
      const remaining = inboxes.filter((i) => i.id !== inbox.id);
      setInboxes(remaining);
      if (activeInboxId === inbox.id) {
        setActiveInboxId(remaining[0]?.id || '');
        setSelectedEmailId(null);
      }
      addToast({
        title: 'Address deleted',
        message: inbox.address,
        type: 'info',
      });
    } catch (err) {
      addToast({
        title: 'Could not delete address',
        message: err instanceof Error ? err.message : 'Error deleting address.',
        type: 'error',
      });
    }
  }

  async function handleCreateDedicatedInbox(platformId: string, platformName: string) {
    try {
      const { inbox } = await api.createInbox({
        mode: 'random',
        platform: platformId,
        label: `${platformName} Account`,
      });
      setInboxes((prev) => [...prev, inbox]);
      setActiveInboxId(inbox.id);
      void copyText(inbox.address, `${platformName} email`);
    } catch (err) {
      addToast({
        title: 'Could not create address',
        message: err instanceof Error ? err.message : 'Failed to create address.',
        type: 'error',
      });
    }
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setInboxes([]);
    setEmails([]);
    setSelectedEmailId(null);
  }

  if (booting) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          fontSize: 14,
        }}
      >
        Loading TriggerMail...
      </div>
    );
  }

  if (!user || !config) {
    return <AuthView onSuccess={applyAuthPayload} />;
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div className="mobile-bar">
        <div className="brand-row">
          <div className="brand-badge" style={{ width: 28, height: 28, borderRadius: 7 }}>
            <Mail size={15} />
          </div>
          <strong style={{ fontSize: 14 }}>TriggerMail</strong>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`btn btn-sm ${mobilePane === 'sidebar' ? 'btn-primary' : ''}`}
            onClick={() => setMobilePane('sidebar')}
          >
            <Menu size={14} /> Addresses
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeView === 'mail' && mobilePane === 'list' ? 'btn-primary' : ''}`}
            onClick={() => {
              setActiveView('mail');
              setMobilePane('list');
            }}
          >
            <InboxIcon size={14} /> Inbox
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeView === 'hub' ? 'btn-primary' : ''}`}
            onClick={() => {
              setActiveView('hub');
              setMobilePane('detail');
            }}
          >
            <Gamepad2 size={14} /> Hub
          </button>
        </div>
      </div>

      <div className="app-layout" style={{ flex: 1 }}>
        <div className={mobilePane === 'sidebar' ? '' : 'mobile-hidden'} style={{ display: 'contents' }}>
          <Sidebar
            user={user}
            config={config}
            inboxes={inboxes}
            activeInboxId={activeInboxId}
            activeFilter={activeFilter}
            activePlatform={activePlatform}
            activeView={activeView}
            emails={emails}
            onSelectInbox={(id) => {
              setActiveInboxId(id);
              setSelectedEmailId(null);
              setMobilePane('list');
            }}
            onSelectFilter={(f) => {
              setActiveFilter(f);
              setMobilePane('list');
            }}
            onSelectPlatform={(p) => {
              setActivePlatform(p);
              setMobilePane('list');
            }}
            onSelectView={(v) => {
              setActiveView(v);
              setMobilePane(v === 'hub' ? 'detail' : 'list');
            }}
            onOpenCreateInbox={() => setShowCreateInbox(true)}
            onDeleteInbox={handleDeleteInbox}
            onOpenSettings={() => setShowSettings(true)}
            onLogout={handleLogout}
            onCopyAddress={(addr) => void copyText(addr, 'Email address')}
          />
        </div>

        {activeView === 'hub' ? (
          <div className={mobilePane === 'detail' ? '' : 'mobile-hidden'} style={{ display: 'contents' }}>
            <GamingHub
              inboxes={inboxes}
              activeInboxId={activeInboxId}
              config={config}
              waitingSecondsLeft={waitingSecondsLeft}
              onSelectInbox={setActiveInboxId}
              onCreateDedicatedInbox={handleCreateDedicatedInbox}
              onCopyAndOpen={(address, url, platformName) => {
                void copyText(address, `${platformName} email`);
                window.open(url, '_blank', 'noopener,noreferrer');
              }}
              onListenForCode={handleWaitForCode}
              onOpenSettings={() => setShowSettings(true)}
            />
          </div>
        ) : (
          <>
            <div className={mobilePane === 'list' ? '' : 'mobile-hidden'} style={{ display: 'contents' }}>
              <MessageList
                inbox={activeInbox}
                emails={filteredEmails}
                selectedEmailId={selectedEmailId}
                searchQuery={searchQuery}
                liveMode={liveMode}
                syncing={syncing}
                waitingSecondsLeft={waitingSecondsLeft}
                heldReason={heldReason}
                onSearchChange={setSearchQuery}
                onSelectEmail={handleSelectEmail}
                onSync={handleSync}
                onWaitForCode={handleWaitForCode}
                onSimulate={handleSimulate}
                onOpenSettings={() => setShowSettings(true)}
              />
            </div>

            <div className={mobilePane === 'detail' ? '' : 'mobile-hidden'} style={{ display: 'contents' }}>
              <MessageDetail
                email={selectedEmail}
                activeInbox={activeInbox}
                onToggleStar={handleToggleStar}
                onToggleRead={handleToggleRead}
                onDelete={handleDeleteEmail}
                onOpenHub={() => setActiveView('hub')}
                onCopyText={(txt, lbl) => void copyText(txt, lbl)}
              />
            </div>
          </>
        )}
      </div>

      {showCreateInbox && (
        <CreateInboxModal
          config={config}
          onClose={() => setShowCreateInbox(false)}
          onCreated={(inbox) => {
            setInboxes((prev) => [...prev, inbox]);
            setActiveInboxId(inbox.id);
            setSelectedEmailId(null);
            setActiveView('mail');
            setShowCreateInbox(false);
            void copyText(inbox.address, 'New email address');
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          config={config}
          onClose={() => setShowSettings(false)}
          onUpdated={(nextConfig) => {
            setConfig(nextConfig);
            setShowSettings(false);
            addToast({
              title: 'ZeroDrop settings saved',
              message: `Active domain: ${nextConfig.domain} (${nextConfig.mode})`,
              type: 'success',
            });
          }}
        />
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        onCopyOtp={(otp) => void copyText(otp, 'Verification code')}
      />
    </div>
  );
}

export default App;
