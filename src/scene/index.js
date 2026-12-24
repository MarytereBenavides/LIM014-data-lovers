import {
  Color, DirectionalLight, Group, HemisphereLight, MathUtils, PerspectiveCamera, Raycaster, Scene,
  Vector2, WebGLRenderer,
} from '../vendor/three.js';
import { PALETTES } from './palettes.js';
import { clock } from './toon.js';
import { createPortal } from './portal.js';
import { createNebula, createStars } from './sky.js';
import {
  createChomper, createCubeWorld, createDonut, createJunk, createWatcher,
} from './creatures.js';

const { lerp, damp, clamp } = MathUtils;

// Where everything sits in each view. x and y are fractions of the visible half width and half height,
// so the same numbers hold on any screen; s is relative to the shorter side.
const LAYOUTS = {
  landscape: {
    home: {
      portal: [0.40, 0.02, 0, 0.78], watcher: [0.80, 0.62, 0.4, 0.22], donut: [-0.62, 0.70, -2, 0.24],
      chomper: [0.80, -0.60, 1, 0.22], cube: [-0.02, 0.72, -1.5, 0.15], junk: 1,
    },
    explore: {
      portal: [0.86, 0.70, -4, 0.62], watcher: [-0.95, 0.55, -5, 0.2], donut: [-1.05, -0.65, -5, 0.3],
      chomper: [1.02, -0.55, -4, 0.24], cube: [0.1, -1.05, -5, 0.2], junk: 0,
    },
    orbit: {
      portal: [0, 0.02, -6, 0.95], watcher: [-1.0, 0.75, -4, 0.2], donut: [1.05, 0.7, -5, 0.24],
      chomper: [1.05, -0.8, -4, 0.2], cube: [-1.05, -0.8, -5, 0.2], junk: 1,
    },
    lab: {
      portal: [-0.95, -0.75, -4, 0.6], watcher: [0.98, 0.72, -4, 0.22], donut: [1.05, -0.7, -5, 0.28],
      chomper: [-1.02, 0.55, -5, 0.24], cube: [0.3, -1.1, -5, 0.2], junk: 0,
    },
  },
  portrait: {
    home: {
      portal: [0.02, 0.36, 0, 0.92], watcher: [0.68, 0.80, 0.4, 0.27], donut: [-0.74, 0.78, -1, 0.25],
      chomper: [0.74, -0.06, 1, 0.24], cube: [-0.80, 0.00, 0.4, 0.17], junk: 1,
    },
    explore: {
      portal: [0.75, 0.88, -4, 0.8], watcher: [-1.0, 0.45, -5, 0.24], donut: [-1.1, -0.6, -5, 0.35],
      chomper: [1.1, -0.45, -4, 0.28], cube: [0.1, -1.05, -5, 0.24], junk: 0,
    },
    orbit: {
      portal: [0, -0.05, -6, 1.2], watcher: [-0.95, 0.8, -4, 0.22], donut: [1.0, 0.75, -5, 0.28],
      chomper: [1.0, -0.85, -4, 0.24], cube: [-1.0, -0.85, -5, 0.22], junk: 1,
    },
    lab: {
      portal: [-0.9, -0.9, -4, 0.8], watcher: [1.0, 0.8, -4, 0.26], donut: [1.1, -0.6, -5, 0.3],
      chomper: [-1.1, 0.4, -5, 0.26], cube: [0.3, -1.1, -5, 0.22], junk: 0,
    },
  },
};

// Resolution steps, tried in order when a device cannot keep up.
const QUALITY = [1.5, 1, 0.7];
const WARP_SECONDS = 1.15;

export const createScene = (canvas, {
  animated = true, chaos = 0.35, keepQuality = false, onPoke = () => {}, onTooSlow = () => {},
} = {}) => {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 80);
  camera.position.z = 10;

  scene.add(new HemisphereLight('#fff3ff', '#6a4bd0', 1.5));
  const sun = new DirectionalLight('#fff4d8', 2.4);
  sun.position.set(-4, 6, 8);
  scene.add(sun);

  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const nebula = createNebula();
  const stars = createStars(small ? 180 : 340);
  scene.add(nebula.mesh, stars.points, stars.trails);

  const portal = createPortal(small ? 320 : 512);
  const cast = {
    portal: { group: new Group(), update: () => {} },
    watcher: createWatcher(),
    donut: createDonut(),
    chomper: createChomper(),
    cube: createCubeWorld(),
  };
  const junk = createJunk(small ? 6 : 9);
  cast.portal.group.add(portal.mesh);
  const names = Object.keys(cast);
  names.forEach((name, i) => {
    const actor = cast[name];
    // The outer group is placed by the layout; the inner one floats and squashes on its own.
    actor.slot = new Group();
    actor.slot.add(actor.group);
    actor.poke = 0;
    actor.phase = i * 1.7;
    actor.slot.userData.name = name;
    scene.add(actor.slot);
  });
  scene.add(junk.group);

  const pointer = new Vector2();
  const eased = new Vector2();
  const raycaster = new Raycaster();
  let view = 'home';
  let paletteIndex = 0;
  let warp = null;
  let junkLevel = 1;
  let chaosLevel = chaos;
  let quality = 0;
  let isAnimated = animated;
  let frame = 0;
  let drawn = 0;
  let last = 0;
  let settled = false;

  const PORTAL_COLORS = { uDeep: 'deep', uMid: 'mid', uBright: 'bright', uFoam: 'foam' };
  const targetColors = [];
  Object.keys(PORTAL_COLORS).forEach((key) => {
    targetColors.push([portal.uniforms[key].value, new Color(), PORTAL_COLORS[key]]);
  });
  targetColors.push([nebula.uniforms.uSky.value, new Color(), 'sky'], [nebula.uniforms.uHaze.value, new Color(), 'haze']);

  const applyPalette = (instant) => {
    const palette = PALETTES[paletteIndex % PALETTES.length];
    targetColors.forEach(([current, target, key]) => {
      target.set(palette[key]);
      if (instant) current.copy(target);
    });
  };

  const place = (name, dt) => {
    const layouts = camera.aspect > 0.95 ? LAYOUTS.landscape : LAYOUTS.portrait;
    const [x, y, z, s] = layouts[view][name];
    const half = Math.tan(MathUtils.degToRad(camera.fov / 2)) * (10 - z);
    const { slot } = cast[name];
    const size = Math.min(half, half * camera.aspect) * s;
    const move = (value, target) => (dt === null ? target : damp(value, target, 3.2, dt));
    slot.position.set(
      move(slot.position.x, x * half * camera.aspect),
      move(slot.position.y, y * half),
      move(slot.position.z, z),
    );
    slot.scale.setScalar(move(slot.scale.x, size));
  };

  const render = (dt) => {
    const time = clock.value;
    eased.x = damp(eased.x, pointer.x, 4, dt || 1);
    eased.y = damp(eased.y, pointer.y, 4, dt || 1);

    let rush = 0;
    if (warp) {
      warp.t += (dt || 1) / WARP_SECONDS;
      const t = Math.min(warp.t, 1);
      rush = Math.sin(Math.PI * t) ** 1.5 * warp.strength;
      if (t >= 0.45 && !warp.done) { warp.done = true; paletteIndex = warp.palette; applyPalette(false); warp.arrive(); }
      if (t >= 1) warp = null;
    }
    targetColors.forEach(([current, target]) => current.lerp(target, 1 - Math.exp(-6 * (dt || 1))));

    names.forEach((name) => {
      place(name, isAnimated ? dt : null);
      const actor = cast[name];
      const wild = 0.5 + chaosLevel;
      actor.group.position.y = Math.sin(time * 0.9 * wild + actor.phase) * 0.12 * wild;
      actor.poke = damp(actor.poke, 0, 2.2, dt);
      const squash = Math.sin(time * 22) * actor.poke * 0.35;
      actor.group.scale.set(1 + squash, 1 - squash, 1 + squash);
      if (name !== 'donut' && name !== 'portal') {
        actor.group.rotation.y = Math.sin(time * 0.5 + actor.phase) * 0.35 * wild + eased.x * 0.25;
        actor.group.rotation.z = Math.sin(time * 0.7 + actor.phase) * 0.14 * wild;
      }
      actor.update(time, eased);
    });
    cast.donut.group.rotation.x = -0.65 + Math.sin(time * 0.4) * 0.2 * (1 + chaosLevel);

    portal.chaos.value = chaosLevel + rush * 0.8;
    portal.mesh.rotation.set(-eased.y * 0.35, eased.x * 0.5 - 0.12, 0);
    portal.mesh.scale.setScalar(1 + rush * 3.6);
    cast.portal.group.position.z = rush * 1.6;

    junkLevel = damp(junkLevel, LAYOUTS.landscape[view].junk, 3, dt || 1);
    junk.group.visible = junkLevel > 0.02;
    junk.group.position.copy(cast.portal.slot.position);
    junk.group.scale.setScalar(cast.portal.slot.scale.x * 0.42 * junkLevel);
    junk.update(time, 0.7 + chaosLevel * 1.6);

    stars.update(dt, 0.5 + chaosLevel * 2.2, rush);
    camera.position.x = eased.x * 0.5;
    camera.position.y = eased.y * 0.3;
    camera.position.z = lerp(10, 7.2, clamp(rush, 0, 1));
    camera.lookAt(0, 0, -2);
    camera.rotation.z = rush * 0.25;

    if (drawn % 6 === 0 || !dt) nebula.field.draw(renderer);
    portal.field.draw(renderer);
    drawn += 1;
    renderer.render(scene, camera);
  };

  // Rolling average of the frame time; two bad windows in a row lower the resolution.
  let windowStart = 0;
  let frames = 0;
  let strikes = 0;
  const watchSpeed = (now) => {
    if (keepQuality) return;
    frames += 1;
    if (!windowStart) { windowStart = now; frames = 0; return; }
    if (now - windowStart < 1200) return;
    const average = (now - windowStart) / Math.max(frames, 1);
    windowStart = now;
    frames = 0;
    strikes = average > (view === 'home' ? 27 : 45) ? strikes + 1 : 0;
    if (strikes < 2) return;
    strikes = 0;
    quality += 1;
    if (quality < QUALITY.length) resize();
    else if (average > 60) onTooSlow();
  };

  const loop = (now) => {
    frame = requestAnimationFrame(loop);
    // Behind the cards nobody needs 60 frames per second: save the battery.
    if (view !== 'home' && !warp && now - last < 30) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    clock.value += dt * (0.7 + chaosLevel * 0.9);
    render(dt);
    if (!settled) { settled = true; canvas.dataset.ready = 'true'; }
    watchSpeed(now);
  };

  const still = () => {
    applyPalette(true);
    render(0);
    canvas.dataset.ready = 'true';
  };

  const start = () => {
    cancelAnimationFrame(frame);
    if (!isAnimated) { still(); return; }
    last = performance.now();
    windowStart = 0;
    frame = requestAnimationFrame(loop);
  };

  function resize() {
    const { innerWidth: width, innerHeight: height } = window;
    const ratio = Math.min(window.devicePixelRatio || 1, QUALITY[Math.min(quality, QUALITY.length - 1)]);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    nebula.uniforms.uAspect.value = camera.aspect;
    stars.uniforms.uScale.value = ratio * (height / 800);
    if (!isAnimated) still();
  }

  const pick = (x, y) => {
    raycaster.setFromCamera(new Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2), camera);
    const [hit] = raycaster.intersectObjects(names.map((name) => cast[name].slot), true);
    let node = hit && hit.object;
    while (node && !node.userData.name) node = node.parent;
    return node ? node.userData.name : null;
  };

  const onVisibility = () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) start();
  };
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pointermove', (event) => {
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2);
  }, { passive: true });
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(frame); onTooSlow(); });

  applyPalette(true);
  names.forEach((name) => place(name, null));
  resize();
  start();

  return {
    pick,
    poke: (name) => { cast[name].poke = 1; onPoke(name); },
    setView: (next) => { view = next; if (!isAnimated) still(); },
    setChaos: (value) => { chaosLevel = value; },
    setAnimated: (value) => { isAnimated = value; start(); },
    setPalette: (index) => { paletteIndex = index; applyPalette(!isAnimated); if (!isAnimated) still(); },
    // Resolves halfway, when the portal covers the screen: that is the moment to swap the page.
    warp: (palette, strength = 1) => new Promise((arrive) => {
      if (!isAnimated) { paletteIndex = palette; still(); arrive(); return; }
      if (warp && !warp.done) warp.arrive();
      warp = { t: 0, strength, palette, arrive, done: false };
    }),
    stop: () => { cancelAnimationFrame(frame); },
  };
};
