import { $, h, title } from './dom.js';
import { facetCounts } from '../data.js';

const CHIPS = { status: ['Alive', 'Dead', 'unknown'], gender: ['Female', 'Male', 'Genderless', 'unknown'] };
const SELECTS = ['species', 'origin', 'episode'];

export const createFilters = (characters, { onChange, onReset }) => {
  const form = $('#filters');
  const toggle = $('#toggleFilters');
  let waiting = 0;

  Object.keys(CHIPS).forEach((key) => {
    $(`[data-chips="${key}"]`, form).append(...['', ...CHIPS[key]].map((value) => h('label', { class: 'chip' },
      h('input', { type: 'radio', name: key, value }),
      h('span', {}, value ? title(value) : 'All', value ? h('small', { 'data-count': value }) : null))));
  });

  const read = () => {
    const data = new FormData(form);
    const filters = {};
    ['name', 'status', 'species', 'gender', 'origin', 'episode'].forEach((key) => { filters[key] = data.get(key) || ''; });
    onChange({ filters, order: data.get('order') });
  };
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('change', (event) => { if (event.target.name !== 'name') read(); });
  form.elements.name.addEventListener('input', () => {
    clearTimeout(waiting);
    waiting = setTimeout(read, 140);
  });
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(form.classList.toggle('open')));
  });
  $('#reset').addEventListener('click', onReset);
  $('#resetEmpty').addEventListener('click', onReset);

  const drawSelect = (key, filters) => {
    const counts = facetCounts(characters, filters, key);
    const select = form.elements[key];
    const values = Object.keys(counts);
    if (filters[key] && !counts[filters[key]]) values.push(filters[key]);
    if (key === 'episode') values.sort((a, b) => a - b);
    else values.sort((a, b) => a.localeCompare(b));
    select.replaceChildren(
      h('option', { value: '' }, 'All'),
      ...values.map((value) => h('option', { value }, `${title(value)} (${counts[value] || 0})`)),
    );
    select.value = filters[key];
  };

  return {
    draw: ({ filters, order }) => {
      if (document.activeElement !== form.elements.name) form.elements.name.value = filters.name;
      form.elements.order.value = order;
      Object.keys(CHIPS).forEach((key) => {
        const counts = facetCounts(characters, filters, key);
        form.querySelectorAll(`[name="${key}"]`).forEach((radio) => { radio.checked = radio.value === filters[key]; });
        $(`[data-chips="${key}"]`, form).querySelectorAll('[data-count]').forEach((node) => {
          node.textContent = counts[node.dataset.count] || 0;
        });
      });
      SELECTS.forEach((key) => drawSelect(key, filters));
      const active = Object.keys(filters).filter((key) => key !== 'name' && filters[key]).length;
      toggle.textContent = active ? `Filters (${active})` : 'Filters';
      $('#reset').hidden = !active && !filters.name;
    },
  };
};
