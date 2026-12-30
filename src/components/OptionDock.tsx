import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  EDGE_OPTIONS,
  FINISH_OPTIONS,
  LEG_OPTIONS,
  LEG_SWATCHES,
  RESIN_SWATCHES,
  RIVER_OPTIONS,
  ROOM_OPTIONS,
  SHAPE_OPTIONS,
  STEPS,
  WOOD_OPTIONS,
} from '../data/options';
import { TableConfig } from '../types/table';

interface OptionDockProps {
  stepIndex: number;
  config: TableConfig;
  reducedMotion: boolean;
  onUpdate: <K extends keyof TableConfig>(key: K, value: TableConfig[K]) => void;
  onStepOption: (dir: 1 | -1) => void;
}

export function OptionDock({
  stepIndex,
  config,
  reducedMotion,
  onUpdate,
  onStepOption,
}: OptionDockProps) {
  const cardsRef = useRef<HTMLDivElement | null>(null);
  const subRef = useRef<HTMLDivElement | null>(null);
  const wheelLockRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const stepId = STEPS[stepIndex].id;

  // Staggered card entrance (~0.08s apart, expo.out) on step change
  useEffect(() => {
    const container = cardsRef.current;
    if (!container) return;

    const cards = Array.from(container.querySelectorAll<HTMLElement>('.opt-card'));
    gsap.killTweensOf(cards);
    if (subRef.current) gsap.killTweensOf(subRef.current);

    if (reducedMotion) {
      gsap.set(cards, { opacity: 1, y: 0 });
      if (subRef.current) gsap.set(subRef.current, { opacity: 1, y: 0 });
      return;
    }

    gsap.fromTo(
      cards,
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.48,
        stagger: 0.08,
        ease: 'expo.out',
        delay: 0.16,
      }
    );

    if (subRef.current) {
      gsap.fromTo(
        subRef.current,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.42, ease: 'expo.out', delay: 0.08 }
      );
    }
  }, [stepIndex, reducedMotion]);

  // Wheel over the option dock steps through the active step's options (debounced, never fights canvas zoom)
  const handleWheel = (e: React.WheelEvent) => {
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(delta) < 6) return;
    e.stopPropagation();

    const now = performance.now();
    if (now - wheelLockRef.current < 380) return;
    wheelLockRef.current = now;
    onStepOption(delta > 0 ? 1 : -1);
  };

  // Horizontal touch swipe on the dock steps options
  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      onStepOption(dx < 0 ? 1 : -1);
    }
  };

  if (stepId === 'summary') {
    return null;
  }

  return (
    <section
      className="option-dock"
      aria-label={`${STEPS[stepIndex].label} options`}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Secondary fine controls strip */}
      <div ref={subRef} className="sub-controls">
        {stepId === 'shape' && (
          <div className="slider-row">
            <label className="slider-item">
              <span className="slider-item__head">
                <span>{config.shape === 'Round' ? 'Diameter' : 'Length'}</span>
                <b>{config.length} cm</b>
              </span>
              <input
                type="range"
                min={100}
                max={320}
                step={5}
                value={config.length}
                onChange={(e) => onUpdate('length', Number(e.target.value))}
              />
            </label>

            <label className={`slider-item${config.shape === 'Round' ? ' is-disabled' : ''}`}>
              <span className="slider-item__head">
                <span>Width</span>
                <b>{config.shape === 'Round' ? config.length : config.width} cm</b>
              </span>
              <input
                type="range"
                min={60}
                max={140}
                step={5}
                disabled={config.shape === 'Round'}
                value={config.width}
                onChange={(e) => onUpdate('width', Number(e.target.value))}
              />
            </label>

            <label className="slider-item">
              <span className="slider-item__head">
                <span>Thickness</span>
                <b>{config.thick} cm</b>
              </span>
              <input
                type="range"
                min={2}
                max={10}
                step={0.5}
                value={config.thick}
                onChange={(e) => onUpdate('thick', Number(e.target.value))}
              />
            </label>

            <label className="slider-item">
              <span className="slider-item__head">
                <span>Height</span>
                <b>{config.height} cm</b>
              </span>
              <input
                type="range"
                min={65}
                max={110}
                step={1}
                value={config.height}
                onChange={(e) => onUpdate('height', Number(e.target.value))}
              />
            </label>
          </div>
        )}

        {stepId === 'wood' && (
          <div className="pill-groups">
            <div className="pill-group">
              <span className="pill-group__label">Finish</span>
              <div className="pill-group__items">
                {FINISH_OPTIONS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`mini-pill${config.finish === f ? ' is-active' : ''}`}
                    onClick={() => onUpdate('finish', f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="pill-group">
              <span className="pill-group__label">Edge</span>
              <div className="pill-group__items">
                {EDGE_OPTIONS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    className={`mini-pill${config.edge === e ? ' is-active' : ''}`}
                    onClick={() => onUpdate('edge', e)}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {stepId === 'epoxy' && (
          <div className="epoxy-sub">
            <div className="swatch-row">
              <span className="pill-group__label">Tint</span>
              {RESIN_SWATCHES.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  title={s.name}
                  aria-label={`Resin color ${s.name}`}
                  className={`color-dot${config.color.toLowerCase() === s.hex ? ' is-active' : ''}`}
                  style={{ background: s.hex }}
                  onClick={() => onUpdate('color', s.hex)}
                />
              ))}
              <label className="color-picker-btn" title="Custom resin color">
                <input
                  type="color"
                  value={config.color}
                  onChange={(e) => onUpdate('color', e.target.value)}
                />
                <span>+</span>
              </label>
            </div>
            <div className="slider-row slider-row--compact">
              <label className="slider-item">
                <span className="slider-item__head">
                  <span>River width</span>
                  <b>{config.rw}%</b>
                </span>
                <input
                  type="range"
                  min={5}
                  max={60}
                  value={config.rw}
                  onChange={(e) => onUpdate('rw', Number(e.target.value))}
                />
              </label>
              <label className="slider-item">
                <span className="slider-item__head">
                  <span>Opacity</span>
                  <b>{config.clear}%</b>
                </span>
                <input
                  type="range"
                  min={25}
                  max={100}
                  value={config.clear}
                  onChange={(e) => onUpdate('clear', Number(e.target.value))}
                />
              </label>
              <label className="slider-item">
                <span className="slider-item__head">
                  <span>Pearl swirl</span>
                  <b>{config.swirl}%</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={config.swirl}
                  onChange={(e) => onUpdate('swirl', Number(e.target.value))}
                />
              </label>
            </div>
          </div>
        )}

        {stepId === 'legs' && (
          <div className="epoxy-sub">
            <div className="swatch-row">
              <span className="pill-group__label">Finish</span>
              {LEG_SWATCHES.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  title={s.name}
                  aria-label={`Leg color ${s.name}`}
                  className={`color-dot${config.legColor.toLowerCase() === s.hex ? ' is-active' : ''}`}
                  style={{ background: s.hex }}
                  onClick={() => onUpdate('legColor', s.hex)}
                />
              ))}
              <label className="color-picker-btn" title="Custom leg color">
                <input
                  type="color"
                  value={config.legColor}
                  onChange={(e) => onUpdate('legColor', e.target.value)}
                />
                <span>+</span>
              </label>
            </div>
            <div className="slider-row slider-row--compact">
              <label className="slider-item">
                <span className="slider-item__head">
                  <span>Thickness</span>
                  <b>{config.legSize} cm</b>
                </span>
                <input
                  type="range"
                  min={2}
                  max={12}
                  step={0.5}
                  value={config.legSize}
                  onChange={(e) => onUpdate('legSize', Number(e.target.value))}
                />
              </label>
              <label className="slider-item">
                <span className="slider-item__head">
                  <span>End inset</span>
                  <b>{config.inset} cm</b>
                </span>
                <input
                  type="range"
                  min={8}
                  max={50}
                  value={config.inset}
                  onChange={(e) => onUpdate('inset', Number(e.target.value))}
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Primary flat option cards */}
      <div ref={cardsRef} className="opt-cards">
        {stepId === 'shape' &&
          SHAPE_OPTIONS.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              className={`opt-card${config.shape === opt.id ? ' is-active' : ''}`}
              onClick={() => onUpdate('shape', opt.id)}
            >
              <div className="opt-card__top">
                <span className="opt-card__idx">0{idx + 1}</span>
                <span className="opt-card__title">{opt.id}</span>
              </div>
              <div className="opt-card__shape-preview">
                <span className={`shape-glyph shape-glyph--${opt.id.toLowerCase()}`} />
              </div>
              <span className="opt-card__sub">{opt.sub}</span>
            </button>
          ))}

        {stepId === 'wood' &&
          WOOD_OPTIONS.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              className={`opt-card opt-card--swatch${config.wood === opt.id ? ' is-active' : ''}`}
              onClick={() => onUpdate('wood', opt.id)}
            >
              <div className="opt-card__top">
                <span className="opt-card__idx">0{idx + 1}</span>
                <span className="opt-card__title">{opt.id}</span>
              </div>
              <div
                className="opt-card__swatch"
                style={
                  opt.thumb
                    ? { backgroundImage: `url(${opt.thumb})` }
                    : {
                        background: `linear-gradient(125deg, ${opt.swatchPrimary} 0%, ${opt.swatchSecondary} 100%)`,
                      }
                }
              />
              <span className="opt-card__sub">{opt.origin}</span>
            </button>
          ))}

        {stepId === 'epoxy' &&
          RIVER_OPTIONS.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              className={`opt-card${config.river === opt.id ? ' is-active' : ''}`}
              onClick={() => onUpdate('river', opt.id)}
            >
              <div className="opt-card__top">
                <span className="opt-card__idx">0{idx + 1}</span>
                <span className="opt-card__title">{opt.id}</span>
              </div>
              <div
                className="opt-card__river-preview"
                style={{ '--resin': config.color } as React.CSSProperties}
                data-river={opt.id}
              />
              <span className="opt-card__sub">{opt.sub}</span>
            </button>
          ))}

        {stepId === 'legs' &&
          LEG_OPTIONS.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              className={`opt-card${config.legs === opt.id ? ' is-active' : ''}`}
              onClick={() => onUpdate('legs', opt.id)}
            >
              <div className="opt-card__top">
                <span className="opt-card__idx">0{idx + 1}</span>
                <span className="opt-card__title">{opt.id}</span>
              </div>
              <span className="opt-card__sub">{opt.sub}</span>
            </button>
          ))}

        {stepId === 'room' &&
          ROOM_OPTIONS.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              className={`opt-card opt-card--swatch${config.room === opt.id ? ' is-active' : ''}`}
              onClick={() => onUpdate('room', opt.id)}
            >
              <div className="opt-card__top">
                <span className="opt-card__idx">0{idx + 1}</span>
                <span className="opt-card__title">{opt.id}</span>
              </div>
              <div
                className="opt-card__swatch"
                style={{
                  background: `radial-gradient(circle at 35% 30%, ${opt.bg} 0%, ${opt.accent} 100%)`,
                }}
              />
              <span className="opt-card__sub">{opt.sub}</span>
            </button>
          ))}
      </div>
    </section>
  );
}
