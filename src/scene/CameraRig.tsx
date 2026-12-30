import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import gsap from 'gsap';
import { STEPS } from '../data/options';

interface CameraRigProps {
  stepIndex: number;
  tableLengthCm: number;
  reducedMotion: boolean;
  onCameraMoveDone?: () => void;
}

export function CameraRig({
  stepIndex,
  tableLengthCm,
  reducedMotion,
  onCameraMoveDone,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const hasMountedRef = useRef(false);
  const { camera, size } = useThree();

  // Cancel any active camera tween the instant the user starts dragging or zooming
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const handleUserStart = () => {
      if (tweenRef.current) {
        tweenRef.current.kill();
        tweenRef.current = null;
        onCameraMoveDone?.();
      }
    };

    controls.addEventListener('start', handleUserStart);
    return () => {
      controls.removeEventListener('start', handleUserStart);
    };
  }, [onCameraMoveDone]);

  // Smooth 1.2s power3.inOut camera + target animation on step change
  useEffect(() => {
    const controls = controlsRef.current;
    const preset = STEPS[stepIndex]?.camera;
    if (!controls || !preset) return;

    // Scale distance subtly for larger/smaller tables AND narrow portrait phone screens
    const lengthScale = Math.max(0.84, Math.min(1.38, tableLengthCm / 200));
    const aspect = size.width / Math.max(1, size.height);
    const portraitScale = aspect < 1 ? Math.min(1.55, 1.12 / Math.max(0.55, aspect)) : 1;
    const distScale = lengthScale * portraitScale;
    const tx = preset.target[0];
    const ty = preset.target[1];
    const tz = preset.target[2];

    const dx = (preset.position[0] - tx) * distScale;
    const dy = (preset.position[1] - ty) * distScale;
    const dz = (preset.position[2] - tz) * distScale;

    const destPos = { x: tx + dx, y: ty + dy, z: tz + dz };

    // On initial mount, snap cleanly to the opening step without blocking
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      camera.position.set(destPos.x, destPos.y, destPos.z);
      controls.target.set(tx, ty, tz);
      controls.update();
      return;
    }

    tweenRef.current?.kill();

    if (reducedMotion) {
      camera.position.set(destPos.x, destPos.y, destPos.z);
      controls.target.set(tx, ty, tz);
      controls.update();
      onCameraMoveDone?.();
      return;
    }

    const proxy = {
      px: camera.position.x,
      py: camera.position.y,
      pz: camera.position.z,
      tx: controls.target.x,
      ty: controls.target.y,
      tz: controls.target.z,
    };

    tweenRef.current = gsap.to(proxy, {
      px: destPos.x,
      py: destPos.y,
      pz: destPos.z,
      tx,
      ty,
      tz,
      duration: 1.2,
      ease: 'power3.inOut',
      onUpdate: () => {
        camera.position.set(proxy.px, proxy.py, proxy.pz);
        controls.target.set(proxy.tx, proxy.ty, proxy.tz);
        controls.update();
      },
      onComplete: () => {
        tweenRef.current = null;
        onCameraMoveDone?.();
      },
    });

    return () => {
      tweenRef.current?.kill();
    };
  }, [stepIndex, reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 0.68, 0]}
      enableDamping
      dampingFactor={0.05}
      enablePan={false}
      minDistance={0.75}
      maxDistance={6.5}
      minPolarAngle={0.03}
      maxPolarAngle={Math.PI - 0.03}
    />
  );
}
