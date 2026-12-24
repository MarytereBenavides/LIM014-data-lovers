import {
  BufferAttribute, BufferGeometry, Color, LineBasicMaterial, LineSegments, Mesh, PlaneGeometry,
  Points, ShaderMaterial,
} from '../vendor/three.js';
import { createField } from './fields.js';
import { clock } from './toon.js';

// Paper-cut nebula: two flat colours cut out of one soft noise map, drawn behind everything.
export const createNebula = () => {
  const aspect = { value: 1 };
  const field = createField(320, 200, /* glsl */`
    uniform float uAspect;
    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      gl_FragColor = vec4(fbm(p * 2.2 + vec2(uTime * 0.02, 0.0) + fbm(p * 3.0 - uTime * 0.03)), 0.0, 0.0, 1.0);
    }`, { uAspect: aspect });
  const uniforms = {
    uField: { value: field.texture }, uSky: { value: new Color() }, uHaze: { value: new Color() }, uAspect: aspect,
  };
  const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uAspect;
      uniform sampler2D uField;
      uniform vec3 uSky, uHaze;
      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        float n = texture2D(uField, vUv).r;
        vec3 color = uSky * 0.55;
        color = mix(color, uSky, smoothstep(0.50, 0.508, n));
        color = mix(color, mix(uSky, uHaze, 0.55), smoothstep(0.62, 0.628, n));
        color = mix(color, uHaze, smoothstep(0.74, 0.748, n));
        gl_FragColor = vec4(color * (1.0 - 0.45 * dot(p, p)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms, field };
};

const DEPTH = 60;

export const createStars = (count) => {
  const position = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const streaks = new Float32Array(count * 6);
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.5 + Math.random() * 22;
    const point = [Math.cos(angle) * radius, Math.sin(angle) * radius, 6 - Math.random() * DEPTH];
    position.set(point, i * 3);
    streaks.set([...point, ...point], i * 6);
    seed[i] = Math.random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('seed', new BufferAttribute(seed, 1));
  const uniforms = { uTime: clock, uScale: { value: 1 } };
  const points = new Points(geometry, new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */`
      attribute float seed; varying float vSeed; uniform float uTime, uScale;
      void main() {
        vSeed = seed;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + seed * 3.0) + seed * 40.0);
        gl_PointSize = uScale * (60.0 + 240.0 * pow(seed, 6.0)) * twinkle / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vSeed;
      void main() {
        vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
        float star = pow(p.x, 0.55) + pow(p.y, 0.55);         // four-point cartoon sparkle
        if (star > 1.0) discard;
        gl_FragColor = vec4(mix(vec3(1.0, 0.95, 0.8), vec3(1.0, 0.75, 0.95), step(0.6, vSeed)), 1.0);
      }`,
  }));

  const lines = new BufferGeometry();
  lines.setAttribute('position', new BufferAttribute(streaks, 3));
  const material = new LineBasicMaterial({ color: '#fff6df', transparent: true, opacity: 0, depthWrite: false });
  const trails = new LineSegments(lines, material);
  trails.frustumCulled = false;
  points.frustumCulled = false;

  const update = (dt, speed, warp) => {
    for (let i = 0; i < count; i += 1) {
      const z = i * 3 + 2;
      position[z] += dt * (speed + warp * 70);
      if (position[z] > 6) position[z] -= DEPTH;
      if (warp > 0.01) {
        streaks[i * 6 + 2] = position[z];
        streaks[i * 6 + 5] = position[z] - warp * 7;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    if (warp > 0.01) lines.attributes.position.needsUpdate = true;
    material.opacity = Math.min(1, warp * 1.4);
    trails.visible = warp > 0.01;
  };
  return { points, trails, uniforms, update };
};
