import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latestDate, readNewsletterFile, renderIssue } from '../_scripts/sync-issue.mjs';
import { readIndex } from './load.mjs';

const dated = day => '[Issue](issues/' + day + '.md)';
const html = readIndex().replace(/<time datetime="\d{4}-\d\d-\d\d">/, '<time datetime="2026-11-15">');
const issue = `# No reply. Should you send it again?

## Everyday life · Who’s picking up the posters?

[Check-back brief](../editions/2026-11-27-check-back/brief.md)

**Which question would catch a mix-up?**

- **A.** Did you get my text?
- **B.** How many posters are you picking up, and when?

Jo says, “Fifty at 4:30.” Say your next line out loud.

<details>
<summary>Compare your line</summary>

**B.** Check what Jo heard.

- You: “Fifteen, one-five, not fifty.”
- Jo: “Fifteen posters at 4:30 today.”

</details>`;

test('select the newest common publication, not a draft, edition, image or archive-only link', () => {
  const both = [dated('2026-12-23'), '[Old](./issues/2026-11-15.md)', '![art](issues/2030-01-01.md)'].join('\n');
  assert.equal(latestDate(both + '\n' + dated('2026-12-25'), dated('2026-12-26') + '\n' + both), '2026-12-23');
  assert.throws(() => latestDate('[Brief](editions/new/brief.md)', both));
  assert.throws(() => latestDate(dated('2026-02-30'), dated('2026-02-30')));
});

test('the complete prompt precedes a separate answer, with no change outside the issue', () => {
  const updated = renderIssue(html, '2026-12-23', issue);
  const block = /<!-- latest issue -->[\s\S]*?<!-- \/latest issue -->/;
  assert.equal(html.replace(block, ''), updated.replace(block, ''));
  const [preview, answer] = updated.match(block)[0].split('<summary>Check your answer</summary>');
  assert.match(preview, /December 23, 2026/);
  assert.match(preview, /issues\/2026-12-23\.md/);
  assert.match(preview, /Which question[\s\S]*?A\. Did you[\s\S]*?B\. How many[\s\S]*?Fifty at 4:30/);
  assert.doesNotMatch(preview, /Fifteen, one-five|brief\.md/);
  assert.match(answer, /Check what Jo heard[\s\S]*?Fifteen, one-five/);
  assert.equal(renderIssue(updated, '2026-12-23', issue), updated);
  assert.ok(renderIssue(updated, '2026-12-23', issue.replace('Check what', 'Confirm what')).includes('Confirm what'));
});

test('a new free-response puzzle replaces the old one without importing HTML, links or replacement syntax', () => {
  const question = `# A hill & a map

## Everyday life · Read the hill

![Climbs](../map.svg)

Which path is gentler?

<details>
<summary>Check</summary>

B <script>alert(1)</script> [See why](https://example.org) $& $' $$

</details>`;
  const updated = renderIssue(renderIssue(html, '2026-12-23', issue), '2027-01-01', question);
  assert.ok(updated.includes('A hill &amp; a map'));
  assert.ok(updated.includes("B &lt;script&gt;alert(1)&lt;/script&gt; See why $&amp; $' $$"));
  assert.doesNotMatch(updated, /example\.org|Fifty at 4:30|map\.svg/);
  assert.equal(updated.split('<!-- latest issue -->').length, 2);
});

test('skip image-only answers and use the next complete written puzzle', () => {
  const visual = issue.split('</summary>')[0] + '</summary>\n![the answer](answer.svg)\n</details>';
  assert.throws(() => renderIssue(html, '2026-12-23', visual), /No complete/);
  const updated = renderIssue(html, '2026-12-23', visual + '\n\n' + issue.slice(issue.indexOf('## ')));
  assert.ok(updated.includes('Fifteen, one-five'));
  assert.ok(!updated.includes('answer.svg'));
});

test('never roll back the date or replace a working issue with a broken one', () => {
  assert.throws(() => renderIssue(html, '2026-10-01', issue));
  assert.throws(() => renderIssue(html, '2026-12-23', issue.split('</details>')[0]));
  assert.throws(() => renderIssue(html + '<!-- latest issue -->', '2026-12-23', issue));
  assert.throws(() => renderIssue(html, '../unsafe', issue));
});

test('a 503 retries only the pinned newsletter file with a fresh timeout', async t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const delays = [], signals = [];
  const sha = 'a'.repeat(40);
  const read = (url, options) => {
    assert.equal(url, 'https://raw.githubusercontent.com/udhawan97/learnings-via-graphics/' + sha + '/README.md');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
    signals.push(options.signal);
    return signals.length === 1 ? new Response('busy', { status: 503 }) : new Response('ready');
  };
  assert.equal(await readNewsletterFile(sha, 'README.md', read, ms => delays.push(ms)), 'ready');
  assert.deepEqual(delays, [2000]);
  assert.equal(new Set(signals).size, 2);
  assert.match(warn.mock.calls[0].arguments[0], /README\.md returned 503.*retry 1\/3/);
});

test('a broken error body cannot hide a 503 or prevent a retry', async t => {
  t.mock.method(console, 'warn', () => {});
  const broken = new ReadableStream({ start(controller) { controller.error(Error('disconnected')); } });
  const responses = [new Response(broken, { status: 503 }), new Response('recovered')];
  const result = await readNewsletterFile('a'.repeat(40), 'archive.md', () => responses.shift(), () => {});
  assert.equal(result, 'recovered');
});

test('repeated 503s stop after three retries and other HTTP failures stop immediately', async t => {
  t.mock.method(console, 'warn', () => {});
  for (const status of [503, 404, 403]) {
    const delays = [], responses = [];
    const read = () => {
      const response = new Response('unavailable', { status });
      responses.push(response);
      return response;
    };
    await assert.rejects(readNewsletterFile('a'.repeat(40), 'archive.md', read, ms => delays.push(ms)),
      new RegExp('archive.md returned ' + status));
    assert.deepEqual(delays, status === 503 ? [2000, 4000, 8000] : []);
    assert.equal(responses.length, delays.length + 1);
    assert.ok(responses.every(response => response.bodyUsed));
  }
});

test('Retry-After respects seconds, dates and the cumulative wait budget', async t => {
  t.mock.method(console, 'warn', () => {});
  const now = Date.UTC(2026, 11, 26);
  t.mock.method(Date, 'now', () => now);
  for (const [hints, expected] of [
    [['6', new Date(now + 24000).toUTCString(), '1'], [6000, 24000]],
    [['bogus', '30'], [2000]],
    [['31'], []],
  ]) {
    const waits = [];
    const read = () => new Response(null, { status: 503, headers: { 'Retry-After': hints.shift() } });
    await assert.rejects(readNewsletterFile('a'.repeat(40), 'issues/2026-12-23.md', read, ms => waits.push(ms)), /503/);
    assert.deepEqual(waits, expected);
  }
});
