import {
  BackSide, DataTexture, Mesh, MeshBasicMaterial, MeshToonMaterial, NearestFilter, RedFormat,
} from '../vendor/three.js';

// The cartoon look: three flat light steps plus an ink outline.
// The outline is the same mesh drawn inside out and pushed along its normals.

const INK = '#0d0620';

const ramp = new DataTexture(new Uint8Array([105, 185, 255]), 3, 1, RedFormat);
ramp.minFilter = NearestFilter;
ramp.magFilter = NearestFilter;
ramp.needsUpdate = true;

export const clock = { value: 0 };

const WOBBLE = `
  transformed += normal * uWobble * (
    sin(position.y * 3.1 + uTime * 2.3 + uSeed) + sin(position.x * 4.3 - uTime * 1.7 + uSeed * 2.0)
  );`;

const addVertexMotion = (material, { wobble, seed, outline }) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTime: clock, uWobble: { value: wobble }, uSeed: { value: seed }, uOutline: { value: outline },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uWobble; uniform float uSeed; uniform float uOutline;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${WOBBLE}
        transformed += normalize(normal) * uOutline;`);
  };
  material.customProgramCacheKey = () => 'jelly';
  return material;
};

export const toon = (geometry, color, {
  wobble = 0, seed = 0, outline = 0.05, side,
} = {}) => {
  const material = new MeshToonMaterial({ color, gradientMap: ramp });
  if (side !== undefined) material.side = side;
  const mesh = new Mesh(geometry, addVertexMotion(material, { wobble, seed, outline: 0 }));
  if (outline) {
    const ink = new MeshBasicMaterial({ color: INK, side: BackSide });
    const shell = new Mesh(geometry, addVertexMotion(ink, { wobble, seed, outline }));
    shell.raycast = () => {};
    mesh.add(shell);
  }
  return mesh;
};
