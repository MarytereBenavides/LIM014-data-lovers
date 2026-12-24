import {
  CapsuleGeometry, CatmullRomCurve3, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group,
  InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshToonMaterial, Object3D, SphereGeometry,
  TorusGeometry, TubeGeometry, Vector3,
} from '../vendor/three.js';
import { toon } from './toon.js';

// The locals. All of them are original: no character, vehicle or logo from the show is modelled here.

const { sin, cos, PI } = Math;

// A planet that is mostly one eye. It watches the pointer and blinks.
export const createWatcher = () => {
  const group = new Group();
  const ball = toon(new SphereGeometry(1, 40, 28), '#fff6df', { outline: 0.06 });
  const gaze = new Group();
  const disc = (radius, color, z) => {
    const mesh = new Mesh(new SphereGeometry(1.004 + z, 32, 16, 0, PI * 2, 0, radius), new MeshBasicMaterial({ color }));
    mesh.rotation.x = PI / 2;
    return mesh;
  };
  gaze.add(disc(0.62, '#0d0620', 0), disc(0.55, '#ff6a1f', 0.006), disc(0.42, '#ffc93b', 0.01), disc(0.27, '#0d0620', 0.014));
  const glint = new Mesh(new SphereGeometry(0.09, 12, 8), new MeshBasicMaterial({ color: '#ffffff' }));
  glint.position.set(-0.2, 0.26, 0.97);
  gaze.add(glint);

  const skin = '#ff4fa3';
  const lidGeometry = new SphereGeometry(1.09, 40, 16, 0, PI * 2, 0, PI / 2);
  const upper = toon(lidGeometry, skin, { outline: 0.05, side: DoubleSide });
  const lower = toon(lidGeometry, skin, { outline: 0.05, side: DoubleSide });
  const horns = [-0.5, 0, 0.5].map((x, i) => {
    const horn = toon(new ConeGeometry(0.17, 0.6 + (i === 1 ? 0.25 : 0), 12), '#ffc93b', { outline: 0.045 });
    horn.position.set(x, 1.22 - Math.abs(x) * 0.35, 0);
    horn.rotation.z = -x * 0.8;
    return horn;
  });
  upper.add(...horns);
  group.add(ball, gaze, upper, lower);

  let nextBlink = 2;
  let blink = 0;
  const target = new Vector3();
  const update = (time, pointer) => {
    if (time > nextBlink) { blink = time; nextBlink = time + 1.6 + Math.random() * 3.5; }
    const closing = MathUtils.clamp(1 - Math.abs((time - blink) / 0.13 - 1), 0, 1);
    const open = (1 - closing) * (0.62 + 0.06 * sin(time * 1.3));
    upper.rotation.x = -open;
    lower.rotation.x = PI + open * 0.7;
    target.set(pointer.x * 0.55, -pointer.y * 0.45, 0);
    gaze.rotation.y += (target.x - gaze.rotation.y) * 0.12;
    gaze.rotation.x += (target.y - gaze.rotation.x) * 0.12;
  };
  return { group, update };
};

// A planet with an opinion about snacks: two hinged halves, teeth and a tongue.
export const createChomper = () => {
  const group = new Group();
  const half = new SphereGeometry(1, 36, 18, 0, PI * 2, 0, PI / 2);
  const jaw = (color, teeth) => {
    const hinge = new Group();
    hinge.position.z = -0.8;
    const shell = toon(half, color, { outline: 0.055 });
    shell.position.z = 0.8;
    const roof = new Mesh(new CircleGeometry(1, 36), new MeshBasicMaterial({ color: '#7a1238', side: DoubleSide }));
    roof.rotation.x = PI / 2;
    roof.position.y = 0.004;
    shell.add(roof);
    for (let i = 0; i < teeth; i += 1) {
      const angle = MathUtils.lerp(-1.25, 1.25, i / (teeth - 1));
      const tooth = toon(new CapsuleGeometry(0.1, 0.1 + (i % 2) * 0.08, 4, 10), '#fffbe8', { outline: 0.03 });
      tooth.position.set(sin(angle) * 0.86, -0.07, cos(angle) * 0.86);
      shell.add(tooth);
    }
    [[0.45, 0.72, 0.36, 0.2], [-0.5, 0.6, -0.45, 0.26], [-0.15, 0.93, 0.05, 0.13]].forEach(([x, y, z, s]) => {
      const crater = toon(new TorusGeometry(s, 0.05, 8, 20), color, { outline: 0.02 });
      crater.position.set(x, y, z);
      crater.lookAt(x * 3, y * 3, z * 3);
      shell.add(crater);
    });
    hinge.add(shell);
    return hinge;
  };
  const top = jaw('#19c2b2', 7);
  const bottom = jaw('#0fa396', 6);
  bottom.scale.y = -1;
  const tongue = toon(new SphereGeometry(0.5, 20, 14), '#ff5c8a', { outline: 0.035, wobble: 0.02 });
  tongue.scale.set(0.85, 0.24, 1.25);
  tongue.position.set(0, -0.16, 0.35);
  group.add(top, bottom, tongue);
  const update = (time) => {
    const bite = Math.max(0, sin(time * 2.1)) ** 0.6 * 0.42 + 0.06;
    top.rotation.x = -bite;
    bottom.rotation.x = bite * 0.7;
    tongue.rotation.x = 0.12 + bite * 0.35;
    tongue.position.y = -0.1 - bite * 0.25;
  };
  return { group, update };
};

// Breakfast, but with its own gravity.
export const createDonut = () => {
  const group = new Group();
  const dough = toon(new TorusGeometry(0.78, 0.4, 20, 44), '#e8a85a', { outline: 0.055, wobble: 0.008 });
  const icingGeometry = new TorusGeometry(0.78, 0.425, 20, 60);
  const p = icingGeometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const angle = Math.atan2(p.getY(i), p.getX(i));
    const cut = 0.02 + 0.09 * sin(angle * 5) + 0.05 * sin(angle * 11 + 1);
    if (p.getZ(i) < cut) p.setZ(i, cut);
  }
  icingGeometry.computeVertexNormals();
  const icing = toon(icingGeometry, '#9a4dff', { outline: 0 });
  const sprinkles = new InstancedMesh(new CapsuleGeometry(0.03, 0.11, 3, 6), new MeshToonMaterial({ color: '#ffffff' }), 46);
  const dummy = new Object3D();
  const colors = ['#ffc93b', '#ff4fa3', '#6ff2e6', '#c6ff3d', '#fffbe8'].map((hex) => new MeshBasicMaterial({ color: hex }).color);
  for (let i = 0; i < 46; i += 1) {
    const a = i * 2.399;
    const b = 0.45 + ((i * 7) % 11) / 11 * 2.2;
    const r = 0.78 + cos(b) * 0.44;
    dummy.position.set(cos(a) * r, sin(a) * r, sin(b) * 0.44);
    dummy.rotation.set(i, i * 2.1, i * 1.3);
    dummy.updateMatrix();
    sprinkles.setMatrixAt(i, dummy.matrix);
    sprinkles.setColorAt(i, colors[i % colors.length]);
  }
  group.add(dough, icing, sprinkles);
  const update = (time) => { group.rotation.z = time * 0.35; };
  return { group, update };
};

// A box with round corners: a sphere pushed outwards, so the outline has no gaps.
const softBox = (width, height, depth, detail) => {
  const geometry = new SphereGeometry(1, detail, Math.round(detail * 0.75));
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const norm = (Math.abs(x) ** 7 + Math.abs(y) ** 7 + Math.abs(z) ** 7) ** (1 / 7);
    p.setXYZ(i, (x / norm) * width, (y / norm) * height, (z / norm) * depth);
  }
  geometry.computeVertexNormals();
  return geometry;
};

// A cube that lost an argument with gravity, wearing a ring.
export const createCubeWorld = () => {
  const group = new Group();
  const cube = toon(softBox(0.8, 0.8, 0.8, 48), '#ffb21f', { outline: 0.055, wobble: 0.022, seed: 3 });
  const patch = (x, y, z, sx, sy, sz) => {
    const mesh = toon(new SphereGeometry(1, 18, 12), '#ff6a1f', { outline: 0 });
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };
  const cactus = new Group();
  const stem = toon(new CapsuleGeometry(0.13, 0.42, 6, 14), '#3fae49', { outline: 0.035 });
  const arm = toon(new CapsuleGeometry(0.08, 0.18, 6, 12), '#3fae49', { outline: 0.035 });
  arm.position.set(0.22, 0.06, 0);
  cactus.add(stem, arm);
  cactus.position.set(-0.25, 1.12, 0.1);
  cube.add(patch(0.2, 0.25, 0.8, 0.3, 0.22, 0.05), patch(-0.38, -0.3, 0.8, 0.2, 0.26, 0.05), patch(0.8, -0.1, 0.1, 0.05, 0.3, 0.26), cactus);
  const ring = toon(new TorusGeometry(1.55, 0.13, 10, 64), '#6ff2e6', { outline: 0.045, wobble: 0.03, seed: 9 });
  ring.scale.z = 0.35;
  ring.rotation.set(1.25, 0.25, 0);
  group.add(cube, ring);
  const update = (time) => {
    cube.rotation.set(sin(time * 0.4) * 0.3, time * 0.5, sin(time * 0.6) * 0.15);
    ring.rotation.z = -time * 0.6;
  };
  return { group, update };
};

const banana = () => {
  const curve = new CatmullRomCurve3([[-0.5, 0.28], [-0.28, -0.05], [0.08, -0.16], [0.42, 0], [0.58, 0.26]].map(([x, y]) => new Vector3(x, y, 0)));
  const geometry = new TubeGeometry(curve, 24, 0.16, 10);
  const p = geometry.attributes.position;
  const centre = new Vector3();
  for (let i = 0; i < p.count; i += 1) {
    const u = Math.floor(i / 11) / 24;
    curve.getPointAt(u, centre);
    const taper = 0.25 + 0.75 * sin(PI * MathUtils.clamp(u, 0.02, 0.98)) ** 0.6;
    p.setXYZ(i, MathUtils.lerp(centre.x, p.getX(i), taper), MathUtils.lerp(centre.y, p.getY(i), taper), p.getZ(i) * taper);
  }
  geometry.computeVertexNormals();
  return toon(geometry, '#ffe135', { outline: 0.035 });
};

const duck = () => {
  const group = new Group();
  const body = toon(new SphereGeometry(0.34, 20, 14), '#ffe135', { outline: 0.035 });
  body.scale.set(1.2, 0.85, 0.95);
  const head = toon(new SphereGeometry(0.23, 18, 12), '#ffe135', { outline: 0.035 });
  head.position.set(0.26, 0.36, 0);
  const beak = toon(new ConeGeometry(0.1, 0.22, 10), '#ff6a1f', { outline: 0.03 });
  beak.position.set(0.52, 0.34, 0);
  beak.rotation.z = -PI / 2;
  const tail = toon(new ConeGeometry(0.13, 0.26, 10), '#ffe135', { outline: 0.03 });
  tail.position.set(-0.4, 0.16, 0);
  tail.rotation.z = 0.8;
  const eye = new Mesh(new SphereGeometry(0.045, 8, 6), new MeshBasicMaterial({ color: '#0d0620' }));
  eye.position.set(0.37, 0.43, 0.17);
  const other = eye.clone();
  other.position.z = -0.17;
  group.add(body, head, beak, tail, eye, other);
  return group;
};

const trafficCone = () => {
  const group = new Group();
  const cone = toon(new ConeGeometry(0.26, 0.72, 18), '#ff6a1f', { outline: 0.035 });
  const band = toon(new CylinderGeometry(0.135, 0.2, 0.17, 18), '#fffbe8', { outline: 0 });
  band.position.y = 0;
  band.scale.set(1.03, 1, 1.03);
  const base = toon(softBox(0.38, 0.06, 0.38, 24), '#ff6a1f', { outline: 0.03 });
  base.position.y = -0.38;
  group.add(cone, band, base);
  return group;
};

const mug = () => {
  const group = new Group();
  const cup = toon(new CylinderGeometry(0.28, 0.25, 0.52, 20), '#fff6df', { outline: 0.035 });
  const coffee = new Mesh(new CircleGeometry(0.23, 20), new MeshBasicMaterial({ color: '#c6ff3d' }));
  coffee.rotation.x = -PI / 2;
  coffee.position.y = 0.264;
  const handle = toon(new TorusGeometry(0.15, 0.05, 8, 18), '#fff6df', { outline: 0.03 });
  handle.position.x = 0.32;
  group.add(cup, coffee, handle);
  return group;
};

// Things the portal spits out. They fly towards the viewer, then start over.
export const createJunk = (count) => {
  const makers = [banana, duck, trafficCone, mug];
  const group = new Group();
  const items = Array.from({ length: count }, (_, i) => {
    const mesh = makers[i % makers.length]();
    group.add(mesh);
    return {
      mesh, offset: i / count, angle: i * 2.399, spin: new Vector3(1 + (i % 3), 0.6 + (i % 2), 0.4), reach: 2.6 + (i % 4) * 0.7,
    };
  });
  const update = (time, speed) => {
    items.forEach((item) => {
      const life = (time * 0.055 * speed + item.offset) % 1;
      const out = life ** 0.7 * item.reach;
      item.mesh.position.set(cos(item.angle + life * 1.4) * out, sin(item.angle + life * 1.4) * out * 0.85, life * 3.4 - 0.6);
      item.mesh.rotation.set(time * 0.4 * item.spin.x, time * 0.5 * item.spin.y, time * 0.3 * item.spin.z);
      item.mesh.scale.setScalar(Math.min(1, life * 6) * Math.min(1, (1 - life) * 6) * 0.62);
    });
  };
  return { group, update };
};
