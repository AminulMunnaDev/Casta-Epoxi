import * as THREE from 'three';

export interface WoodRevealUniforms {
  uRevealRadius: { value: number };
  uRevealSoftness: { value: number };
  uRevealActive: { value: number };
  uPrevMap: { value: THREE.Texture | null };
  uPrevTint: { value: THREE.Color };
}

export interface ColorRevealUniforms {
  uRevealRadius: { value: number };
  uRevealSoftness: { value: number };
  uRevealActive: { value: number };
  uPrevColor: { value: THREE.Color };
}

/**
 * Patches a MeshPhysicalMaterial with a world-space XZ expanding-circle GPU reveal
 * that blends from the previous wood texture + tint to the current one with zero geometry rebuilds.
 */
export function attachWoodRevealShader(
  material: THREE.MeshPhysicalMaterial,
  uniforms: WoodRevealUniforms,
  cacheKey: string
) {
  material.customProgramCacheKey = () => cacheKey;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRevealRadius = uniforms.uRevealRadius;
    shader.uniforms.uRevealSoftness = uniforms.uRevealSoftness;
    shader.uniforms.uRevealActive = uniforms.uRevealActive;
    shader.uniforms.uPrevMap = uniforms.uPrevMap;
    shader.uniforms.uPrevTint = uniforms.uPrevTint;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vRevealXZ;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 revealWp = modelMatrix * vec4(transformed, 1.0);
        vRevealXZ = revealWp.xz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uRevealRadius;
        uniform float uRevealSoftness;
        uniform float uRevealActive;
        uniform sampler2D uPrevMap;
        uniform vec3 uPrevTint;
        varying vec2 vRevealXZ;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        #ifdef USE_MAP
        if (uRevealActive > 0.5) {
          float rDist = length(vRevealXZ);
          float rMask = 1.0 - smoothstep(uRevealRadius - uRevealSoftness, uRevealRadius + uRevealSoftness, rDist);
          vec4 prevSample = texture2D(uPrevMap, vMapUv);
          vec3 prevCol = prevSample.rgb * uPrevTint;
          diffuseColor.rgb = mix(prevCol, diffuseColor.rgb, rMask);
        }
        #endif`
      );
  };
  material.needsUpdate = true;
}

/**
 * Patches a MeshPhysicalMaterial (epoxy resin or pearl swirl) with an expanding-circle
 * GPU color transition uniform.
 */
export function attachColorRevealShader(
  material: THREE.MeshPhysicalMaterial,
  uniforms: ColorRevealUniforms,
  cacheKey: string
) {
  material.customProgramCacheKey = () => cacheKey;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRevealRadius = uniforms.uRevealRadius;
    shader.uniforms.uRevealSoftness = uniforms.uRevealSoftness;
    shader.uniforms.uRevealActive = uniforms.uRevealActive;
    shader.uniforms.uPrevColor = uniforms.uPrevColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vRevealXZ;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 revealWp = modelMatrix * vec4(transformed, 1.0);
        vRevealXZ = revealWp.xz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uRevealRadius;
        uniform float uRevealSoftness;
        uniform float uRevealActive;
        uniform vec3 uPrevColor;
        varying vec2 vRevealXZ;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uRevealActive > 0.5) {
          float rDist = length(vRevealXZ);
          float rMask = 1.0 - smoothstep(uRevealRadius - uRevealSoftness, uRevealRadius + uRevealSoftness, rDist);
          diffuseColor.rgb = mix(uPrevColor, diffuseColor.rgb, rMask);
        }`
      );
  };
  material.needsUpdate = true;
}
