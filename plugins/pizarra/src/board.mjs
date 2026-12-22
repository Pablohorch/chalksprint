import { existsSync, readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { check, demo, transform, validateDoc, validId, MAX_BYTES } from './scene.mjs';
import { summary } from './edits.mjs';

export function atomicWrite(file, data) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 });
    renameSync(tmp, file);
  } catch (e) {
    try {
      unlinkSync(tmp);
    } catch {}
    throw e;
  }
}

export class Board extends EventEmitter {
  constructor(file) {
    super();
    this.setMaxListeners(0);
    this.file = file;
    this.doc = existsSync(file) ? validateDoc(JSON.parse(readFileSync(file, 'utf8'))) : demo();
    this.bytes = Buffer.byteLength(JSON.stringify(this.doc));
    check(this.bytes <= MAX_BYTES, 'Saved session too large');
    this.rev = Date.now();
    this.viewers = new Map();
    this.ids = new Map();
    this.undo = [];
    this.redo = [];
    this.last = Date.now();
    this.metrics = [];
    this.refresh();
  }
  refresh() {
    const { pages, page } = this.doc;
    this.snapshot = {
      rev: this.rev,
      page,
      labels: pages.map((p, i) => p.label || p.title || 'Paso ' + (i + 1)),
      scene: pages[page - 1],
    };
    this.wire = 'data: ' + JSON.stringify(this.snapshot) + '\n\n';
  }
  status() {
    const clients = [...this.viewers.values()].filter((v) => !v.closed);
    const current = clients.filter((v) => v.rev === this.rev);
    const active = current.filter((v) => v.visible);
    return {
      rev: this.rev,
      page: this.doc.page,
      pages: this.doc.pages.length,
      connected: clients.length,
      visible: active.length,
      rendered: current.length,
      pending: clients.filter((v) => v.rev == null).length,
      viewport: active.map((v) => v.viewport),
      warnings: [...new Set(current.flatMap((v) => v.warnings))].slice(0, 12),
    };
  }
  inspect({ detalle, tiempos } = {}) {
    if (tiempos) return { samples: this.metrics.slice(-8) };
    if (!detalle)
      return {
        ...this.status(),
        title: this.snapshot.scene.title,
        items: summary(this.snapshot.scene),
      };
    const result = structuredClone(this.snapshot);
    for (const o of result.scene.items) if (o.type === 'image') delete o.src;
    return result;
  }
  subscribe(id, send) {
    check(validId(id), 'Invalid viewer');
    const client = { seq: -1, send, stamp: Date.now() };
    this.viewers.set(id, client);
    this.last = Date.now();
    send(this.wire);
    return () => {
      if (this.viewers.get(id) === client) this.viewers.delete(id);
    };
  }
  ack({ viewer, rev, seq, visible, closed, viewport, warnings = [], drawMs, markMs }) {
    const c = this.viewers.get(viewer);
    if (!c || !Number.isSafeInteger(seq) || seq <= c.seq || rev !== this.rev) return;
    this.last = Date.now();
    Object.assign(c, {
      rev,
      seq,
      closed: !!closed,
      visible: visible === true,
      stamp: this.last,
      viewport: /^\d{1,6}×\d{1,6}$/.test(viewport) ? viewport : '',
      warnings: Array.isArray(warnings)
        ? warnings.slice(0, 12).map((s) => String(s).slice(0, 120))
        : [],
    });
    const metric = this.metrics.at(-1);
    if (c.visible && !c.closed && metric?.rev === rev) {
      metric.paintMs ??= Math.round((performance.now() - this.started) * 100) / 100;
      if (Number.isFinite(drawMs)) metric.drawMs ??= drawMs;
      if (Number.isFinite(markMs) && markMs >= 0 && markMs <= 300000) metric.markMs = markMs;
    }
    this.emit('receipt');
  }
  wait(rev, ms) {
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.off('receipt', poll);
        resolve(this.status());
      };
      const poll = () => {
        if (this.rev !== rev || this.status().visible) done();
      };
      const timer = setTimeout(done, ms);
      this.on('receipt', poll);
      poll();
    });
  }
  // Synchronous validation and atomic rename make the entire commit indivisible.
  // Never wait for a browser inside this transaction.
  apply(cmd) {
    const start = performance.now();
    let digest;
    if (cmd.uid !== undefined) {
      check(validId(cmd.uid), 'Invalid operation ID');
      digest = createHash('sha256').update(JSON.stringify(cmd)).digest('hex');
      const old = this.ids.get(cmd.uid);
      if (old) {
        check(old.digest === digest, 'Operation ID already in use');
        return { ...old.receipt, repeated: true };
      }
    }
    check(
      cmd.base === undefined || cmd.base === this.rev,
      'Revision changed. Read the current board before retrying.'
    );
    const move = cmd.op === 'undo' || cmd.op === 'redo';
    const [w, h] = (this.status().viewport[0] || '1200×650').split('×').map(Number);
    const next = move ? this[cmd.op].at(-1)?.doc : transform(this.doc, cmd, w < h * 1.1);
    check(next, 'Nothing to ' + cmd.op);
    const bytes = JSON.stringify(next),
      n = Buffer.byteLength(bytes);
    check(n <= MAX_BYTES, 'Board exceeds 16 MB');
    const same = !move && bytes === JSON.stringify(this.doc);
    const left = new Map(this.snapshot.scene.items.map((i) => [i.id, i]));
    const right = new Map(next.pages[next.page - 1].items.map((i) => [i.id, i]));
    const ids = [...new Set([...left.keys(), ...right.keys()])].filter(
      (id) => JSON.stringify(left.get(id)) !== JSON.stringify(right.get(id))
    );
    if (!same) {
      atomicWrite(this.file, bytes);
      const old = { doc: this.doc, bytes: this.bytes };
      if (move) {
        this[cmd.op].pop();
        this[cmd.op === 'undo' ? 'redo' : 'undo'].push(old);
      } else if (
        cmd.op !== 'goto' &&
        !(cmd.op === 'directo' && cmd.acciones.every((a) => 'paso' in a))
      ) {
        this.redo = [];
        this.undo.push(old);
      }
      while (this.undo.length > 40 || this.undo.reduce((n, x) => n + x.bytes, 0) > 48_000_000)
        this.undo.shift();
      this.doc = next;
      this.bytes = n;
      this.rev++;
      this.started = start;
      this.refresh();
      this.metrics.push({
        rev: this.rev,
        commitMs: Math.round((performance.now() - start) * 100) / 100,
      });
      if (this.metrics.length > 150) this.metrics.shift();
      for (const client of this.viewers.values()) if (!client.closed) client.send(this.wire);
      this.emit('receipt');
    }
    this.last = Date.now();
    const receipt = {
      rev: this.rev,
      changed: ids.length,
      ids: ids.slice(0, 12),
      ...(same ? { unchanged: true } : {}),
    };
    if (cmd.uid) {
      this.ids.set(cmd.uid, { digest, receipt });
      if (this.ids.size > 256) this.ids.delete(this.ids.keys().next().value);
    }
    return receipt;
  }
}
