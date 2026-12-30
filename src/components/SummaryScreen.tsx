import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { LEG_SWATCHES, RESIN_SWATCHES, ROOM_OPTIONS, WOOD_OPTIONS } from '../data/options';
import { TableConfig } from '../types/table';
import { TopBar } from './TopBar';

interface SummaryScreenProps {
  open: boolean;
  stepIndex: number;
  config: TableConfig;
  snapshotUrl: string | null;
  reducedMotion: boolean;
  onSelectStep: (index: number) => void;
}

export function SummaryScreen({
  open,
  stepIndex,
  config,
  snapshotUrl,
  reducedMotion,
  onSelectStep,
}: SummaryScreenProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const cardsRef = useRef<HTMLDivElement | null>(null);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [notes, setNotes] = useState('');
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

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

  const buildSummaryText = () => {
    const lines = [
      'CASTA — Bespoke Epoxy Table Quote Request',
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

  const handleCopySpec = async () => {
    const text = buildSummaryText();
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('Specification copied — ready to paste into email or WhatsApp.');
    } catch {
      setCopyStatus('Clipboard unavailable — please allow clipboard access to copy.');
    }
    window.setTimeout(() => setCopyStatus(null), 4000);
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
        onSelectStep={onSelectStep}
        onNextStep={handleCopySpec}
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
            <button
              type="button"
              className="summary-back-btn"
              onClick={() => onSelectStep(4)}
            >
              Return to 3D view
            </button>
          </div>
        </div>

        {/* Right column: Full Spec Grid + Quote (Coming Soon) */}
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

          {/* Quote Request Panel (Coming Soon) */}
          <div className="quote-panel">
            <div className="quote-panel__head">
              <div>
                <div className="summary-card__label">Request a quote</div>
                <h2 className="quote-panel__title">Bespoke Studio Estimate</h2>
              </div>
              <span className="quote-badge">Coming soon</span>
            </div>

            <div className="quote-form">
              <div className="quote-form__row">
                <input
                  type="text"
                  placeholder="Your name"
                  aria-label="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Email or phone"
                  aria-label="Email or phone"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                />
              </div>
              <textarea
                rows={2}
                placeholder="Delivery city, timeline, or custom notes"
                aria-label="Notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div className="quote-actions">
                <button type="button" className="quote-btn quote-btn--primary" onClick={handleCopySpec}>
                  Copy specification
                </button>
                <button type="button" className="quote-btn quote-btn--disabled" disabled>
                  Direct quote send · Coming soon
                </button>
              </div>
              {copyStatus && (
                <p className="quote-status" role="status">
                  {copyStatus}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
