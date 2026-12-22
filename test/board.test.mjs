import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Board } from '../plugins/chalksprint/src/board.mjs';
import { demo, validateDoc } from '../plugins/chalksprint/src/scene.mjs';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'chalksprint-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const b = new Board(join(dir, 'session.json'));
  const edit = (...acciones) => b.apply({ op: 'directo', acciones });
  const get = (id) => b.snapshot.scene.items.find((i) => i.id === id);
  return { b, edit, get };
}
const text = (id, text, x, y, color = '#7444AB', weight = 710) => ({
  id,
  type: 'text',
  x,
  y,
  text,
  size: 18,
  w: x > 490 ? 180 : 410,
  weight,
  color,
});
test('all sample pages are valid', () => assert.equal(validateDoc(demo()).pages.length, 5));
test('one batch, one revision. A different rail shade still follows the heading', (t) => {
  const { b, edit, get } = fixture(t);
  b.apply({
    op: 'show',
    items: [
      text('t', '#### Example', 30, 100),
      text('h', 'People', 30, 170),
      text('bullet', '•', 46, 205),
      text('p', 'Reader', 88, 205, '#121212', 400),
      text('main', 'Steps', 30, 260),
      text('mirror', 'Steps', 555, 260),
      { id: 'rail', type: 'line', x: 534, y: 260, x2: 534, y2: 340, color: '#FFDD32' },
      text('s', '1.', 48, 311),
      text('after', 'Tests', 30, 410),
    ],
  });
  const before = b.rev;
  const result = edit(
    { en: 'Steps', color: 'azul' },
    { en: 'People', color: 'negro', fondo: 'amarillo' },
    { limpia: 'Example' }
  );
  assert.equal(result.rev, before + 1);
  for (const id of ['main', 'mirror', 'rail', 's']) assert.equal(get(id).color, '#2264AA');
  for (const id of ['h', 'bullet', 'p']) assert.equal(get(id).shade, '#FFDD32');
  assert.equal(get('after').color, '#7444AB');
  assert.equal(get('t').text, 'Example');
  b.apply({ op: 'undo' });
  assert.equal(get('t').text, '#### Example');
  b.apply({ op: 'redo' });
  assert.equal(get('t').text, 'Example');
});
test('failed action rolls back disk, page and revision', (t) => {
  const { b, edit } = fixture(t);
  edit({ flujo: ['One', 'Two'] });
  const rev = b.rev,
    bytes = readFileSync(b.file);
  assert.throws(
    () => edit({ en: 'One', color: 'red' }, { paso: 1 }, { quita: 'Missing' }),
    /exact match/
  );
  assert.equal(b.rev, rev);
  assert.deepEqual(readFileSync(b.file), bytes);
  assert.equal(b.snapshot.page, 2);
});
test('ambiguous targets require an id', (t) => {
  const { edit, get } = fixture(t);
  edit({ flujo: ['Caché', 'Caché'] });
  assert.throws(() => edit({ en: 'cache', color: 'blue' }), /Ambiguous/);
  edit({ en: '@n2', color: 'blue' });
  assert.equal(get('n2').color, '#2264AA');
  assert.equal(get('n1').color, undefined);
});
test('idempotence, stale revision, persistence and conflict detection', (t) => {
  const { b } = fixture(t),
    base = b.rev;
  const op = { op: 'directo', uid: 'retry-1', base, acciones: [{ texto: 'Hello' }] };
  const r = b.apply(op);
  assert.equal(b.apply(op).rev, r.rev);
  assert.ok(b.apply(op).repeated);
  assert.throws(() => b.apply({ ...op, acciones: [{ nota: 'Other' }] }), /in use/);
  assert.throws(() => b.apply({ ...op, uid: 'retry-2' }), /Revision/);
  assert.deepEqual(new Board(b.file).doc, b.doc);
});
test('connect endpoints, keep diagram above code, highlight a line, focus and zoom', (t) => {
  const { b, edit, get } = fixture(t);
  edit({ flujo: ['Web', 'Cache', 'DB'] }, { quita: 'Cache', unir: true });
  assert.equal(get('e1').to, 'n3');
  assert.equal(get('e2'), undefined);
  const prev = b.snapshot.scene.items;
  edit(
    { codigo: 'a = 3\nprint(a)', lenguaje: 'Python', debajo: true },
    { linea: 2, color: 'orange' },
    { zoom: '@codigo' }
  );
  assert.deepEqual(b.snapshot.scene.items.slice(0, -1), prev);
  assert.deepEqual(get('codigo').lines, [2]);
  assert.equal(get('codigo').zoom, true);
  assert.throws(() => edit({ linea: 7 }), /range/);
  edit({ zoom: 'todo' }, { foco: 'DB' });
  assert.equal(get('codigo').zoom, undefined);
  assert.equal(b.snapshot.scene.focus, 'n3');
});
test('trees and text are data only', (t) => {
  const { edit, get } = fixture(t);
  edit({ arbol: ['app/main.js', 'app/test.js'] });
  assert.match(get('arbol').text, /└─ test.js/);
  edit({ texto: '# Alpha\nSomething\n# Beta\nNext' }, { en: 'Alpha', fondo: 'yellow' });
  assert.equal(get('t2').shade, '#FFDD32');
  assert.equal(get('t3').shade, undefined);
});
test('invalid input never commits', (t) => {
  const { b } = fixture(t);
  for (const bad of [
    { type: 'html' },
    { type: 'path', d: '<svg>' },
    { type: 'image', src: 'https://example.com/a.png' },
    { type: 'text', file: 'abc' },
    { type: 'node', id: '__proto__' },
    { type: 'text', x: Infinity },
    { type: 'edge', from: 'x', to: 'y' },
  ]) {
    assert.throws(() => b.apply({ op: 'show', items: [{ id: 'one', ...bad }] }));
  }
  assert.throws(() => b.apply({ op: 'show', items: [text('a', '1', 0, 0), text('a', '2', 0, 0)] }));
});
test('receipt tracks exact viewer, revision and ordering', async (t) => {
  const { b, edit } = fixture(t);
  const old = b.subscribe('view', () => {}),
    current = b.subscribe('view', () => {});
  old();
  assert.equal(b.status().pending, 1);
  const r = edit({ nota: 'Test' });
  b.ack({ viewer: 'view', rev: r.rev - 1, seq: 1, visible: true });
  b.ack({ viewer: 'view', rev: r.rev, seq: 3, visible: false });
  b.ack({ viewer: 'view', rev: r.rev, seq: 2, visible: true });
  assert.equal(b.status().visible, 0);
  const wait = b.wait(r.rev, 1000);
  b.ack({ viewer: 'view', rev: r.rev, seq: 4, visible: true, markMs: 432 });
  assert.equal((await wait).visible, 1);
  assert.equal(b.metrics.at(-1).markMs, 432);
  current();
  assert.equal(b.status().connected, 0);
});
test('the history stays bounded', (t) => {
  const { b, edit } = fixture(t);
  edit({ flujo: ['A', 'B'] });
  for (let i = 0; i < 60; i++) edit({ en: '@n1', texto: String(i) });
  assert.equal(b.undo.length, 40);
});
