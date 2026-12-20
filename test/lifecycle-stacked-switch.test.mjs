import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const renderer = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'archify', 'renderers', 'lifecycle', 'render-lifecycle.mjs');
const ids = ['queued', 'building', 'verifying', 'ready', 'live'];
const spec = {
  schema_version: 3, diagram_type: 'lifecycle', meta: { title: 'Release', output: 'release.html' }, mainPath: ids,
  states: [...ids, 'cancelled'].map((id) => ({ id, type: id === 'cancelled' ? 'neutral' : 'active', label: id })),
  transitions: [
    ...ids.slice(1).map((to, i) => ({ from: ids[i], to, label: 'next' })),
    { from: 'building', to: 'cancelled', label: 'cancel' },
    { from: 'building', to: 'building', label: 'retry' },
  ],
};

test('ARCHIFY_LAYOUT=stacked reads top to bottom with the initial state first', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'archify-stacked-'));
  try {
    const input = path.join(dir, 'in.json'), output = path.join(dir, 'out.html');
    writeFileSync(input, JSON.stringify(spec));
    execFileSync(process.execPath, [renderer, input, output], { env: { ...process.env, ARCHIFY_LAYOUT: 'stacked' } });
    const html = readFileSync(output, 'utf8');
    const boxes = [...spec.states].map(({ id }) => {
      const node = html.slice(html.indexOf(`data-node-id="${id}"`));
      const rect = node.slice(node.indexOf('<rect'));
      return { id, x: +rect.match(/ x="([\d.]+)"/)[1], y: +rect.match(/ y="([\d.]+)"/)[1] };
    });
    assert.equal(new Set(boxes.map((b) => b.x)).size, 1, 'one column');
    assert.equal(boxes.reduce((a, b) => (b.y < a.y ? b : a)).id, 'queued');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
