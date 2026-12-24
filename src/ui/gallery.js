import { $, h, statusKey, title } from './dom.js';
import { pageWindow } from '../data.js';

const TILTS = [-1.6, 0.9, -0.5, 1.7, -1.1, 0.4, 1.2];

const markLost = (event) => event.target.closest('.blob').classList.add('no-signal');

export const portrait = (character, eager) => h('span', { class: 'blob', 'data-status': statusKey(character.status) },
  h('img', {
    src: character.image, alt: '', width: 300, height: 300, loading: eager ? 'eager' : 'lazy', decoding: 'async', onerror: markLost,
  }));

const card = (character, index, total, onOpen) => h('li', {
  style: {
    '--tilt': `${TILTS[(character.id + index) % TILTS.length]}deg`, '--i': index, '--turn': `${(360 / total) * index}deg`, '--lag': `${-(character.id % 9)}s`,
  },
}, h('button', { class: 'card', type: 'button', onclick: () => onOpen(character.id) },
  portrait(character, index < 4),
  h('span', { class: 'card-name' }, character.name),
  h('span', { class: 'card-facts' },
    h('span', { class: 'status', 'data-status': statusKey(character.status) }, title(character.status)),
    ` ${title(character.species)}, ${character.gender === 'unknown' ? 'gender unknown' : character.gender.toLowerCase()}`)));

export const createGallery = ({ onOpen, onPage }) => {
  const list = $('#cards');
  const stage = $('#stage');
  const pages = $('#pages');

  // Cards lean towards the pointer.
  list.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || stage.dataset.layout === 'orbit') return;
    const target = event.target.closest('.card');
    if (!target) return;
    const box = target.getBoundingClientRect();
    target.style.setProperty('--rx', `${(0.5 - (event.clientY - box.top) / box.height) * 16}deg`);
    target.style.setProperty('--ry', `${((event.clientX - box.left) / box.width - 0.5) * 20}deg`);
  });
  list.addEventListener('pointerout', (event) => {
    const target = event.target.closest('.card');
    if (!target || target.contains(event.relatedTarget)) return;
    target.style.removeProperty('--rx');
    target.style.removeProperty('--ry');
  });

  const drawPages = ({ pages: count, current }) => {
    const go = (page, label, extra = {}) => h('button', { type: 'button', onclick: () => onPage(page), ...extra }, label);
    pages.hidden = count < 2;
    pages.replaceChildren(
      go(current - 1, 'Previous', { disabled: current === 1, class: 'step' }),
      ...pageWindow(current, count).map((page) => (page === '…'
        ? h('span', { class: 'gap', 'aria-hidden': 'true' }, '…')
        : go(page, String(page), { 'aria-label': `Page ${page}`, 'aria-current': page === current ? 'page' : null }))),
      go(current + 1, 'Next', { disabled: current === count, class: 'step' }),
    );
  };

  return {
    draw: (page) => {
      list.replaceChildren(...page.items.map((character, i) => card(character, i, page.items.length, onOpen)));
      list.style.setProperty('--count', page.items.length);
      drawPages(page);
    },
  };
};
