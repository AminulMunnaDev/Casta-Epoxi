import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { STEPS } from '../data/options';
import { TableConfig } from '../types/table';

interface TopBarProps {
  stepIndex: number;
  config: TableConfig;
  lightMode?: boolean;
  reducedMotion: boolean;
  userLabel?: string | null;
  onOpenAccount?: () => void;
  onSelectStep: (index: number) => void;
  onNextStep: () => void;
}

export function TopBar({
  stepIndex,
  config,
  lightMode = false,
  reducedMotion,
  userLabel,
  onOpenAccount,
  onSelectStep,
  onNextStep,
}: TopBarProps) {
  const pillRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const mountedRef = useRef(false);

  const movePill = (instant: boolean) => {
    const pill = pillRef.current;
    const activeTab = tabRefs.current[stepIndex];
    if (!pill || !activeTab) return;

    const left = activeTab.offsetLeft;
    const width = activeTab.offsetWidth;

    if (instant || reducedMotion) {
      gsap.set(pill, { x: left, width });
    } else {
      gsap.to(pill, {
        x: left,
        width,
        duration: 0.55,
        ease: 'power3.inOut',
        overwrite: 'auto',
      });
    }
  };

  useLayoutEffect(() => {
    movePill(!mountedRef.current);
    mountedRef.current = true;
  }, [stepIndex, reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onResize = () => movePill(true);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [stepIndex, reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  const isLast = stepIndex === STEPS.length - 1;
  const dims =
    config.shape === 'Round'
      ? `Ø ${config.length} × ${config.height} cm`
      : `${config.length} × ${config.width} cm`;

  return (
    <header className={`topbar${lightMode ? ' topbar--light' : ''}`}>
      <div className="topbar__brand">CASTA</div>

      <nav className="topbar__tabs" aria-label="Configuration steps">
        <div ref={pillRef} className="topbar__pill" aria-hidden="true" />
        {STEPS.map((step, i) => (
          <button
            key={step.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            className={`topbar__tab${i === stepIndex ? ' is-active' : ''}`}
            aria-current={i === stepIndex ? 'step' : undefined}
            onClick={() => onSelectStep(i)}
          >
            {step.label}
          </button>
        ))}
      </nav>

      <div className="topbar__meta">{dims}</div>

      {onOpenAccount && (
        <button type="button" className="topbar__account" onClick={onOpenAccount}>
          {userLabel || 'Sign in'}
        </button>
      )}

      <button
        type="button"
        className="topbar__next"
        onClick={onNextStep}
      >
        <span>{isLast ? 'Request quote' : 'Next step'}</span>
        <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.35" aria-hidden="true">
          <path d="M1 6h10M7 2l4 4-4 4" />
        </svg>
      </button>
    </header>
  );
}
