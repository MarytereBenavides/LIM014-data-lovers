// Pure data functions: no DOM, no globals, nothing is mutated.

export const PAGE_SIZE = 20;

export const EMPTY_FILTERS = {
  name: '', status: '', species: '', gender: '', origin: '', episode: '',
};

export const episodeNumber = (url) => url.split('/').pop();

const fold = (text) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const MATCHERS = {
  status: (character, value) => character.status === value,
  name: (character, value) => fold(character.name).includes(fold(value).trim()),
  species: (character, value) => character.species === value,
  gender: (character, value) => character.gender === value,
  origin: (character, value) => character.origin.name === value,
  episode: (character, value) => character.episode.some((url) => episodeNumber(url) === String(value)),
};

// Every filter that is not an empty string has to match.
export const filterData = (allCharacters, filterConfig) => Object.keys(MATCHERS).reduce(
  (result, key) => (filterConfig[key] === ''
    ? result
    : result.filter((character) => MATCHERS[key](character, filterConfig[key]))),
  allCharacters,
);

const compare = (a, b) => {
  if (a > b) return 1;
  if (a < b) return -1;
  return 0;
};

const SORTERS = {
  orderAtoZ: (a, b) => compare(a.name, b.name),
  orderZtoA: (a, b) => compare(b.name, a.name),
  none: (a, b) => a.id - b.id,
};

export const dataSort = (allCharacters, sortBy, sortOrder) => {
  const sorter = sortBy === 'name' && SORTERS[sortOrder];
  return sorter ? [...allCharacters].sort(sorter) : allCharacters;
};

export const paginate = (list, page, size = PAGE_SIZE) => {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { pages, current, items: list.slice((current - 1) * size, current * size) };
};

// [1, '…', 4, 5, 6, '…', 25]
export const pageWindow = (current, pages) => {
  const wanted = [1, current - 1, current, current + 1, pages]
    .filter((page) => page >= 1 && page <= pages);
  return [...new Set(wanted)].sort((a, b) => a - b).reduce((window, page) => {
    const previous = window[window.length - 1];
    if (previous && page - previous === 2) window.push(page - 1);
    else if (previous && page - previous > 2) window.push('…');
    window.push(page);
    return window;
  }, []);
};

const valuesOf = (character, key) => {
  if (key === 'origin') return [character.origin.name];
  if (key === 'episode') return character.episode.map(episodeNumber);
  return [character[key]];
};

// { Alive: 282, Dead: 153, … }
export const countBy = (characters, key) => characters.reduce((counts, character) => {
  valuesOf(character, key).forEach((value) => {
    counts[value] = (counts[value] || 0) + 1;
  });
  return counts;
}, {});

// How many results each option of one filter would give, with the other filters kept as they are.
export const facetCounts = (allCharacters, filterConfig, key) => (
  countBy(filterData(allCharacters, { ...filterConfig, [key]: '' }), key)
);

export const computeStats = (characters, key) => {
  const counts = countBy(characters, key);
  return Object.keys(counts)
    .map((label) => ({
      label,
      count: counts[label],
      percent: Math.round((counts[label] / characters.length) * 100),
    }))
    .sort((a, b) => b.count - a.count);
};
