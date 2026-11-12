// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// THE ONE TABLE (ROAD-3494): the assay registers as APKTable 'dronekiln-assay'
// (kiln-table.js on the vendored apk-table, in a stub DOM: apk-table-shim.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { loadApkTable, runInShim, rowsOf } = require('./apk-table-shim.cjs');
const APP = new URL('..', import.meta.url).pathname;

test('the assay is APKTable dronekiln-assay; set + draw lands in the cells', () => {
  const { window, document } = loadApkTable(APP + 'vendor/apk-table/apk-table.js');
  runInShim(window, APP + 'kiln-table.js');
  const metrics = [{ k: 'peak', label: 'Peak', note: 'loudest sample' }, { k: 'key', label: 'Key', note: 'profile' }];
  const assay = window.kilnAssayTable(document.createElement('div'), metrics);
  assert.equal(window.APKTable.get('dronekiln-assay'), assay.table);
  assert.deepEqual(rowsOf(assay.table), [['Peakloudest sample', '—', '—', '—'], ['Keyprofile', '—', '—', '—']]);
  assay.set('key', 'A minor', '—', false, true, 'held', 'keep');
  assay.draw();
  const tr = assay.table.el.querySelector('tbody').children[1];
  assert.equal(tr.children[1].textContent, 'A minor');
  assert.ok(!tr.children[1].classList.contains('pend') && tr.children[2].classList.contains('pend'));
  assert.equal(tr.children[3].children[0].className, 'chip keep');
});

test('index.html loads the vendored table and draws no <table> itself', () => {
  const html = fs.readFileSync(APP + 'index.html', 'utf8');
  // The page's own script lives in js/ (ROAD-3765); it draws no table either.
  const page = html + [...html.matchAll(/<script[^>]* src="(js\/[^"]+)"/g)].map((m) => fs.readFileSync(APP + m[1], 'utf8')).join('\n');
  assert.match(html, /vendor\/apk-table\/apk-table\.js/);
  assert.doesNotMatch(page, /<table|createElement\(['"]table/);
});
