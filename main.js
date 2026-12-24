import data from './data/rickandmorty/rickandmorty.js';
import {
  dataSort, EMPTY_FILTERS, filterData, PAGE_SIZE, paginate,
} from './data.js';
import { parseState, serializeState } from './state.js';
import { $, plural } from './ui/dom.js';
import { createFilters } from './ui/filters.js';
import { createGallery } from './ui/gallery.js';
import { createPassport } from './ui/passport.js';
import { createToys } from './ui/toys.js';
import { drawLab } from './ui/lab.js';
import { PALETTES } from './scene/palettes.js';

const characters = data.results;
const byId = new Map(characters.map((character) => [character.id, character]));

let state = parseState(window.location.search);
let scene = null;
let drawnList = '';
let dimension = 0;

/* ---------- Chaos: how much everything moves ---------- */

const CHAOS = [
  { key: 'frozen', label: 'Frozen', amount: 0 },
  { key: 'calm', label: 'Calm', amount: 0 },
  { key: 'weird', label: 'Weird', amount: 0.35 },
  { key: 'unhinged', label: 'Unhinged', amount: 1 },
];
const prefersStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let chaos = prefersStill ? 0 : 2;
const animated = () => chaos > 0;

/* ---------- Screens ---------- */

const visible = () => dataSort(filterData(characters, state.filters), 'name', state.order);

const setPageColors = () => {
  const palette = PALETTES[dimension % PALETTES.length];
  const root = document.documentElement.style;
  root.setProperty('--mid', palette.mid);
  root.setProperty('--bright', palette.accent);
  root.setProperty('--sky', palette.sky);
  root.setProperty('--haze', palette.haze);
};

const nextDimension = () => { dimension = (dimension + 1) % PALETTES.length; return dimension; };

const commit = (changes, { push = false } = {}) => {
  state = { ...state, ...changes };
  window.history[push ? 'pushState' : 'replaceState'](null, '', window.location.pathname + serializeState(state));
  // eslint-disable-next-line no-use-before-define
  draw();
};

// The portal swallows the screen, the page changes behind it, and we come out somewhere else.
const jump = (changes, options) => {
  const target = nextDimension();
  const arrive = () => { commit(changes, options); setPageColors(); };
  if (!scene) { arrive(); return Promise.resolve(); }
  document.body.classList.add('jumping');
  return scene.warp(target).then(() => {
    arrive();
    document.body.classList.remove('jumping');
  });
};

const passport = createPassport({
  onClose: () => commit({ character: null }),
  onStep: (step) => {
    const list = visible();
    const next = list[list.findIndex(({ id }) => id === state.character) + step];
    if (next) commit({ character: next.id });
  },
  onFilter: (filter) => jump({
    view: 'explore', filters: { ...EMPTY_FILTERS, ...filter }, page: 1, character: null,
  }, { push: true }),
});

const toys = createToys({ onLayout: (layout) => commit({ layout }) });

const gallery = createGallery({
  onOpen: (character) => commit({ character }),
  onPage: (page) => {
    jump({ page }).then(() => {
      window.scrollTo({ top: 0, behavior: animated() ? 'smooth' : 'auto' });
      const current = $('#pages [aria-current]');
      if (current) current.focus({ preventScroll: true });
    });
  },
});

const filters = createFilters(characters, {
  onChange: (changes) => commit({ ...changes, page: 1 }),
  onReset: () => {
    $('#filters').elements.name.value = '';
    commit({ filters: { ...EMPTY_FILTERS }, page: 1 });
  },
});

const drawExplore = () => {
  const list = visible();
  const page = paginate(list, state.page);
  filters.draw(state);
  const range = page.pages > 1 ? `, page ${page.current} of ${page.pages}` : '';
  $('#results').textContent = list.length ? `${plural(list.length, 'character', 'characters')}${range}` : 'No characters';
  $('#notFound').hidden = list.length > 0;
  $('#stage').hidden = list.length === 0;
  const signature = page.items.map(({ id }) => id).join();
  if (signature !== drawnList) {
    toys.settle();
    gallery.draw(page);
    drawnList = signature;
  }
  if ($('#stage').dataset.layout !== state.layout) toys.setLayout(state.layout);
};

let labReady = false;
function draw() {
  const { view } = state;
  const changed = document.body.dataset.view !== view;
  document.body.dataset.view = view;
  ['home', 'explore', 'lab'].forEach((name) => { $(`#${name}`).hidden = name !== view; });
  document.querySelectorAll('nav [data-view-link]').forEach((link) => {
    if (link.dataset.viewLink === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (view === 'explore') drawExplore();
  if (view === 'lab' && !labReady) {
    labReady = true;
    drawLab(characters, {
      onFilter: (filter) => jump({ view: 'explore', filters: { ...EMPTY_FILTERS, ...filter }, page: 1 }, { push: true }),
    });
  }
  if (changed) {
    window.scrollTo(0, 0);
    $('#main').focus({ preventScroll: true });
  }
  if (scene) scene.setView(view === 'explore' && state.layout === 'orbit' ? 'orbit' : view);

  const character = byId.get(state.character);
  if (character) {
    const list = visible();
    const index = list.indexOf(character);
    passport.show(character, { hasPrevious: index > 0, hasNext: index > -1 && index < list.length - 1 });
  } else passport.hide();
}

/* ---------- Controls outside the screens ---------- */

document.querySelectorAll('[data-view-link]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (link.dataset.viewLink !== state.view) jump({ view: link.dataset.viewLink, character: null }, { push: true });
  });
});

const goRandom = () => {
  const { id } = characters[Math.floor(Math.random() * characters.length)];
  return jump({
    view: 'explore', filters: { ...EMPTY_FILTERS }, order: 'none', page: Math.ceil(id / PAGE_SIZE), character: id,
  }, { push: true });
};

$('#total').textContent = characters.length;
$('#enter').addEventListener('click', () => jump({ view: 'explore' }, { push: true }));
$('#random').addEventListener('click', goRandom);

// Touching the locals: the portal lets you in, the eye picks someone for you, the rest just complain.
const home = $('#home');
const hitTest = (event) => (scene && !event.target.closest('a, button, p, h1') ? scene.pick(event.clientX, event.clientY) : null);
home.addEventListener('click', (event) => {
  const name = hitTest(event);
  if (name === 'portal') jump({ view: 'explore' }, { push: true });
  else if (name) { scene.poke(name); if (name === 'watcher') setTimeout(goRandom, 450); }
});
home.addEventListener('pointermove', (event) => { home.style.cursor = hitTest(event) ? 'pointer' : ''; });

const chaosButton = $('#chaos');
const applyChaos = () => {
  const level = CHAOS[chaos];
  document.body.dataset.chaos = level.key;
  chaosButton.textContent = `Chaos: ${level.label}`;
  toys.setAnimated(animated());
  if (scene) { scene.setChaos(level.amount); scene.setAnimated(animated()); }
};
chaosButton.addEventListener('click', () => { chaos = (chaos + 1) % CHAOS.length; applyChaos(); });

const goTop = $('#goTop');
window.addEventListener('scroll', () => { goTop.hidden = window.scrollY < 900; }, { passive: true });
goTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: animated() ? 'smooth' : 'auto' }));

window.addEventListener('popstate', () => { state = parseState(window.location.search); draw(); });

/* ---------- Start ---------- */

setPageColors();
applyChaos();
draw();

// The page works without the 3D scene, so three.js loads after the first paint.
const startScene = async () => {
  try {
    const { createScene } = await import('./scene/index.js');
    scene = createScene($('#scene'), {
      animated: animated(),
      chaos: CHAOS[chaos].amount,
      keepQuality: new URLSearchParams(window.location.search).has('hd'),
      // Too slow even at the lowest resolution: keep the picture, stop the motion.
      onTooSlow: () => { chaos = 0; applyChaos(); },
      onContext: (available) => document.body.classList.toggle('has-3d', available),
    });
    document.body.classList.add('has-3d');
    scene.setPalette(dimension);
    draw();
  } catch {
    // No WebGL, or the file did not arrive: the flat CSS portal stays in place.
    document.body.classList.remove('has-3d');
  }
};
requestAnimationFrame(() => setTimeout(startScene, 0));
