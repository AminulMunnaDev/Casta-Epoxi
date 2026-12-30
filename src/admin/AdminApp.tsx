import { useCallback, useEffect, useState } from 'react';
import {
  AdminStats,
  AuthUser,
  getAdminQuoteDetail,
  getAdminQuotes,
  getAdminStats,
  loginUser,
  logoutUser,
  QuoteRecord,
  QuoteStatus,
  refreshSession,
  updateAdminQuote,
} from '../lib/api';
import { WOOD_OPTIONS } from '../data/options';
import './admin.css';

const STATUSES: QuoteStatus[] = [
  'NEW',
  'REVIEWED',
  'QUOTED',
  'IN_PRODUCTION',
  'COMPLETED',
  'CANCELLED',
];

const STATUS_LABELS: Record<QuoteStatus, string> = {
  NEW: 'New',
  REVIEWED: 'Reviewed',
  QUOTED: 'Quoted',
  IN_PRODUCTION: 'In Production',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

function formatCurrency(cents: number | null | undefined): string {
  if (cents == null) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function AdminApp() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [woodFilter, setWoodFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [selected, setSelected] = useState<QuoteRecord | null>(null);
  const [editStatus, setEditStatus] = useState<QuoteStatus>('NEW');
  const [editPriceDollars, setEditPriceDollars] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    refreshSession()
      .then((res) => {
        if (res?.user.role === 'ADMIN') {
          setUser(res.user);
        }
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoadingList(true);
    try {
      const [s, list] = await Promise.all([
        getAdminStats(),
        getAdminQuotes({
          status: statusFilter,
          wood: woodFilter,
          q: searchQuery,
        }),
      ]);
      setStats(s);
      setQuotes(list.quotes);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoadingList(false);
    }
  }, [statusFilter, woodFilter, searchQuery]);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadDashboard();
    }
  }, [user, loadDashboard]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await loginUser(email.trim(), password);
      if (res.user.role !== 'ADMIN') {
        await logoutUser();
        setAuthError('This account does not have studio admin permissions.');
        return;
      }
      setUser(res.user);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
    setSelected(null);
  };

  const openQuote = async (q: QuoteRecord) => {
    setSelected(q);
    setEditStatus(q.status);
    setEditPriceDollars(q.quotedPriceCents != null ? String(Math.round(q.quotedPriceCents / 100)) : '');
    setEditNotes(q.adminNotes ?? '');
    setSaveFeedback(null);
    try {
      const { quote } = await getAdminQuoteDetail(q.id);
      setSelected(quote);
    } catch {
      // Keep summary record
    }
  };

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setSaveFeedback(null);
    try {
      const parsedPrice = editPriceDollars.trim() === '' ? null : Math.round(Number(editPriceDollars) * 100);
      const { quote } = await updateAdminQuote(selected.id, {
        status: editStatus,
        quotedPriceCents: Number.isFinite(parsedPrice) ? parsedPrice : null,
        adminNotes: editNotes.trim() || null,
      });
      setSelected(quote);
      setSaveFeedback('Changes saved.');
      loadDashboard();
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const openIn3DStudio = (q: QuoteRecord) => {
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(q.config))));
    window.open(`/?config=${encodeURIComponent(encoded)}`, '_blank', 'noopener');
  };

  if (checkingAuth) {
    return (
      <div className="admin-login-shell">
        <div className="admin-login-card">
          <div className="admin-brand">CASTA</div>
          <p className="admin-muted">Verifying studio session…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="admin-login-shell">
        <form className="admin-login-card" onSubmit={handleLogin}>
          <div className="admin-brand">CASTA</div>
          <h1 className="admin-login-title">Studio Admin</h1>
          <p className="admin-muted">Sign in to review custom table quotes and manage production.</p>

          <label className="admin-field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gmail.com"
              required
              autoFocus
            />
          </label>

          <label className="admin-field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </label>

          {authError && (
            <p className="admin-error" role="alert">
              {authError}
            </p>
          )}

          <button type="submit" className="admin-btn admin-btn--accent" disabled={loggingIn}>
            {loggingIn ? 'Signing in…' : 'Sign in'}
          </button>

          <a className="admin-back-link" href="/">
            ← Return to 3D Table Studio
          </a>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-app-grid">
      {/* 30% Secondary Persistent Sidebar */}
      <aside className="admin-sidebar">
        <div className="admin-sidebar__top">
          <div className="admin-brand">CASTA</div>
          <p className="admin-sidebar__sub">Workshop Control</p>
        </div>

        <nav className="admin-nav" aria-label="Quote views">
          <button
            type="button"
            className={`admin-nav__item${statusFilter === 'ALL' ? ' is-active' : ''}`}
            onClick={() => setStatusFilter('ALL')}
          >
            <span>All Quotes</span>
            <b>{stats?.totalQuotes ?? 0}</b>
          </button>
          <button
            type="button"
            className={`admin-nav__item${statusFilter === 'NEW' ? ' is-active' : ''}`}
            onClick={() => setStatusFilter('NEW')}
          >
            <span>New Requests</span>
            <b>{stats?.byStatus.NEW ?? 0}</b>
          </button>
          <button
            type="button"
            className={`admin-nav__item${statusFilter === 'QUOTED' ? ' is-active' : ''}`}
            onClick={() => setStatusFilter('QUOTED')}
          >
            <span>Quoted</span>
            <b>{stats?.byStatus.QUOTED ?? 0}</b>
          </button>
          <button
            type="button"
            className={`admin-nav__item${statusFilter === 'IN_PRODUCTION' ? ' is-active' : ''}`}
            onClick={() => setStatusFilter('IN_PRODUCTION')}
          >
            <span>In Production</span>
            <b>{stats?.byStatus.IN_PRODUCTION ?? 0}</b>
          </button>
          <button
            type="button"
            className={`admin-nav__item${statusFilter === 'COMPLETED' ? ' is-active' : ''}`}
            onClick={() => setStatusFilter('COMPLETED')}
          >
            <span>Completed</span>
            <b>{stats?.byStatus.COMPLETED ?? 0}</b>
          </button>
        </nav>

        <div className="admin-sidebar__foot">
          <a className="admin-btn admin-btn--outline" href="/">
            Open 3D Studio ↗
          </a>
          <div className="admin-user-box">
            <div className="admin-user-box__name">{user.fullName}</div>
            <div className="admin-user-box__email">{user.email}</div>
            <button type="button" className="admin-signout" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* 60% Dominant Main Workspace */}
      <div className="admin-workspace">
        <header className="admin-topbar">
          <div>
            <h1 className="admin-page-title">Bespoke Quotes</h1>
            <p className="admin-page-sub">Review customer 3D builds, set pricing, and track craftsmanship.</p>
          </div>
          <div className="admin-topbar__actions">
            <button type="button" className="admin-btn admin-btn--ghost" onClick={loadDashboard}>
              Refresh
            </button>
            <a className="admin-btn admin-btn--accent" href="/">
              New 3D Table
            </a>
          </div>
        </header>

        <main className="admin-content">
          {/* Responsive CSS Grid KPI Strip */}
          <section className="admin-kpis">
            <div className="kpi-card">
              <span className="kpi-card__label">Total Quotes</span>
              <strong className="kpi-card__val">{stats?.totalQuotes ?? 0}</strong>
            </div>
            <div className="kpi-card kpi-card--accent">
              <span className="kpi-card__label">New Requests</span>
              <strong className="kpi-card__val">{stats?.byStatus.NEW ?? 0}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-card__label">In Production</span>
              <strong className="kpi-card__val">{stats?.byStatus.IN_PRODUCTION ?? 0}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-card__label">Pipeline Value</span>
              <strong className="kpi-card__val">{formatCurrency(stats?.pipelineValueCents ?? 0)}</strong>
            </div>
          </section>

          {/* Filter & Search Grid */}
          <section className="admin-toolbar">
            <div className="status-pills">
              <button
                type="button"
                className={`status-pill${statusFilter === 'ALL' ? ' is-active' : ''}`}
                onClick={() => setStatusFilter('ALL')}
              >
                All
              </button>
              {STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`status-pill${statusFilter === st ? ' is-active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {STATUS_LABELS[st]}
                </button>
              ))}
            </div>

            <div className="admin-filters">
              <select
                aria-label="Filter by wood species"
                value={woodFilter}
                onChange={(e) => setWoodFilter(e.target.value)}
              >
                <option value="ALL">All woods</option>
                {WOOD_OPTIONS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.id}
                  </option>
                ))}
              </select>

              <input
                type="search"
                placeholder="Search quote #, name, contact…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </section>

          {/* Quotes Table Card */}
          <section className="admin-table-wrap">
            {loadingList && quotes.length === 0 ? (
              <div className="admin-empty">Loading quotes…</div>
            ) : quotes.length === 0 ? (
              <div className="admin-empty">
                No quotes match your current filters. Submit a quote from the 3D studio to see it here.
              </div>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Preview</th>
                    <th>Quote #</th>
                    <th>Customer</th>
                    <th>Specification</th>
                    <th>Status</th>
                    <th>Price</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {quotes.map((q) => {
                    const dims =
                      q.config.shape === 'Round'
                        ? `Ø ${q.config.length} cm`
                        : `${q.config.length} × ${q.config.width} cm`;
                    return (
                      <tr key={q.id} onClick={() => openQuote(q)}>
                        <td>
                          <div className="admin-thumb">
                            {q.snapshotUrl ? (
                              <img src={q.snapshotUrl} alt={q.quoteNumber} />
                            ) : (
                              <span>3D</span>
                            )}
                          </div>
                        </td>
                        <td className="mono">{q.quoteNumber}</td>
                        <td>
                          <div className="cell-strong">{q.customerName}</div>
                          <div className="cell-sub">{q.contact}</div>
                        </td>
                        <td>
                          <div className="cell-strong">
                            {q.config.wood} · {q.config.river}
                          </div>
                          <div className="cell-sub">
                            {q.config.shape} {dims} · {q.config.legs}
                          </div>
                        </td>
                        <td>
                          <span className={`badge badge--${q.status.toLowerCase()}`}>
                            {STATUS_LABELS[q.status]}
                          </span>
                        </td>
                        <td className="mono">{formatCurrency(q.quotedPriceCents)}</td>
                        <td className="cell-sub">{formatDate(q.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </main>
      </div>

      {/* Slide-over Quote Detail Drawer */}
      {selected && (
        <div className="drawer-backdrop" onClick={() => setSelected(null)}>
          <aside className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer__head">
              <div>
                <h2 className="drawer__title">{selected.quoteNumber}</h2>
                <p className="admin-muted">
                  Submitted {formatDate(selected.createdAt)} · {selected.customerName}
                </p>
              </div>
              <button
                type="button"
                className="admin-btn admin-btn--ghost"
                onClick={() => setSelected(null)}
              >
                Close
              </button>
            </div>

            <div className="drawer__body">
              <div className="drawer__snapshot">
                {selected.snapshotUrl ? (
                  <img src={selected.snapshotUrl} alt={selected.quoteNumber} />
                ) : (
                  <div className="admin-empty">No snapshot attached</div>
                )}
              </div>

              <button
                type="button"
                className="admin-btn admin-btn--outline"
                onClick={() => openIn3DStudio(selected)}
              >
                Open exact table in 3D Studio ↗
              </button>

              <div className="drawer__section">
                <h3>Customer</h3>
                <p className="drawer__customer">
                  <strong>{selected.customerName}</strong> · {selected.contact}
                </p>
                {selected.notes && <p className="drawer__notes">{selected.notes}</p>}
              </div>

              <div className="drawer__section">
                <h3>Specifications</h3>
                <div className="drawer-spec-grid">
                  <div className="drawer-spec-item">
                    <span>Shape &amp; Size</span>
                    <strong>{selected.config.shape}</strong>
                    <small>
                      {selected.config.shape === 'Round'
                        ? `Ø ${selected.config.length}`
                        : `${selected.config.length} × ${selected.config.width}`}{' '}
                      × {selected.config.thick} cm · H {selected.config.height} cm
                    </small>
                  </div>
                  <div className="drawer-spec-item">
                    <span>Wood</span>
                    <strong>{selected.config.wood}</strong>
                    <small>
                      {selected.config.finish} · {selected.config.edge}
                    </small>
                  </div>
                  <div className="drawer-spec-item">
                    <span>Epoxy</span>
                    <strong>{selected.config.river}</strong>
                    <small>
                      {selected.config.rw}% · {selected.config.color} · {selected.config.swirl}% swirl
                    </small>
                  </div>
                  <div className="drawer-spec-item">
                    <span>Legs</span>
                    <strong>{selected.config.legs}</strong>
                    <small>
                      {selected.config.legSize} cm · {selected.config.inset} cm inset
                    </small>
                  </div>
                </div>
              </div>

              <form className="drawer__section" onSubmit={handleSaveQuote}>
                <h3>Studio Workflow</h3>
                <div className="drawer__form-row">
                  <label className="admin-field">
                    <span>Status</span>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as QuoteStatus)}
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-field">
                    <span>Quoted Price (USD)</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      placeholder="e.g. 4850"
                      value={editPriceDollars}
                      onChange={(e) => setEditPriceDollars(e.target.value)}
                    />
                  </label>
                </div>

                <label className="admin-field">
                  <span>Internal Workshop Notes</span>
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Slab allocation, lead time, shipping crate notes…"
                  />
                </label>

                <div className="drawer__save-row">
                  <button type="submit" className="admin-btn admin-btn--accent" disabled={saving}>
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                  {saveFeedback && <span className="save-feedback">{saveFeedback}</span>}
                </div>
              </form>

              {selected.events && selected.events.length > 0 && (
                <div className="drawer__section">
                  <h3>Audit History</h3>
                  <ul className="audit-list">
                    {selected.events.map((ev) => (
                      <li key={ev.id}>
                        <strong>{ev.eventType}</strong>
                        <span>
                          {ev.actor ? ev.actor.fullName : 'Customer'} · {formatDate(ev.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
