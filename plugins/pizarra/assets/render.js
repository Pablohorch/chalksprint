import { drawIcon } from './icons.js';
const NS = 'http://www.w3.org/2000/svg';
const sans = 'system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
const fonts = {
  mono: 'Menlo, Monaco, Consolas, monospace',
  hand: '"Chalkboard SE", "Bradley Hand", cursive',
  sans,
};
const ctx = document.createElement('canvas').getContext('2d');
const ink = '#24263f',
  muted = '#646981',
  accent = '#6248e7';
export function svg(parent, tag, attributes = {}, txt) {
  const child = document.createElementNS(NS, tag);
  Object.entries(attributes).forEach(([k, v]) => {
    if (v != null) child.setAttribute(k, v);
  });
  if (txt != null) child.textContent = txt;
  parent.append(child);
  return child;
}
function paint(c, def) {
  return (typeof c === 'string' &&
    /^(#[0-9a-f]{3,8}|[a-z]{1,24})$/i.test(c) &&
    CSS.supports('color', c)) ||
    c === 'none'
    ? c
    : def;
}
function measure(str, size, weight, font) {
  ctx.font = weight + ' ' + size + 'px ' + font;
  return ctx.measureText(str).width;
}
function wrap(str, max, size, weight, font) {
  const lines = [];
  for (const line of str.split('\n')) {
    if (!max || measure(line, size, weight, font) <= max) {
      lines.push(line);
      continue;
    }
    let buffer = '';
    for (const word of line.split(' ')) {
      if (buffer && measure(buffer + ' ' + word, size, weight, font) > max) {
        lines.push(buffer);
        buffer = '';
      }
      buffer += (buffer ? ' ' : '') + word;
    }
    lines.push(buffer);
  }
  return lines;
}
function text(g, x, y, txt, size = 24, color = ink, weight = 500, anchor = 'start', font = sans) {
  return svg(
    g,
    'text',
    {
      x,
      y,
      fill: color,
      'font-family': font,
      'font-size': size,
      'font-weight': weight,
      'text-anchor': anchor,
      'xml:space': 'preserve',
      style: 'white-space:pre',
    },
    txt
  );
}
function fit(g, x, y, txt, size, max, weight, color, anchor = 'start', font = sans, min = 14) {
  const ideal = measure(txt, size, weight, font);
  return text(
    g,
    x,
    y,
    txt,
    Math.max(min, Math.min(size, (size * max) / (ideal || 1))),
    color,
    weight,
    anchor,
    font
  );
}
function rect(g, x, y, w, h, r, fill, stroke = 'none', width = 1) {
  return svg(g, 'rect', { x, y, width: w, height: h, rx: r, fill, stroke, 'stroke-width': width });
}
function shape(g, d, color, width, fill = 'none', dash = false) {
  return svg(g, 'path', {
    d,
    fill,
    stroke: color,
    'stroke-width': width,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'stroke-dasharray': dash ? '10 10' : undefined,
  });
}
export function geometry(o) {
  const x = o.x || 0,
    y = o.y || 0;
  let w = o.w || 190,
    h = o.h || 92;
  if (o.type === 'icon') {
    w = o.w || 110;
    h = w;
  }
  if (o.type === 'code') {
    w = o.w || 560;
    h =
      o.h ||
      Math.ceil(79 + (o.text || '').split('\n').length * (o.lineHeight || (o.size || 20) * 1.6));
  }
  if (o.type === 'note') {
    w = o.w || 310;
    h = o.h || 190;
  }
  if (o.type === 'text') {
    w = o.w || 0;
    h = o.h || o.size || 26;
  }
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}
function anchor(o, tx, ty, extra) {
  const { w, h, cx, cy } = geometry(o),
    dx = tx - cx,
    dy = ty - cy;
  const dist = Math.hypot(dx, dy) || 1;
  const ratio =
    o.type === 'icon' || o.type === 'ellipse'
      ? 1 / (Math.hypot(dx / (w / 2), dy / (h / 2)) || 1)
      : Math.min(w / 2 / Math.max(0.001, Math.abs(dx)), h / 2 / Math.max(0.001, Math.abs(dy)));
  return { x: cx + dx * (ratio + extra / dist), y: cy + dy * (ratio + extra / dist) };
}
function connection(g, o, all) {
  let a = { x: o.x || 0, y: o.y || 0 },
    b = { x: o.x2 || 0, y: o.y2 || 0 };
  const source = all.get(o.from),
    dest = all.get(o.to);
  if (o.type === 'edge') {
    const s = geometry(source),
      t = geometry(dest);
    a = { x: s.cx, y: s.cy };
    b = { x: t.cx, y: t.cy };
  }
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy) || 1;
  const c = {
    x: (a.x + b.x) / 2 - (dy * (o.bend || 0)) / len,
    y: (a.y + b.y) / 2 + (dx * (o.bend || 0)) / len,
  };
  if (o.type === 'edge') {
    a = anchor(source, c.x, c.y, o.gap ?? 9);
    b = anchor(dest, c.x, c.y, o.gap ?? 9);
  }
  const color = paint(o.color, accent),
    thickness = o.width || 3.5;
  shape(
    g,
    'M' + a.x + ' ' + a.y + ' Q' + c.x + ' ' + c.y + ' ' + b.x + ' ' + b.y,
    color,
    thickness,
    'none',
    o.dash
  );
  if (o.type !== 'line' && o.arrow !== false) {
    const angle = Math.atan2(b.y - c.y, b.x - c.x),
      r = 9 + thickness * 1.35;
    const point = (t) => [b.x - r * Math.cos(angle + t), b.y - r * Math.sin(angle + t)].join(' ');
    shape(g, 'M' + point(-0.55) + ' L' + b.x + ' ' + b.y + ' L' + point(0.55), color, thickness);
  }
  if (o.label) {
    const cx = (a.x + b.x + 2 * c.x) / 4,
      cy = (a.y + b.y + 2 * c.y) / 4;
    const size = o.size || 20,
      w = measure(o.label, size, 660, sans) + 29,
      h = size + 17;
    rect(
      g,
      cx - w / 2,
      cy - h / 2,
      w,
      h,
      h / 2,
      paint(o.fill, '#ffffff'),
      paint(o.stroke, color),
      1.6
    );
    text(g, cx, cy + size * 0.35, o.label, size, color, 660, 'middle');
  }
}
function syntax(t, line, dark) {
  const tokens =
    /(#[^\n]*|\/\/.*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:if|elif|else|def|from|import|in|return|for|while|let|const|function|var|await|async|class|new|true|false|True|False|None|null|try|except|of|break|continue|and|or|not|export|yield|SELECT|WHERE|FROM|JOIN|ON|AS)\b|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_]\w*(?=\())/g;
  const palette = dark
    ? ['#a1a8c0', '#8fe0bc', '#ffbf80', '#92cafa', '#c3a6ff']
    : ['#747891', '#087664', '#bb4d10', '#185ba3', '#7139c9'];
  let last = 0;
  for (const m of line.matchAll(tokens)) {
    if (last < m.index) t.append(line.substring(last, m.index));
    const s = m[0],
      k = /^(#|\/\/)/.test(s)
        ? 0
        : /^["']/.test(s)
          ? 1
          : /^\d/.test(s)
            ? 2
            : line[m.index + s.length] === '('
              ? 3
              : 4;
    svg(t, 'tspan', { fill: palette[k] }, s);
    last = m.index + s.length;
  }
  t.append(line.slice(last));
}
function code(g, o, warnings) {
  const { x, y, w, h } = geometry(o),
    lines = (o.text || '').replace(/\t/g, '    ').split('\n');
  const dark = o.dark !== false,
    fg = dark ? '#f7f7ff' : ink,
    bg = dark ? '#24243e' : '#ffffff',
    lineColor = dark ? '#494960' : '#e2e2f1';
  const font = fonts.mono,
    gap = o.lineHeight || (o.size || 20) * 1.6;
  let size = o.size || 20;
  const maxWidth = Math.max(...lines.slice(0, 1000).map((l) => measure(l, size, 500, font)));
  if (maxWidth > w - 76) size = Math.max(12, ((w - 76) * size) / maxWidth);
  rect(g, x, y, w, h, 17, bg, paint(o.stroke, lineColor), 1.4);
  text(g, x + 21, y + 32, '‹/›', 22, dark ? '#ad9afa' : accent, 700, 'start', font);
  fit(g, x + 77, y + 31, o.lang || 'Código', 17, w - 93, 560, fg);
  shape(g, 'M' + x + ' ' + (y + 48) + 'h' + w, lineColor, 1);
  lines.slice(0, 1000).forEach((line, i) => {
    const top = y + 61 + i * gap,
      active = o.lines?.includes(i + 1);
    const group = svg(g, 'g', { 'data-line': i + 1 });
    rect(
      group,
      x + 10,
      top,
      w - 20,
      gap,
      7,
      active ? (dark ? '#413963' : '#f2efff') : 'transparent',
      active ? paint(o.color, dark ? '#bca4ff' : accent) : 'none',
      2
    );
    text(
      group,
      x + 43,
      top + gap / 2 + size * 0.33,
      String(i + 1),
      size * 0.78,
      active ? fg : dark ? '#a1a3b9' : muted,
      500,
      'end',
      font
    );
    const t = text(group, x + 60, top + gap / 2 + size * 0.33, '', size, fg, 500, 'start', font);
    syntax(t, line, dark);
    if (t.getComputedTextLength() > w - 76 && !warnings.includes(o.id + ': línea larga'))
      warnings.push(o.id + ': línea larga');
  });
  if (61 + lines.length * gap > h || lines.length > 1000)
    warnings.push(o.id + ': demasiadas líneas');
}
function paragraph(g, o, x, y, w, warnings) {
  const size = o.size || 26,
    family = Object.hasOwn(fonts, o.font) ? fonts[o.font] : sans;
  const weight = o.weight || 500,
    anchor = { center: 'middle', right: 'end' }[o.align] || 'start';
  const lines = wrap(o.text || '', w, size, weight, family);
  const tx = anchor === 'middle' ? x + w / 2 : anchor === 'end' ? x + w : x;
  const nodes = lines.map((s, i) =>
    text(
      g,
      tx,
      y + size * 0.85 + i * (o.lineHeight || size * 1.29),
      s,
      size,
      paint(o.color, ink),
      weight,
      anchor,
      family
    )
  );
  // Canvas and SVG optical sizing can differ in WebKit. Measure the actual
  // paragraph after insertion; preserve its baselines and uniform font size.
  if (w > 0) {
    const wide = nodes.reduce((max, n) => Math.max(max, n.getComputedTextLength()), 0);
    if (wide > w) {
      const adjusted = Math.max(size * 0.9, (size * (w - 1.5)) / wide);
      for (const node of nodes) node.setAttribute('font-size', adjusted);
    }
  }
  lines.forEach((s, i) => {
    const node = nodes[i];
    if (
      typeof o.ring === 'string' &&
      o.ring &&
      s.includes(o.ring) &&
      node.getNumberOfChars() >= s.indexOf(o.ring) + o.ring.length
    ) {
      const start = s.indexOf(o.ring),
        a = node.getStartPositionOfChar(start),
        b = node.getEndPositionOfChar(start + o.ring.length - 1);
      const x = (a.x + b.x) / 2,
        y = a.y - size * 0.33,
        rx = (b.x - a.x) / 2 + size * 0.29,
        ry = size * 0.79;
      const loop = svg(g, 'g', { transform: 'translate(' + x + ' ' + y + ') rotate(-4)' });
      const line = shape(
        loop,
        'M .27 -1 C 1.15 -.93 1.3 .42 .67 .84 C .18 1.2 -.99 1.11 -1 .05 C -1 -.88 -.48 -1.03 .43 -.97',
        paint(o.ringColor, accent),
        3.7
      );
      line.setAttribute('transform', 'scale(' + rx + ' ' + ry + ')');
      line.setAttribute('vector-effect', 'non-scaling-stroke');
    }
    if (w > 0 && node.getComputedTextLength() > w + 4)
      warnings.push(o.id + ': el texto excede el ancho');
  });
}
export function item(g, o, all = new Map(), warnings = []) {
  const { x, y, w, h, cx, cy } = geometry(o),
    color = paint(o.color, accent),
    stroke = paint(o.stroke, color);
  if (o.opacity != null) g.setAttribute('opacity', Math.max(0, Math.min(1, o.opacity)));
  if (o.rotate) g.setAttribute('transform', 'rotate(' + o.rotate + ' ' + cx + ' ' + cy + ')');
  switch (o.type) {
    case 'edge':
    case 'line':
    case 'arrow':
      connection(g, o, all);
      break;
    case 'icon':
      if (!drawIcon(g, o.icon, x, y, w, paint(o.color, ink)))
        warnings.push(o.id + ': icono desconocido');
      if (o.label)
        text(
          g,
          cx,
          y + h + (o.size || 23) * 1.12,
          o.label,
          o.size || 23,
          paint(o.color, ink),
          660,
          'middle'
        );
      break;
    case 'node': {
      const fill = paint(o.fill, '#f1eeff');
      rect(g, x, y, w, h, o.r ?? 18, fill, stroke, o.width ?? 2.3);
      const shift = o.icon ? 52 : 0;
      if (o.icon && !drawIcon(g, o.icon, x + 10, cy - 24, 48, stroke))
        warnings.push(o.id + ': icono desconocido');
      fit(
        g,
        cx + shift / 2,
        cy + (o.sub ? -3 : 8),
        o.label || o.text || '',
        o.size || 24,
        w - 24 - shift,
        650,
        paint(o.color, ink),
        'middle'
      );
      if (o.sub) fit(g, cx + shift / 2, cy + 24, o.sub, 17, w - 24 - shift, 450, muted, 'middle');
      break;
    }
    case 'box':
    case 'ellipse': {
      const fill = paint(o.fill, 'none'),
        thick = o.width || 3;
      const node =
        o.type === 'box'
          ? rect(g, x, y, w, h, o.r ?? 10, fill, stroke, thick)
          : svg(g, 'ellipse', {
              cx,
              cy,
              rx: w / 2,
              ry: h / 2,
              stroke,
              fill,
              'stroke-width': thick,
            });
      if (o.dash) node.setAttribute('stroke-dasharray', '9 8');
      break;
    }
    case 'path':
      shape(g, o.d, stroke, o.width || 3, paint(o.fill, 'none'), o.dash).setAttribute(
        'transform',
        'translate(' + x + ' ' + y + ')'
      );
      break;
    case 'pen': {
      const pts = o.points.map((p) => [p[0] + x, p[1] + y]);
      shape(g, 'M' + pts.join('L') + (pts.length === 1 ? 'l.1 .1' : ''), color, o.width || 4);
      break;
    }
    case 'image': {
      const img = svg(g, 'image', {
        x,
        y,
        width: w,
        height: h,
        preserveAspectRatio: 'xMidYMid meet',
        href: o.src,
      });
      img.addEventListener('error', () => {
        warnings.push(o.id + ': no se pudo mostrar la imagen');
      });
      if (o.caption) fit(g, cx, y + h + 24, o.caption, 18, w, 490, muted, 'middle');
      break;
    }
    case 'code':
      code(g, o, warnings);
      break;
    case 'text':
      paragraph(g, o, x, y, w, warnings);
      break;
    case 'note': {
      rect(g, x + 3, y + 5, w, h, 7, '#29203a0d');
      rect(g, x, y, w, h, 7, paint(o.fill, '#fff2b3'), paint(o.stroke, '#edd97e'), 1);
      if (o.tape !== false)
        rect(g, cx - 43, y - 10, 86, 22, 2, '#d7c6f7ba').setAttribute(
          'transform',
          'rotate(-3 ' + cx + ' ' + y + ')'
        );
      if (o.label) fit(g, x + 21, y + 39, o.label, 22, w - 40, 680, paint(o.color, ink));
      const copy = svg(g, 'g');
      paragraph(copy, { size: 21, ...o }, x + 21, y + (o.label ? 56 : 24), w - 42, warnings);
      if (!o.label && o.align === 'center') {
        const b = copy.getBBox();
        copy.setAttribute('transform', 'translate(0 ' + Math.max(0, cy - b.y - b.height / 2) + ')');
      }
      if (g.getBBox().y + g.getBBox().height > y + h + 8)
        warnings.push(o.id + ': la nota necesita más altura');
      break;
    }
  }
}
function highlight(g, target, offset) {
  const b = target.getBBox();
  const el = rect(
    g,
    b.x - 9 + offset[0],
    b.y - 9 + offset[1],
    b.width + 18,
    b.height + 18,
    16,
    'none',
    '#ed633e',
    4
  );
  el.setAttribute('pointer-events', 'none');
}
export function layout(scene, width, height) {
  const small = scene.compact && (scene.compact.always || width / height < 1.17);
  return small
    ? { w: 760, h: scene.compact.h || 930, zones: scene.compact.zones || [], small: true }
    : { w: 1200, h: scene.canvasH || 650, zones: [], small: false };
}
export function translate(frame, p, inverse = false) {
  for (const [x, y, w, h, dx, dy] of frame.zones) {
    const l = x + (inverse ? dx : 0),
      t = y + (inverse ? dy : 0);
    if (p.x >= l && p.x < l + w && p.y >= t && p.y < t + h) return inverse ? [-dx, -dy] : [dx, dy];
  }
  return [0, 0];
}
// SVG slots retain identity across patches. An edge also depends on the geometry of
// both endpoints. Measurements for unchanged items never need another layout pass.
const caches = new WeakMap();
function signature(o, all) {
  if (o.type === 'edge')
    return JSON.stringify([
      o,
      geometry(all.get(o.from)),
      geometry(all.get(o.to)),
      all.get(o.from).type,
      all.get(o.to).type,
    ]);
  return JSON.stringify(o);
}
function heading(head, scene, frame) {
  const warnings = [];
  head.replaceChildren();
  // The lesson title belongs to the tab and the hidden menu. Keep only the
  // explanatory body and optional subtitle on the presentation surface.
  if (frame.small && scene.subtitle) {
    const lines = wrap(scene.subtitle, frame.w - 80, 22, 440, sans);
    if (lines.length > 2) warnings.push('Acorta el subtítulo');
    lines.forEach((s, i) => text(head, 40, 102 + i * 28, s, 22, muted, 440));
  } else if (scene.subtitle) {
    const sub = fit(head, 40, 107, scene.subtitle, 23, 1120, 440, muted);
    if (sub.getComputedTextLength() > frame.w - 74) warnings.push('Acorta el subtítulo');
  }
  return warnings;
}
function makeSlot(layer, o, all, frame) {
  const warnings = [];
  const slot = svg(layer, 'g'),
    group = svg(slot, 'g', { 'data-item': o.id });
  item(group, o, all, warnings);
  const bounds = slot.getBBox();
  const [dx, dy] = translate(frame, {
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2,
  });
  slot.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')');
  const box = {
    x: bounds.x + dx,
    y: bounds.y + dy,
    x2: bounds.x + dx + bounds.width,
    y2: bounds.y + dy + bounds.height,
  };
  if (box.x < -1 || box.y < -1 || box.x2 > frame.w + 1 || box.y2 > frame.h + 1)
    warnings.push(o.id + ': fuera del lienzo');
  return { slot, group, offset: [dx, dy], box, warnings };
}
function shade(group, o, box) {
  if (!o.shade) return;
  const key = o.cluster || o.id;
  const prev = group.get(key);
  if (!prev) group.set(key, { ...box, fill: paint(o.shade, '#ffdf40') });
  else {
    prev.x = Math.min(prev.x, box.x);
    prev.y = Math.min(prev.y, box.y);
    prev.x2 = Math.max(prev.x2, box.x2);
    prev.y2 = Math.max(prev.y2, box.y2);
  }
}
// One shared scene can be wide in a standalone browser and tall in a split pane.
function projectFlow(items) {
  const nodes = items.filter((o) => o.type === 'node' && /^n[1-4]$/.test(o.id));
  return items.map((o) => {
    const i = nodes.indexOf(o);
    if (i >= 0)
      return {
        ...o,
        x: 184,
        w: 392,
        y: nodes.length === 1 ? 408 : Math.round(160 + (512 * i) / (nodes.length - 1)),
      };
    if (o.type === 'note' && o.id === 'nota' && o.y < 650)
      return { ...o, x: 65, y: 840, w: 630, h: 160 };
    if (o.y >= 650 && ['code', 'note', 'text'].includes(o.type))
      return { ...o, y: o.y + 400, w: 760 - 2 * o.x };
    return o;
  });
}
export function render(root, scene, previous, frame) {
  if (frame.small && scene.responsiveFlow) scene = { ...scene, items: projectFlow(scene.items) };
  const name = scene.title || scene.label || 'Pizarra inteligente';
  const pageTitle = name === 'Pizarra inteligente' ? name : name + ' · Pizarra inteligente';
  if (document.title !== pageTitle) document.title = pageTitle;
  root.parentNode.setAttribute('aria-label', name);
  const all = new Map(scene.items.map((o) => [o.id, o]));
  let cache = caches.get(root);
  const frameKey = JSON.stringify([frame.w, frame.h, frame.small, frame.zones]);
  if (!previous || !cache || cache.frameKey !== frameKey) {
    root.replaceChildren();
    cache = {
      head: svg(root, 'g'),
      shade: svg(root, 'g', { 'data-shades': '' }),
      layer: svg(root, 'g'),
      top: svg(root, 'g'),
      items: new Map(),
      frameKey,
    };
    caches.set(root, cache);
  }
  if (
    !previous ||
    !cache.heading ||
    previous.title !== scene.title ||
    previous.subtitle !== scene.subtitle
  )
    cache.heading = heading(cache.head, scene, frame);
  const warnings = cache.heading.slice();
  const next = new Map(),
    shades = new Map(),
    ordered = [];
  const rows = [
    ...scene.items.filter((el) => el.type === 'edge'),
    ...scene.items.filter((el) => el.type !== 'edge'),
  ];
  for (const o of rows) {
    if (o.wideOnly && frame.small) continue;
    const key = signature(o, all);
    let slot = cache.items.get(o.id);
    if (!slot || key !== slot.key) {
      slot?.slot.remove();
      slot = makeSlot(cache.layer, o, all, frame);
      slot.key = key;
    }
    next.set(o.id, slot);
    ordered.push(slot.slot);
    warnings.push(...slot.warnings);
    shade(shades, o, slot.box);
  }
  for (const [id, entry] of cache.items) if (!next.has(id)) entry.slot.remove();
  for (let i = 0; i < ordered.length; i++) {
    const ref = cache.layer.children[i];
    if (ref !== ordered[i]) cache.layer.insertBefore(ordered[i], ref || null);
  }
  cache.items = next;
  cache.shade.replaceChildren();
  for (const [id, b] of shades) {
    const r = rect(cache.shade, b.x - 6, b.y - 4, b.x2 - b.x + 12, b.y2 - b.y + 8, 5, b.fill);
    r.setAttribute('data-shade', id);
  }
  cache.top.replaceChildren();
  const target = next.get(scene.focus);
  if (target) highlight(cache.top, target.group, target.offset);
  return [...new Set(warnings)];
}
