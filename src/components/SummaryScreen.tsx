import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { LEG_SWATCHES, RESIN_SWATCHES, ROOM_OPTIONS, WOOD_OPTIONS } from '../data/options';
import { createSharedDesign, submitQuote } from '../lib/api';
import { TableConfig } from '../types/table';
import { TopBar } from './TopBar';

interface SummaryScreenProps {
  open: boolean;
  stepIndex: number;
  config: TableConfig;
  snapshotUrl: string | null;
  reducedMotion: boolean;
  userLabel?: string | null;
  onOpenAccount?: () => void;
  onSelectStep: (index: number) => void;
}

export function SummaryScreen({
  open,
  stepIndex,
  config,
  snapshotUrl,
  reducedMotion,
  userLabel,
  onOpenAccount,
  onSelectStep,
}: SummaryScreenProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const cardsRef = useRef<HTMLDivElement | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [submittedNumber, setSubmittedNumber] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Reset confirmation if the user edits their table and comes back
  useEffect(() => {
    setSubmittedNumber(null);
    setErrorMsg(null);
  }, [config]);

  // 1.4s right-to-left wipe transition (matching reference-ui.html feel)
  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;

    gsap.killTweensOf(el);
    if (previewRef.current) gsap.killTweensOf(previewRef.current);
    const items = cardsRef.current
      ? Array.from(cardsRef.current.querySelectorAll<HTMLElement>('.summary-card, .quote-panel'))
      : [];
    gsap.killTweensOf(items);

    if (open) {
      el.style.pointerEvents = 'auto';
      el.scrollTop = 0;

      if (reducedMotion) {
        gsap.set(el, { clipPath: 'inset(0% 0% 0% 0%)' });
        if (previewRef.current) gsap.set(previewRef.current, { x: 0, opacity: 1 });
        gsap.set(items, { opacity: 1, y: 0 });
        return;
      }

      gsap.fromTo(
        el,
        { clipPath: 'inset(0% 0% 0% 100%)' },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 1.4,
          ease: 'power3.inOut',
        }
      );

      if (previewRef.current) {
        gsap.fromTo(
          previewRef.current,
          { x: 64, opacity: 0 },
          { x: 0, opacity: 1, duration: 1.35, delay: 0.25, ease: 'expo.out' }
        );
      }

      if (items.length) {
        gsap.fromTo(
          items,
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            stagger: 0.06,
            delay: 0.35,
            ease: 'expo.out',
          }
        );
      }
    } else {
      el.style.pointerEvents = 'none';
      if (reducedMotion) {
        gsap.set(el, { clipPath: 'inset(0% 0% 0% 100%)' });
        return;
      }
      gsap.to(el, {
        clipPath: 'inset(0% 0% 0% 100%)',
        duration: 1.1,
        ease: 'power3.inOut',
      });
    }
  }, [open, reducedMotion]);

  const woodMeta = useMemo(
    () => WOOD_OPTIONS.find((w) => w.id === config.wood) ?? WOOD_OPTIONS[0],
    [config.wood]
  );
  const resinName = useMemo(
    () =>
      RESIN_SWATCHES.find((s) => s.hex.toLowerCase() === config.color.toLowerCase())?.name ??
      config.color.toUpperCase(),
    [config.color]
  );
  const legColorName = useMemo(
    () =>
      LEG_SWATCHES.find((s) => s.hex.toLowerCase() === config.legColor.toLowerCase())?.name ??
      config.legColor.toUpperCase(),
    [config.legColor]
  );
  const roomMeta = useMemo(
    () => ROOM_OPTIONS.find((r) => r.id === config.room) ?? ROOM_OPTIONS[0],
    [config.room]
  );

  const dimsText =
    config.shape === 'Round'
      ? `Ø ${config.length} cm · ${config.thick} cm thick · ${config.height} cm high`
      : `${config.length} × ${config.width} cm · ${config.thick} cm thick · ${config.height} cm high`;

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 4500);
  };

  const buildSummaryText = () => {
    const lines = [
      'CASTA — Bespoke Epoxy Table Quote Request',
      submittedNumber ? `Reference: ${submittedNumber}` : null,
      name.trim() ? `Name: ${name.trim()}` : null,
      contact.trim() ? `Contact: ${contact.trim()}` : null,
      notes.trim() ? `Notes: ${notes.trim()}` : null,
      '',
      `Shape: ${config.shape}`,
      config.shape === 'Round'
        ? `Diameter: ${config.length} cm`
        : `Dimensions: ${config.length} × ${config.width} cm`,
      `Thickness: ${config.thick} cm`,
      `Table height: ${config.height} cm`,
      `Wood: ${config.wood} (${config.finish} finish, ${config.edge})`,
      `Epoxy: ${config.river}${
        config.river !== 'No epoxy'
          ? ` · ${config.rw}% width · ${resinName} (${config.color}) · ${config.clear}% opacity · ${config.swirl}% pearl swirl`
          : ''
      }`,
      `Legs: ${config.legs} · ${legColorName} (${config.legColor}) · ${config.legSize} cm thick · ${config.inset} cm inset`,
    ].filter((l) => l !== null);
    return lines.join('\n');
  };

  const handleSubmitQuote = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);

    if (name.trim().length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (contact.trim().length < 4) {
      setErrorMsg('Please enter your email or phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitQuote({
        customerName: name.trim(),
        contact: contact.trim(),
        notes: notes.trim(),
        config,
        snapshotDataUrl: snapshotUrl,
      });
      setSubmittedNumber(res.quoteNumber);
      flashStatus(`Quote ${res.quoteNumber} received by Casta Studio.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send quote. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareDesign = async () => {
    setSharing(true);
    setErrorMsg(null);
    try {
      const { shareSlug } = await createSharedDesign({
        title: `${config.wood} & ${resinName} Table`,
        config,
        snapshotDataUrl: snapshotUrl,
      });
      const url = `${window.location.origin}/?design=${shareSlug}`;
      await navigator.clipboard.writeText(url).catch(() => {});
      flashStatus(`Share link copied: ${url}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create share link.');
    } finally {
      setSharing(false);
    }
  };

  const handleCopySpec = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      flashStatus('Specification copied to clipboard.');
    } catch {
      setErrorMsg('Clipboard access unavailable.');
    }
  };

  return (
    <div
      ref={overlayRef}
      className="summary-overlay"
      aria-hidden={!open}
      style={{ clipPath: 'inset(0% 0% 0% 100%)', pointerEvents: 'none' }}
    >
      <TopBar
        stepIndex={stepIndex}
        config={config}
        lightMode
        reducedMotion={reducedMotion}
        userLabel={userLabel}
        onOpenAccount={onOpenAccount}
        onSelectStep={onSelectStep}
        onNextStep={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
      />

      <div className="summary-layout">
        {/* Left column: Editorial 3D snapshot */}
        <div ref={previewRef} className="summary-visual">
          <div className="summary-visual__frame">
            {snapshotUrl ? (
              <img src={snapshotUrl} alt={`Casta ${config.wood} ${config.river} table`} />
            ) : (
              <div className="summary-visual__placeholder">3D Preview</div>
            )}
          </div>
          <div className="summary-visual__caption">
            <div>
              <span className="summary-visual__eyebrow">YOUR CONFIGURATION</span>
              <h1 className="summary-visual__title">
                {config.wood} &amp; {resinName} Table
              </h1>
            </div>
            <div className="summary-visual__actions">
              <button
                type="button"
                className="summary-back-btn"
                disabled={sharing}
                onClick={handleShareDesign}
              >
                {sharing ? 'Saving…' : 'Share link'}
              </button>
              <button
                type="button"
                className="summary-back-btn"
                onClick={() => onSelectStep(4)}
              >
                Return to 3D
              </button>
            </div>
          </div>
        </div>

        {/* Right column: Full Spec Grid + Live Quote Form */}
        <div ref={cardsRef} className="summary-details">
          <div className="summary-grid">
            <button type="button" className="summary-card" onClick={() => onSelectStep(0)}>
              <div className="summary-card__label">Size &amp; shape</div>
              <div className="summary-card__val">{config.shape}</div>
              <div className="summary-card__meta">{dimsText}</div>
            </button>

            <button type="button" className="summary-card" onClick={() => onSelectStep(1)}>
              <div className="summary-card__label">Wood</div>
              <div className="summary-card__val">{config.wood}</div>
              <div className="summary-card__meta">
                {config.finish} · {config.edge}
              </div>
              {woodMeta.thumb && (
                <div
                  className="summary-card__swatch"
                  style={{ backgroundImage: `url(${woodMeta.thumb})` }}
                />
              )}
            </button>

            <button type="button" className="summary-card" onClick={() => onSelectStep(2)}>
              <div className="summary-card__label">Epoxy</div>
              <div className="summary-card__val">{config.river}</div>
              <div className="summary-card__meta">
                {config.river === 'No epoxy'
                  ? 'Solid wood construction'
                  : `${resinName} · ${config.rw}% width · ${config.clear}% opacity · ${config.swirl}% swirl`}
              </div>
              {config.river !== 'No epoxy' && (
                <span className="summary-card__dot" style={{ background: config.color }} />
              )}
            </button>

            <button type="button" className="summary-card" onClick={() => onSelectStep(3)}>
              <div className="summary-card__label">Legs</div>
              <div className="summary-card__val">{config.legs}</div>
              <div className="summary-card__meta">
                {legColorName} · {config.legSize} cm · {config.inset} cm inset
              </div>
              <span className="summary-card__dot" style={{ background: config.legColor }} />
            </button>

            <button type="button" className="summary-card summary-card--wide" onClick={() => onSelectStep(4)}>
              <div className="summary-card__label">Room mood</div>
              <div className="summary-card__val">{roomMeta.id}</div>
              <div className="summary-card__meta">{roomMeta.sub}</div>
              <div
                className="summary-card__swatch"
                style={{
                  background: `radial-gradient(circle at 35% 30%, ${roomMeta.bg}, ${roomMeta.accent})`,
                }}
              />
            </button>
          </div>

          {/* Live Quote Submission Panel */}
          <div ref={formRef} className="quote-panel">
            <div className="quote-panel__head">
              <div>
                <div className="summary-card__label">Request a quote</div>
                <h2 className="quote-panel__title">Bespoke Studio Estimate</h2>
              </div>
              {submittedNumber && <span className="quote-badge quote-badge--ok">{submittedNumber}</span>}
            </div>

            {submittedNumber ? (
              <div className="quote-confirmed">
                <p className="quote-confirmed__lead">
                  Your design and 3D snapshot have been sent to our studio under reference{' '}
                  <strong>{submittedNumber}</strong>.
                </p>
                <p className="quote-confirmed__sub">
                  Our master craftsmen will review your dimensions and reach out via {contact}.
                </p>
                <div className="quote-actions">
                  <button type="button" className="quote-btn quote-btn--secondary" onClick={handleCopySpec}>
                    Copy specification
                  </button>
                  <button
                    type="button"
                    className="quote-btn quote-btn--secondary"
                    onClick={() => setSubmittedNumber(null)}
                  >
                    Submit another
                  </button>
                </div>
              </div>
            ) : (
              <form className="quote-form" onSubmit={handleSubmitQuote}>
                <div className="quote-form__row">
                  <input
                    type="text"
                    placeholder="Your name *"
                    aria-label="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Email or phone *"
                    aria-label="Email or phone"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    required
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Delivery city, timeline, or custom notes"
                  aria-label="Notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                {errorMsg && (
                  <p className="quote-error" role="alert">
                    {errorMsg}
                  </p>
                )}
                <div className="quote-actions">
                  <button
                    type="submit"
                    className="quote-btn quote-btn--primary"
                    disabled={submitting}
                  >
                    {submitting ? 'Sending quote…' : 'Send quote request'}
                  </button>
                  <button
                    type="button"
                    className="quote-btn quote-btn--secondary"
                    onClick={handleCopySpec}
                  >
                    Copy specification
                  </button>
                </div>
              </form>
            )}

            {statusMsg && (
              <p className="quote-status" role="status">
                {statusMsg}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
