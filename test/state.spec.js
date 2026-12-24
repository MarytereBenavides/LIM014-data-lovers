import { initialState, parseState, serializeState } from '../src/state.js';

describe('state in the address bar', () => {
  it('is empty for the home screen', () => {
    expect(serializeState(initialState)).toBe('');
    expect(parseState('')).toEqual(initialState);
  });

  it('survives a round trip, accents and symbols included', () => {
    const state = {
      ...initialState,
      view: 'explore',
      filters: { ...initialState.filters, name: 'Mr. & "Rick"', origin: 'Árboles Mentirosos', episode: '12' },
      order: 'orderZtoA',
      page: 3,
      layout: 'orbit',
      character: 42,
    };
    expect(parseState(serializeState(state))).toEqual(state);
  });

  it('falls back to safe values when someone edits the address', () => {
    expect(parseState('?view=basement&order=random&page=-4&layout=cube&character=abc')).toEqual(initialState);
  });
});
