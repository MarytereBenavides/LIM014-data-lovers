import { $ } from './dom.js';

// Two ways to misuse the gallery: switch gravity off, or put the cards in orbit.

export const createToys = ({ onLayout }) => {
  const stage = $('#stage');
  const list = $('#cards');
  const gravityButton = $('#gravity');
  const orbitButton = $('#orbit');
  let floating = null;
  let animated = true;

  const fall = () => {
    if (floating) cancelAnimationFrame(floating.frame);
    floating = null;
    gravityButton.setAttribute('aria-pressed', 'true');
    stage.classList.remove('weightless');
    [...list.children].forEach((item) => { item.style.translate = ''; item.style.rotate = ''; });
  };

  const float = () => {
    const pointer = { x: -999, y: -999 };
    const bodies = [...list.children].map((item) => ({
      item, x: 0, y: 0, a: 0, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.7) * 60, va: (Math.random() - 0.5) * 26, box: item.getBoundingClientRect(),
    }));
    const top = window.scrollY;
    const move = (event) => { pointer.x = event.clientX; pointer.y = event.clientY + window.scrollY - top; };
    stage.addEventListener('pointermove', move);
    stage.classList.add('weightless');
    gravityButton.setAttribute('aria-pressed', 'false');
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      bodies.forEach((body) => {
        const cx = body.box.left + body.box.width / 2 + body.x;
        const cy = body.box.top + body.box.height / 2 + body.y;
        const dx = cx - pointer.x;
        const dy = cy - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        // The pointer pushes cards away, but slowly enough to still catch one.
        if (distance < 190 && distance > 70) {
          body.vx += (dx / distance) * 130 * dt;
          body.vy += (dy / distance) * 130 * dt;
        }
        body.vx = Math.max(-90, Math.min(90, body.vx - body.x * 0.25 * dt));
        body.vy = Math.max(-90, Math.min(90, body.vy - body.y * 0.25 * dt));
        body.x += body.vx * dt;
        body.y += body.vy * dt;
        body.a += body.va * dt;
        if (Math.abs(body.a) > 28) body.va = -Math.sign(body.a) * Math.abs(body.va);
        const left = body.box.left + body.x;
        if (left < 4 || left + body.box.width > window.innerWidth - 4) {
          body.vx = Math.abs(body.vx) * (left < 4 ? 1 : -1);
        }
        body.item.style.translate = `${body.x.toFixed(1)}px ${body.y.toFixed(1)}px`;
        body.item.style.rotate = `${body.a.toFixed(1)}deg`;
      });
      floating.frame = requestAnimationFrame(step);
    };
    floating = { frame: requestAnimationFrame(step) };
  };

  gravityButton.addEventListener('click', () => (floating ? fall() : float()));

  // Orbit: a ring of cards made with CSS 3D, turned by dragging, by the arrow keys or by focus.
  let angle = 0;
  let speed = 0;
  let drag = null;
  let orbitFrame = 0;
  const turn = (value) => { angle = value; list.style.setProperty('--angle', `${angle.toFixed(2)}deg`); };
  const stepAngle = () => 360 / Math.max(list.children.length, 1);
  const spin = () => {
    orbitFrame = requestAnimationFrame(spin);
    if (drag || document.hidden) return;
    const resting = list.contains(document.activeElement) || !animated ? 0 : -0.07;
    speed += (resting - speed) * 0.04;
    if (Math.abs(speed) > 0.002) turn(angle + speed);
  };
  const isOrbit = () => stage.dataset.layout === 'orbit';

  stage.addEventListener('pointerdown', (event) => {
    if (isOrbit()) drag = { x: event.clientX, start: angle, moved: false };
  });
  window.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    const next = drag.start + dx * 0.22;
    speed = next - angle;
    turn(next);
  });
  window.addEventListener('pointerup', () => { if (drag) { stage.dataset.dragged = drag.moved; drag = null; } });
  window.addEventListener('pointercancel', () => { drag = null; });
  stage.addEventListener('click', (event) => {
    if (stage.dataset.dragged === 'true') { event.stopPropagation(); event.preventDefault(); }
    stage.dataset.dragged = 'false';
  }, true);
  const faceItem = (item) => {
    const target = -[...list.children].indexOf(item) * stepAngle();
    turn(target + Math.round((angle - target) / 360) * 360);
  };
  list.addEventListener('focusin', (event) => {
    if (isOrbit() && !drag) faceItem(event.target.closest('li'));
  });
  stage.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!isOrbit() || !step) return;
    const items = [...list.children];
    const index = items.indexOf(document.activeElement.closest('li'));
    event.preventDefault();
    items[(index + step + items.length) % items.length].firstElementChild.focus({ preventScroll: true });
  });

  orbitButton.addEventListener('click', () => onLayout(isOrbit() ? 'grid' : 'orbit'));

  return {
    settle: fall,
    setAnimated: (value) => {
      animated = value;
      gravityButton.hidden = !value;
      if (!value) fall();
    },
    setLayout: (layout) => {
      cancelAnimationFrame(orbitFrame);
      stage.dataset.layout = layout;
      orbitButton.setAttribute('aria-pressed', String(layout === 'orbit'));
      gravityButton.disabled = layout === 'orbit';
      if (layout === 'orbit') { fall(); turn(0); spin(); }
    },
  };
};
