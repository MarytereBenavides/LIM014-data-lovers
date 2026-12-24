// @vitest-environment jsdom
import { readFileSync } from 'node:fs';

// The whole page, without WebGL: the same thing a visitor gets when 3D is not available.

const page = readFileSync('src/index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const names = () => $$('.card-name').map((node) => node.textContent);
const settle = (ms = 0) => new Promise((resolve) => { setTimeout(resolve, ms); });

const pick = (name, value) => {
  const form = $('#filters');
  const radio = $$(`#filters input[type="radio"][name="${name}"]`).find((input) => input.value === value);
  if (radio) radio.click();
  else {
    form.elements[name].value = value;
    form.elements[name].dispatchEvent(new Event('change', { bubbles: true }));
  }
};
const search = async (text) => {
  const input = $('#filters').elements.name;
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await settle(200);
};

beforeAll(async () => {
  document.documentElement.innerHTML = page.replace(/^[\s\S]*?<html[^>]*>|<\/html>\s*$/g, '');
  window.matchMedia = () => ({ matches: true });
  window.scrollTo = () => {};
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const dialog = HTMLDialogElement.prototype;
  dialog.showModal = function showModal() { this.open = true; };
  dialog.close = function close() {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
  await import('../src/main.js');
  await settle(50);
});

describe('the app', () => {
  it('starts on the home screen, still, when the visitor prefers less motion', () => {
    expect($('#home').hidden).toBe(false);
    expect($('#explore').hidden).toBe(true);
    expect($('#chaos').textContent).toBe('Chaos: Frozen');
    expect(document.body.classList.contains('has-3d')).toBe(false);
  });

  it('jumps to the characters, 20 per page', async () => {
    $('#enter').click();
    await settle();
    expect($('#explore').hidden).toBe(false);
    expect(names()).toHaveLength(20);
    expect($('#results').textContent).toBe('500 characters, page 1 of 25');
  });

  it('changes page', async () => {
    $('#pages [aria-label="Page 2"]').click();
    await settle();
    expect(window.location.search).toContain('page=2');
    expect($('#pages [aria-current]').textContent).toBe('2');
  });

  it('searches by name and goes back to the first page', async () => {
    await search('mr.');
    expect(names().length).toBeGreaterThan(0);
    names().forEach((name) => expect(name.toLowerCase()).toContain('mr.'));
    expect(window.location.search).toContain('q=mr.');
    expect(window.location.search).not.toContain('page');
  });

  it('keeps the chosen order when a filter changes', () => {
    pick('order', 'orderZtoA');
    pick('status', 'Alive');
    expect(names()).toEqual([...names()].sort().reverse());
    expect($('#toggleFilters').textContent).toBe('Filters (1)');
  });

  it('says so when nobody matches, and cleans the filters', async () => {
    await search('zzzz');
    expect($('#notFound').hidden).toBe(false);
    $('#resetEmpty').click();
    expect($('#notFound').hidden).toBe(true);
    expect($('#results').textContent).toContain('500 characters');
    expect($('#filters').elements.name.value).toBe('');
  });

  it('opens the identification card, steps through it and closes it', () => {
    pick('order', 'none');
    $('.card').click();
    expect($('#passport').open).toBe(true);
    expect($('#passportName').textContent).toBe('Rick Sanchez');
    expect($$('.episode-chips button')).toHaveLength(31);
    $('#passport').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect($('#passportName').textContent).toBe('Morty Smith');
    $('#passport .close').click();
    expect($('#passport').open).toBe(false);
    expect(window.location.search).not.toContain('character');
  });

  it('shows the statistics and filters from them', async () => {
    $('nav [data-view-link="lab"]').click();
    await settle();
    expect($$('.tube')).toHaveLength(3);
    expect($$('.column')).toHaveLength(32);
    expect($('.tube').textContent).toContain('282');
    $('.tube').click();
    await settle();
    expect($('#results').textContent).toContain('282 characters');
  });

  it('switches to orbit view and remembers it in the address', () => {
    $('#orbit').click();
    expect($('#stage').dataset.layout).toBe('orbit');
    expect(window.location.search).toContain('layout=orbit');
    $('#orbit').click();
    expect($('#stage').dataset.layout).toBe('grid');
  });

  it('writes text as text, never as HTML', async () => {
    const { h } = await import('../src/ui/dom.js');
    const node = h('p', { title: '"quoted"' }, '<img src=x onerror=alert(1)>');
    expect(node.children).toHaveLength(0);
    expect(node.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});
