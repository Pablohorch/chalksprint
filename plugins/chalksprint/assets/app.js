import { icon } from './icons.js';
import { render, layout } from './render.js';

const el = (id) => document.getElementById(id);
const board = el('board'),
  root = el('scene'),
  surface = el('surface');
const viewer = crypto.randomUUID?.() || 'visor-' + Math.random().toString(36).slice(2);
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
let data,
  painted,
  warnings = [],
  playing = false,
  timer,
  requestedPage = null;
let frame = layout({}, 1200, 650),
  zoom = 1,
  cx = 600,
  cy = 325;
let connected = false,
  announcement = '';
let mark = null,
  lastMeasurement = '';

document.querySelectorAll('[data-icon]').forEach((button) => icon(button));
if (!document.fullscreenEnabled) el('expand').hidden = true;

function status(message = '') {
  announcement = message;
  el('status').classList.toggle('online', connected && !message);
  const detail = mark ? ' · Esperando el cambio' : lastMeasurement;
  el('status').textContent = message || (connected ? 'En directo' + detail : 'Reconectando');
  el('announcement').textContent = message;
}
function toggleMenu(show) {
  el('panel').hidden = !show;
  el('toggle').setAttribute('aria-expanded', String(show));
  el('toggle').title = show ? 'Ocultar controles' : 'Mostrar controles';
  icon(el('toggle'), show ? 'close' : 'more');
  if (!show) showList(false);
}
function showList(show) {
  el('contents').hidden = !show;
  el('steps').setAttribute('aria-expanded', String(show));
  if (show)
    el('contents').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
}
el('toggle').onclick = () => toggleMenu(el('panel').hidden);
el('steps').onclick = () => showList(el('contents').hidden);
document.addEventListener('pointerdown', (e) => {
  if (!el('panel').hidden && !el('dock').contains(e.target)) toggleMenu(false);
});
document.addEventListener('focusin', (e) => {
  if (!el('panel').hidden && !el('dock').contains(e.target)) toggleMenu(false);
});
async function post(path, payload, keepalive = false) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-ChalkSprint': '1' },
    body: JSON.stringify(payload),
    keepalive,
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || 'Cambio rechazado');
  return result;
}

// Never acknowledge a later snapshot from a callback queued by an older frame.
let seq = 0,
  ticket = 0,
  closed = false;
function ack(rev, visible, drawMs, markMs) {
  if (closed || !data || rev !== data.rev) return;
  post('/ack', {
    viewer,
    rev,
    visible,
    seq: ++seq,
    viewport: innerWidth + '×' + innerHeight,
    warnings,
    drawMs,
    markMs,
  }).catch(() => {
    connected = false;
    status();
  });
}
function afterPaint(rev, started = performance.now()) {
  const token = ++ticket;
  if (document.hidden) {
    ack(rev, false);
    return;
  }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (token !== ticket || data?.rev !== rev || document.hidden || closed) return;
      painted = rev;
      const now = performance.now();
      let elapsed;
      if (mark && mark.rev !== rev && mark.at <= started) {
        if (now - mark.at < 300000) {
          elapsed = Math.round(now - mark.at);
          lastMeasurement =
            ' · Último cambio en ' +
            (elapsed / 1000).toLocaleString('es-ES', { maximumFractionDigits: 2 }) +
            ' s';
        }
        mark = null;
        status();
      }
      ack(rev, true, Math.round((now - started) * 10) / 10, elapsed);
    })
  );
}
function heartbeat() {
  if (!data || closed) return;
  if (document.hidden) ack(data.rev, false);
  else if (data.rev === painted) ack(painted, true);
}
setInterval(heartbeat, 10000);
document.addEventListener('visibilitychange', () => {
  if (data) {
    painted = undefined;
    afterPaint(data.rev);
  }
});
window.addEventListener('pagehide', () => {
  closed = true;
  if (data) post('/ack', { viewer, rev: data.rev, seq: ++seq, closed: true }, true).catch(() => {});
});
window.addEventListener('pageshow', () => {
  closed = false;
  if (data) afterPaint(data.rev);
});

function view() {
  const w = frame.w / zoom,
    h = (frame.h - (frame.cut || 0)) / zoom;
  board.setAttribute('viewBox', [cx - w / 2, cy - h / 2, w, h].join(' '));
  surface.classList.toggle('zoom', zoom > 1);
  el('scale').textContent = Math.round(zoom * 100) + '%';
  el('less').disabled = zoom <= 0.4;
  el('more').disabled = zoom >= 6;
}
function fit() {
  const b = root.getBBox();
  const top = b.height > 0 ? clamp(b.y - 32, 0, 110) : 0;
  zoom = 1;
  cx = frame.w / 2;
  cy = (frame.h + top) / 2;
  frame.cut = top;
  view();
}
function zoomOn(id) {
  const node = Array.from(root.querySelectorAll('[data-item]')).find((g) => g.dataset.item === id);
  if (!node) return fit();
  const box = node.parentElement.getBBox(),
    m = node.parentElement.transform.baseVal.getItem(0).matrix;
  cx = box.x + box.width / 2 + m.e;
  cy = box.y + box.height / 2 + m.f;
  // Account for the unused space around a fitted portrait/landscape SVG.
  const scale = Math.min(
    board.clientWidth / frame.w,
    board.clientHeight / (frame.h - (frame.cut || 0))
  );
  const targetScale = Math.min(
    board.clientWidth / (box.width + 60),
    board.clientHeight / (box.height + 60)
  );
  zoom = clamp(targetScale / scale, 1, 5);
  view();
}
function magnify(mult, x = cx, y = cy) {
  const old = zoom;
  zoom = clamp(zoom * mult, 0.4, 6);
  cx = x + ((cx - x) * old) / zoom;
  cy = y + ((cy - y) * old) / zoom;
  view();
}
function camera(scene) {
  const target = scene.items.find((o) => o.zoom === true);
  fit();
  if (target) return zoomOn(target.id);
  if (scene.scale) magnify(scene.scale);
}
function update(next, resize = false) {
  const started = performance.now(),
    prev = data,
    prior = frame;
  const fresh = layout(next.scene, board.clientWidth, board.clientHeight);
  fresh.cut = prior.cut || 0;
  const reset =
    !prev ||
    prev.page !== next.page ||
    prev.scene.title !== next.scene.title ||
    fresh.w !== prior.w ||
    fresh.h !== prior.h ||
    fresh.small !== prior.small;
  if (!resize || reset) {
    frame = fresh;
    warnings = render(root, next.scene, reset ? null : prev?.scene, frame);
    if (
      reset ||
      next.scene.scale !== prev?.scene.scale ||
      next.scene.viewToken !== prev?.scene.viewToken ||
      next.scene.items.find((o) => o.zoom)?.id !== prev?.scene.items.find((o) => o.zoom)?.id
    )
      camera(next.scene);
    else view();
  }
  if (!resize) {
    if (playing && requestedPage !== next.page) stop();
    requestedPage = null;
    pager(next, prev);
  }
  data = next;
  painted = undefined;
  connected = true;
  if (!resize || !announcement) status();
  afterPaint(next.rev, started);
  if (playing && !resize) schedule();
}
const events = new EventSource('/events?viewer=' + encodeURIComponent(viewer));
events.onopen = () => {
  connected = true;
  status();
};
events.onerror = () => {
  connected = false;
  mark = null;
  status();
  stop();
};
events.onmessage = (event) => {
  try {
    const next = JSON.parse(event.data);
    if (next.scene) update(next);
  } catch (error) {
    connected = false;
    painted = undefined;
    status('No se pudo mostrar el paso. Vuelve a abrir la pizarra.');
    console.error(error);
  }
};
new ResizeObserver(() => {
  if (data) update(data, true);
}).observe(board);

function pager(next, prev) {
  const { labels, page } = next;
  el('steps').disabled = false;
  el('subject').textContent = next.scene.title || '';
  el('counter').textContent = page + ' / ' + labels.length;
  el('label').textContent = labels[page - 1];
  el('prev').disabled = page === 1;
  el('next').disabled = page === labels.length;
  el('play').disabled = labels.length < 2;
  if (prev?.page === page && JSON.stringify(prev.labels) === JSON.stringify(labels)) return;
  el('contents').replaceChildren();
  labels.forEach((s, i) => {
    const button = document.createElement('button'),
      n = document.createElement('b');
    n.textContent = String(i + 1);
    button.append(n, s);
    button.setAttribute('aria-pressed', String(i + 1 === page));
    button.onclick = () => {
      toggleMenu(false);
      change(i + 1);
    };
    el('contents').append(button);
  });
}
async function change(page, auto = false) {
  if (!auto) stop();
  if (
    !data ||
    page < 1 ||
    page > data.labels.length ||
    page === data.page ||
    requestedPage !== null
  )
    return;
  requestedPage = page;
  try {
    await post('/command', { op: 'goto', page, base: data.rev });
  } catch (e) {
    requestedPage = null;
    status(e.message);
    stop();
  }
}
function stop() {
  clearTimeout(timer);
  playing = false;
  el('play').title = 'Reproducir pasos';
  icon(el('play'), 'play');
}
function schedule() {
  clearTimeout(timer);
  if (data.page === data.labels.length) {
    stop();
    return;
  }
  timer = setTimeout(() => change(data.page + 1, true), 6200);
}
el('play').onclick = () => {
  if (playing) return stop();
  playing = true;
  el('play').title = 'Pausar';
  icon(el('play'), 'pause');
  toggleMenu(false);
  if (data.page === data.labels.length) change(1, true);
  else schedule();
};
el('prev').onclick = () => change(data.page - 1);
el('next').onclick = () => change(data.page + 1);
el('expand').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    toggleMenu(false);
  } catch {
    status('Usa la pantalla completa del navegador.');
  }
};
document.addEventListener('fullscreenchange', () => {
  el('expand').title = document.fullscreenElement
    ? 'Salir de pantalla completa'
    : 'Pantalla completa (F)';
  icon(el('expand'), document.fullscreenElement ? 'collapse' : 'expand');
});
el('fit').onclick = el('scale').onclick = fit;
el('more').onclick = () => magnify(1.25);
el('less').onclick = () => magnify(0.8);
function local(x, y) {
  return new DOMPoint(x, y).matrixTransform(board.getScreenCTM().inverse());
}
surface.addEventListener(
  'wheel',
  (e) => {
    if (!data) return;
    e.preventDefault();
    const p = local(e.clientX, e.clientY);
    magnify(Math.exp(-clamp(e.deltaY, -80, 80) * 0.005), p.x, p.y);
  },
  { passive: false }
);

// Gestures affect just this viewer. No input event can edit an item.
const contacts = new Map();
function fingers() {
  const [a, b] = contacts.values();
  if (!b) return a;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
}
surface.onpointerdown = (e) => {
  if (!data || e.button !== 0 || contacts.size > 1) return;
  contacts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  surface.setPointerCapture(e.pointerId);
};
surface.onpointermove = (e) => {
  if (!contacts.has(e.pointerId)) return;
  const prior = fingers();
  contacts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const now = fingers(),
    k = board.getScreenCTM().a;
  if (prior.d && now.d) {
    const pt = local(prior.x, prior.y);
    magnify(now.d / prior.d, pt.x, pt.y);
  }
  if (zoom > 1 && k > 0) {
    cx -= (now.x - prior.x) / k;
    cy -= (now.y - prior.y) / k;
    view();
  }
};
surface.onpointerup =
  surface.onpointercancel =
  surface.onlostpointercapture =
    (e) => contacts.delete(e.pointerId);
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || !data) return;
  switch (e.key.toLowerCase()) {
    case 'escape':
      toggleMenu(false);
      stop();
      break;
    case 'm':
      if (!e.repeat && connected && !playing) {
        mark = { rev: data.rev, at: performance.now() };
        status();
      }
      break;
    case 'arrowleft':
      change(data.page - 1);
      break;
    case 'arrowright':
      change(data.page + 1);
      break;
    case '0':
      fit();
      break;
    case '+':
    case '=':
      magnify(1.25);
      break;
    case '-':
      magnify(0.8);
      break;
    case 'f':
      if (!el('expand').hidden) el('expand').click();
      break;
    default:
      return;
  }
  e.preventDefault();
});
