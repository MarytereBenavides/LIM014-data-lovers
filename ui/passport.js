import { $, h, statusKey, title } from './dom.js';
import { episodeNumber } from '../data.js';
import { portrait } from './gallery.js';

// The identification card: everything known about one character.
export const createPassport = ({ onClose, onStep, onFilter }) => {
  const dialog = $('#passport');
  let shown = null;

  dialog.addEventListener('close', () => { if (shown) onClose(); });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step) { event.preventDefault(); onStep(step); }
  });

  const row = (label, ...value) => h('div', {}, h('dt', {}, label), h('dd', {}, ...value));
  const link = (label, filter) => h('button', { type: 'button', class: 'inline-link', title: 'Show everyone who matches', onclick: () => onFilter(filter) }, label);

  const draw = (character, position) => {
    dialog.replaceChildren(h('div', { class: 'passport-card', 'data-status': statusKey(character.status) },
      h('header', {}, h('p', {}, 'Identification card'), h('p', { class: 'number' }, `No. ${String(character.id).padStart(4, '0')}`)),
      h('div', { class: 'passport-photo' }, portrait(character, true),
        h('span', { class: 'stamp', 'data-status': statusKey(character.status) }, character.status === 'unknown' ? 'Status unknown' : character.status)),
      h('div', { class: 'passport-data' },
        h('h2', { id: 'passportName' }, character.name),
        h('dl', {},
          row('Species', link(title(character.species), { species: character.species })),
          character.type ? row('Type', character.type) : null,
          row('Gender', link(title(character.gender), { gender: character.gender })),
          row('Origin', link(title(character.origin.name), { origin: character.origin.name })),
          row('Last known location', title(character.location.name)),
          h('div', { class: 'wide' }, h('dt', {}, `Episodes (${character.episode.length})`),
            h('dd', { class: 'episode-chips' }, character.episode.map(episodeNumber).map((episode) => h('button', {
              type: 'button', 'aria-label': `Everyone in episode ${episode}`, onclick: () => onFilter({ episode }),
            }, episode)))))),
      h('footer', {},
        h('button', { type: 'button', disabled: !position.hasPrevious, onclick: () => onStep(-1) }, 'Previous'),
        h('button', { type: 'button', disabled: !position.hasNext, onclick: () => onStep(1) }, 'Next'),
        h('button', { type: 'button', class: 'close', onclick: () => dialog.close() }, 'Close'))));
  };

  return {
    show: (character, position) => {
      if (shown === character.id) return;
      const wasOpen = Boolean(shown);
      shown = character.id;
      draw(character, position);
      if (!wasOpen) dialog.showModal();
      $('.close', dialog).focus({ preventScroll: true });
    },
    hide: () => {
      if (!shown) return;
      shown = null;
      dialog.close();
    },
  };
};
