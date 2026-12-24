import {
  HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RedFormat, Scene, ShaderMaterial,
  WebGLRenderTarget,
} from '../vendor/three.js';
import { clock } from './toon.js';

// Noise is the expensive part of the portal and the sky, so it is computed small and off screen.
// The visible shaders only cut that soft map into flat colours, which keeps the edges sharp at any size.

export const NOISE = /* glsl */`
  // Integer hash: some drivers round the usual fract() hash differently per cell, which tears the shape.
  float hash(vec2 p) {
    uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
    return float((q.x ^ q.y) * 1597334673u) / 4294967295.0;
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float sum = 0.0, amp = 0.55;
    for (int i = 0; i < 3; i++) { sum += amp * noise(p); p = p * 2.03 + 17.7; amp *= 0.5; }
    return sum;
  }`;

export const createField = (width, height, body, uniforms = {}) => {
  const target = new WebGLRenderTarget(width, height, {
    type: HalfFloatType, format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false,
  });
  const material = new ShaderMaterial({
    uniforms: { uTime: clock, ...uniforms },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE} ${body}`,
  });
  const scene = new Scene();
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    texture: target.texture,
    draw: (renderer) => {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    },
  };
};
