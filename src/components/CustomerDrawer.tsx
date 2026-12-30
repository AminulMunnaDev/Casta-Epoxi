import { useCallback, useEffect, useState } from 'react';
import {
  AuthUser,
  createSharedDesign,
  deleteMyDesign,
  getMyDesigns,
  getMyQuotes,
  loginUser,
  logoutUser,
  QuoteRecord,
  registerUser,
  SavedDesignRecord,
} from '../lib/api';
import { TableConfig } from '../types/table';

interface CustomerDrawerProps {
  open: boolean;
  user: AuthUser | null;
  currentConfig: TableConfig;
  onClose: () => void;
  onAuthChange: (user: AuthUser | null) => void;
  onLoadConfig: (config: TableConfig) => void;
  onCaptureSnapshot: () => string | null;
}

export function CustomerDrawer({
  open,
  user,
  currentConfig,
  onClose,
  onAuthChange,
  onLoadConfig,
  onCaptureSnapshot,
}: CustomerDrawerProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [tab, setTab] = useState<'quotes' | 'designs'>('quotes');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [designs, setDesigns] = useState<SavedDesignRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [savingDesign, setSavingDesign] = useState(false);

  const loadAccountData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [qRes, dRes] = await Promise.all([getMyQuotes(), getMyDesigns()]);
      setQuotes(qRes.quotes);
      setDesigns(dRes.designs);
    } catch {
      // Ignore transient errors
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (open && user) {
      loadAccountData();
    }
  }, [open, user, loadAccountData]);

  if (!open) return null;

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        const res = await loginUser(email.trim(), password);
        onAuthChange(res.user);
      } else {
        const res = await registerUser({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          phone: phone.trim() || undefined,
        });
        onAuthChange(res.user);
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    onAuthChange(null);
    setQuotes([]);
    setDesigns([]);
  };

  const handleSaveCurrent = async () => {
    setSavingDesign(true);
    setError(null);
    try {
      const snap = onCaptureSnapshot();
      await createSharedDesign({
        title: `${currentConfig.wood} ${currentConfig.river} (${currentConfig.length} cm)`,
        config: currentConfig,
        snapshotDataUrl: snap,
      });
      flash('Current table saved to your account.');
      setTab('designs');
      await loadAccountData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save design');
    } finally {
      setSavingDesign(false);
    }
  };

  const handleDeleteDesign = async (id: string) => {
    try {
      await deleteMyDesign(id);
      setDesigns((prev) => prev.filter((d) => d.id !== id));
    } catch {
      // Ignore
    }
  };

  const handleCopyShare = async (slug: string) => {
    const url = `${window.location.origin}/?design=${slug}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    flash('Share link copied to clipboard.');
  };

  return (
    <div className="cust-backdrop" onClick={onClose}>
      <aside className="cust-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="cust-drawer__head">
          <div>
            <span className="cust-eyebrow">CASTA ACCOUNT</span>
            <h2 className="cust-title">{user ? user.fullName : 'Studio Account'}</h2>
          </div>
          <button type="button" className="cust-close" onClick={onClose}>
            Close
          </button>
        </div>

        {!user ? (
          <div className="cust-body">
            <div className="cust-seg">
              <button
                type="button"
                className={authMode === 'login' ? 'is-active' : ''}
                onClick={() => {
                  setAuthMode('login');
                  setError(null);
                }}
              >
                Sign in
              </button>
              <button
                type="button"
                className={authMode === 'register' ? 'is-active' : ''}
                onClick={() => {
                  setAuthMode('register');
                  setError(null);
                }}
              >
                Create account
              </button>
            </div>

            <form className="cust-form" onSubmit={handleAuthSubmit}>
              {authMode === 'register' && (
                <>
                  <input
                    type="text"
                    placeholder="Full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Phone (optional)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </>
              )}
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                type="password"
                placeholder={authMode === 'register' ? 'Password (min 8 chars)' : 'Password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={authMode === 'register' ? 8 : 1}
                required
              />

              {error && <p className="cust-error">{error}</p>}

              <button type="submit" className="cust-primary" disabled={authLoading}>
                {authLoading
                  ? 'Please wait…'
                  : authMode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
              </button>
            </form>

            <p className="cust-note">
              Save multiple table configurations, revisit them anytime, and track your bespoke quote status.
            </p>
          </div>
        ) : (
          <div className="cust-body">
            <div className="cust-account-bar">
              <span className="cust-email">{user.email}</span>
              <div className="cust-account-actions">
                {user.role === 'ADMIN' && (
                  <a className="cust-link-btn" href="/admin">
                    Admin Dashboard ↗
                  </a>
                )}
                <button type="button" className="cust-link-btn" onClick={handleLogout}>
                  Sign out
                </button>
              </div>
            </div>

            <button
              type="button"
              className="cust-primary"
              disabled={savingDesign}
              onClick={handleSaveCurrent}
            >
              {savingDesign ? 'Saving current table…' : 'Save current 3D table'}
            </button>

            {notice && <p className="cust-notice">{notice}</p>}
            {error && <p className="cust-error">{error}</p>}

            <div className="cust-seg">
              <button
                type="button"
                className={tab === 'quotes' ? 'is-active' : ''}
                onClick={() => setTab('quotes')}
              >
                My Quotes ({quotes.length})
              </button>
              <button
                type="button"
                className={tab === 'designs' ? 'is-active' : ''}
                onClick={() => setTab('designs')}
              >
                Saved Designs ({designs.length})
              </button>
            </div>

            {loadingData ? (
              <p className="cust-note">Loading…</p>
            ) : tab === 'quotes' ? (
              quotes.length === 0 ? (
                <p className="cust-note">
                  No quotes yet. Submit a quote from the Summary step while signed in to track it here.
                </p>
              ) : (
                <div className="cust-list">
                  {quotes.map((q) => (
                    <div key={q.id} className="cust-item">
                      {q.snapshotUrl && (
                        <img className="cust-item__img" src={q.snapshotUrl} alt={q.quoteNumber} />
                      )}
                      <div className="cust-item__meta">
                        <div className="cust-item__top">
                          <strong>{q.quoteNumber}</strong>
                          <span className="cust-status">{q.status.replace('_', ' ')}</span>
                        </div>
                        <div className="cust-item__sub">
                          {q.config.wood} · {q.config.river} · {q.config.length} cm
                        </div>
                        {q.quotedPriceCents != null && (
                          <div className="cust-item__price">
                            Quoted: ${Math.round(q.quotedPriceCents / 100).toLocaleString()}
                          </div>
                        )}
                        <button
                          type="button"
                          className="cust-mini-btn"
                          onClick={() => {
                            onLoadConfig(q.config);
                            onClose();
                          }}
                        >
                          Load in 3D
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : designs.length === 0 ? (
              <p className="cust-note">No saved designs yet. Click “Save current 3D table” above.</p>
            ) : (
              <div className="cust-list">
                {designs.map((d) => (
                  <div key={d.id} className="cust-item">
                    {d.snapshotUrl && (
                      <img className="cust-item__img" src={d.snapshotUrl} alt={d.title} />
                    )}
                    <div className="cust-item__meta">
                      <div className="cust-item__top">
                        <strong>{d.title}</strong>
                      </div>
                      <div className="cust-item__sub">
                        {d.config.shape} · {d.config.legs}
                      </div>
                      <div className="cust-item__btns">
                        <button
                          type="button"
                          className="cust-mini-btn"
                          onClick={() => {
                            onLoadConfig(d.config);
                            onClose();
                          }}
                        >
                          Load in 3D
                        </button>
                        <button
                          type="button"
                          className="cust-mini-btn"
                          onClick={() => handleCopyShare(d.shareSlug)}
                        >
                          Share
                        </button>
                        <button
                          type="button"
                          className="cust-mini-btn cust-mini-btn--danger"
                          onClick={() => handleDeleteDesign(d.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
