import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const repo = 'udhawan97/learnings-via-graphics';
const start = '<!-- latest issue -->';
const end = '<!-- /latest issue -->';

// A published issue must be linked from both entry points, per the newsletter's
// check_coverage.py. Individual editions and drafts are not newsletter issues.
export function latestDate(front, archive) {
  const dates = text => [...text.matchAll(/(?<!!)\[[^\]\n]+\]\((?:\.\/)?issues\/(\d{4}-\d\d-\d\d)\.md(?:#[^)]*)?\)/g)]
    .map(match => match[1]);
  const indexed = new Set(dates(archive));
  const date = dates(front).filter(d => indexed.has(d)).sort().at(-1);
  if (!date || !Number.isFinite(Date.parse(date)) || !new Date(date).toISOString().startsWith(date)) {
    throw Error('No valid published issue date');
  }
  return date;
}

// Treat newsletter Markdown as text. Only the date can enter a URL.
function plain(text) {
  return text.replace(/\[([^\]\n]+)\]\([^)\n]+\)/g, '$1').replace(/\*\*|`/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').trim();
}

function paragraphs(text) {
  return text.trim().split(/\n\s*\n/).map(block => {
    const lines = block.split('\n');
    if (lines.every(line => line.startsWith('- '))) {
      return '<ul>' + lines.map(line => '<li>' + plain(line.slice(2)) + '</li>').join('') + '</ul>';
    }
    return '<p>' + plain(block) + '</p>';
  }).join('\n            ');
}

export function renderIssue(html, date, markdown) {
  const before = html.split(start);
  const after = before[1]?.split(end);
  if (before.length !== 2 || after?.length !== 2 || before[0].includes(end)) throw Error('Invalid issue markers');
  const previous = after[0].match(/<time datetime="(\d{4}-\d\d-\d\d)">/)?.[1];
  if (!previous || !/^\d{4}-\d\d-\d\d$/.test(date) || date < previous) throw Error('Older or invalid issue');
  const source = markdown.replaceAll('\r\n', '\n').replace(/!\[[^\]\n]*\]\([^)\n]*\)|<img\b[^>]*>/gi, '');
  const title = plain(source.match(/^# (.+)$/m)?.[1] ?? '');
  if (!title || title.length > 160) throw Error('Missing or oversized issue title');

  for (const story of source.split(/^## /m).slice(1)) {
    const heading = plain(story.split('\n', 1)[0].split(' · ').slice(1).join(' · '));
    const reveal = story.match(/<details>\s*<summary>[^<]+<\/summary>([\s\S]*?)<\/details>/);
    if (!heading || !reveal) continue;
    const prompt = story.slice(story.indexOf('\n') + 1, reveal.index)
      .replace(/^\[[^\]\n]+\]\([^)\n]+\)\.?[ \t]*$/gm, '').trim();
    const answer = reveal[1].trim();
    if (!prompt || !answer || prompt.length > 1600 || answer.length > 2400 || heading.length > 140) continue;
    const label = new Date(date).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });
    return before[0] + start + `
      <div class="issue-header">
        <div>
          <span class="lesson-label">Latest issue · <time datetime="${date}">${label}</time></span>
          <h4>${title}</h4>
        </div>
        <a href="https://github.com/${repo}/blob/main/issues/${date}.md" target="_blank" rel="noopener noreferrer">Read full issue <span aria-hidden="true">↗</span></a>
      </div>
      <details class="issue-puzzle">
        <summary>Try a puzzle <span>${heading}</span></summary>
        <div class="issue-body">
            ${paragraphs(prompt)}
          <details>
            <summary>Check your answer</summary>
            ${paragraphs(answer)}
          </details>
        </div>
      </details>
      ` + end + after[1];
  }
  throw Error('No complete newsletter puzzle found');
}

export async function readNewsletterFile(sha, path, request = fetch, wait = sleep) {
  const url = 'https://raw.githubusercontent.com/' + repo + '/' + sha + '/' + path;
  let remaining = 30_000; // Leave room for verification and Pages in the eight-minute job.
  for (let attempt = 0; ; attempt++) {
    const response = await request(url, { signal: AbortSignal.timeout(15_000), redirect: 'error' });
    if (response.ok) return response.text();
    // A disconnected error body must not mask the HTTP status.
    await response.body?.cancel().catch(() => {});
    if (response.status !== 503 || attempt === 3) throw Error(path + ' returned ' + response.status);

    const hint = response.headers.get('retry-after');
    const requested = /^\d+$/.test(hint) ? Number(hint) * 1000 : Date.parse(hint) - Date.now();
    const delay = Math.max(2000 * 2 ** attempt, requested || 0);
    if (delay > remaining) throw Error(path + ' returned 503 with Retry-After beyond the wait budget');
    remaining -= delay;
    console.warn(`${path} returned 503. Retrying in ${delay} ms (retry ${attempt + 1}/3).`);
    await wait(delay);
  }
}

if (import.meta.main) {
  // Resolve once so a concurrent publication cannot mix two revisions.
  const sha = execFileSync('git', ['ls-remote', 'https://github.com/' + repo + '.git', 'refs/heads/main'],
    { encoding: 'utf8', timeout: 20000 }).split('\t')[0];
  if (!/^[0-9a-f]{40}$/.test(sha)) throw Error('Cannot resolve newsletter main');
  const read = path => readNewsletterFile(sha, path);
  const date = latestDate(...await Promise.all([read('README.md'), read('archive.md')]));
  const html = readFileSync('index.html', 'utf8');
  const updated = renderIssue(html, date, await read('issues/' + date + '.md'));
  if (html !== updated) writeFileSync('index.html', updated);
  console.log('Newsletter', date, sha, html === updated ? 'unchanged' : 'updated');
}
