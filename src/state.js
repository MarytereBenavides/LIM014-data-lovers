import { EMPTY_FILTERS } from './data.js';

// The address bar is the single source of truth, so any search can be shared or bookmarked.

const PARAMS = {
  name: 'q', status: 'status', species: 'species', gender: 'gender', origin: 'origin', episode: 'episode',
};
const VIEWS = ['home', 'explore', 'lab'];
const ORDERS = ['none', 'orderAtoZ', 'orderZtoA'];

export const initialState = {
  view: 'home', filters: { ...EMPTY_FILTERS }, order: 'none', page: 1, layout: 'grid', character: null,
};

const oneOf = (value, allowed) => (allowed.includes(value) ? value : allowed[0]);
const positive = (value) => (/^[1-9]\d*$/.test(value || '') ? Number(value) : null);

export const parseState = (search) => {
  const params = new URLSearchParams(search);
  const filters = { ...EMPTY_FILTERS };
  Object.keys(PARAMS).forEach((key) => {
    filters[key] = params.get(PARAMS[key]) || '';
  });
  return {
    view: oneOf(params.get('view'), VIEWS),
    filters,
    order: oneOf(params.get('order'), ORDERS),
    page: positive(params.get('page')) || 1,
    layout: oneOf(params.get('layout'), ['grid', 'orbit']),
    character: positive(params.get('character')),
  };
};

export const serializeState = (state) => {
  const params = new URLSearchParams();
  if (state.view !== 'home') params.set('view', state.view);
  Object.keys(PARAMS).forEach((key) => {
    if (state.filters[key]) params.set(PARAMS[key], state.filters[key]);
  });
  if (state.order !== 'none') params.set('order', state.order);
  if (state.page > 1) params.set('page', state.page);
  if (state.layout !== 'grid') params.set('layout', state.layout);
  if (state.character) params.set('character', state.character);
  const query = params.toString();
  return query ? `?${query}` : '';
};
