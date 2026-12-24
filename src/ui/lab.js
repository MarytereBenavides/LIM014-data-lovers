import { $, h, plural, statusKey, title } from './dom.js';
import { computeStats, countBy } from '../data.js';

const table = (caption, rows) => h('table', {},
  h('caption', {}, caption),
  h('thead', {}, h('tr', {}, ...['', 'Characters', 'Share'].map((text) => h('th', { scope: 'col' }, text)))),
  h('tbody', {}, ...rows.map(({ label, count, percent }) => h('tr', {},
    h('th', { scope: 'row' }, title(label)), h('td', {}, String(count)), h('td', {}, `${percent}%`)))));

export const drawLab = (characters, { onFilter }) => {
  const status = computeStats(characters, 'status');
  const order = ['Alive', 'Dead', 'unknown'];
  status.sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
  const gender = computeStats(characters, 'gender');
  const perEpisode = countBy(characters, 'episode');
  const episodes = Object.keys(perEpisode).sort((a, b) => a - b).map((label) => ({
    label, count: perEpisode[label], percent: Math.round((perEpisode[label] / characters.length) * 100),
  }));

  $('#statusTubes').replaceChildren(...status.map(({ label, count, percent }) => h('button', {
    type: 'button', class: 'tube', 'data-status': statusKey(label), style: { '--level': `${percent}%` }, onclick: () => onFilter({ status: label }),
  }, h('span', { class: 'glass', 'aria-hidden': 'true' }, h('span', { class: 'liquid' }, h('i'), h('i'), h('i'))),
  h('strong', {}, `${percent}%`), h('span', { class: 'tube-label' }, title(label)), h('span', { class: 'tube-count' }, plural(count, 'character', 'characters')))));

  const biggest = gender[0].count;
  $('#genderPlanets').replaceChildren(...gender.map(({ label, count, percent }) => h('button', {
    type: 'button', class: 'planet', style: { '--size': Math.sqrt(count / biggest).toFixed(3) }, onclick: () => onFilter({ gender: label }),
  }, h('span', { class: 'planet-box', 'aria-hidden': 'true' }, h('i')), h('strong', {}, String(count)), h('span', {}, `${title(label)}, ${percent}%`))));

  const tallest = Math.max(...episodes.map(({ count }) => count));
  $('#episodeChart').replaceChildren(...episodes.map(({ label, count }) => h('button', {
    type: 'button',
    class: `column${count === tallest ? ' tallest' : ''}`,
    'aria-label': `Episode ${label}: ${plural(count, 'character', 'characters')}`,
    'data-tip': `Episode ${label}: ${count}`,
    style: { '--h': `${(count / tallest) * 100}%` },
    onclick: () => onFilter({ episode: label }),
  }, h('span', { class: 'bar' }), h('span', { class: 'tick', 'aria-hidden': 'true' }, Number(label) === 1 || Number(label) % 5 === 0 ? label : ''))));

  $('#statusTable').replaceChildren(table('Characters by status', status));
  $('#genderTable').replaceChildren(table('Characters by gender', gender));
  $('#episodeTable').replaceChildren(table('Characters in each episode', episodes));
};
