import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { collector, expire, script, summary } from '../_vitals/collector.mjs';
import { readIndex } from './load.mjs';

const origin = 'https://udhawan97.github.io';
const host = 'https://vitals.example';
const startup = readIndex().match(/<script>\s*(\/\/ Self-hosted Web Vitals[\s\S]*?)<\/script>/)[1];
const client = readFileSync(new URL('../_vitals/client.js', import.meta.url), 'utf8');
const disabled = "const vitalsOrigin = ''";

test('production ships with reporting disabled, even if a visitor supplies a host', () => {
  assert.ok(startup.includes(disabled));
  // Anything beyond reading the literal, including a listener or import, must fail.
  runInNewContext(startup, { vitalsOrigin: host, location: { origin, pathname: '/', search: '?vitalsOrigin=' + host } });
});

test('only a visible, eligible production page loads the pinned script after load and idle', () => {
  function boot(url, overrides = {}) {
    let load, idle, asset;
    const win = { PerformanceObserver: {}, requestIdleCallback: fn => { idle = fn; } };
    const context = {
      location: { origin, pathname: '/' }, window: win, self: win, top: win, navigator: {},
      addEventListener(name, fn) { assert.equal(name, 'load'); load = fn; },
      document: { createElement: () => ({ integrity: '' }), head: { append: s => { asset = s; } } },
      requestIdleCallback: win.requestIdleCallback, ...overrides
    };
    runInNewContext(startup.replace(disabled, 'const vitalsOrigin = ' + JSON.stringify(url)), context);
    assert.equal(idle, undefined);
    load?.();
    assert.equal(asset, undefined);
    idle?.();
    return asset;
  }
  for (const invalid of ['http://vitals.example', origin, host + '?x=1', host + '/page']) {
    assert.equal(boot(invalid), undefined);
  }
  for (const skip of [
    { navigator: { globalPrivacyControl: true } }, { navigator: { doNotTrack: '1' } },
    { location: { origin, pathname: '/Orifold/' } }, { location: { origin: host, pathname: '/' } },
    { top: {} }, { document: { hidden: true } }, { window: {} }
  ]) assert.equal(boot(host, skip), undefined);
  const asset = boot(host);
  assert.equal(asset.src, host + '/v1.js');
  assert.equal(asset.integrity, 'sha384-' + createHash('sha384').update(script).digest('base64'));
  assert.equal(asset.crossOrigin, 'anonymous');
  assert.equal(asset.referrerPolicy, 'no-referrer');
  assert.equal(asset.fetchPriority, 'low');
  assert.ok(gzipSync(script).length < 4500);
});

test('only available metric buckets leave the browser, once, on first hide', () => {
  for (const width of [320, 760, 761, 1440]) {
    const calls = [], on = {};
    let hide;
    const document = {
      currentScript: { src: host + '/v1.js' }, visibilityState: 'visible',
      addEventListener(event, fn) { assert.equal(event, 'visibilitychange'); hide = fn; },
      removeEventListener(event, fn) { assert.equal(fn, hide); hide = undefined; }
    };
    const steps = { LCP: 100, INP: 10, CLS: 0.01, TTFB: 50 };
    const webVitals = {};
    for (const metric in steps) webVitals['on' + metric] = fn => { on[metric] = fn; };
    runInNewContext(client, {
      URL, document, steps, webVitals, navigator: {},
      matchMedia(query) { assert.equal(query, '(max-width: 760px)'); return { matches: width <= 760 }; },
      fetch(url, opts) { calls.push({ url: url.href, ...opts }); return Promise.reject(Error('offline')); }
    });
    on.LCP({ value: 2499.99, id: 'private', entries: [{ name: 'private' }] });
    on.TTFB({ value: 60000 });
    on.CLS({ value: 0 });
    on.INP({ value: NaN });
    hide();
    assert.equal(calls.length, 0);
    document.visibilityState = 'hidden';
    hide();
    assert.equal(hide, undefined);
    assert.deepEqual(calls, [{
      url: host + '/v1', method: 'POST', keepalive: true, credentials: 'omit',
      referrerPolicy: 'no-referrer', redirect: 'error',
      body: JSON.stringify({ layout: width <= 760 ? 'mobile' : 'desktop', LCP: 25, TTFB: 101, CLS: 0 })
    }]);
  }
});

test('the collector only stores counts, rejects extra data and exposes no report route', async t => {
  const db = new DatabaseSync(':memory:');
  const server = createServer(collector(db)).listen(0, '127.0.0.1');
  t.after(() => { server.close(); db.close(); });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (body, headers = {}, path = '/v1') => fetch(base + path, {
    method: 'POST', headers: { origin, ...headers }, body
  });
  const bundle = await fetch(base + '/v1.js', { headers: { origin } });
  assert.equal(bundle.headers.get('access-control-allow-origin'), origin);
  assert.equal(await bundle.text(), script);
  const valid = '{"layout":"mobile","CLS":0,"TTFB":10}';
  assert.equal((await post(valid, { origin: host })).status, 403);
  assert.equal((await post(valid, { 'content-type': 'application/json' })).status, 415);
  assert.equal((await post(valid, {}, '/v1?extra=1')).status, 404);
  assert.equal((await post('x'.repeat(97))).status, 413);
  for (const bad of ['null', '{', '[]', '{}', '{"layout":"mobile"}', '{"layout":"tablet","CLS":0}',
    '{"layout":{"toString":1},"CLS":0}', '{"layout":["mobile"],"INP":5}',
    '{"layout":"mobile","CLS":0,"ip":"203.0.113.7"}', '{"layout":"mobile","__proto__":2}',
    ...['-1','102', 'null', '1.1', '"2"', 'true'].map(v => '{"layout":"mobile","CLS":' + v + '}')
  ]) assert.equal((await post(bad)).status, 400, bad);
  assert.equal((await fetch(base + '/report', { headers: { origin } })).status, 404);
  for (let i = 0; i < 2; i++) {
    const response = await post(valid, { 'x-forwarded-for': '203.0.113.7', 'user-agent': 'private' });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('set-cookie'), null);
  }
  assert.deepEqual(db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map(r => r.name), ['bins']);
  const rows = db.prepare('SELECT * FROM bins ORDER BY metric').all();
  assert.equal(rows.length, 2);
  for (const [i, row] of rows.entries()) {
    assert.match(row.day, /^\d{4}-\d\d-\d\d$/);
    assert.deepEqual({ ...row }, {
      day: row.day, layout: 'mobile', metric: ['CLS', 'TTFB'][i], bucket: [0, 10][i], n: 2
    });
  }
});

test('rolling report separates layouts, suppresses sparse p75, and expires idle data', () => {
  const db = new DatabaseSync(':memory:');
  collector(db);
  db.exec(`INSERT INTO bins VALUES
    (date('now','-28 days'), 'mobile', 'LCP', 1, 50),
    (date('now','-27 days'), 'mobile', 'LCP', 25, 15),
    (date('now'), 'mobile', 'LCP', 26, 5),
    (date('now'), 'desktop', 'LCP', 101, 20),
    (date('now'), 'desktop', 'CLS', 10, 20),
    (date('now'), 'desktop', 'INP', 20, 19)`);
  const rows = summary(db);
  assert.equal(rows.length, 8);
  assert.deepEqual(rows.map(r => [r.samples, r.p75]), [
    [20, '≤ 2500 ms'], [0, '—'], [0, '—'], [0, '—'],
    [20, '> 10000 ms'], [19, '—'], [20, '≤ 0.10'], [0, '—']
  ]);
  expire(db);
  assert.equal(db.prepare('SELECT count(*) AS n FROM bins').get().n, 5);
  db.close();
});
