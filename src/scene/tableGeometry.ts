import * as THREE from 'three';
import { EdgeStyle, RiverStyle, TableShape } from '../types/table';

type ZBoundFn = (x: number, v: number) => number;

function riverCenterZ(x: number, L: number, W: number, offsetFrac = 0, seed = 0.9): number {
  const u = (x / L + 0.5) * Math.PI * 2;
  return (
    W * offsetFrac +
    W *
      (Math.sin(u * 1.15 + seed) * 0.05 +
        Math.sin(u * 2.4 - seed * 0.55) * 0.02 +
        Math.cos(u * 4.1 + seed * 1.4) * 0.007)
  );
}

function riverHalfWidthAt(x: number, L: number, baseHalfW: number, wavy: boolean, seed = 2.1): number {
  if (!wavy) return Math.max(0.018, baseHalfW);
  const u = (x / L + 0.5) * Math.PI * 2;
  const variation =
    1 +
    Math.sin(u * 1.7 + seed) * 0.16 +
    Math.sin(u * 3.6 - seed * 0.35) * 0.07 +
    Math.cos(u * 6.3 + seed * 0.2) * 0.028;
  return Math.max(0.018, baseHalfW * variation);
}

function liveEdgeProfileOffset(v: number, x: number, seed: number): number {
  const belly = Math.sin(v * Math.PI) * 0.007;
  const lean = (v - 0.5) * 0.0045 * Math.sin(x * 3.1 + seed);
  const barkRipple = Math.sin(v * Math.PI * 3 + x * 11 + seed) * 0.0011 * Math.sin(v * Math.PI);
  return belly + lean + barkRipple;
}

/**
 * Outer half-width (positive Z) of the table outline at x in [-L/2, L/2].
 */
function outerHalfZAt(x: number, L: number, W: number, shape: TableShape): number {
  const ax = Math.min(L / 2, Math.abs(x));
  if (shape === 'Rectangle') {
    return W / 2;
  }
  if (shape === 'Rounded') {
    const r = Math.min(L, W) * 0.17;
    const flatX = L / 2 - r;
    if (ax <= flatX) return W / 2;
    const dx = ax - flatX;
    return Math.max(0.004, W / 2 - r + Math.sqrt(Math.max(0, r * r - dx * dx)));
  }
  // Oval & Round (for Round, caller passes W = L)
  const t = Math.min(1, ax / (L / 2));
  return Math.max(0.004, (W / 2) * Math.sqrt(Math.max(0, 1 - t * t)));
}

function outerLiveWave(x: number, L: number, W: number, side: -1 | 1): number {
  const u = (x / L + 0.5) * Math.PI * 2;
  const seed = side > 0 ? 1.4 : 4.2;
  const wave =
    Math.sin(u * 1.3 + seed) * 0.01 +
    Math.sin(u * 3.1 - seed * 0.7) * 0.005 +
    Math.sin(u * 7.2 + seed * 1.9) * 0.002;
  return Math.abs(wave) * W * 0.85;
}

/**
 * Builds a high-resolution 3D slab spanning x in [xStart, xEnd], y in [0, T],
 * between zMinAt(x, v) and zMaxAt(x, v) with 3 material groups:
 *   Group 0: Top & bottom faces (clean face-grain UVs)
 *   Group 1: Long side walls (live edge / straight / bevelled)
 *   Group 2: Cut end-grain faces at the two ends
 */
function buildBandGeometry(params: {
  L: number;
  T: number;
  shape: TableShape;
  xSegments?: number;
  ySegments?: number;
  zMinAt: ZBoundFn;
  zMaxAt: ZBoundFn;
  chamfer: number;
}): THREE.BufferGeometry | null {
  const { L, T, shape, xSegments = 128, ySegments = 10, zMinAt, zMaxAt, chamfer } = params;

  // Use cosine-spaced X samples on curved shapes so rounded/oval/round ends are silky smooth
  const useCosine = shape !== 'Rectangle';
  const rawXs: number[] = [];
  for (let i = 0; i <= xSegments; i++) {
    const t = i / xSegments;
    const x = useCosine ? -(L / 2) * Math.cos(t * Math.PI) : -L / 2 + t * L;
    rawXs.push(x);
  }

  // Filter to contiguous active span where band has positive width
  let first = -1;
  let last = -1;
  for (let i = 0; i < rawXs.length; i++) {
    const w = zMaxAt(rawXs[i], 0.5) - zMinAt(rawXs[i], 0.5);
    if (w > 0.003) {
      if (first === -1) first = i;
      last = i;
    }
  }
  if (first === -1 || last - first < 2) return null;

  const xs = rawXs.slice(first, last + 1);
  const segs = xs.length - 1;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const topBottomIndices: number[] = [];
  const sideIndices: number[] = [];
  const endIndices: number[] = [];

  const pushVert = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    uvs.push(u, v);
    return idx;
  };

  const clampBand = (x: number, v: number, inset: number): [number, number] => {
    let z0 = zMinAt(x, v);
    let z1 = zMaxAt(x, v);
    const mid = (z0 + z1) * 0.5;
    const maxInset = Math.max(0, (z1 - z0) * 0.45);
    const eff = Math.min(inset, maxInset);
    z0 += eff;
    z1 -= eff;
    if (z1 < z0) {
      z0 = mid;
      z1 = mid;
    }
    return [z0, z1];
  };

  // --- 1. TOP FACE (y = T) ---
  const topStart = positions.length / 3;
  for (let i = 0; i <= segs; i++) {
    const x = xs[i];
    const [z0, z1] = clampBand(x, 1, chamfer);
    const u = (x + L / 2) * 0.55;
    pushVert(x, T, z0, 0, 1, 0, u, (z0 + 0.5) * 0.55);
    pushVert(x, T, z1, 0, 1, 0, u, (z1 + 0.5) * 0.55);
  }
  for (let i = 0; i < segs; i++) {
    const a = topStart + i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    topBottomIndices.push(a, b, d, a, d, c);
  }

  // --- 2. BOTTOM FACE (y = 0) ---
  const botStart = positions.length / 3;
  for (let i = 0; i <= segs; i++) {
    const x = xs[i];
    const [z0, z1] = clampBand(x, 0, chamfer);
    const u = (x + L / 2) * 0.55;
    pushVert(x, 0, z0, 0, -1, 0, u, (z0 + 0.5) * 0.55);
    pushVert(x, 0, z1, 0, -1, 0, u, (z1 + 0.5) * 0.55);
  }
  for (let i = 0; i < segs; i++) {
    const a = botStart + i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    topBottomIndices.push(a, d, b, a, c, d);
  }

  // --- 3. SIDE WALLS ---
  const buildSideWall = (isMax: boolean) => {
    const wallStart = positions.length / 3;
    const rows = ySegments + 2;
    const gridPts: THREE.Vector3[][] = [];

    for (let i = 0; i <= segs; i++) {
      const x = xs[i];
      const col: THREE.Vector3[] = [];
      for (let r = 0; r <= rows; r++) {
        let y: number;
        let v: number;
        let inset = 0;
        if (r === 0) {
          y = 0;
          v = 0;
          inset = chamfer;
        } else if (r === rows) {
          y = T;
          v = 1;
          inset = chamfer;
        } else {
          const t = (r - 1) / ySegments;
          y = chamfer + t * (T - 2 * chamfer);
          v = y / T;
        }
        const [z0, z1] = clampBand(x, v, inset);
        col.push(new THREE.Vector3(x, y, isMax ? z1 : z0));
      }
      gridPts.push(col);
    }

    for (let i = 0; i <= segs; i++) {
      const x = xs[i];
      const u = (x + L / 2) * 0.55;
      for (let r = 0; r <= rows; r++) {
        const p = gridPts[i][r];
        const pL = gridPts[Math.max(0, i - 1)][r];
        const pR = gridPts[Math.min(segs, i + 1)][r];
        const pD = gridPts[i][Math.max(0, r - 1)];
        const pU = gridPts[i][Math.min(rows, r + 1)];

        const tx = new THREE.Vector3().subVectors(pR, pL);
        const ty = new THREE.Vector3().subVectors(pU, pD);
        const n = isMax ? new THREE.Vector3().crossVectors(ty, tx) : new THREE.Vector3().crossVectors(tx, ty);
        if (n.lengthSq() < 1e-10) n.set(0, 0, isMax ? 1 : -1);
        else n.normalize();

        pushVert(p.x, p.y, p.z, n.x, n.y, n.z, u, (p.y / T) * 0.18);
      }
    }

    const stride = rows + 1;
    for (let i = 0; i < segs; i++) {
      for (let r = 0; r < rows; r++) {
        const a = wallStart + i * stride + r;
        const b = wallStart + (i + 1) * stride + r;
        const c = a + 1;
        const d = b + 1;
        if (isMax) {
          sideIndices.push(a, b, d, a, d, c);
        } else {
          sideIndices.push(a, d, b, a, c, d);
        }
      }
    }
  };

  buildSideWall(false);
  buildSideWall(true);

  // --- 4. END-GRAIN CAPS ---
  const buildEndCap = (isPosX: boolean) => {
    const x = isPosX ? xs[segs] : xs[0];
    const nx = isPosX ? 1 : -1;
    const capStart = positions.length / 3;
    const rows = ySegments + 2;

    for (let r = 0; r <= rows; r++) {
      let y: number;
      let v: number;
      let inset = 0;
      if (r === 0) {
        y = 0;
        v = 0;
        inset = chamfer;
      } else if (r === rows) {
        y = T;
        v = 1;
        inset = chamfer;
      } else {
        const t = (r - 1) / ySegments;
        y = chamfer + t * (T - 2 * chamfer);
        v = y / T;
      }
      const [z0, z1] = clampBand(x, v, inset);
      const vUv = y / T;
      pushVert(x, y, z0, nx, 0, 0, (z0 + 0.5) * 1.4, vUv);
      pushVert(x, y, z1, nx, 0, 0, (z1 + 0.5) * 1.4, vUv);
    }

    for (let r = 0; r < rows; r++) {
      const a = capStart + r * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (isPosX) {
        endIndices.push(a, c, d, a, d, b);
      } else {
        endIndices.push(a, d, c, a, b, d);
      }
    }
  };

  buildEndCap(false);
  buildEndCap(true);

  const allIndices = [...topBottomIndices, ...sideIndices, ...endIndices];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(allIndices);

  geo.addGroup(0, topBottomIndices.length, 0);
  geo.addGroup(topBottomIndices.length, sideIndices.length, 1);
  geo.addGroup(topBottomIndices.length + sideIndices.length, endIndices.length, 2);

  geo.computeBoundingSphere();
  return geo;
}

function buildSwirlRibbonGeometry(params: {
  L: number;
  shape: TableShape;
  yBase: number;
  yAmp: number;
  phase: number;
  zMinAt: ZBoundFn;
  zMaxAt: ZBoundFn;
  xSegments?: number;
  zSegments?: number;
}): THREE.BufferGeometry | null {
  const { L, shape, yBase, yAmp, phase, zMinAt, zMaxAt, xSegments = 84, zSegments = 12 } = params;
  const useCosine = shape !== 'Rectangle';
  const rawXs: number[] = [];
  for (let i = 0; i <= xSegments; i++) {
    const t = i / xSegments;
    rawXs.push(useCosine ? -(L / 2) * Math.cos(t * Math.PI) : -L / 2 + t * L);
  }

  let first = -1;
  let last = -1;
  for (let i = 0; i < rawXs.length; i++) {
    if (zMaxAt(rawXs[i], 0.5) - zMinAt(rawXs[i], 0.5) > 0.014) {
      if (first === -1) first = i;
      last = i;
    }
  }
  if (first === -1 || last - first < 2) return null;

  const xs = rawXs.slice(first, last + 1);
  const segs = xs.length - 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = xs[i];
    const z0 = zMinAt(x, 0.5) + 0.005;
    const z1 = zMaxAt(x, 0.5) - 0.005;
    for (let j = 0; j <= zSegments; j++) {
      const v = j / zSegments;
      const z = z0 + (z1 - z0) * v;
      const y =
        yBase +
        Math.sin(u * Math.PI * 3.5 + v * Math.PI * 2 + phase) * yAmp +
        Math.cos(u * Math.PI * 7 - v * Math.PI * 3 + phase * 1.4) * (yAmp * 0.45);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = zSegments + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < zSegments; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface TabletopGeometries {
  woodSlabs: THREE.BufferGeometry[];
  epoxyVolumes: THREE.BufferGeometry[];
  swirlUpper: THREE.BufferGeometry[];
  swirlLower: THREE.BufferGeometry[];
}

/**
 * Full parametric tabletop generator supporting all 4 shapes, all 3 edge styles,
 * and all 6 river styles with separate wood slabs, epoxy volumes, and internal pearl swirls.
 */
export function createTabletopGeometries(params: {
  L: number;
  W: number;
  T: number;
  shape: TableShape;
  edge: EdgeStyle;
  river: RiverStyle;
  rw: number;
}): TabletopGeometries {
  const { L, W, T, shape, edge, river, rw } = params;

  const isLive = edge === 'Live edge';
  const chamfer = edge === 'Bevelled' ? Math.min(T * 0.34, 0.015) : 0.0022;
  const epsY = 0.00025;
  const wallLap = 0.0012;

  const outerNeg: ZBoundFn = (x, v) => {
    const base = -outerHalfZAt(x, L, W, shape);
    if (!isLive) return base;
    const taper = shape === 'Rectangle' ? 1 : Math.min(1, outerHalfZAt(x, L, W, shape) / (W * 0.35));
    return base + outerLiveWave(x, L, W, -1) * taper - liveEdgeProfileOffset(v, x, 4.3) * taper;
  };

  const outerPos: ZBoundFn = (x, v) => {
    const base = outerHalfZAt(x, L, W, shape);
    if (!isLive) return base;
    const taper = shape === 'Rectangle' ? 1 : Math.min(1, outerHalfZAt(x, L, W, shape) / (W * 0.35));
    return base - outerLiveWave(x, L, W, 1) * taper + liveEdgeProfileOffset(v, x, 5.9) * taper;
  };

  const clampToOuter = (fn: ZBoundFn): ZBoundFn => (x, v) => {
    const lo = outerNeg(x, v);
    const hi = outerPos(x, v);
    return Math.max(lo, Math.min(hi, fn(x, v)));
  };

  const woodBands: Array<[ZBoundFn, ZBoundFn]> = [];
  const epoxyBands: Array<[ZBoundFn, ZBoundFn]> = [];

  if (river === 'No epoxy') {
    woodBands.push([outerNeg, outerPos]);
  } else if (river === 'Full epoxy') {
    epoxyBands.push([outerNeg, outerPos]);
  } else if (river === 'Wavy river' || river === 'Straight river') {
    const wavy = river === 'Wavy river';
    const baseHalf = (W * rw) / 200;
    const rNeg = clampToOuter((x, v) =>
      (wavy ? riverCenterZ(x, L, W, 0, 0.9) : 0) -
      riverHalfWidthAt(x, L, baseHalf, wavy, 2.1) +
      (wavy ? liveEdgeProfileOffset(v, x, 1.1) : 0)
    );
    const rPos = clampToOuter((x, v) =>
      (wavy ? riverCenterZ(x, L, W, 0, 0.9) : 0) +
      riverHalfWidthAt(x, L, baseHalf, wavy, 2.1) -
      (wavy ? liveEdgeProfileOffset(v, x, 2.7) : 0)
    );
    woodBands.push([outerNeg, rNeg], [rPos, outerPos]);
    epoxyBands.push([rNeg, rPos]);
  } else if (river === 'Two rivers') {
    const baseHalf = (W * rw) / 360;
    const r1Neg = clampToOuter(
      (x, v) => riverCenterZ(x, L, W, -0.21, 0.7) - riverHalfWidthAt(x, L, baseHalf, true, 1.4) + liveEdgeProfileOffset(v, x, 1.2)
    );
    const r1Pos = clampToOuter(
      (x, v) => riverCenterZ(x, L, W, -0.21, 0.7) + riverHalfWidthAt(x, L, baseHalf, true, 1.4) - liveEdgeProfileOffset(v, x, 2.2)
    );
    const r2Neg = clampToOuter(
      (x, v) => riverCenterZ(x, L, W, 0.21, 3.2) - riverHalfWidthAt(x, L, baseHalf, true, 3.8) + liveEdgeProfileOffset(v, x, 3.1)
    );
    const r2Pos = clampToOuter(
      (x, v) => riverCenterZ(x, L, W, 0.21, 3.2) + riverHalfWidthAt(x, L, baseHalf, true, 3.8) - liveEdgeProfileOffset(v, x, 4.1)
    );
    woodBands.push([outerNeg, r1Neg], [r1Pos, r2Neg], [r2Pos, outerPos]);
    epoxyBands.push([r1Neg, r1Pos], [r2Neg, r2Pos]);
  } else if (river === 'Epoxy edges') {
    const borderW = Math.min(W * 0.38, (W * rw) / 140);
    const wNeg = clampToOuter(
      (x, v) => -W / 2 + borderW + riverCenterZ(x, L, W, 0, 1.9) * 0.55 - liveEdgeProfileOffset(v, x, 1.5)
    );
    const wPos = clampToOuter(
      (x, v) => W / 2 - borderW + riverCenterZ(x, L, W, 0, 4.1) * 0.55 + liveEdgeProfileOffset(v, x, 2.9)
    );
    woodBands.push([wNeg, wPos]);
    epoxyBands.push([outerNeg, wNeg], [wPos, outerPos]);
  }

  const woodSlabs: THREE.BufferGeometry[] = [];
  for (const [zMinAt, zMaxAt] of woodBands) {
    const g = buildBandGeometry({ L, T, shape, zMinAt, zMaxAt, chamfer });
    if (g) woodSlabs.push(g);
  }

  const epoxyVolumes: THREE.BufferGeometry[] = [];
  const swirlUpper: THREE.BufferGeometry[] = [];
  const swirlLower: THREE.BufferGeometry[] = [];

  for (let idx = 0; idx < epoxyBands.length; idx++) {
    const [zMinAt, zMaxAt] = epoxyBands[idx];
    const g = buildBandGeometry({
      L: L - 0.0004,
      T: T - epsY * 2,
      shape,
      chamfer: Math.min(chamfer, 0.006),
      zMinAt: (x, v) => zMinAt(x, v) - (v > 0.05 && v < 0.95 ? wallLap : 0),
      zMaxAt: (x, v) => zMaxAt(x, v) + (v > 0.05 && v < 0.95 ? wallLap : 0),
    });
    if (g) epoxyVolumes.push(g);

    const su = buildSwirlRibbonGeometry({
      L: L - 0.004,
      shape,
      yBase: T * 0.62,
      yAmp: T * 0.14,
      phase: 0.4 + idx * 1.7,
      zMinAt,
      zMaxAt,
    });
    if (su) swirlUpper.push(su);

    const sl = buildSwirlRibbonGeometry({
      L: L - 0.004,
      shape,
      yBase: T * 0.34,
      yAmp: T * 0.13,
      phase: 2.8 + idx * 1.7,
      zMinAt,
      zMaxAt,
    });
    if (sl) swirlLower.push(sl);
  }

  return { woodSlabs, epoxyVolumes, swirlUpper, swirlLower };
}
