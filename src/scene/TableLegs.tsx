import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { LegStyle, TableShape } from '../types/table';

interface TableLegsProps {
  shape: TableShape;
  style: LegStyle;
  length: number; // meters
  width: number; // meters
  height: number; // meters
  thick: number; // meters
  legSize: number; // meters
  inset: number; // meters
  legColor: string;
}

interface BarSpec {
  a: [number, number, number];
  b: [number, number, number];
  w: number;
  d: number;
  round?: boolean;
  bevel?: number;
}

function createBevelledBarGeometry(
  widthX: number,
  depthZ: number,
  lengthY: number,
  bevel = 0.003
): THREE.BufferGeometry {
  const b = Math.min(bevel, widthX * 0.22, depthZ * 0.22, lengthY * 0.2);
  const hw = Math.max(0.003, widthX / 2 - b);
  const hd = Math.max(0.003, depthZ / 2 - b);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const extrudeLen = Math.max(0.006, lengthY - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeLen,
    bevelEnabled: b > 0.0005,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: 2,
    curveSegments: 4,
  });

  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -extrudeLen / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

function BarMesh({ spec, material }: { spec: BarSpec; material: THREE.Material }) {
  const { geo, pos, quat } = useMemo(() => {
    const va = new THREE.Vector3(...spec.a);
    const vb = new THREE.Vector3(...spec.b);
    const delta = new THREE.Vector3().subVectors(vb, va);
    const len = Math.max(0.006, delta.length());
    const pos = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      delta.normalize()
    );
    const geo = spec.round
      ? new THREE.CylinderGeometry(spec.w / 2, spec.w / 2, len, 28)
      : createBevelledBarGeometry(spec.w, spec.d, len, spec.bevel ?? 0.003);
    return { geo, pos, quat };
  }, [spec]);

  useEffect(() => () => geo.dispose(), [geo]);

  return <mesh geometry={geo} material={material} position={pos} quaternion={quat} castShadow receiveShadow />;
}

export function TableLegs({
  shape,
  style,
  length,
  width,
  height,
  thick,
  legSize,
  inset,
  legColor,
}: TableLegsProps) {
  const W = shape === 'Round' ? length : width;
  const legHeight = Math.max(0.2, height - thick);
  const isCurved = shape === 'Round' || shape === 'Oval';
  const xPos = Math.max(0.12, length / 2 - Math.max(inset, isCurved ? length * 0.2 : 0));
  const halfZ = W * (isCurved ? 0.26 : 0.36);
  const s = legSize;
  const d = legSize * 0.64;
  const footH = 0.008;
  const plateT = 0.007;
  const topY = legHeight - plateT;

  const { steelMat, footMat } = useMemo(() => {
    const steelMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(legColor),
      metalness: 0.68,
      roughness: 0.36,
      clearcoat: 0.22,
      clearcoatRoughness: 0.4,
    });
    const footMat = new THREE.MeshStandardMaterial({
      color: '#121214',
      roughness: 0.85,
      metalness: 0.1,
    });
    return { steelMat, footMat };
  }, [legColor]);

  useEffect(() => {
    return () => {
      steelMat.dispose();
      footMat.dispose();
    };
  }, [steelMat, footMat]);

  const { bars, pads } = useMemo(() => {
    const bars: BarSpec[] = [];
    const pads: Array<{ x: number; z: number; r: number }> = [];

    if (style === 'Pedestal') {
      const xs = length > 1.8 && shape !== 'Round' ? [-length * 0.24, length * 0.24] : [0];
      for (const px of xs) {
        // Sculpted center column
        bars.push({ a: [px, 0.028, 0], b: [px, legHeight - 0.018, 0], w: s * 2.5, d: s * 2.5, round: true });
        // Weighted floor base disc
        bars.push({ a: [px, 0.004, 0], b: [px, 0.032, 0], w: W * 0.52, d: W * 0.52, round: true });
        // Top mounting disc
        bars.push({ a: [px, legHeight - 0.02, 0], b: [px, legHeight, 0], w: W * 0.44, d: W * 0.44, round: true });
      }
    } else {
      for (const side of [-1, 1] as const) {
        const X = side * xPos;

        if (style === 'U frame') {
          bars.push({ a: [X, footH, -halfZ], b: [X, topY, -halfZ], w: s, d });
          bars.push({ a: [X, footH, halfZ], b: [X, topY, halfZ], w: s, d });
          bars.push({ a: [X, footH + d / 2, -halfZ - d / 2], b: [X, footH + d / 2, halfZ + d / 2], w: s, d });
          bars.push({ a: [X, topY - d / 2, -halfZ - d / 2], b: [X, topY - d / 2, halfZ + d / 2], w: s, d });
          // Top mounting plate
          bars.push({
            a: [X, topY, 0],
            b: [X, legHeight, 0],
            w: s * 1.65,
            d: halfZ * 2 + d + 0.05,
            bevel: 0.0015,
          });
          pads.push({ x: X, z: -halfZ + 0.02, r: d * 0.45 }, { x: X, z: halfZ - 0.02, r: d * 0.45 });
        } else if (style === 'X frame') {
          bars.push({ a: [X, footH, -halfZ], b: [X, topY, halfZ], w: s, d });
          bars.push({ a: [X, footH, halfZ], b: [X, topY, -halfZ], w: s, d });
          bars.push({ a: [X, topY - d / 2, -halfZ - d / 2], b: [X, topY - d / 2, halfZ + d / 2], w: s, d });
          bars.push({
            a: [X, topY, 0],
            b: [X, legHeight, 0],
            w: s * 1.6,
            d: halfZ * 2 + d + 0.04,
            bevel: 0.0015,
          });
          pads.push({ x: X, z: -halfZ, r: d * 0.45 }, { x: X, z: halfZ, r: d * 0.45 });
        } else if (style === 'A frame') {
          const topZ = halfZ * 0.48;
          bars.push({ a: [X, footH, -halfZ], b: [X, topY, -topZ], w: s, d });
          bars.push({ a: [X, footH, halfZ], b: [X, topY, topZ], w: s, d });
          // Lower & upper crossbars
          bars.push({ a: [X, legHeight * 0.28, -halfZ * 0.82], b: [X, legHeight * 0.28, halfZ * 0.82], w: s * 0.72, d: d * 0.72 });
          bars.push({ a: [X, topY - d / 2, -topZ - d / 2], b: [X, topY - d / 2, topZ + d / 2], w: s * 0.85, d: d * 0.85 });
          bars.push({
            a: [X, topY, 0],
            b: [X, legHeight, 0],
            w: s * 1.55,
            d: topZ * 2 + d + 0.06,
            bevel: 0.0015,
          });
          pads.push({ x: X, z: -halfZ, r: d * 0.45 }, { x: X, z: halfZ, r: d * 0.45 });
        } else if (style === 'Four posts') {
          for (const j of [-1, 1] as const) {
            bars.push({ a: [X, footH, j * halfZ], b: [X, topY, j * halfZ], w: s, d: s });
            bars.push({
              a: [X, topY, j * halfZ],
              b: [X, legHeight, j * halfZ],
              w: s * 1.7,
              d: s * 1.7,
              bevel: 0.0015,
            });
            pads.push({ x: X, z: j * halfZ, r: s * 0.46 });
          }
        } else if (style === 'Angled pins') {
          for (const j of [-1, 1] as const) {
            const bx = X + side * 0.08;
            const bz = j * (halfZ + 0.055);
            const tx = X - side * 0.04;
            const tz = j * halfZ * 0.78;
            bars.push({ a: [bx, footH, bz], b: [tx, topY, tz], w: s * 0.52, d: s * 0.52, round: true });
            bars.push({ a: [tx, topY, tz], b: [tx, legHeight, tz], w: s * 1.4, d: s * 1.4, round: true });
            pads.push({ x: bx, z: bz, r: s * 0.28 });
          }
        }
      }

      // Recessed center steel C-channel stabilizer underneath the slabs
      bars.push({
        a: [0, legHeight - 0.012, 0],
        b: [0, legHeight, 0],
        w: 0.036,
        d: halfZ * 1.82,
        bevel: 0.0012,
      });
    }

    return { bars, pads };
  }, [style, shape, length, W, legHeight, xPos, halfZ, s, d, topY]);

  return (
    <group name="table-legs">
      {bars.map((spec, idx) => (
        <BarMesh key={`${style}-${idx}`} spec={spec} material={steelMat} />
      ))}
      {pads.map((p, idx) => (
        <mesh key={`pad-${idx}`} position={[p.x, footH / 2, p.z]} material={footMat}>
          <cylinderGeometry args={[p.r * 0.92, p.r, footH, 18]} />
        </mesh>
      ))}
    </group>
  );
}
