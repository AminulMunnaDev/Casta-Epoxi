import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG, TableConfig } from './types/table';
import {
  LEG_OPTIONS,
  RIVER_OPTIONS,
  ROOM_OPTIONS,
  SHAPE_OPTIONS,
  STEPS,
  WOOD_OPTIONS,
} from './data/options';
import { useReducedMotion } from './hooks/useReducedMotion';
import { StudioStage } from './scene/StudioStage';
import { TopBar } from './components/TopBar';
import { OptionDock } from './components/OptionDock';
import { SummaryScreen } from './components/SummaryScreen';
import { StudioLoader } from './components/StudioLoader';
import { CustomerDrawer } from './components/CustomerDrawer';
import { AuthUser, getSharedDesign, refreshSession } from './lib/api';

const SUMMARY_INDEX = STEPS.length - 1;

export function App() {
  const [config, setConfig] = useState<TableConfig>(DEFAULT_CONFIG);
  const [stepIndex, setStepIndex] = useState(0);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  // Silently restore customer/admin session from HttpOnly cookie
  useEffect(() => {
    refreshSession().then((res) => {
      if (res?.user) setUser(res.user);
    });
  }, []);

  // Hydrate shared design (?design=<slug>) or admin-opened config (?config=<base64>)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('design');
    const encoded = params.get('config');

    if (encoded) {
      try {
        const parsed = JSON.parse(decodeURIComponent(escape(atob(encoded))));
        setConfig((prev) => ({ ...prev, ...parsed }));
      } catch {
        // Ignore malformed config param
      }
      return;
    }

    if (slug) {
      getSharedDesign(slug)
        .then(({ design }) => {
          setConfig((prev) => ({ ...prev, ...design.config }));
        })
        .catch(() => {
          // Keep default config if slug not found
        });
    }
  }, []);

  // 1-deep click queue so clicks during a step transition are queued, never lost
  const busyRef = useRef(false);
  const queuedStepRef = useRef<number | null>(null);
  const stepIndexRef = useRef(stepIndex);
  stepIndexRef.current = stepIndex;

  const captureSnapshot = useCallback((): string | null => {
    const canvas = document.querySelector<HTMLCanvasElement>('.app-shell canvas');
    if (!canvas) return null;
    try {
      const url = canvas.toDataURL('image/png');
      setSnapshotUrl(url);
      return url;
    } catch {
      return null;
    }
  }, []);

  const commitStep = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(SUMMARY_INDEX, target));
      if (clamped === stepIndexRef.current) return;
      if (clamped === SUMMARY_INDEX) {
        captureSnapshot();
      }
      if (!reducedMotion) {
        busyRef.current = true;
      }
      setStepIndex(clamped);
    },
    [reducedMotion, captureSnapshot]
  );

  const requestStep = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(SUMMARY_INDEX, target));
      if (busyRef.current) {
        queuedStepRef.current = clamped;
        return;
      }
      commitStep(clamped);
    },
    [commitStep]
  );

  const handleCameraMoveDone = useCallback(() => {
    busyRef.current = false;
    if (queuedStepRef.current !== null) {
      const next = queuedStepRef.current;
      queuedStepRef.current = null;
      if (next !== stepIndexRef.current) {
        commitStep(next);
      }
    }
  }, [commitStep]);

  const handleNextStep = useCallback(() => {
    const base = queuedStepRef.current ?? stepIndexRef.current;
    if (base < SUMMARY_INDEX) {
      requestStep(base + 1);
    }
  }, [requestStep]);

  const handleUpdate = useCallback(<K extends keyof TableConfig>(key: K, value: TableConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Step through the primary options within the active step (stops at first & last)
  const handleStepOption = useCallback((dir: 1 | -1) => {
    const stepId = STEPS[stepIndexRef.current].id;
    setConfig((prev) => {
      const pick = <T,>(list: T[], current: T): T => {
        const i = list.indexOf(current);
        const next = Math.max(0, Math.min(list.length - 1, i + dir));
        return list[next];
      };

      if (stepId === 'shape') {
        return { ...prev, shape: pick(SHAPE_OPTIONS.map((o) => o.id), prev.shape) };
      }
      if (stepId === 'wood') {
        return { ...prev, wood: pick(WOOD_OPTIONS.map((o) => o.id), prev.wood) };
      }
      if (stepId === 'epoxy') {
        return { ...prev, river: pick(RIVER_OPTIONS.map((o) => o.id), prev.river) };
      }
      if (stepId === 'legs') {
        return { ...prev, legs: pick(LEG_OPTIONS.map((o) => o.id), prev.legs) };
      }
      if (stepId === 'room') {
        return { ...prev, room: pick(ROOM_OPTIONS.map((o) => o.id), prev.room) };
      }
      return prev;
    });
  }, []);

  // Arrow keys step options within the active step (disabled while on Summary or inside form inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stepIndexRef.current === SUMMARY_INDEX) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleStepOption(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        handleStepOption(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStepOption]);

  const isSummaryOpen = stepIndex === SUMMARY_INDEX;
  const userLabel = user ? user.fullName.split(' ')[0] : null;

  return (
    <div className="app-shell">
      <StudioStage
        config={config}
        stepIndex={stepIndex}
        reducedMotion={reducedMotion}
        onCameraMoveDone={handleCameraMoveDone}
      />

      <TopBar
        stepIndex={stepIndex}
        config={config}
        reducedMotion={reducedMotion}
        userLabel={userLabel}
        onOpenAccount={() => setAccountOpen(true)}
        onSelectStep={requestStep}
        onNextStep={handleNextStep}
      />

      <OptionDock
        stepIndex={stepIndex}
        config={config}
        reducedMotion={reducedMotion}
        onUpdate={handleUpdate}
        onStepOption={handleStepOption}
      />

      <SummaryScreen
        open={isSummaryOpen}
        stepIndex={stepIndex}
        config={config}
        snapshotUrl={snapshotUrl}
        reducedMotion={reducedMotion}
        userLabel={userLabel}
        onOpenAccount={() => setAccountOpen(true)}
        onSelectStep={requestStep}
      />

      <CustomerDrawer
        open={accountOpen}
        user={user}
        currentConfig={config}
        onClose={() => setAccountOpen(false)}
        onAuthChange={setUser}
        onLoadConfig={(next) => {
          setConfig(next);
          if (stepIndex === SUMMARY_INDEX) requestStep(4);
        }}
        onCaptureSnapshot={captureSnapshot}
      />

      <StudioLoader />
    </div>
  );
}

export default App;
