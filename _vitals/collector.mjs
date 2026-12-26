import { readFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { isAbsolute } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { gzipSync } from 'node:zlib';

const origin = 'https://udhawan97.github.io';
const steps = { LCP: 100, INP: 10, CLS: 0.01, TTFB: 50 };
const layouts = { mobile: 'Mobile (≤760 CSS px)', desktop: 'Desktop (>760 CSS px)' };
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');

// The client and the report use the same bucket definitions. Serve the whole
// observer in one request, isolated from the site's classic scripts.
export const script = [
  '/*! web-vitals 6.2.3 © Google LLC. Apache-2.0 license at /LICENSE */',
  '(() => {',
  read('vendor/web-vitals-6.2.3.js').split('//# sourceMappingURL=')[0],
  'const steps = ' + JSON.stringify(steps) + ';',
  read('client.js'),
  '})();'
].join('\n');
const compressed = gzipSync(script);
const license = read('vendor/LICENSE');

export function expire(db) {
  db.exec("DELETE FROM bins WHERE day < date('now', '-27 days')");
}

export function collector(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS bins (
    day TEXT, layout TEXT, metric TEXT, bucket INTEGER, n INTEGER,
    PRIMARY KEY(day, layout, metric, bucket)
  ) STRICT, WITHOUT ROWID`);
  expire(db);
  // A single atomic write. No table for individual requests or visitors.
  const increment = db.prepare(`INSERT INTO bins
    SELECT date('now'), ?, key, value, 1 FROM json_each(?) WHERE 1
    ON CONFLICT DO UPDATE SET n = n + 1`);

  return async (req, res) => {
    const end = status => res.writeHead(status).end();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method === 'GET' && req.url === '/LICENSE') {
      return res.writeHead(200, { 'Content-Type': 'text/plain' }).end(license);
    }
    if (req.headers.origin !== origin) return end(403);
    res.setHeader('Access-Control-Allow-Origin', origin);
    if (req.method === 'GET' && req.url === '/v1.js') {
      return res.writeHead(200, {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Content-Encoding': 'gzip', 'Cache-Control': 'public, max-age=3600'
      }).end(compressed);
    }
    if (req.method !== 'POST' || req.url !== '/v1') return end(404);
    if (!/^text\/plain(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'])) return end(415);
    const length = Number(req.headers['content-length']);
    if (!(length > 0 && length <= 96)) return end(413);

    let data;
    try {
      let body = '';
      for await (const chunk of req) body += chunk;
      data = JSON.parse(body);
    } catch {
      return end(400);
    }
    if (typeof data?.layout !== 'string' || !Object.hasOwn(layouts, data.layout)) return end(400);
    const { layout, ...buckets } = data;
    const entries = Object.entries(buckets);
    if (!entries.length || !entries.every(([name, bin]) =>
      Object.hasOwn(steps, name) && Number.isInteger(bin) && bin >= 0 && bin <= 101
    )) return end(400);
    try {
      increment.run(layout, JSON.stringify(buckets));
      return end(204);
    } catch {
      return end(503);
    }
  };
}

export function summary(db) {
  const select = db.prepare(`SELECT bucket, sum(n) AS n FROM bins
    WHERE day >= date('now', '-27 days') AND layout = ? AND metric = ?
    GROUP BY bucket ORDER BY bucket`);
  const rows = [];
  for (const [layout, label] of Object.entries(layouts)) {
    for (const [metric, step] of Object.entries(steps)) {
      const bins = select.all(layout, metric);
      const samples = bins.reduce((total, bin) => total + bin.n, 0);
      let p75 = '—';
      if (samples >= 20) {
        let rank = Math.ceil(samples * 0.75);
        const { bucket } = bins.find(bin => (rank -= bin.n) <= 0);
        const bound = Math.min(bucket, 100) * step;
        p75 = (bucket === 101 ? '> ' : '≤ ') +
          (metric === 'CLS' ? bound.toFixed(2) : bound + ' ms');
      }
      rows.push({ layout: label, metric, samples, p75 });
    }
  }
  return rows;
}

if (import.meta.main) {
  const { VITALS_DB, TLS_KEY, TLS_CERT, HOST = '127.0.0.1', PORT = '8443' } = process.env;
  if (!VITALS_DB || !isAbsolute(VITALS_DB)) throw Error('Set VITALS_DB to a private absolute path');
  process.umask(0o077);
  if (process.argv[2] === 'report') {
    const db = new DatabaseSync(VITALS_DB, { readOnly: true });
    console.log('Last 28 UTC days by layout. p75 requires 20 samples per metric.');
    console.table(summary(db));
    db.close();
  } else {
    const tls = { key: readFileSync(TLS_KEY), cert: readFileSync(TLS_CERT) };
    const db = new DatabaseSync(VITALS_DB);
    const server = createServer({ ...tls, requestTimeout: 10000 }, collector(db));
    server.on('clientError', (_, socket) => socket.destroy());
    server.listen(Number(PORT), HOST);
    setInterval(() => expire(db), 3600000).unref();
  }
}
