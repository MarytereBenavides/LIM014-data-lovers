export const $ = (selector, root = document) => root.querySelector(selector);

// h('button', { class: 'x', onclick }, 'text', node): text is always inserted as text, never as HTML.
export const h = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'style') Object.entries(value).forEach(([name, v]) => node.style.setProperty(name, v));
    else node.setAttribute(key, value === true ? '' : value);
  });
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
};

export const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
export const statusKey = (status) => status.toLowerCase();
export const title = (text) => (text === 'unknown' ? 'Unknown' : text);
