import { readFileSync } from 'node:fs';
import { edit } from './edits.mjs';

export const MAX_BYTES = 16 * 1024 * 1024;
const types = new Set(
  'node edge text note box ellipse arrow line path pen code image icon'.split(' ')
);
const sceneKeys = [
  'title',
  'subtitle',
  'label',
  'items',
  'focus',
  'compact',
  'scale',
  'viewToken',
  'canvasH',
];
const forbidden = new Set(['constructor', 'prototype', '__proto__', 'file']);
export const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
export const validId = (x) =>
  typeof x === 'string' && /^[\p{L}\p{N}_.-]{1,72}$/u.test(x) && !forbidden.has(x);
export function check(ok, reason) {
  if (!ok) throw new Error(reason);
}
const bounded = (x) => Number.isFinite(x) && Math.abs(x) <= 50000;
const string = (x, n = 60000) => typeof x === 'string' && x.length <= n;
const size = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;

export function validatePage(page) {
  check(
    isObject(page) && Array.isArray(page.items) && page.items.length <= 500,
    'Use up to 500 elements per page'
  );
  for (const field of ['title', 'subtitle', 'label'])
    check(string(page[field] ?? '', 1000), 'Invalid ' + field);
  check(size(page.canvasH ?? 650, 650, 4500), 'Invalid canvas height');
  check(
    Number.isFinite(page.scale ?? 1) && (page.scale ?? 1) >= 0.4 && (page.scale ?? 1) <= 6,
    'Invalid zoom'
  );
  if (page.compact != null) {
    const c = page.compact,
      z = c.zones ?? [];
    check(
      isObject(c) &&
        size(c.h ?? 930, 650, 4500) &&
        Array.isArray(z) &&
        z.length <= 64 &&
        z.every((a) => Array.isArray(a) && a.length === 6 && a.every(bounded)),
      'Invalid compact layout'
    );
  }
  const ids = new Map();
  for (const el of page.items) {
    check(isObject(el) && validId(el.id) && !ids.has(el.id), 'Missing or duplicate element id');
    check(
      types.has(el.type) && !Object.keys(el).some((k) => forbidden.has(k)),
      'Unsupported element or property'
    );
    ids.set(el.id, el.type);
    for (const k of [
      'x',
      'y',
      'x2',
      'y2',
      'w',
      'h',
      'size',
      'r',
      'width',
      'bend',
      'weight',
      'gap',
      'rotate',
      'opacity',
      'pad',
      'lineHeight',
    ]) {
      if (Object.hasOwn(el, k)) check(bounded(el[k]), el.id + ' invalid ' + k);
    }
    for (const k of ['w', 'h', 'size', 'width', 'lineHeight'])
      if (Object.hasOwn(el, k)) check(el[k] > 0, 'Expected positive ' + k);
    for (const k of [
      'text',
      'label',
      'icon',
      'color',
      'fill',
      'stroke',
      'sub',
      'lang',
      'align',
      'font',
      'caption',
      'section',
      'cluster',
      'shade',
      'ring',
      'ringColor',
    ]) {
      if (Object.hasOwn(el, k)) check(string(el[k]), 'Invalid ' + k);
    }
    for (const k of ['zoom', 'wideOnly', 'dark', 'dash', 'arrow', 'tape'])
      if (Object.hasOwn(el, k)) check(typeof el[k] === 'boolean', k + ' must be boolean');
    if (el.type === 'path')
      check(
        string(el.d, 50000) && /^[MmLlHhVvCcSsQqTtAaZz0-9eE+.,\s-]+$/.test(el.d),
        'Invalid SVG path'
      );
    if (el.type === 'code') {
      check(typeof el.text === 'string', 'Missing code');
      const count = (el.text || '').split('\n').length;
      check(
        count <= 1000 &&
          Array.isArray(el.lines ?? []) &&
          (el.lines ?? []).every((n) => size(n, 1, count)),
        'Invalid code lines'
      );
    }
    if (el.type === 'image')
      check(
        string(el.src, MAX_BYTES) &&
          /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(el.src),
        'Only embedded PNG, JPEG or WebP images'
      );
    if (el.type === 'pen')
      check(
        Array.isArray(el.points) &&
          size(el.points.length, 1, 6000) &&
          el.points.every((p) => Array.isArray(p) && p.length === 2 && p.every(bounded)),
        'Invalid stroke'
      );
  }
  for (const el of page.items) {
    if (el.type === 'edge')
      for (const v of [el.from, el.to])
        check(ids.has(v) && ids.get(v) !== 'edge', 'Edge endpoint not found');
  }
  check(!page.focus || ids.has(page.focus), 'Focus target not found');
  return page;
}

export function validateDoc(doc, old) {
  check(
    isObject(doc) &&
      Array.isArray(doc.pages) &&
      size(doc.pages.length, 1, 60) &&
      size(doc.page, 1, doc.pages.length),
    'Use 1–60 pages and a valid page number'
  );
  const unchanged = new Set(old?.pages);
  for (const page of doc.pages) if (!unchanged.has(page)) validatePage(page);
  return doc;
}

export function demo() {
  return validateDoc(
    JSON.parse(readFileSync(new URL('../assets/ejemplo.json', import.meta.url), 'utf8'))
  );
}
function fresh(source) {
  const scene = { items: [] };
  for (const field of sceneKeys)
    if (Object.hasOwn(source, field)) scene[field] = structuredClone(source[field]);
  return scene;
}

export function flow({
  nodes,
  links = [],
  title = '',
  label = '',
  note = '',
  subtitle = '',
  vertical,
  focus,
}) {
  check(Array.isArray(nodes) && size(nodes.length, 2, 4), 'A flow needs 2–4 nodes');
  check(
    Array.isArray(links) && links.length < nodes.length && links.every((v) => string(v, 80)),
    'Invalid flow links'
  );
  const colors = [
    ['#eeeaff', '#6349db'],
    ['#dff7f0', '#0b866f'],
    ['#fff0d3', '#c57a09'],
    ['#fce5ea', '#c04d66'],
  ];
  const items = [],
    count = nodes.length,
    w = vertical ? 392 : [0, 0, 330, 252, 188][count];
  for (let i = 0; i < count; i++) {
    const node = typeof nodes[i] === 'string' ? { label: nodes[i] } : nodes[i];
    check(isObject(node), 'Expected a node or label');
    const [fill, stroke] = colors[i];
    const x = vertical ? 184 : Math.round(60 + (i * (1080 - w)) / (count - 1));
    const y = vertical ? Math.round(160 + (i * 512) / (count - 1)) : note ? 216 : 300;
    items.push({ fill, stroke, w, h: 98, ...node, type: 'node', id: 'n' + (i + 1), x, y });
    if (i)
      items.push({
        type: 'edge',
        id: 'e' + i,
        from: 'n' + i,
        to: 'n' + (i + 1),
        label: links[i - 1] ?? '',
        size: 17,
        color: '#6558bb',
      });
  }
  if (note)
    items.push({
      id: 'nota',
      type: 'note',
      text: note,
      x: vertical ? 65 : 203,
      y: vertical ? 840 : 416,
      w: vertical ? 630 : 794,
      h: vertical ? 160 : 132,
      size: 24,
      align: 'center',
      rotate: -1,
    });
  return {
    title,
    subtitle,
    label,
    items,
    ...(focus ? { focus } : {}),
    ...(vertical
      ? { compact: { always: true, h: 1050 } }
      : vertical === false
        ? {}
        : { responsiveFlow: true, compact: { h: 1050 } }),
  };
}

function patch(page, cmd) {
  const { add = [], set = {}, remove = [] } = cmd;
  check(Array.isArray(add) && Array.isArray(remove) && isObject(set), 'Invalid patch');
  for (const field of sceneKeys)
    if (field !== 'items' && Object.hasOwn(cmd, field)) page[field] = structuredClone(cmd[field]);
  const elements = new Map(page.items.map((el) => [el.id, el]));
  check(elements.size === page.items.length, 'Duplicate id');
  for (const id of remove) check(elements.delete(id), 'Cannot remove missing element ' + id);
  for (const [id, changes] of Object.entries(set)) {
    check(
      elements.has(id) && isObject(changes) && !Object.hasOwn(changes, 'id'),
      'Invalid edit ' + id
    );
    elements.set(id, { ...elements.get(id), ...changes });
  }
  for (const item of add) {
    check(isObject(item) && !elements.has(item.id), 'Choose a new id for each added element');
    elements.set(item.id, structuredClone(item));
  }
  page.items = [...elements.values()].filter(
    (o) => o.type !== 'edge' || (!remove.includes(o.from) && !remove.includes(o.to))
  );
  if (!Object.hasOwn(cmd, 'focus') && !page.items.some((o) => o.id === page.focus))
    delete page.focus;
}

export function transform(old, cmd, vertical = false) {
  check(isObject(cmd), 'Expected an operation');
  const doc = { pages: [...old.pages], page: old.page };
  const source = new Set(old.pages);
  // Only copied or new pages may be edited. A thrown error discards the whole batch.
  const current = () => {
    const pos = doc.page - 1;
    if (source.has(doc.pages[pos])) doc.pages[pos] = structuredClone(doc.pages[pos]);
    return doc.pages[pos];
  };
  switch (cmd.op) {
    case 'directo': {
      check(Array.isArray(cmd.acciones) && size(cmd.acciones.length, 1, 24), 'Send 1–24 actions');
      for (const [i, action] of cmd.acciones.entries()) {
        try {
          edit(doc, current(), action, cmd.vertical ?? vertical, cmd.vertical);
        } catch (e) {
          e.message = 'Action ' + (i + 1) + ': ' + e.message;
          throw e;
        }
      }
      break;
    }
    case 'flow':
      return validateDoc({ page: 1, pages: [flow(cmd)] });
    case 'show':
      check(cmd.items || cmd.title || cmd.subtitle, 'Empty scene');
      return validateDoc({ page: 1, pages: [fresh(cmd)] });
    case 'demo':
      return demo();
    case 'lesson':
      check(Array.isArray(cmd.pages), 'Invalid lesson');
      return validateDoc({ page: cmd.page ?? 1, pages: cmd.pages.map(fresh) });
    case 'goto':
      doc.page = cmd.page;
      break;
    case 'patch':
      check(!Object.hasOwn(cmd, 'items'), 'Use add, set or remove');
      patch(current(), cmd);
      break;
    case 'step':
    case 'append': {
      const page = cmd.op === 'step' ? structuredClone(doc.pages[doc.page - 1]) : fresh(cmd);
      page.label = cmd.label ?? '';
      patch(page, cmd);
      doc.pages.splice(doc.page, 0, page);
      doc.page++;
      break;
    }
    default:
      throw Error('Unknown scene operation');
  }
  return validateDoc(doc, old);
}
