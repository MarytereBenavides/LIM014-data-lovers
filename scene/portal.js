import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from '../vendor/three.js';
import { createField, NOISE } from './fields.js';
import { clock } from './toon.js';

const HALF = 1.15; // half the side of the plane, in portal radii

// Swirl: the closer to the centre, the more the paint has turned.
const SWIRL = /* glsl */`
  uniform float uChaos;
  void main() {
    vec2 p = (vUv * 2.0 - 1.0) * ${HALF};
    float turn = 2.4 * log(length(p) + 0.12) + uTime * 0.7;
    mat2 m = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
    vec2 q = m * p * (2.1 + 0.7 * uChaos);
    float warp = fbm(q * 1.4 - uTime * 0.22);
    gl_FragColor = vec4(fbm(q + warp * (1.5 + uChaos) + vec2(0.0, uTime * 0.12)), 0.0, 0.0, 1.0);
  }`;

const vertexShader = /* glsl */`
  varying vec2 vPos, vUv;
  uniform float uTime;
  void main() {
    vUv = uv;
    vPos = position.xy;
    vec3 p = position;
    p.z -= 0.75 * pow(1.0 - min(length(position.xy), 1.0), 2.0);   // a funnel, so it has real depth when it turns
    p.z += 0.04 * sin(position.x * 5.0 + uTime * 2.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const fragmentShader = /* glsl */`
  varying vec2 vPos, vUv;
  uniform float uTime;
  uniform sampler2D uField;
  uniform vec3 uDeep, uMid, uBright, uFoam, uInk;
  ${NOISE}
  void main() {
    float r = length(vPos), a = atan(vPos.y, vPos.x), t = uTime;
    vec2 dir = vPos / max(r, 0.001);

    // Lumpy rim that never repeats.
    float rim = 0.83 + 0.035 * sin(a * 3.0 + t * 1.1) + 0.02 * sin(a * 7.0 - t * 1.7)
      + 0.09 * (noise(dir * 1.7 + t * 0.35) - 0.5);
    rim += 0.11 * smoothstep(0.55, 1.0, noise(dir * 3.0 - t * 0.25));
    float d = r - rim;
    float px = fwidth(r) * 1.2;
    float alpha = 1.0 - smoothstep(0.045 - px, 0.045 + px, d);
    if (alpha < 0.01) discard;

    float n = texture2D(uField, vUv).r;
    n += 0.22 * smoothstep(0.35, 0.95, r / rim) - 0.42 * smoothstep(0.42, 0.0, r);

    // Flat tones, like cel paint.
    float w = clamp(fwidth(n), 0.004, 0.08);
    vec3 color = uDeep;
    color = mix(color, uMid, smoothstep(0.40 - w, 0.40 + w, n));
    color = mix(color, uBright, smoothstep(0.60 - w, 0.60 + w, n));
    color = mix(color, uFoam, smoothstep(0.80 - w, 0.80 + w, n));
    float core = 0.17 + 0.03 * sin(t * 2.2 + a * 3.0) + 0.05 * noise(dir * 2.0 + t);
    color = mix(uInk, color, smoothstep(core - px, core + px, r));
    color = mix(color, uFoam, smoothstep(-0.055 - px, -0.055 + px, d));
    color = mix(color, uInk, smoothstep(-px, px, d));
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }`;

export const createPortal = (detail) => {
  const chaos = { value: 0.35 };
  const field = createField(detail, detail, SWIRL, { uChaos: chaos });
  const uniforms = {
    uTime: clock,
    uField: { value: field.texture },
    uDeep: { value: new Color() },
    uMid: { value: new Color() },
    uBright: { value: new Color() },
    uFoam: { value: new Color() },
    uInk: { value: new Color('#0d0620') },
  };
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, side: DoubleSide,
  });
  const mesh = new Mesh(new PlaneGeometry(HALF * 2, HALF * 2, 40, 40), material);
  return { mesh, uniforms, chaos, field };
};
