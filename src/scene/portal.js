import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from '../vendor/three.js';
import { clock } from './toon.js';

export const NOISE = /* glsl */`
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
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

const vertexShader = /* glsl */`
  varying vec2 vPos;
  uniform float uTime;
  void main() {
    vPos = position.xy;
    float r = min(length(position.xy), 1.0);
    vec3 p = position;
    p.z -= 0.75 * pow(1.0 - r, 2.0);               // a funnel, so it has real depth when it turns
    p.z += 0.04 * sin(position.x * 5.0 + uTime * 2.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const fragmentShader = /* glsl */`
  varying vec2 vPos;
  uniform float uTime, uChaos;
  uniform vec3 uDeep, uMid, uBright, uFoam, uInk;
  ${NOISE}
  void main() {
    float r = length(vPos), a = atan(vPos.y, vPos.x), t = uTime;
    vec2 dir = vPos / max(r, 0.001);

    // Lumpy rim that never repeats, with a few drips flung outwards.
    float rim = 0.83 + 0.035 * sin(a * 3.0 + t * 1.1) + 0.02 * sin(a * 7.0 - t * 1.7)
      + 0.09 * (noise(dir * 1.7 + t * 0.35) - 0.5);
    rim += 0.13 * smoothstep(0.72, 0.95, noise(dir * 5.0 - t * 0.25)) * (0.6 + 0.4 * sin(t * 2.0 + a * 4.0));
    float d = r - rim;
    float px = fwidth(d) * 1.2;
    float alpha = 1.0 - smoothstep(0.045 - px, 0.045 + px, d);
    if (alpha < 0.01) discard;

    // Swirl: the closer to the centre, the more it has turned.
    float turn = 2.4 * log(r + 0.12) + t * (0.55 + 0.5 * uChaos);
    mat2 m = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
    vec2 q = m * vPos * (2.1 + 0.7 * uChaos);
    float warp = fbm(q * 1.4 - t * 0.22);
    float n = fbm(q + warp * (1.5 + uChaos) + vec2(0.0, t * 0.12));
    n += 0.34 * smoothstep(0.35, 0.9, r / rim) - 0.42 * smoothstep(0.42, 0.0, r);

    // Flat tones, like cel paint.
    float w = fwidth(n) * 1.1;
    vec3 color = uDeep;
    color = mix(color, uMid, smoothstep(0.40 - w, 0.40 + w, n));
    color = mix(color, uBright, smoothstep(0.60 - w, 0.60 + w, n));
    color = mix(color, uFoam, smoothstep(0.80 - w, 0.80 + w, n));
    float core = 0.17 + 0.03 * sin(t * 2.2 + a * 3.0) + 0.05 * noise(dir * 2.0 + t);
    color = mix(uInk, color, smoothstep(core - px, core + px * 2.0, r));
    color = mix(color, uFoam, smoothstep(-0.055 - px, -0.055 + px, d));
    color = mix(color, uInk, smoothstep(-px, px, d));
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }`;

export const createPortal = () => {
  const uniforms = {
    uTime: clock,
    uChaos: { value: 0.35 },
    uDeep: { value: new Color() },
    uMid: { value: new Color() },
    uBright: { value: new Color() },
    uFoam: { value: new Color() },
    uInk: { value: new Color('#0d0620') },
  };
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, side: DoubleSide,
  });
  const mesh = new Mesh(new PlaneGeometry(2.3, 2.3, 40, 40), material);
  return { mesh, uniforms };
};
