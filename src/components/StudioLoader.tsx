import { useEffect, useState } from 'react';
import { useProgress } from '@react-three/drei';

export function StudioLoader() {
  const { active, progress } = useProgress();
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!active && progress >= 100) {
      const t1 = window.setTimeout(() => setFading(true), 180);
      const t2 = window.setTimeout(() => setVisible(false), 760);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
  }, [active, progress]);

  if (!visible) return null;

  const pct = Math.min(100, Math.round(progress));

  return (
    <div className={`studio-loader${fading ? ' is-fading' : ''}`} role="status" aria-live="polite">
      <div className="studio-loader__inner">
        <div className="studio-loader__brand">CASTA</div>
        <div className="studio-loader__track">
          <div className="studio-loader__bar" style={{ width: `${pct}%` }} />
        </div>
        <div className="studio-loader__pct">{pct}%</div>
      </div>
    </div>
  );
}
