import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import gsap from 'gsap';
import { TableConfig, WoodSpecies } from '../types/table';
import { createTabletopGeometries } from './tableGeometry';
import { createEndGrainTexture, createPearlSwirlTexture } from './proceduralTextures';
import {
  attachColorRevealShader,
  attachWoodRevealShader,
  ColorRevealUniforms,
  WoodRevealUniforms,
} from './revealShader';
import { TableLegs } from './TableLegs';

interface WalnutRiverTableProps {
  config: TableConfig;
  reducedMotion: boolean;
}

const WOOD_PATHS: Record<WoodSpecies, { diff: string; rough: string; norm: string; tint: string; endBase: string; endDark: string; endSap: string }> = {
  Walnut: {
    diff: '/textures/wood/walnut/diff.jpg',
    rough: '/textures/wood/walnut/rough.jpg',
    norm: '/textures/wood/walnut/nor_gl.jpg',
    tint: '#ffffff',
    endBase: '#5a3921',
    endDark: '#27150a',
    endSap: '#8c6644',
  },
  Oak: {
    diff: '/textures/wood/oak/diff.jpg',
    rough: '/textures/wood/oak/rough.jpg',
    norm: '/textures/wood/oak/nor_gl.jpg',
    tint: '#ffffff',
    endBase: '#b58d58',
    endDark: '#6e4e28',
    endSap: '#d6b78a',
  },
  Olive: {
    diff: '/textures/wood/olive/diff.jpg',
    rough: '/textures/wood/olive/rough.jpg',
    norm: '/textures/wood/olive/nor_gl.jpg',
    tint: '#ffffff',
    endBase: '#9f7c48',
    endDark: '#472f16',
    endSap: '#cbb07f',
  },
  Teak: {
    diff: '/textures/wood/teak/diff.jpg',
    rough: '/textures/wood/teak/rough.jpg',
    norm: '/textures/wood/teak/nor_gl.jpg',
    tint: '#ffffff',
    endBase: '#956132',
    endDark: '#522e12',
    endSap: '#be8c5a',
  },
  Maple: {
    diff: '/textures/wood/maple/diff.jpg',
    rough: '/textures/wood/maple/rough.jpg',
    norm: '/textures/wood/maple/nor_gl.jpg',
    tint: '#ffffff',
    endBase: '#d8bc8e',
    endDark: '#a58454',
    endSap: '#ead7b7',
  },
  Mahogany: {
    diff: '/textures/wood/mahogany/diff.jpg',
    rough: '/textures/wood/mahogany/rough.jpg',
    norm: '/textures/wood/mahogany/nor_gl.jpg',
    tint: '#e8b4a4',
    endBase: '#7c3426',
    endDark: '#3c140d',
    endSap: '#a95d4a',
  },
  Ebony: {
    diff: '/textures/wood/ebony/diff.jpg',
    rough: '/textures/wood/ebony/rough.jpg',
    norm: '/textures/wood/ebony/nor_gl.jpg',
    tint: '#8a827d',
    endBase: '#2a221d',
    endDark: '#0e0a08',
    endSap: '#4d4138',
  },
};

const SPECIES_LIST: WoodSpecies[] = ['Walnut', 'Oak', 'Olive', 'Teak', 'Maple', 'Mahogany', 'Ebony'];

export function WalnutRiverTable({ config, reducedMotion }: WalnutRiverTableProps) {
  const L = config.length / 100;
  const W = config.shape === 'Round' ? L : config.width / 100;
  const T = config.thick / 100;
  const H = config.height / 100;

  // Preload all 7 CC0 wood PBR texture sets once so wood swaps are instant & 60fps
  const allUrls = useMemo(
    () => SPECIES_LIST.flatMap((sp) => [WOOD_PATHS[sp].diff, WOOD_PATHS[sp].rough, WOOD_PATHS[sp].norm]),
    []
  );
  const loadedTextures = useTexture(allUrls);

  const woodTexMap = useMemo(() => {
    const record = {} as Record<WoodSpecies, { diff: THREE.Texture; rough: THREE.Texture; norm: THREE.Texture }>;
    SPECIES_LIST.forEach((sp, i) => {
      const diff = loadedTextures[i * 3];
      const rough = loadedTextures[i * 3 + 1];
      const norm = loadedTextures[i * 3 + 2];
      [diff, rough, norm].forEach((t) => {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
      });
      diff.colorSpace = THREE.SRGBColorSpace;
      record[sp] = { diff, rough, norm };
    });
    return record;
  }, [loadedTextures]);

  const endGrainMap = useMemo(() => {
    const record = {} as Record<WoodSpecies, THREE.CanvasTexture>;
    for (const sp of SPECIES_LIST) {
      const p = WOOD_PATHS[sp];
      record[sp] = createEndGrainTexture(p.endBase, p.endDark, p.endSap);
    }
    return record;
  }, []);

  useEffect(() => {
    return () => {
      Object.values(endGrainMap).forEach((t) => t.dispose());
    };
  }, [endGrainMap]);

  const swirlTex = useMemo(() => createPearlSwirlTexture(), []);
  useEffect(() => () => swirlTex.dispose(), [swirlTex]);

  // Parametric tabletop geometries for all shapes, edges, and river styles
  const geometries = useMemo(
    () =>
      createTabletopGeometries({
        L,
        W,
        T,
        shape: config.shape,
        edge: config.edge,
        river: config.river,
        rw: config.rw,
      }),
    [L, W, T, config.shape, config.edge, config.river, config.rw]
  );

  useEffect(() => {
    return () => {
      geometries.woodSlabs.forEach((g) => g.dispose());
      geometries.epoxyVolumes.forEach((g) => g.dispose());
      geometries.swirlUpper.forEach((g) => g.dispose());
      geometries.swirlLower.forEach((g) => g.dispose());
    };
  }, [geometries]);

  // Persistent GPU reveal uniforms
  const woodRevealUniforms = useRef<WoodRevealUniforms>({
    uRevealRadius: { value: 5 },
    uRevealSoftness: { value: 0.08 },
    uRevealActive: { value: 0 },
    uPrevMap: { value: null },
    uPrevTint: { value: new THREE.Color('#ffffff') },
  });

  const epoxyRevealUniforms = useRef<ColorRevealUniforms>({
    uRevealRadius: { value: 5 },
    uRevealSoftness: { value: 0.08 },
    uRevealActive: { value: 0 },
    uPrevColor: { value: new THREE.Color(config.color) },
  });

  // Persistent materials with GPU expanding-circle reveal shaders attached once
  const { faceMat, liveEdgeMat, endGrainMat, epoxyMat, swirlUpperMat, swirlLowerMat } = useMemo(() => {
    const initTex = woodTexMap.Walnut;
    const faceMat = new THREE.MeshPhysicalMaterial({
      map: initTex.diff,
      roughnessMap: initTex.rough,
      normalMap: initTex.norm,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.32,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.05,
    });
    attachWoodRevealShader(faceMat, woodRevealUniforms.current, 'casta-wood-face-reveal');

    const liveEdgeMat = new THREE.MeshPhysicalMaterial({
      map: initTex.diff,
      roughnessMap: initTex.rough,
      normalMap: initTex.norm,
      color: new THREE.Color('#c8aa8a'),
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.68,
      metalness: 0.0,
      clearcoat: 0.14,
      envMapIntensity: 0.8,
    });
    attachWoodRevealShader(liveEdgeMat, woodRevealUniforms.current, 'casta-wood-live-reveal');

    const endGrainMat = new THREE.MeshPhysicalMaterial({
      map: endGrainMap.Walnut,
      roughnessMap: initTex.rough,
      normalMap: initTex.norm,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.56,
      metalness: 0.01,
      clearcoat: 0.2,
      envMapIntensity: 0.85,
    });

    const epoxyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(config.color).lerp(new THREE.Color('#ffffff'), 0.35),
      attenuationColor: new THREE.Color(config.color),
      attenuationDistance: 0.12,
      transmission: 0.64,
      thickness: 0.075,
      ior: 1.54,
      roughness: 0.08,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      specularIntensity: 1.0,
      envMapIntensity: 1.35,
      transparent: true,
    });
    attachColorRevealShader(epoxyMat, epoxyRevealUniforms.current, 'casta-epoxy-color-reveal');

    const swirlUpperMat = new THREE.MeshPhysicalMaterial({
      map: swirlTex,
      color: new THREE.Color('#b5ecf5'),
      emissive: new THREE.Color(config.color),
      emissiveIntensity: 0.12,
      transparent: true,
      opacity: 0.3,
      roughness: 0.22,
      metalness: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    attachColorRevealShader(swirlUpperMat, epoxyRevealUniforms.current, 'casta-swirl-upper-reveal');

    const swirlLowerMat = new THREE.MeshPhysicalMaterial({
      map: swirlTex,
      color: new THREE.Color('#8ee6f2'),
      emissive: new THREE.Color(config.color),
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.24,
      roughness: 0.3,
      metalness: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    attachColorRevealShader(swirlLowerMat, epoxyRevealUniforms.current, 'casta-swirl-lower-reveal');

    return { faceMat, liveEdgeMat, endGrainMat, epoxyMat, swirlUpperMat, swirlLowerMat };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [woodTexMap, endGrainMap, swirlTex]);

  useEffect(() => {
    return () => {
      faceMat.dispose();
      liveEdgeMat.dispose();
      endGrainMat.dispose();
      epoxyMat.dispose();
      swirlUpperMat.dispose();
      swirlLowerMat.dispose();
    };
  }, [faceMat, liveEdgeMat, endGrainMat, epoxyMat, swirlUpperMat, swirlLowerMat]);

  const woodMaterials = useMemo(() => [faceMat, liveEdgeMat, endGrainMat], [faceMat, liveEdgeMat, endGrainMat]);

  // Trigger GPU expanding-circle reveal when wood species changes
  const prevWoodRef = useRef<WoodSpecies>(config.wood);
  const woodTweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    const prevSpecies = prevWoodRef.current;
    const nextSpecies = config.wood;
    const nextTex = woodTexMap[nextSpecies];
    const nextMeta = WOOD_PATHS[nextSpecies];

    if (prevSpecies !== nextSpecies && !reducedMotion) {
      const prevTex = woodTexMap[prevSpecies];
      const prevMeta = WOOD_PATHS[prevSpecies];
      const u = woodRevealUniforms.current;
      u.uPrevMap.value = prevTex.diff;
      u.uPrevTint.value.set(prevMeta.tint);
      u.uRevealRadius.value = 0;
      u.uRevealActive.value = 1;

      const maxR = Math.hypot(L / 2, W / 2) + 0.16;
      woodTweenRef.current?.kill();
      woodTweenRef.current = gsap.to(u.uRevealRadius, {
        value: maxR,
        duration: 0.68,
        ease: 'power3.inOut',
        onComplete: () => {
          u.uRevealActive.value = 0;
        },
      });
    } else {
      woodRevealUniforms.current.uRevealActive.value = 0;
    }

    faceMat.map = nextTex.diff;
    faceMat.roughnessMap = nextTex.rough;
    faceMat.normalMap = nextTex.norm;
    faceMat.color.set(nextMeta.tint);

    liveEdgeMat.map = nextTex.diff;
    liveEdgeMat.roughnessMap = nextTex.rough;
    liveEdgeMat.normalMap = nextTex.norm;
    liveEdgeMat.color.set(nextMeta.tint).lerp(new THREE.Color('#c8aa8a'), 0.25);

    endGrainMat.map = endGrainMap[nextSpecies];
    endGrainMat.roughnessMap = nextTex.rough;
    endGrainMat.normalMap = nextTex.norm;

    prevWoodRef.current = nextSpecies;
  }, [config.wood, woodTexMap, endGrainMap, faceMat, liveEdgeMat, endGrainMat, L, W, reducedMotion]);

  // Update surface finish (Matte / Satin / Gloss)
  useEffect(() => {
    const finishRoughness = { Matte: 0.78, Satin: 0.42, Gloss: 0.14 }[config.finish];
    const finishClearcoat = { Matte: 0.06, Satin: 0.32, Gloss: 0.85 }[config.finish];

    faceMat.roughness = finishRoughness;
    faceMat.clearcoat = finishClearcoat;
    faceMat.clearcoatRoughness = finishRoughness * 0.65;

    liveEdgeMat.roughness = Math.min(0.92, finishRoughness + 0.25);
    liveEdgeMat.clearcoat = finishClearcoat * 0.4;

    endGrainMat.roughness = Math.min(0.9, finishRoughness + 0.14);
    endGrainMat.clearcoat = finishClearcoat * 0.6;
  }, [config.finish, faceMat, liveEdgeMat, endGrainMat]);

  // Update resin color, opacity/strength, pearl swirl + trigger GPU expanding-circle reveal on color/river change
  const prevColorRef = useRef<string>(config.color);
  const prevRiverRef = useRef<string>(config.river);
  const epoxyTweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    const tint = new THREE.Color(config.color);
    const displayCol = tint.clone().lerp(new THREE.Color('#ffffff'), 0.32);

    const colorChanged = prevColorRef.current !== config.color;
    const riverChanged = prevRiverRef.current !== config.river;

    if ((colorChanged || riverChanged) && !reducedMotion) {
      const prevTint = new THREE.Color(prevColorRef.current).lerp(new THREE.Color('#ffffff'), 0.32);
      const u = epoxyRevealUniforms.current;
      u.uPrevColor.value.copy(prevTint);
      u.uRevealRadius.value = 0;
      u.uRevealActive.value = 1;

      const maxR = Math.hypot(L / 2, W / 2) + 0.16;
      epoxyTweenRef.current?.kill();
      epoxyTweenRef.current = gsap.to(u.uRevealRadius, {
        value: maxR,
        duration: 0.62,
        ease: 'power3.inOut',
        onComplete: () => {
          u.uRevealActive.value = 0;
        },
      });
    } else {
      epoxyRevealUniforms.current.uRevealActive.value = 0;
    }

    const strength = THREE.MathUtils.clamp(config.clear / 100, 0.25, 1);
    const transmission = THREE.MathUtils.lerp(0.92, 0.46, (strength - 0.25) / 0.75);
    const attenuationDist = THREE.MathUtils.lerp(0.28, 0.04, (strength - 0.25) / 0.75);
    const finishClearcoatRough = { Matte: 0.28, Satin: 0.09, Gloss: 0.02 }[config.finish];

    epoxyMat.color.copy(displayCol);
    epoxyMat.attenuationColor.copy(tint);
    epoxyMat.attenuationDistance = attenuationDist;
    epoxyMat.transmission = transmission;
    epoxyMat.thickness = T * 1.45;
    epoxyMat.roughness = finishClearcoatRough * 1.2;
    epoxyMat.clearcoatRoughness = finishClearcoatRough;

    const pearlTint = tint.clone().lerp(new THREE.Color('#d9f6ff'), 0.62);
    const opacity = (config.swirl / 100) * 0.68;

    swirlUpperMat.color.copy(pearlTint);
    swirlUpperMat.emissive.copy(tint);
    swirlUpperMat.opacity = opacity;

    swirlLowerMat.color.copy(tint.clone().lerp(new THREE.Color('#8ee6f2'), 0.45));
    swirlLowerMat.emissive.copy(tint);
    swirlLowerMat.opacity = opacity * 0.85;

    prevColorRef.current = config.color;
    prevRiverRef.current = config.river;
  }, [
    config.color,
    config.clear,
    config.swirl,
    config.finish,
    config.river,
    T,
    L,
    W,
    reducedMotion,
    epoxyMat,
    swirlUpperMat,
    swirlLowerMat,
  ]);

  const topBaseY = H - T;

  return (
    <group name="casta-river-table">
      <group position={[0, topBaseY, 0]}>
        {geometries.woodSlabs.map((geo, idx) => (
          <mesh
            key={`wood-${idx}`}
            geometry={geo}
            material={woodMaterials}
            castShadow
            receiveShadow
          />
        ))}

        {config.swirl > 0 &&
          geometries.swirlUpper.map((geo, idx) => (
            <mesh
              key={`swirl-u-${idx}`}
              geometry={geo}
              material={swirlUpperMat}
              renderOrder={1}
            />
          ))}

        {config.swirl > 0 &&
          geometries.swirlLower.map((geo, idx) => (
            <mesh
              key={`swirl-l-${idx}`}
              geometry={geo}
              material={swirlLowerMat}
              renderOrder={1}
            />
          ))}

        {geometries.epoxyVolumes.map((geo, idx) => (
          <mesh
            key={`epoxy-${idx}`}
            geometry={geo}
            material={epoxyMat}
            position={[0, 0.00025, 0]}
            castShadow
            receiveShadow
            renderOrder={2}
          />
        ))}
      </group>

      <TableLegs
        shape={config.shape}
        style={config.legs}
        length={L}
        width={W}
        height={H}
        thick={T}
        legSize={config.legSize / 100}
        inset={config.inset / 100}
        legColor={config.legColor}
      />
    </group>
  );
}
