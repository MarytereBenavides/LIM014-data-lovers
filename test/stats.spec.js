import data from '../src/data/rickandmorty/rickandmorty.js';
import {
  computeStats, countBy, dataSort, EMPTY_FILTERS, facetCounts, filterData, pageWindow, paginate,
} from '../src/data.js';

const characters = data.results;

describe('the dataset', () => {
  it('has 500 different characters with everything the cards need', () => {
    expect(characters).toHaveLength(500);
    expect(new Set(characters.map(({ id }) => id)).size).toBe(500);
    characters.forEach((character) => {
      expect(character.name && character.status && character.species && character.gender).toBeTruthy();
      expect(character.image).toMatch(/^https:/);
      expect(character.episode.length).toBeGreaterThan(0);
    });
  });
});

describe('filterData on the full dataset', () => {
  it('combines filters', () => {
    const result = filterData(characters, { ...EMPTY_FILTERS, name: 'rick', status: 'Alive', species: 'Human' });
    expect(result.length).toBeGreaterThan(0);
    result.forEach(({ name, status, species }) => {
      expect(name.toLowerCase()).toContain('rick');
      expect(status).toBe('Alive');
      expect(species).toBe('Human');
    });
  });

  it('ignores case, accents and stray spaces in the name', () => {
    const find = (name) => filterData(characters, { ...EMPTY_FILTERS, name });
    expect(find('  SQUANCHY ')).toHaveLength(1);
    expect(find('squánchy')).toEqual(find('squanchy'));
  });
});

describe('dataSort', () => {
  it('does not reorder the list it receives', () => {
    const before = characters.map(({ id }) => id);
    dataSort(characters, 'name', 'orderZtoA');
    expect(characters.map(({ id }) => id)).toEqual(before);
  });

  it('returns the list untouched when the order is unknown', () => {
    expect(dataSort(characters, 'name', 'sideways')).toBe(characters);
  });
});

describe('counts', () => {
  it('adds up to the whole list', () => {
    const total = Object.values(countBy(characters, 'status')).reduce((a, b) => a + b, 0);
    expect(total).toBe(characters.length);
  });

  it('shares add up to about 100 percent', () => {
    const stats = computeStats(characters, 'gender');
    expect(stats[0].count).toBeGreaterThanOrEqual(stats[1].count);
    const sum = stats.reduce((total, { percent }) => total + percent, 0);
    expect(Math.abs(sum - 100)).toBeLessThanOrEqual(2);
  });

  it('a facet promises exactly what the filter then returns', () => {
    const filters = { ...EMPTY_FILTERS, status: 'Dead', gender: 'Female' };
    const facets = facetCounts(characters, filters, 'species');
    Object.keys(facets).forEach((species) => {
      expect(filterData(characters, { ...filters, species })).toHaveLength(facets[species]);
    });
  });
});

describe('pages', () => {
  it('cuts the list and clamps the page number', () => {
    expect(paginate(characters, 1).items).toHaveLength(20);
    expect(paginate(characters, 99)).toMatchObject({ current: 25, pages: 25 });
    expect(paginate([], 1)).toEqual({ pages: 1, current: 1, items: [] });
  });

  it('shows a short list of page numbers', () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(5, 25)).toEqual([1, '…', 4, 5, 6, '…', 25]);
    expect(pageWindow(4, 25)).toEqual([1, 2, 3, 4, 5, '…', 25]);
    expect(pageWindow(3, 4)).toEqual([1, 2, 3, 4]);
  });
});
