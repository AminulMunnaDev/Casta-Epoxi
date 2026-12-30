import { Suspense, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment } from '@react-three/drei';
import { RoomPreset, TableConfig } from '../types/table';
import { WalnutRiverTable } from './WalnutRiverTable';
import { CameraRig } from './CameraRig';

function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 768px), (pointer: coarse)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px), (pointer: coarse)');
    const onChange = (e: MediaQueryListEvent) => setMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return mobile;
}

interface StudioStageProps {
  config: TableConfig;
  stepIndex: number;
  reducedMotion: boolean;
  onCameraMoveDone?: () => void;
}

const ROOM_THEMES: Record<
  RoomPreset,
  {
    bg: string;
    fog: string;
    top: string;
    mid: string;
    bot: string;
    floor: string;
    shadowColor: string;
    shadowOpacity: number;
    keyColor: string;
    keyIntensity: number;
    envIntensity: number;
  }
> = {
  Studio: {
    bg: '#0E0F12',
    fog: '#0D0E11',
    top: '#0B0C0E',
    mid: '#16181C',
    bot: '#0E0F12',
    floor: '#101114',
    shadowColor: '#040507',
    shadowOpacity: 0.74,
    keyColor: '#fff6ec',
    keyIntensity: 1.35,
    envIntensity: 0.88,
  },
  White: {
    bg: '#EFEFEA',
    fog: '#E8E7E2',
    top: '#F7F7F4',
    mid: '#EAE9E4',
    bot: '#DEDCD5',
    floor: '#ECEBE6',
    shadowColor: '#2c2924',
    shadowOpacity: 0.42,
    keyColor: '#fffdf8',
    keyIntensity: 1.25,
    envIntensity: 0.95,
  },
  Dark: {
    bg: '#070A0C',
    fog: '#070A0C',
    top: '#050708',
    mid: '#10181C',
    bot: '#06090B',
    floor: '#090D10',
    shadowColor: '#020304',
    shadowOpacity: 0.84,
    keyColor: '#e8f1ff',
    keyIntensity: 1.28,
    envIntensity: 0.76,
  },
  Warm: {
    bg: '#D5C3AA',
    fog: '#CEB99D',
    top: '#DFCDBA',
    mid: '#D3BEA2',
    bot: '#BEA687',
    floor: '#CEBA9F',
    shadowColor: '#3a2919',
    shadowOpacity: 0.48,
    keyColor: '#fff0d6',
    keyIntensity: 1.4,
    envIntensity: 0.86,
  },
};

function StudioCyclorama({ room }: { room: RoomPreset }) {
  const theme = ROOM_THEMES[room];

  const mat = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(theme.top) },
        uMidColor: { value: new THREE.Color(theme.mid) },
        uBotColor: { value: new THREE.Color(theme.bot) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uBotColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          vec3 col = h >= 0.0
            ? mix(uMidColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.72))
            : mix(uMidColor, uBotColor, pow(clamp(-h, 0.0, 1.0), 0.55));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mat.uniforms.uTopColor.value.set(theme.top);
    mat.uniforms.uMidColor.value.set(theme.mid);
    mat.uniforms.uBotColor.value.set(theme.bot);
  }, [mat, theme]);

  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <mesh name="studio-cyclorama" material={mat} renderOrder={-10}>
      <sphereGeometry args={[24, 32, 24]} />
    </mesh>
  );
}

function StudioFloor({ color }: { color: string }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
      <circleGeometry args={[14, 64]} />
      <meshStandardMaterial color={color} roughness={0.86} metalness={0.06} envMapIntensity={0.32} />
    </mesh>
  );
}

export function StudioStage({
  config,
  stepIndex,
  reducedMotion,
  onCameraMoveDone,
}: StudioStageProps) {
  const theme = ROOM_THEMES[config.room];
  const isMobile = useIsMobile();

  return (
    <Canvas
      shadows
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      camera={{ fov: 36, position: [0.02, 2.95, 0.52], near: 0.05, far: 50 }}
      gl={{
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    >
      <color attach="background" args={[theme.bg]} />
      <fog attach="fog" args={[theme.fog, 7.5, 19]} />

      <StudioCyclorama room={config.room} />
      <StudioFloor color={theme.floor} />

      <Suspense fallback={null}>
        <Environment files="/hdri/studio.hdr" environmentIntensity={theme.envIntensity} />
      </Suspense>

      <directionalLight
        position={[3.4, 4.8, 2.6]}
        intensity={theme.keyIntensity}
        color={theme.keyColor}
        castShadow
        shadow-mapSize-width={isMobile ? 1024 : 2048}
        shadow-mapSize-height={isMobile ? 1024 : 2048}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
        shadow-camera-left={-2.5}
        shadow-camera-right={2.5}
        shadow-camera-top={2.5}
        shadow-camera-bottom={-2.5}
        shadow-bias={-0.0003}
      />
      <directionalLight position={[-3.8, 2.6, -2.8]} intensity={0.65} color="#d6e6ff" />
      <directionalLight position={[0.4, -2.2, 1.4]} intensity={0.35} color="#dce5f2" />

      <Suspense fallback={null}>
        <WalnutRiverTable config={config} reducedMotion={reducedMotion} />
      </Suspense>

      <ContactShadows
        position={[0, 0.001, 0]}
        opacity={theme.shadowOpacity}
        scale={5.5}
        blur={2.1}
        far={1.4}
        resolution={isMobile ? 256 : 512}
        color={theme.shadowColor}
      />

      <CameraRig
        stepIndex={stepIndex}
        tableLengthCm={config.length}
        reducedMotion={reducedMotion}
        onCameraMoveDone={onCameraMoveDone}
      />
    </Canvas>
  );
}
