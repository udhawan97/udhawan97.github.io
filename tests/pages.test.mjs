import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { readIndex, root } from './load.mjs';

const html = readIndex();
const workflow = readFileSync(join(root, '.github/workflows/pages.yml'), 'utf8');
const readme = readFileSync(join(root, 'README.md'), 'utf8');

test('portfolio licensing copy is neutral and points to project repositories', () => {
  assert.match(html, /<b>Open-source<\/b> · licenses vary/);
  assert.match(html, /Licenses and reuse terms vary by project\./);
  assert.match(html, /linked repository as the source of truth/);
  assert.doesNotMatch(html, /Apache 2\.0/i);
});

test('the contribution chart is the only remote initial resource and sends no referrer', () => {
  const charts = [...html.matchAll(/<img\b[^>]*src="https:\/\/ghchart\.rshah\.org\/0066d6\/udhawan97"[^>]*>/g)];
  assert.equal(charts.length, 1);
  assert.match(charts[0][0], /referrerpolicy="no-referrer"/);
  assert.match(charts[0][0], /loading="lazy"/);
  const otherResources = html.replace(charts[0][0], '');
  assert.doesNotMatch(
    otherResources,
    /<(?:img|script|iframe|video|audio|source|embed|input|track|object)\b[^>]*\b(?:src|poster|data)=["']https?:\/\//i
  );
  assert.doesNotMatch(otherResources, /\b(?:srcset|imagesrcset)=["'][^"']*https?:\/\//i);
  assert.doesNotMatch(
    otherResources,
    /<link\b(?=[^>]*\brel=["'][^"']*\b(?:stylesheet|preload|modulepreload|prefetch|dns-prefetch|preconnect|icon|manifest)\b)[^>]*\bhref=["']https?:\/\//i
  );
  assert.doesNotMatch(otherResources, /<image\b[^>]*\b(?:href|xlink:href)=["']https?:\/\//i);
  assert.doesNotMatch(otherResources, /@import\s+(?:url\()?\s*["']?https?:\/\//i);
  assert.doesNotMatch(otherResources, /url\(\s*["']?https?:\/\//i);
  assert.match(
    html,
    /<a class="gh-profile-link" href="https:\/\/github\.com\/udhawan97"[^>]+rel="noopener noreferrer"[^>]+referrerpolicy="no-referrer"[^>]+aria-label="View Umang Dhawan's GitHub profile and contribution history"/
  );
});

test('Pages workflow verifies before packaging and cannot auto-deploy', () => {
  assert.match(workflow, /pull_request:/);
  assert.match(workflow, /push:\n\s+branches: \[main\]/);
  assert.match(workflow, /node-version: 26\.4\.0/);
  assert.match(workflow, /persist-credentials: false/);
  assert.match(workflow, /run: node --test/);
  assert.match(workflow, /inputs\.deploy_sha/);
  assert.match(workflow, /git merge-base --is-ancestor "\$actual_sha" origin\/main/);
  assert.match(workflow, /github\.event_name == 'workflow_dispatch'/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /actions\/deploy-pages@[0-9a-f]{40}/);
  assert.ok(
    workflow.indexOf('run: node --test') < workflow.indexOf('actions/upload-pages-artifact@'),
    'the artifact must not be uploaded before tests pass'
  );
  assert.ok(
    workflow.indexOf('actions/upload-pages-artifact@') < workflow.indexOf('actions/deploy-pages@'),
    'deployment must consume the verified artifact'
  );
});

test('delivery runbook keeps cutover and rollback behind explicit authority', () => {
  assert.match(readme, /legacy `main:\/` publisher remains authoritative/i);
  assert.match(readme, /separately authorized cutover window/i);
  assert.match(readme, /known-good SHA/i);
  assert.match(readme, /deploy=true/i);
  assert.match(readme, /does not prove a browser smoke/i);
  assert.match(readme, /No provider setting, deployment, or rollback drill is performed/i);
});


test('a failed chart shows a useful fallback without hiding the profile link', () => {
  const chart = html.match(/<img\b[^>]*src="https:\/\/ghchart\.rshah\.org[^>]*>/)[0];
  const onerror = chart.match(/onerror="([^"]+)"/)[1];
  const parentElement = { hidden: false };
  const fallback = { hidden: true };
  const hint = { hidden: false };
  runInNewContext(`(function () { ${onerror} }).call(image)`, {
    image: { parentElement },
    document: { getElementById: id => ({ 'gh-chart-fallback': fallback, 'gh-chart-hint': hint })[id] },
  });
  assert.equal(parentElement.hidden, true);
  assert.equal(fallback.hidden, false);
  assert.equal(hint.hidden, true);
  assert.match(html, /id="gh-chart-fallback" role="status" hidden/);
  assert.match(html, /Open my GitHub profile above to see contribution history/);
});

test('both portraits use one smaller WebP with a JPEG fallback', () => {
  const pictures = html.match(/<picture>\s*<source type="image\/webp" srcset="assets\/headshot\.webp">\s*<img src="assets\/headshot\.jpg"[^>]*>/g);
  assert.equal(pictures?.length, 2);
  const webp = readFileSync(join(root, 'assets/headshot.webp'));
  assert.equal(webp.toString('ascii', 8, 12), 'WEBP');
  assert.ok(webp.length < readFileSync(join(root, 'assets/headshot.jpg')).length);
});

test('the homepage links to a working newsletter sample outside the product grid', () => {
  const sample = html.match(/<article class="lesson" id="learnings-via-graphics"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(sample);
  assert.match(html, /class="practice-bridge">[\s\S]*?href="#learnings-via-graphics"[^>]*>[\s\S]*?Learnings via Graphics/);
  assert.match(sample, /<fieldset>\s*<legend>[^<]+<\/legend>/);
  assert.match(sample, /class="lesson-answer" role="status" aria-atomic="true"/);
  const choices = [...sample.matchAll(/<label><input type="radio" name="retry"[^>]* id="([^"]+)">/g)];
  assert.deepEqual(choices.map(m => m[1]), ['retry-same', 'retry-new']);
  for (const [, id] of choices) {
    assert.ok(html.includes(`.lesson-example:has(#${id}:checked) .${id}`));
    assert.ok(sample.includes(`<p class="${id}">`));
  }
  assert.match(sample, /One order, 15 posters[\s\S]*?idempotency key[\s\S]*?could get 30 posters/);
  assert.equal((sample.match(/href="#chicago-print"/g) || []).length, 2);
  const repo = 'https://github.com/udhawan97/learnings-via-graphics';
  const current = sample.match(/<!-- latest issue -->([\s\S]*?)<!-- \/latest issue -->/)?.[1];
  const date = current?.match(/<time datetime="(\d{4}-\d\d-\d\d)">/)?.[1];
  assert.ok(date);
  assert.match(current, /<h4>[^<]+<\/h4>/);
  assert.ok(current.includes(`href="${repo}/blob/main/issues/${date}.md"`));
  assert.deepEqual([...sample.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(m => m[1]), [
    repo, repo + '/blob/main/issues/' + date + '.md', repo + '/blob/main/issues/2026-12-23.md'
  ]);
  assert.ok(html.indexOf(sample) < html.indexOf('<div class="ghp-grid">'));
});
