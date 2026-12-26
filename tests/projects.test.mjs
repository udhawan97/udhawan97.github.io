/*
 * Tests for assets/js/projects.js.
 *
 * The site ships zero dependencies and no build step, so assets/js/projects.js
 * is a plain classic script the browser loads with <script src>. Node can't
 * import a classic script, so we evaluate it in a vm context and hand back the
 * bindings we want to assert on. `document` is absent here, which is what keeps
 * the file's auto-render branch from running.
 *
 * Run: node --test tests/
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { load, root, readIndex } from './load.mjs';

const { PROJECTS, projectCardHtml } = load(
  ['assets/js/util.js', 'assets/js/projects.js'],
  '{ PROJECTS, projectCardHtml }'
);

const project = {
  id: 'orifold',
  name: 'Orifold',
  lang: { dot: 'swift', label: 'Swift' },
  desc: 'A native, local-first macOS workspace.',
  tags: ['macOS', 'Local-first'],
  site: 'https://udhawan97.github.io/Orifold/',
  source: 'https://github.com/udhawan97/Orifold',
};

test('card shows the project name in an h4', () => {
  const html = projectCardHtml(project, '');
  assert.match(html, /<h4>Orifold<\/h4>/);
});

test('visit-site link points at the project site', () => {
  const html = projectCardHtml(project, '');
  assert.match(
    html,
    /<a class="ghp-link primary" href="https:\/\/udhawan97\.github\.io\/Orifold\/" target="_blank" rel="noopener" aria-label="Visit site for Orifold">/
  );
});

test('source link points at the GitHub repo', () => {
  const html = projectCardHtml(project, '');
  assert.match(
    html,
    /<a class="ghp-link secondary" href="https:\/\/github\.com\/udhawan97\/Orifold" target="_blank" rel="noopener" aria-label="Source for Orifold on GitHub">/
  );
});

test('language pill shows the dot class and the label', () => {
  const html = projectCardHtml(project, '');
  assert.match(html, /<span class="ghp-lang"><span class="ghp-dot swift"><\/span>Swift<\/span>/);
});

test('description renders in a ghp-desc paragraph', () => {
  const html = projectCardHtml(project, '');
  assert.match(html, /<p class="ghp-desc">A native, local-first macOS workspace\.<\/p>/);
});

test('tags render in order', () => {
  const html = projectCardHtml(project, '');
  const tags = [...html.matchAll(/<span class="ghp-tag">([^<]+)<\/span>/g)].map((m) => m[1]);
  assert.deepEqual(tags, ['macOS', 'Local-first']);
});

test('app icon renders once when the project has no reduced-motion twin', () => {
  const html = projectCardHtml({ ...project, icon: 'assets/logos/golavo.svg' }, '');
  const icons = [...html.matchAll(/<img class="ghp-appicon[^"]*"/g)];
  assert.equal(icons.length, 1);
  assert.match(html, /<img class="ghp-appicon" src="assets\/logos\/golavo\.svg"/);
});

test('app icon renders motion and static twins when a staticIcon is given', () => {
  const html = projectCardHtml(
    { ...project, icon: 'assets/logos/orifold.svg', staticIcon: 'assets/logos/orifold-static.svg' },
    ''
  );
  assert.match(
    html,
    /<img class="ghp-appicon ghp-appicon-motion" src="assets\/logos\/orifold\.svg"/
  );
  assert.match(
    html,
    /<img class="ghp-appicon ghp-appicon-static" src="assets\/logos\/orifold-static\.svg"/
  );
});

test('status pill carries its tone as a class', () => {
  const html = projectCardHtml({ ...project, status: { label: 'Beta', tone: 'beta' } }, '');
  assert.match(html, /<span class="ghp-status beta"><span class="ghp-status-dot"><\/span>Beta<\/span>/);
  assert.match(html, /<span class="ghp-status-sr">Status: Beta<\/span>/);
});

test('status pill with no tone renders the plain pill', () => {
  const html = projectCardHtml({ ...project, status: { label: 'Under construction' } }, '');
  assert.match(
    html,
    /<span class="ghp-status"><span class="ghp-status-dot"><\/span>Under construction<\/span>/
  );
});

test('scene markup is slotted into the visual, behind the visual class', () => {
  const html = projectCardHtml({ ...project, visualClass: 'ori-visual' }, '<div class="ori-scene"></div>');
  assert.match(
    html,
    /<div class="ghp-visual ori-visual" aria-hidden="true">[\s\S]*<div class="ori-scene"><\/div>[\s\S]*<\/div>/
  );
});

test('card is an article the reveal observer can pick up', () => {
  const html = projectCardHtml(project, '');
  assert.match(html.trim(), /^<article class="ghp-card r d1" data-project="orifold"/);
});

test('stagger delay follows the card position, capped at the last delay class', () => {
  assert.match(projectCardHtml(project, '', 1).trim(), /^<article class="ghp-card r d2"/);
  assert.match(projectCardHtml(project, '', 3).trim(), /^<article class="ghp-card r d4"/);
  assert.match(projectCardHtml(project, '', 9).trim(), /^<article class="ghp-card r d4"/);
});

test('text is escaped so copy cannot break out of the markup', () => {
  const html = projectCardHtml({ ...project, name: 'A & B <script>' }, '');
  assert.match(html, /<h4>A &amp; B &lt;script&gt;<\/h4>/);
  assert.doesNotMatch(html, /<h4>A & B <script>/);
});

/* --- the data itself: these guard the next card someone adds --- */

test('every project carries the fields a card needs', () => {
  for (const p of PROJECTS) {
    for (const field of ['id', 'name', 'icon', 'desc', 'site', 'source']) {
      assert.ok(p[field], `${p.id || '?'} is missing ${field}`);
    }
    assert.ok(p.lang?.dot && p.lang?.label, `${p.id} is missing a language pill`);
    assert.equal(p.tags.length, 4, `${p.id} should carry 4 tags`);
  }
});

test('every project icon file exists', () => {
  for (const p of PROJECTS) {
    for (const icon of [p.icon, p.staticIcon].filter(Boolean)) {
      assert.ok(existsSync(join(root, icon)), `${p.id}: missing ${icon}`);
    }
  }
});

test('each project has distinct links to its Pages site and GitHub repository', () => {
  for (const p of PROJECTS) {
    assert.equal(p.site, `https://udhawan97.github.io/${p.name}/`);
    assert.equal(p.source, `https://github.com/udhawan97/${p.name}`);
  }
});

test('PalDawn is featured with its live Mechanism Lens and safety boundary', () => {
  const paldawn = PROJECTS.find((p) => p.id === 'paldawn');
  assert.ok(paldawn, 'PalDawn is missing from the featured builds');
  assert.equal(paldawn.site, 'https://udhawan97.github.io/PalDawn/');
  assert.equal(paldawn.source, 'https://github.com/udhawan97/PalDawn');
  assert.deepEqual(
    Array.from(paldawn.tags),
    ['3D pathways', 'Source links', 'Mechanism Lens', 'Text mode']
  );
  assert.match(paldawn.desc, /educational content.*unreviewed/i);
  assert.match(paldawn.desc, /synthetic map.*unreviewed/i);
});

test('Vidha is featured as a pre-alpha local rehearsal, not a release service', () => {
  const vidha = PROJECTS.find((p) => p.id === 'vidha');
  assert.ok(vidha, 'Vidha is missing from the featured builds');
  assert.equal(vidha.site, 'https://udhawan97.github.io/Vidha/');
  assert.equal(vidha.siteLabel, 'Read overview');
  assert.equal(vidha.source, 'https://github.com/udhawan97/Vidha');
  assert.deepEqual(
    Array.from(vidha.tags),
    ['Local prototype', 'Check-ins', 'Synthetic data', 'No delivery']
  );
  assert.match(vidha.desc, /local prototype/);
  assert.match(vidha.desc, /synthetic data/);
});

test('Codemble is featured with its public product and source links', () => {
  const codemble = PROJECTS.find((p) => p.id === 'codemble');
  assert.ok(codemble, 'Codemble is missing from the featured builds');
  assert.equal(codemble.site, 'https://udhawan97.github.io/Codemble/');
  assert.equal(codemble.source, 'https://github.com/udhawan97/Codemble');
  assert.deepEqual(
    Array.from(codemble.tags),
    ['Local code maps', 'Nine languages', 'Change impact', 'Code quizzes']
  );
});

test('Dusori is featured with its public product and source links', () => {
  const dusori = PROJECTS.find((p) => p.id === 'dusori');
  assert.ok(dusori, 'Dusori is missing from the featured builds');
  assert.equal(dusori.site, 'https://udhawan97.github.io/Dusori/');
  assert.equal(dusori.source, 'https://github.com/udhawan97/Dusori');
  assert.deepEqual(
    Array.from(dusori.tags),
    ['Source approval', 'Cited briefs', 'Evidence map', 'Local files']
  );
});

test('Nindova is featured with its live product and source links', () => {
  const nindova = PROJECTS.find((p) => p.id === 'nindova');
  assert.ok(nindova, 'Nindova is missing from the featured builds');
  assert.equal(nindova.site, 'https://udhawan97.github.io/Nindova/');
  assert.equal(nindova.source, 'https://github.com/udhawan97/Nindova');
  assert.deepEqual(
    Array.from(nindova.tags),
    ['Eight games', 'Night Room', 'Offline play', '18+']
  );
});

test('Nimanto is featured with its public product and source links', () => {
  const nimanto = PROJECTS.find((p) => p.id === 'nimanto');
  assert.ok(nimanto, 'Nimanto is missing from the featured builds');
  assert.equal(nimanto.site, 'https://udhawan97.github.io/Nimanto/');
  assert.equal(nimanto.source, 'https://github.com/udhawan97/Nimanto');
  assert.deepEqual(
    Array.from(nimanto.tags),
    ['Run from source', 'Role matching', 'Application tracking', 'Manual approval']
  );
});

test('project maturity labels match the current public rollout order', () => {
  const status = Object.fromEntries(PROJECTS.map((p) => [p.id, p.status]));
  assert.deepEqual({ ...status.orifold }, { label: 'Beta', tone: 'beta' });
  assert.deepEqual({ ...status.folioorb }, { label: 'Stable', tone: 'live' });
  assert.deepEqual({ ...status.golavo }, { label: 'Pre-alpha', tone: 'beta' });
  assert.deepEqual({ ...status.voyalier }, { label: 'Public beta', tone: 'beta' });
  assert.deepEqual({ ...status.codemble }, { label: 'Stable', tone: 'live' });
  assert.deepEqual({ ...status.dusori }, { label: 'Public release', tone: 'live' });
  assert.deepEqual({ ...status.nimanto }, { label: 'Local beta', tone: 'nimanto' });
  assert.deepEqual({ ...status.nindova }, { label: 'Live', tone: 'live' });
  assert.deepEqual({ ...status.paldawn }, { label: 'Public release', tone: 'paldawn' });
  assert.deepEqual({ ...status.vidha }, { label: 'Pre-alpha', tone: 'vidha' });
  assert.equal(
    PROJECTS.some((p) => /\bv\d+\.\d+/i.test(p.status?.label || '')),
    false,
    'maturity labels should not duplicate release versions'
  );
});

test('footer uses durable maintenance copy instead of a stale update date', () => {
  const html = readIndex();
  assert.doesNotMatch(html, /Last updated:/i);
  assert.match(html, /Product maturity is maintained in each linked repository\./);
});

test('PalDawn and Vidha have bespoke visual scenes with explicit resting states', () => {
  const html = readIndex();
  assert.match(html, /<template class="ghp-scene" data-project="paldawn">/);
  assert.match(html, /source beside every step/);
  assert.match(html, /<template class="ghp-scene" data-project="vidha">/);
  assert.match(html, /stops before Release/);
  assert.match(html, /\.pd-route \{ stroke-dashoffset: 0; \}/);
  assert.match(html, /\.vidha-bridge\.live \{ stroke-dashoffset: 0; \}/);
});

/*
 * Every desc must read problem → product → market difference in plain words,
 * short enough for a recruiter to scan. The per-project tests below pin the
 * honest boundaries; this one pins the length and the no-AI-leading rule.
 */
test('every description stays concise and layman-readable', () => {
  for (const p of PROJECTS) {
    assert.ok(p.desc.length <= 300, `${p.id} desc runs ${p.desc.length} chars — keep it under 300`);
    assert.doesNotMatch(p.desc, /^AI\b/i, `${p.id} desc must not lead on AI`);
  }
});

test('Codemble and Dusori explain their distinct user value without leading on AI', () => {
  const codemble = PROJECTS.find((p) => p.id === 'codemble');
  const dusori = PROJECTS.find((p) => p.id === 'dusori');
  assert.match(codemble.desc, /local codebase.*galaxy.*diagram/);
  assert.match(codemble.desc, /questions based on the actual code/);
  assert.doesNotMatch(codemble.desc, /^AI\b/i);
  assert.match(dusori.desc, /only search providers you approve/);
  assert.match(dusori.desc, /citation.*passage.*unanswered/);
  assert.match(dusori.desc, /local files/);
  assert.doesNotMatch(dusori.desc, /^AI\b/i);
});

test('PalDawn explains a source-linked mechanism atlas without medical claims', () => {
  const paldawn = PROJECTS.find((p) => p.id === 'paldawn');
  assert.match(paldawn.desc, /disease pathway in 3D/);
  assert.match(paldawn.desc, /sources at each step/);
  assert.match(paldawn.desc, /does not diagnose/);
  assert.match(paldawn.desc, /synthetic map.*unreviewed/);
  assert.doesNotMatch(paldawn.desc, /\bAI\b/i);
  assert.doesNotMatch(paldawn.desc, /\b(?:treatment|cure|triage)\b/i);
});

test('Vidha explains a bounded relay without claiming unimplemented human verification', () => {
  const vidha = PROJECTS.find((p) => p.id === 'vidha');
  assert.match(vidha.desc, /document handoff for each recipient/);
  assert.match(vidha.desc, /missed check-in raises a concern/);
  assert.match(vidha.desc, /cannot verify people, authorize release, or deliver documents/);
  assert.doesNotMatch(vidha.desc, /\bAI\b/i);
  assert.doesNotMatch(vidha.desc, /\b(?:death|dead|estate)\b/i);
});

test('the product introduction connects personal needs to tools other people can use', () => {
  const html = readIndex();
  const intro = html.match(/<div class="gh-intro">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(intro, 'missing product introduction');
  assert.match(intro, /first user/i);
  assert.match(intro, /PDFs without uploading/i);
  assert.match(intro, /offline itinerary/i);
  assert.match(intro, /share the apps and source code/i);
  assert.doesNotMatch(html, /public experiments in AI and automation/);
});

test('the product examples link to the matching rendered cards', () => {
  const intro = readIndex().match(/<p class="product-intro">([\s\S]*?)<\/p>/)?.[1];
  assert.ok(intro, 'missing product examples');
  const links = [...intro.matchAll(/<a href="#([^"]+)">([^<]+)<\/a>/g)];
  assert.deepEqual(links.map(([, , name]) => name), ['Orifold', 'Voyalier']);
  for (const [, id, name] of links) {
    const product = PROJECTS.find(p => p.name === name);
    assert.ok(product, `missing product: ${name}`);
    assert.ok(projectCardHtml(product, '').includes(`id="${id}"`), `broken target for ${name}`);
  }
});

test('the hero reaches the gallery directly and offers a fallback before rendering', () => {
  const html = readIndex();
  assert.match(html, /href="#projects">Explore my products/);
  assert.match(html, /class="gh-projects" id="projects">[\s\S]*?class="ghp-grid">\s*<a [^>]*href="https:\/\/github.com\/udhawan97\?tab=repositories"/);
});

test('the factory diagram keeps the agent roles and feedback readable without graphics', () => {
  const workflow = readIndex().match(/id="software-factory">([\s\S]*?class="factory-feedback">[\s\S]*?)<\/p>/)?.[1];
  assert.ok(workflow, 'missing factory workflow');
  const text = workflow.replace(/<svg\b[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(text.replaceAll('&nbsp;', ' '), /The agents run on Astra\. I run on caffeine\./);
  assert.match(text, /Elf [^.]*tests/i);
  assert.match(text, /Mobster [^.]*verifies/i);
  assert.match(text, /Capo [^.]*reviews/i);
  assert.match(text, /Delivery Supervisor [^.]*instructions/i);
  assert.match(text, /later run checks/i);
});

test('featured product marks preserve app artwork with motion-safe fallbacks', () => {
  for (const project of PROJECTS) {
    const svg = readFileSync(join(root, project.icon), 'utf8');
    const hasSmilMotion = /<animate(?:Transform)?\b/.test(svg);
    const hasCssMotion = /@keyframes/.test(svg) && /animation:/.test(svg);
    // Vidha uses the app's static courier icon without added portfolio animation.
    if (project.id === 'vidha') {
      assert.ok(!hasSmilMotion && !hasCssMotion, 'Vidha app artwork should stay static');
      continue;
    }
    assert.ok(hasSmilMotion || hasCssMotion, `${project.icon} has no live animation`);

    if (hasSmilMotion) {
      assert.ok(project.staticIcon, `${project.icon} needs a reduced-motion twin`);
      assert.ok(existsSync(join(root, project.staticIcon)), `${project.staticIcon} is missing`);
    } else {
      assert.match(
        svg,
        /@media \(prefers-reduced-motion:\s*reduce\)/,
        `${project.icon} ignores reduced motion`
      );
    }
  }
});

test('Nindova icon stitches four pairs in sequence before closing the center', () => {
  const svg = readFileSync(join(root, 'assets/logos/nindova.svg'), 'utf8');
  assert.match(svg, /animation: nindova-stitch 7s steps\(1, end\) infinite/);
  assert.match(svg, /\.nindova-pair-two \{ animation-delay: \.35s; \}/);
  assert.match(svg, /\.nindova-pair-three \{ animation-delay: \.7s; \}/);
  assert.match(svg, /\.nindova-pair-four \{ animation-delay: 1\.05s; \}/);
  assert.match(svg, /\.nindova-center \{ animation-delay: 1\.6s; \}/);
  assert.match(svg, /6%, 88% \{ opacity: 1; \}/);
  assert.match(svg, /\.nindova-diamond \{[\s\S]*?animation: none !important;[\s\S]*?opacity: 1;/);
  assert.match(svg, /\.nindova-glow \{[\s\S]*?animation: none !important;[\s\S]*?opacity: 0;/);
});

test('Nimanto icon opens five petals once and provides a still reduced-motion twin', () => {
  const svg = readFileSync(join(root, 'assets/logos/nimanto.svg'), 'utf8');
  const still = readFileSync(join(root, 'assets/logos/nimanto-static.svg'), 'utf8');
  assert.equal((svg.match(/class="nim-petal-(?:dark|stone)"/g) || []).length, 5);
  assert.match(svg, /dur="4\.4s" repeatCount="1" fill="freeze"/);
  assert.match(svg, /class="nim-seed"/);
  assert.doesNotMatch(still, /<animate(?:Transform)?\b/);
  assert.equal((still.match(/class="nim-petal-(?:dark|stone)"/g) || []).length, 5);
});

test('Orifold explains one private document workflow instead of leading on local AI', () => {
  const orifold = PROJECTS.find((p) => p.id === 'orifold');
  assert.match(orifold.desc, /up to 50 files per batch/);
  assert.match(orifold.desc, /on your Mac/);
  assert.match(orifold.desc, /searchable.*sign pages.*password-protect/);
  assert.match(orifold.desc, /without uploading.*or creating an account/);
  assert.doesNotMatch(orifold.desc, /\bAI\b/i);
  assert.deepEqual(
    Array.from(orifold.tags),
    ['Mac', 'On-device OCR', 'Visual signatures', 'PDF comparison']
  );
});

test('FolioOrb explains evidence-led decisions without invented performance claims', () => {
  const folioorb = PROJECTS.find((p) => p.id === 'folioorb');
  assert.match(folioorb.desc, /holdings.*risk.*market news/);
  assert.match(folioorb.desc, /record of each review.*missing data/);
  assert.match(folioorb.desc, /never connects to a brokerage or places trades/);
  assert.doesNotMatch(folioorb.desc, /\bAI\b/i);
  assert.deepEqual(
    Array.from(folioorb.tags),
    ['Local dashboard', 'CSV import', 'Risk review', 'No trading']
  );
});

test('Golavo explains accountable forecasting instead of leading on local AI', () => {
  const golavo = PROJECTS.find((p) => p.id === 'golavo');
  assert.match(golavo.desc, /models disagree/);
  assert.match(golavo.desc, /prediction before kickoff/);
  assert.match(golavo.desc, /After the match.*scores or voids/);
  assert.match(golavo.desc, /without rewriting the original.*No betting/);
  assert.doesNotMatch(golavo.desc, /\bAI\b/i);
  assert.deepEqual(
    Array.from(golavo.tags),
    ['Model comparison', 'Locked forecasts', 'Result history', 'Local-first']
  );
});

test('Voyalier explains reviewed travel readiness instead of leading on local AI', () => {
  const voyalier = PROJECTS.find((p) => p.id === 'voyalier');
  assert.match(voyalier.desc, /booking emails and notes/);
  assert.match(voyalier.desc, /detail against its source/);
  assert.match(voyalier.desc, /offline itinerary.*gaps or overlaps/);
  assert.match(voyalier.desc, /No account, telemetry, or AI required/);
  assert.doesNotMatch(voyalier.desc, /^AI\b/i);
  assert.deepEqual(
    Array.from(voyalier.tags),
    ['Booking imports', 'Source links', 'Schedule checks', 'Offline access']
  );
});

test('Nindova explains its separate finite House and Night loops without reward claims', () => {
  const nindova = PROJECTS.find((p) => p.id === 'nindova');
  assert.match(nindova.desc, /For adults 18\+/);
  assert.match(nindova.desc, /eight browser games with fixed endings/);
  assert.match(nindova.desc, /separate, self-ending Night Room/);
  assert.match(nindova.desc, /without accounts, ads, public rankings, or telemetry/);
  assert.doesNotMatch(nindova.desc, /improves? sleep|dopamine|memory/i);
});

test('Nimanto explains candidate control without promising employment or sponsorship', () => {
  const nimanto = PROJECTS.find((p) => p.id === 'nimanto');
  assert.match(nimanto.desc, /H-1B professionals.*locally/);
  assert.match(nimanto.desc, /confirm career details.*why a role matches.*track applications/);
  assert.match(nimanto.desc, /approve each external handoff/);
  assert.match(nimanto.desc, /never predicts hiring odds or promises sponsorship/);
  assert.doesNotMatch(nimanto.desc, /auto-apply|guaranteed|legal advice/i);
});

test('Orifold scene resolves mixed operations into one private document', () => {
  const html = readIndex();
  assert.match(html, /class="ori-scene" aria-hidden="true"/);
  assert.match(html, /Files → finished PDF/);
  assert.match(html, /One document workflow\./);
  assert.match(html, /class="ori-source merge"[^>]*>.*Merge/s);
  assert.match(html, /class="ori-source ocr"[^>]*>.*OCR/s);
  assert.match(html, /class="ori-source sign"[^>]*>.*Sign/s);
  assert.match(html, /stays on this Mac/);
  assert.match(html, /\.ghp-card\.visible \.ori-packet \{ animation: oriPacket [^;]+ both; \}/);
  assert.doesNotMatch(html, /@keyframes pdfFloat/, 'the document story should resolve instead of floating forever');
  assert.match(html, /\.ori-source, \.ori-packet, \.ori-document, \.ori-doc-sign, \.ori-proof,/);
});

test('FolioOrb scene resolves visible evidence into an explainable review without fake returns', () => {
  const html = readIndex();
  assert.match(html, /class="orb-scene" aria-hidden="true"/);
  assert.match(html, /Evidence → review/);
  assert.match(html, /Know what needs attention\./);
  assert.match(html, /class="orb-source price">prices/);
  assert.match(html, /<span><em>Gaps<\/em><em>Thesis<\/em><em>Plan<\/em><em>Record<\/em><\/span>/);
  assert.match(html, /missing data visible/);
  assert.match(html, /\.ghp-card\.visible \.orb-signal \{ animation: orbSignal [^;]+ both; \}/);
  assert.doesNotMatch(html, /\+12\.4%/, 'the card must not invent a portfolio return');
  assert.doesNotMatch(html, /@keyframes finDraw/, 'the decision story should resolve instead of replaying a market chart');
  assert.match(html, /\.orb-source, \.orb-signal, \.orb-core-ring, \.orb-core, \.orb-actions, \.orb-proof,/);
});

test('FolioOrb evidence lanes do not cross labels or bleed from narrow cards', () => {
  const html = readIndex();
  assert.match(html, /class="orb-link price" d="M30 10\.5 H43 L52 50"/);
  assert.match(html, /class="orb-link news" d="M30 63\.2 H47 L52 50"/);
  assert.doesNotMatch(html, /M56 10 L126 10 L156 40/, 'a price connector must not run through the news label');
  assert.match(html, /\.orb-source\.price \{ top: 0; \}/);
  assert.match(html, /\.orb-source\.history \{ top: 60px; \}/);
  assert.match(
    html,
    /@container \(max-width: 360px\) \{[\s\S]*?\.orb-stage \{[\s\S]*?left: 0; top: 0; width: 100%; height: 100%;[\s\S]*?transform: none;/
  );
  assert.match(html, /--orb-signal-shift: 9cqw;/);
});

test('Golavo scene resolves forecast evidence into an intact audit trail', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /class="gol-scene" aria-hidden="true"/);
  assert.match(html, /Forecast → seal → score/);
  assert.match(html, /A prediction with a receipt\./);
  assert.match(html, /audit trail intact/);
  assert.match(html, /\.ghp-card\.visible \.gol-packet \{ animation: golPacket [^;]+ both; \}/);
  assert.doesNotMatch(html, /@keyframes golKick/, 'the story should resolve instead of looping a goal forever');
  assert.match(html, /\.gol-progress, \.gol-packet, \.gol-node\.seal, \.gol-node\.score, \.gol-verdict,/);
});

test('Voyalier scene turns reviewed evidence into a ready Smart Blueprint', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /class="voy-scene" aria-hidden="true"/);
  assert.match(html, /Evidence → readiness/);
  assert.match(html, /Plans that survive travel day\./);
  assert.match(html, /class="voy-source">official advice/);
  assert.match(html, /class="voy-signal"/);
  assert.match(html, /Smart Blueprint ready/);
  assert.doesNotMatch(html, /@keyframes voyGlide/, 'the story should resolve instead of looping a flight forever');
  assert.match(html, /\.voy-source, \.voy-route-group, \.voy-signal, \.voy-checkpoint, \.voy-destination, \.voy-blueprint,/);
});

test('Dusori scene turns a permission-based source shelf into a cited brief and keeps a reduced-motion state', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /class="dus-scene" aria-hidden="true"/);
  assert.match(html, /class="dus-source"[^>]*>.*Hard question.*asked locally/s);
  assert.match(html, /class="dus-source"[^>]*>.*First shelf.*up to 8 sources/s);
  assert.match(html, /class="dus-brief"[^>]*>.*research-brief\.md.*source-linked/s);
  assert.match(html, /Claim · cited/);
  assert.match(html, /Gap · still visible/);
  assert.match(html, /class="dus-trail"[^>]*>.*permission.*evidence/s);
  assert.doesNotMatch(html, /class="dus-ready"/, 'redundant caption can collide with the source stack');
  assert.doesNotMatch(html, /class="dus-brief-foot"/, 'brief footer can collide with the final claim');
  assert.match(
    html,
    /\.dus-trail \{[\s\S]*?left: 140px; top: 104px;[\s\S]*?background: color-mix\(in oklch, var\(--dus-ink\), var\(--dus-paper\) 8%\);[\s\S]*?white-space: nowrap;/,
    'the permission trail must stay distinct from the pale brief panel'
  );
  assert.match(html, /\.dus-trail span \{ color: var\(--dus-paper-dim\); \}/);
  assert.match(html, /\.dus-source b \{[^}]*white-space: nowrap;/);
  assert.match(html, /\.dus-source em \{[^}]*white-space: nowrap;/);
  assert.doesNotMatch(
    html,
    /\.dus-source em \{[^}]*transform: scale/,
    'a scaled label still lays out at full size, so it wraps and bleeds past the source card'
  );
  assert.match(html, /\.dus-brief-head b \{[^}]*white-space: nowrap;/);
  assert.match(html, /\.dus-brief-head span \{[^}]*white-space: nowrap;/);
  assert.doesNotMatch(
    html,
    /\.dus-trail \{[^}]*scale: /,
    'a standalone scale is never released by keyframes that only animate transform'
  );
  assert.match(html, /@keyframes dusTransit/);
  assert.match(html, /\.dus-packet, \.dus-brief, \.dus-trail, \.dus-citation-check, \.dus-wheel \{ animation: none !important; \}/);
});

test('Codemble scene turns source relationships into a settled proof state', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /class="cod-scene" aria-hidden="true"/);
  assert.match(html, /Source → system/);
  assert.match(html, /Chart<\/span><span class="cod-beat">Inspect<\/span><span class="cod-beat proven">Prove/);
  assert.match(html, /class="cod-evidence"/);
  assert.match(html, /understanding proven/);
  assert.doesNotMatch(html, /class="cod-mode"/, 'the project status badge owns the top-right scene space');
  assert.doesNotMatch(html, /class="cod-label"/, 'the project status badge owns the top-right graph space');
  assert.match(html, /\.ghp-card\.visible \.cod-signal \{ animation: codSignal [^;]+ both; \}/);
  assert.doesNotMatch(html, /@keyframes codOrbit/, 'the learning story should settle instead of orbiting forever');
  assert.match(html, /\.cod-network, \.cod-evidence, \.cod-signal, \.cod-node\.verified,/);
});

test('Nindova scene separates eight finite Salon games from the Night Room', () => {
  const html = readIndex();
  assert.match(html, /class="nin-scene" aria-hidden="true"/);
  assert.match(html, /House \+<\/span> <span>Night Room/);
  assert.match(html, /Every game has an ending\./);
  assert.match(html, /class="nin-palace" viewBox="0 0 324 118"/);
  assert.match(html, /class="nin-curtain nin-curtain-left"/);
  assert.match(html, /class="nin-curtain nin-curtain-right"/);
  assert.equal((html.match(/class="nin-table [^"]+"/g) || []).length, 8);
  assert.match(html, /5 DOORS · 8 FINITE GAMES/);
  assert.match(html, /class="nin-threshold"/);
  assert.match(html, /class="nin-door-glow"/);
  assert.match(html, /class="nin-night-room"/);
  assert.match(html, /eight endings · one night room/);
  assert.match(
    html,
    /\.nin-stage \{[\s\S]*?width: min\(100%, 468px\);[\s\S]*?aspect-ratio: 13 \/ 4;/,
    'the scene should scale with the card instead of clipping a fixed-width stage'
  );
  assert.doesNotMatch(
    html,
    /@container \(max-width: [^)]+\) \{ \.nin-stage/,
    'the Nindova stage should not rely on breakpoint-specific scale guesses'
  );
  assert.match(
    html,
    /\.ghp-card\[data-project="nindova"\] \.ghp-visual \{ height: 152px; \}/,
    'the 13/4 stage is taller than the compact 132px visual, so it needs the full-height exception'
  );
  assert.match(html, /\.ghp-card\.visible \.nin-table \{ animation: ninTable [^;]+ both; \}/);
  assert.doesNotMatch(html, /animation: ninTable [^;]+ infinite/, 'the House story should settle');
  assert.match(html, /\.nin-palace-shell, \.nin-curtain, \.nin-table,/);
  assert.match(html, /\.nin-door-glow, \.nin-night-room, \.nin-proof \{ animation: none !important; \}/);
});

test('Nimanto scene turns confirmed evidence into an inspectable, approval-gated handoff', () => {
  const html = readIndex();
  assert.match(html, /class="nim-scene" aria-hidden="true"/);
  assert.match(html, /Evidence first/);
  assert.match(html, /You approve every handoff\./);
  assert.match(html, /class="nim-story-compact">You approve\.<br>Every step\.<\/span>/);
  assert.equal((html.match(/class="nim-evidence-line [^"]+"/g) || []).length, 3);
  assert.equal((html.match(/class="nim-petal [^"]+"/g) || []).length, 5);
  assert.equal((html.match(/class="nim-ledger-row [^"]+"/g) || []).length, 3);
  assert.match(html, /role fit · inspectable/);
  assert.match(html, /criteria<\/b><em>supported/);
  assert.match(html, /sponsor<\/b><em>verify/);
  assert.match(html, /approve yourself/);
  assert.match(html, /width: min\(100%, 432px\);/);
  assert.match(html, /clipPath id="nim-flow-safe" clipPathUnits="userSpaceOnUse"/);
  assert.equal((html.match(/class="nim-connector (?:evidence|ledger)"/g) || []).length, 2);
  assert.equal((html.match(/class="nim-flow-port (?:evidence|ledger)"/g) || []).length, 2);
  assert.match(html, /class="nim-connector evidence" d="M168 69C178 69 183 77 194 77"/);
  assert.match(html, /class="nim-connector ledger" d="M306 77C314 77 318 71 324 71"/);
  assert.doesNotMatch(html, /M146 91C168 91/, 'connectors must not enter the evidence text column');
  assert.match(html, /\.nim-evidence-line \{[\s\S]*?font: 500 clamp\(6\.6px, 2\.05cqi, 9px\)\/1\.15 var\(--font-mono\);/);
  assert.match(html, /\.ghp-card\[data-project="nimanto"\] \.ghp-visual \{ height: 152px; \}/);
  assert.match(html, /#topBtn \{ bottom: 18px; left: auto; right: 16px; width: 46px;/);
  assert.match(html, /\.ghp-card\.visible \.nim-petal \{ animation: nimFoldOpen [^;]+ both; \}/);
  assert.doesNotMatch(html, /animation: nim(?:Gather|FoldOpen|Resolve) [^;]+ infinite/);
  assert.match(html, /\.nim-evidence-line, \.nim-petal, \.nim-ledger-row, \.nim-approval \{ animation: none !important; \}/);
  assert.match(html, /\.nim-evidence-line, \.nim-petal, \.nim-ledger-row, \.nim-approval \{ opacity: 1; transform: none !important; \}/);
  assert.doesNotMatch(html, /automatic application|hiring odds|sponsorship guaranteed/i);
});

test('PalDawn scene resolves a sourced mechanism route through a clinical lens', () => {
  const html = readIndex();
  assert.match(html, /class="pd-scene" aria-hidden="true"/);
  assert.match(html, /Mechanism → relationship/);
  assert.match(html, /See systems move together\./);
  assert.equal((html.match(/class="pd-node (?:one|two|three|gold)"/g) || []).length, 4);
  assert.match(html, /Trigger<\/span>[\s\S]*Response<\/span>[\s\S]*System effect<\/span>/);
  assert.match(html, /source beside every step/);
  assert.match(
    html,
    /\.pd-route \{[\s\S]*?stroke-dasharray: 223; stroke-dashoffset: 223;/,
    'a dash shorter than the 223-unit route leaves it stopping before the lens'
  );
  assert.match(
    html,
    /\.pd-proof \{[\s\S]*?width: 27%;[\s\S]*?\}/,
    'the proof line needs a bounded column so it never runs into the phase row'
  );
  assert.match(
    html,
    /\.pd-phases \{[\s\S]*?left: 34%;/,
    'the phase row must start clear of the proof column'
  );
  assert.match(html, /\.ghp-card\.visible \.pd-route \{ animation: pdRoute [^;]+ forwards; \}/);
  assert.doesNotMatch(html, /animation: pd[A-Za-z]+ [^;]+ infinite/, 'the mechanism story should settle');
  assert.match(html, /\.pd-route, \.pd-node-ring, \.pd-node-core, \.pd-lens-ring/);
});

test('Vidha scene advances to Concern and visibly holds before Release', () => {
  const html = readIndex();
  assert.match(html, /class="vidha-scene" aria-hidden="true"/);
  assert.match(html, /Check-in → Concern/);
  assert.match(html, /A relay, never a conclusion\./);
  assert.equal((html.match(/class="vidha-stop (?:reached|hold|planned)"/g) || []).length, 5);
  assert.match(html, /BOUNDED HUMAN/);
  assert.match(html, /stops before Release/);
  assert.match(
    html,
    /<g transform="translate\(\d+ \d+\)">\s*<g class="vidha-envelope">/,
    'the envelope is placed by a wrapper — its own CSS transform replaces a transform attribute'
  );
  assert.match(html, /\.ghp-card\.visible \.vidha-envelope \{ animation: vidhaCarry [^;]+ forwards; \}/);
  assert.doesNotMatch(html, /animation: vidha[A-Za-z]+ [^;]+ infinite/, 'the relay story should settle');
  assert.match(html, /\.vidha-bridge\.live, \.vidha-envelope, \.vidha-stop-core, \.vidha-lock/);
});

test('project ids are unique — each one needs its own scene template', () => {
  const ids = PROJECTS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('index.html carries a scene template for every project', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  for (const p of PROJECTS) {
    assert.match(
      html,
      new RegExp(`<template class="ghp-scene" data-project="${p.id}">`),
      `index.html has no scene template for ${p.id}`
    );
  }
});

test('featured builds are not hidden behind a tall parent reveal gate', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /class="gh r"/);
  assert.match(html, /class="gh"/);
});

test('the stacked About layout releases the portrait before copy can cross it', () => {
  const html = readIndex();
  assert.match(
    html,
    /@media \(max-width: 880px\) \{[\s\S]*?\.about-grid \.portrait \{ position: relative; top: auto; \}/,
    'the one-column portrait override must outrank the later sticky base rule'
  );
});

test('index.html loads the project data before the main script needs the cards', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const dataScript = html.indexOf('<script src="assets/js/projects.js"></script>');
  const observesCards = html.indexOf("document.querySelectorAll('.gh-workflow, .ghp-card')");
  assert.notEqual(dataScript, -1, 'index.html does not load assets/js/projects.js');
  assert.notEqual(observesCards, -1, 'the main script no longer queries .ghp-card');
  assert.ok(
    dataScript < observesCards,
    'projects.js must load before the script that binds .ghp-card'
  );
});
