import { check, flow, isObject } from './scene.mjs';

const palette = new Map(
  Object.entries({
    amarillo: '#FFDD32',
    negro: '#000000',
    blanco: '#FFFFFF',
    rojo: '#DE413A',
    azul: '#2264AA',
    verde: '#087B69',
    morado: '#7444AB',
    violeta: '#6247EB',
    naranja: '#E76825',
    rosa: '#D54287',
    turquesa: '#078780',
    gris: '#687387',
    dorado: '#BA7B05',
    lila: '#AA91ED',
    cian: '#0897BA',
    'amarillo claro': '#FFF2AD',
    'verde claro': '#BDF6C9',
    'azul claro': '#CDEAFF',
    yellow: '#FFDD32',
    black: '#000000',
    white: '#FFFFFF',
    red: '#DE413A',
    blue: '#2264AA',
    green: '#087B69',
    orange: '#E76825',
    purple: '#7444AB',
    pink: '#D54287',
    teal: '#078780',
    gray: '#687387',
  })
);
const normalize = (s) =>
  s
    .trim()
    .toLowerCase()
    .replace(/\s+/gu, ' ')
    .normalize('NFD')
    .replace(/[\u0301\u0308]/gu, '')
    .normalize('NFC');
const hashes = /^\s*#{1,6}\s*/u;
const clean = (s) => normalize(s.replace(hashes, '').replace(/^(?:\d+[.)]|[•·–—-])\s+/u, ''));
const marker = (s) => /^(?:\d+[.)]|[•·–—-])$/u.test(s);
const name = (o) => o.label || o.text || o.lang || o.caption || '';
const heading = (o) =>
  o.type === 'text' && (o.weight >= 640 || hashes.test(name(o))) && !marker(name(o));
const caption = (o) =>
  '@' +
  o.id +
  ' ' +
  (o.type === 'code' ? o.lang || 'code' : (name(o) || o.type).replace(/\s+/g, ' ').slice(0, 65));
export const summary = (p) =>
  p.items
    .filter((o) => name(o) && !marker(name(o)))
    .sort((a, b) => Number(heading(b)) - Number(heading(a)))
    .slice(0, 24)
    .map(caption);
const ambiguity = (message, choices) =>
  Object.assign(Error(message), { candidates: choices.slice(0, 5) });
function color(s, ink = false) {
  check(typeof s === 'string', 'Use a color name or #RRGGBB');
  let k = normalize(s);
  if (['amarilla', 'negra', 'blanca', 'roja', 'morada'].includes(k)) k = k.slice(0, -1) + 'o';
  if (ink && ['amarillo', 'yellow'].includes(k)) return '#DFAC00';
  const hex = palette.get(k) || s;
  check(/^#[a-f0-9]{6}$/i.test(hex), 'Unknown color. Use #RRGGBB');
  return hex;
}
function rail(page, o) {
  return page.items.filter(
    (r) =>
      r.type === 'line' &&
      r.x === r.x2 &&
      o.x > r.x &&
      o.x - r.x < 35 &&
      Math.abs(r.y - o.y) <= 3 &&
      r.y2 > r.y + 18
  );
}
function find(page, selector, paired = false) {
  check(
    typeof selector === 'string' && selector.trim() && selector.length <= 512,
    'Use exact visible text or @id'
  );
  const label = selector.trim();
  let hits = [];
  if (!label.startsWith('@')) {
    hits = page.items.filter((o) => normalize(name(o)) === normalize(label));
    if (!hits.length && clean(label))
      hits = page.items.filter((o) => clean(name(o)) === clean(label));
  }
  if (!hits.length) hits = page.items.filter((o) => o.id === label.replace(/^@/, ''));
  if (hits.length === 1) return hits;
  if (paired && hits.length === 2 && hits.every(heading)) {
    const [left, right] = hits.sort((a, b) => a.x - b.x);
    if (
      Math.abs(left.y - right.y) <= 3 &&
      left.x + left.w <= right.x &&
      right.x - left.x > 100 &&
      rail(page, right).length === 1 &&
      left.color === right.color
    )
      return hits;
  }
  throw ambiguity(
    hits.length ? 'Ambiguous target. Select @id' : 'No exact match. Use text or @id',
    hits.length ? hits.map(caption) : summary(page)
  );
}

function section(page, head) {
  if (head.section) return page.items.filter((o) => o.section === head.section);
  if (!heading(head) || !head.w) return [head];
  const rows = page.items
    .filter(
      (o) =>
        o.type === 'text' &&
        o.y > head.y &&
        o.x >= head.x - 2 &&
        o.x < head.x + head.w &&
        (o.font || 'sans') === (head.font || 'sans')
    )
    .sort((a, b) => a.y - b.y);
  const lines = rail(page, head),
    end = Math.min(...lines.map((o) => o.y2));
  let bottom = head.y + (head.size || 26);
  const group = [head, ...lines];
  for (const row of rows) {
    if (
      row.y >= end ||
      (heading(row) && Math.abs(row.x - head.x) < 6) ||
      row.y - bottom > Math.max(75, (head.size || 26) * 3.2)
    )
      break;
    if (row.x > head.x + Math.min(100, head.w / 2)) continue;
    group.push(row);
    bottom = Math.max(bottom, row.y + (row.size || 26) * 1.3 * name(row).split('\n').length);
  }
  return group;
}
function backing(page, rows) {
  const copy = rows.filter((o) => o.type === 'text');
  if (!copy.length) return;
  const x = Math.min(...copy.map((o) => o.x)),
    y = Math.min(...copy.map((o) => o.y));
  const bottom = Math.max(...copy.map((o) => o.y + (o.size || 26) * name(o).split('\n').length));
  const boxes = page.items.filter(
    (b) =>
      b.type === 'box' &&
      b.fill &&
      b.fill !== 'none' &&
      x >= b.x &&
      x - b.x <= 14 &&
      y >= b.y &&
      y - b.y <= 14 &&
      b.y + b.h >= bottom - 2 &&
      b.y + b.h <= bottom + 18 &&
      b.w <= Math.max(...copy.map((o) => o.w)) + 30
  );
  if (boxes.length === 1) return boxes[0];
}
function style(page, a) {
  const scope = a.alcance ?? (a.fondo ? 'bloque' : 'acento');
  check(['solo', 'bloque', 'acento'].includes(scope), 'Use solo, bloque or acento');
  check(a.color || a.fondo || typeof a.texto === 'string', 'Expected color, fondo or texto');
  for (const head of find(page, a.en, true)) {
    const old = (head.color || '').toUpperCase();
    if (a.desde) check(old === color(a.desde, true).toUpperCase(), 'Previous color changed');
    const rows = scope === 'solo' ? [head] : section(page, head);
    const bg = a.fondo && backing(page, rows);
    if (bg) {
      if (bg.stroke === bg.fill) bg.stroke = color(a.fondo);
      bg.fill = color(a.fondo);
    }
    if (a.texto !== undefined) {
      check(
        typeof a.texto === 'string' &&
          ['text', 'code', 'note', 'node', 'icon', 'edge', 'arrow', 'line'].includes(head.type),
        'No editable text here'
      );
      head[head.type === 'text' || head.type === 'code' || !head.label ? 'text' : 'label'] =
        a.texto;
    }
    for (const o of rows) {
      // A rail can use a brighter shade than the ink of its heading.
      if (
        scope === 'acento' &&
        o !== head &&
        o.type !== 'line' &&
        (!old || o.color?.toUpperCase() !== old)
      )
        continue;
      if (a.color)
        o[['box', 'ellipse', 'path'].includes(o.type) ? 'stroke' : 'color'] = color(
          a.color,
          o.type === 'text' && !a.fondo
        );
      if (a.fondo && !bg) {
        if (o.type === 'text') {
          o.shade = color(a.fondo);
          o.cluster = head.id;
        } else if (['node', 'box', 'ellipse', 'note'].includes(o.type)) o.fill = color(a.fondo);
        else check(o.type === 'line', 'This element cannot have a background');
      }
    }
  }
}

function lines(page, a) {
  const codes = a.en ? find(page, a.en) : page.items.filter((o) => o.type === 'code');
  if (codes.length !== 1 || codes[0].type !== 'code')
    throw ambiguity('Select one code block with en and @id', codes.map(caption));
  const o = codes[0],
    list = Array.isArray(a.linea) ? a.linea : [a.linea];
  const n = o.text.split('\n').length;
  check(
    list.every((v) => Number.isInteger(v) && v > 0 && v <= n),
    'Code lines range from 1 to ' + n
  );
  o.lines = [...new Set(list)].sort((a, b) => a - b);
  if (a.color) o.color = color(a.color);
}

function zoom(page, value) {
  for (const o of page.items) delete o.zoom;
  delete page.scale;
  if (typeof value === 'number') page.scale = value;
  else if (![null, 'todo', 'restablecer', 'fit'].includes(value)) find(page, value)[0].zoom = true;
  page.viewToken = (Number(page.viewToken) || 0) + 1;
}
function remove(page, a) {
  const head = find(page, a.quita)[0],
    rows = a.alcance === 'bloque' ? section(page, head) : [head];
  if (a.alcance === 'bloque' && backing(page, rows)) rows.push(backing(page, rows));
  const gone = new Set(rows.map((o) => o.id));
  const edges = page.items.filter((o) => o.type === 'edge');
  if (a.unir) {
    const from = edges.filter((o) => gone.has(o.to) && !gone.has(o.from)),
      to = edges.filter((o) => gone.has(o.from) && !gone.has(o.to));
    check(
      from.length === 1 && to.length === 1 && from[0].from !== to[0].to,
      'Need one incoming and one outgoing edge'
    );
    from[0].to = to[0].to;
    delete from[0].label;
  }
  for (const e of edges) if (gone.has(e.from) || gone.has(e.to)) gone.add(e.id);
  page.items = page.items.filter((o) => !gone.has(o.id));
  if (gone.has(page.focus)) delete page.focus;
}

function tree(paths) {
  if (typeof paths === 'string')
    paths = paths
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  check(Array.isArray(paths) && paths.length && paths.length <= 120, 'Use 1–120 display paths');
  const root = new Map();
  for (const path of paths) {
    check(typeof path === 'string' && path.length <= 280, 'Invalid path');
    const parts = path.replace(/^\/+|\/+$/g, '').split('/');
    check(
      parts.length <= 15 && !parts.some((x) => ['', '.', '..'].includes(x)),
      'Invalid tree structure'
    );
    let node = root;
    for (const part of parts) {
      if (!node.has(part)) node.set(part, new Map());
      node = node.get(part);
    }
  }
  const output = [];
  function render(branch, prefix) {
    let idx = 0;
    for (const [label, children] of branch) {
      const last = ++idx === branch.size;
      output.push(prefix + (last ? '└─ ' : '├─ ') + label + (children.size ? '/' : ''));
      render(children, prefix + (last ? '   ' : '│  '));
    }
  }
  if (root.size === 1) {
    const [[name, child]] = root;
    output.push(name + (child.size ? '/' : ''));
    render(child, '');
  } else render(root, '');
  return output.join('\n');
}
function insert(doc, page) {
  doc.pages.splice(doc.page, 0, page);
  doc.page++;
}
function content(doc, previous, a, narrow) {
  const page = a.debajo
    ? previous
    : {
        title: a.titulo || '',
        label: a.etiqueta || a.titulo || '',
        items: [],
        ...(narrow ? { compact: { always: true, h: 930 } } : {}),
      };
  const small = page.compact?.always,
    w = small ? 760 : 1200,
    h = small ? page.compact.h || 930 : page.canvasH || 650;
  let y = a.debajo ? (page.responsiveFlow ? h : Math.max(h, page.compact?.h || 0)) + 25 : 52;
  const id = (stem) => {
    let s = stem,
      n = 1;
    while (page.items.some((o) => o.id === s)) s = stem + ++n;
    return s;
  };
  if ('codigo' in a || 'arbol' in a) {
    const isTree = 'arbol' in a,
      body = isTree ? tree(a.arbol) : a.codigo;
    check(typeof body === 'string' && body.trim(), 'Missing code');
    const size = small ? 20 : 23;
    const o = {
      id: id(isTree ? 'arbol' : 'codigo'),
      type: 'code',
      x: 38,
      y,
      w: w - 76,
      h: Math.ceil(84 + size * 1.6 * body.split('\n').length),
      text: body,
      size,
      lang: isTree ? 'Archivos' : a.lenguaje || 'Código',
      dark: !isTree,
    };
    page.items.push(o);
    if (a.linea !== undefined) lines(page, { ...a, en: '@' + o.id });
    y += o.h;
  } else if ('nota' in a) {
    check(typeof a.nota === 'string' && a.nota.trim(), 'Missing note');
    const height =
      80 +
      a.nota
        .split('\n')
        .reduce((n, s) => n + Math.max(1, Math.ceil(s.length / (small ? 38 : 64))), 0) *
        33;
    page.items.push({
      id: id('nota'),
      type: 'note',
      x: 60,
      y,
      w: w - 120,
      h: height,
      size: 24,
      text: a.nota,
      align: 'center',
    });
    y += height;
  } else {
    check(
      typeof a.texto === 'string' && a.texto.trim() && a.texto.length <= 12000,
      'Use a short text'
    );
    let group;
    for (const raw of a.texto.split('\n')) {
      const s = raw.trim();
      if (!s) {
        y += 12;
        continue;
      }
      const isHead = s.startsWith('#'),
        size = isHead ? 27 : 23;
      if (isHead) y += 12;
      const row = {
        id: id('t'),
        type: 'text',
        x: 45,
        y,
        w: w - 90,
        text: s.replace(hashes, ''),
        size,
        weight: isHead ? 700 : 460,
        color: isHead ? '#5242B8' : '#25273E',
      };
      if (isHead) group = row.id;
      if (group) row.section = group;
      const cols = Math.floor((page.responsiveFlow ? 670 : row.w) / (size * 0.64));
      let rows = 1,
        len = 0;
      for (const token of row.text.split(/\s+/u)) {
        if (len + token.length > cols && len) {
          rows++;
          len = 0;
        }
        len += token.length + 1;
      }
      page.items.push(row);
      y += Math.round(size * 1.35 * rows + 17);
    }
  }
  if (small) page.compact.h = Math.max(h, y + 48);
  else {
    page.canvasH = Math.max(h, y + 48);
    if (page.responsiveFlow) page.compact.h = page.canvasH + 400;
    else if (page.compact?.zones) page.compact.h = Math.max(page.compact.h || 930, y + 48);
  }
  if (a.debajo) zoom(page, 'todo');
  else insert(doc, page);
}

export function edit(doc, page, a, narrow, override) {
  check(isObject(a), 'Use an action object');
  const fields = (list) =>
    check(
      Object.keys(a).every((k) => list.split(' ').includes(k)),
      'Unexpected field. Expected ' + list
    );
  for (const field of ['debajo', 'unir', 'vertical'])
    if (field in a) check(typeof a[field] === 'boolean', field + ' must be boolean');
  if ('flujo' in a) {
    fields('flujo enlaces titulo nota vertical etiqueta');
    insert(
      doc,
      flow({
        nodes: a.flujo,
        links: a.enlaces,
        title: a.titulo,
        label: a.etiqueta || a.titulo,
        note: a.nota,
        vertical: a.vertical ?? override,
      })
    );
  } else if ('codigo' in a || 'arbol' in a || 'nota' in a || ('texto' in a && !('en' in a))) {
    fields(
      'titulo etiqueta debajo ' +
        ('codigo' in a
          ? 'codigo lenguaje linea color'
          : 'arbol' in a
            ? 'arbol linea color'
            : 'nota' in a
              ? 'nota'
              : 'texto')
    );
    content(doc, page, a, narrow);
  } else if ('linea' in a) {
    fields('linea en color');
    lines(page, a);
  } else if ('en' in a) {
    fields('en fondo color texto desde alcance');
    style(page, a);
  } else if ('limpia' in a) {
    fields('limpia');
    const o = find(page, a.limpia)[0],
      k = o.label ? 'label' : 'text';
    check(typeof o[k] === 'string' && !['code', 'image'].includes(o.type), 'Select a heading');
    o[k] = o[k].replace(hashes, '');
  } else if ('foco' in a) {
    fields('foco');
    page.focus = [null, '-', ''].includes(a.foco) ? null : find(page, a.foco)[0].id;
  } else if ('zoom' in a) {
    fields('zoom');
    zoom(page, a.zoom);
  } else if ('quita' in a) {
    fields('quita alcance unir');
    remove(page, a);
  } else if ('paso' in a) {
    fields('paso');
    const n = a.paso === 'siguiente' ? doc.page + 1 : a.paso === 'anterior' ? doc.page - 1 : a.paso;
    check(Number.isInteger(n) && n >= 1 && n <= doc.pages.length, 'Page does not exist');
    doc.page = n;
  } else
    throw Error(
      'Unsupported action. Use flujo, en, limpia, foco, linea, zoom, paso, quita, codigo, arbol, texto or nota'
    );
}
