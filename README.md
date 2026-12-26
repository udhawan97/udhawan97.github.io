# 👋 Hey, I'm Umang

**Senior Consultant @ EY Studio+ · Chicago** 🌆

This repo powers my corner of the internet → **[udhawan97.github.io](https://udhawan97.github.io)**

---

## 🧙‍♂️ Who am I?

I help Fortune 100 companies turn complicated technology programs into things that actually ship. By day, I'm a quality engineer keeping four cloud products honest — deployments, feature validation, and the occasional 2am on-call adventure. By night, I'm poking at AI, automation, and whatever else looks interesting.

```python
class Umang:
    def __init__(self):
        self.role = "Senior Consultant @ EY Studio+"
        self.location = "Chicago, IL"
        self.education = ["M.S. Info Systems (Kelley)", "B.S. Informatics (IU)"]
        self.currently = "putting AI to work past the pilot phase"
        self.fuel = "curiosity (and probably too much caffeine)"

    def superpower(self):
        return "Having the ability to adapt to new platforms and translating 'the build is broken' into language executives act on"
```

## 📊 Numbers I'm proud of

| Metric | Story |
|---|---|
| 🚀 **100+** | restaurant locations launched on a platform I quality-led |
| 📉 **20%** | fewer deployment incidents after I got my hands on release safety |
| ⏱️ **15%** | faster mean time to resolution, thanks to an observability framework built from scratch |
| 🏆 **3×** | Bravo Awards (plus a Rookie of the Year nomination among 100+ peers) |
| ☕ **∞** | cups consumed while writing test scripts |

## 🛠️ Toolbox

`Generative AI` `Python` `SQL` `AWS` `Azure` `JMeter` `Appium` `Grafana` `CI/CD` `SAFe` `Figma` ...and a healthy distrust of any release that "should just work"

## 🌱 Right now I'm...

- Going deep on **AI and cloud** — less hype, more "how do large orgs actually use this"
- Collecting certificates like infinity stones 💎
- Building independent products for documents, research, travel, learning, and more — explore them in the portfolio's **Independent products** section

## 📫 Say hi

[Website](https://udhawan97.github.io) · [LinkedIn](https://www.linkedin.com/in/umangdhawan97) · [Email](mailto:umangdhawan97@gmail.com)

---

### 🗂️ What's in this repo

```
├── index.html                      ← the whole site (hand-coded, zero frameworks 💪)
├── assets/js/work.js               ← roles, workstreams & outcomes (impact map + case studies)
├── assets/js/projects.js           ← the "Featured builds" cards: data + renderer
├── assets/js/util.js               ← the esc() the two share (loads first)
├── assets/headshot.jpg             ← original portrait and fallback
├── assets/headshot.webp            ← shared by the header and About section
├── _vitals/                        ← optional, separately hosted performance collector
├── _scripts/                       ← newsletter import and publication, runs in GitHub Actions
├── tests/                          ← node --test, zero dependencies
├── Umang_Dhawan_Resume_Formal.pdf  ← the serious one (ATS-friendly)
└── Umang_Dhawan_Resume_Modern.pdf  ← the pretty one (charts! donuts! 📊🍩)
```

The three scripts in `assets/js/` are plain classic scripts sharing one global
scope — no modules, so `index.html` still opens straight from the filesystem.
They load before the main script, which expects their markup to already be in
the DOM. `util.js` goes first: it's the only place `esc()` may be declared.

After replacing the portrait, regenerate its full-resolution WebP copy with
`cwebp -q 90 -m 6 -sharp_yuv -metadata icc assets/headshot.jpg -o assets/headshot.webp`.

### 🧪 Tests

```bash
node --test          # Node.js 26.4 as in CI, no install or build
```

### 🎨 Portfolio story

The opening connects client outcomes, independent products and illustrated
lessons. A print shop puzzle from [Learnings via Graphics](https://github.com/udhawan97/learnings-via-graphics)
shows what can happen when an app retries an order after a timeout.
Keep the ten product illustrations, blue accents, charcoal and light themes,
floating navigation and existing typography when improving the site.

The display type uses Avenir Next where available, with a system-sans fallback.
The product artwork stays local, and the layout adapts down to 320px. Mobile
navigation has 44px touch targets, with Products kept in the navigation above
420px. The hero links directly to the gallery at every width. The Astra diagram
and product illustrations play once as they come into view, pause offscreen,
and have individual replay buttons. Reduced-motion mode keeps the artwork
still and visible and hides replay controls. The GitHub
section displays a contribution chart from `ghchart.rshah.org` above the product
gallery. It loads near the viewport without a referrer, scrolls horizontally on
narrow screens, and keeps a profile link available if the chart cannot load.
Preview with
`python3 -m http.server 8765 --bind 127.0.0.1`, then open
[localhost:8765](http://localhost:8765).

### Learnings via Graphics

[Refresh newsletter issue](.github/workflows/newsletter.yml) checks the public
[newsletter](https://github.com/udhawan97/learnings-via-graphics) hourly at
23 minutes past the hour. To check immediately, run that workflow on `main`.
GitHub can delay scheduled runs or [disable them after 60 days of repository
inactivity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

Publish as usual. Link the dated `issues/YYYY-MM-DD.md` from both the newsletter
front page and archive. The importer reads one revision and uses the newest date
in both indexes. Give the issue a `# Title` and a `## Section · Headline`. The first
usable puzzle needs the prompt before `<details>` and a written answer after
`<summary>`. The preview keeps paragraphs and bullet choices as escaped text.
Keep the question understandable without an image. The Chicago print demo is
a separate example and stays available when the issue changes.

Run `node _scripts/sync-issue.mjs`, `git diff -- index.html` and `node --test`
to check locally. A missing or unusable issue, an older date or a failed test
stops publication. Same-date corrections can refresh the preview. Visitors
receive the saved HTML without a feed request or an additional script.

If GitHub returns HTTP 503 for a newsletter file, the importer retries that
file at the same revision after 2, 4 and 8 seconds. A longer `Retry-After`
takes precedence. If waiting would exceed 30 seconds in total for that file,
the run stops and the next hourly check can try again. The last published
preview stays online.

Only a changed preview gets a commit. The workflow uses the repository token
to update `index.html` on `main` after tests, then requests and verifies a
build from the existing Pages branch. An interrupted build can be retried by
running the workflow again. Review this workflow before changing Pages sources.

### Self-hosted Web Vitals

**Reporting is off.** The empty `vitalsOrigin` in `index.html` prevents the
monitor from loading or sending anything. The portfolio works without a server.
[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection)
logs IPs independently for security. This collector cannot change that policy.

The optional collector in [`_vitals/`](./_vitals/) runs separately from Pages.
It needs Node.js 26.4 or compatible, with built-in SQLite. Keep its database,
TLS certificates and keys outside the repository in a private directory.
The server binds to loopback on port 8443 by default. For a local check, run
these commands with your own TLS files and an empty test database.

```sh
export VITALS_DB=/private/path/vitals.sqlite
TLS_CERT=/private/path/cert.pem TLS_KEY=/private/path/key.pem node _vitals/collector.mjs
```

Run `node _vitals/collector.mjs report` with the same `VITALS_DB` in another
terminal. There is no public report endpoint. The report groups visits by the
product grid layout at measurement start, mobile up to 760 CSS pixels and
desktop above 760. A narrow desktop window can count as mobile.

- The report covers today and the preceding 27 UTC days. Each metric shows
  its sample count and, after 20 samples, the upper bound of its 75th percentile
  bucket. LCP uses 100 ms steps, INP 10 ms, CLS 0.01 and TTFB 50 ms. A `>`
  marks values beyond 100 steps. The service clears older counters on startup
  and hourly, even without visits.
- When enabled, the page waits for load and idle time before fetching the
  pinned script. The first tab hide sends at most one small report. Short
  visits may be missed. Browser support varies and some visits have no
  eligible interaction. Missing measurements stay absent. Continue to test
  scrolling and animation separately.
- Requests reach the host with network addresses. The collector writes only
  daily counts by layout, metric and bucket. It has no access log, cookies,
  session IDs, URLs or IP fields. The browser omits credentials and referrers.
  The origin check limits browser submissions. External clients can still
  fabricate samples.

**Before a separate activation**, verify IP retention is disabled across the
entire collector path, including provider, network, proxy, debug and crash
logs. Use a dedicated HTTPS origin without redirects, third-party scripts or
cookies. Configure `HOST` and `PORT` for that server only after verification.
Check both normal and rejected requests using synthetic data, confirm no
addresses appear in logs, then update the visitor disclosure, the disabled
test and the literal `vitalsOrigin` together. Run `node --test` and browser
checks before publishing. Global Privacy Control and Do Not Track opt out.
To stop collection immediately, stop the collector and clear the literal.

The collector serves the standard [web-vitals 6.2.3](https://www.npmjs.com/package/web-vitals/v/6.2.3)
browser build with its [Apache 2.0 license](./_vitals/vendor/LICENSE).
When changing the client, verify the upstream package integrity, refresh the
script integrity hash in `index.html` and retest the compressed size and wire
format. Keep existing bucket meanings stable for stored reports.

### 🚦 GitHub Pages delivery

The legacy `main:/` publisher remains authoritative until a separately
authorized cutover window. `.github/workflows/pages.yml` is deliberately safe
to merge before that change: pull requests and pushes to `main` run the tests
and package the static artifact, but they cannot deploy it. A deployment only
runs from a manual dispatch on `main` with `deploy=true` and an explicit full
40-character `deploy_sha` that is already an ancestor of `main`.

Cutover and recovery runbook:

1. **Pre-deploy verification:** record the current public known-good SHA and
   Pages source, then run `node --test` at the candidate SHA. Confirm the
   workflow's **Test and package** job succeeds for that exact SHA.
2. **Authorized cutover:** in a separately authorized cutover window, change
   the repository's Pages source from **Deploy from a branch** (`main:/`) to
   **GitHub Actions**. From the workflow on `main`, manually dispatch with
   `deploy=true` and the verified candidate's full SHA.
3. **Post-deploy acceptance:** require the workflow's deployed-SHA marker,
   root document, 10 project templates, 6 workstream templates, classic
   scripts, key images, and both resume files to pass its HTTP smoke. Then open
   the public site in the target browser and check navigation, project cards,
   workstream disclosure, theme persistence, and downloads. The automated HTTP
   smoke does not prove a browser smoke.
4. **Rollback trigger and action:** if the site is unavailable, the deployed
   SHA differs, or the live smoke fails, manually dispatch the same workflow
   from `main` with `deploy=true` and the recorded known-good SHA. This verifies
   and redeploys that exact artifact. If the Actions path itself is unavailable,
   restore the recorded `main:/` source only under the cutover's pre-authorized
   contingency after `main` has been restored to the known-good tree.
5. **Stop and report:** stop if the candidate is not on `main`, verification
   fails, the known-good SHA is missing, provider authority is unavailable, or
   restoration would require an unapproved history rewrite.

No provider setting, deployment, or rollback drill is performed by adding this
workflow and runbook.

### ➕ Adding a project card

The project cards render from one place, so a new one is two edits:

1. Add an entry to `PROJECTS` in `assets/js/projects.js` (name, copy, tags, links, status pill).
2. Add its bespoke visual as `<template class="ghp-scene" data-project="your-id">` in the `.ghp-grid` in `index.html`.

### ➕ Adding a workstream

The impact map, its detail panel, and the case-study rows all read the same
entries, so a new workstream is also two edits:

1. Add an entry to `WORKSTREAMS` in `assets/js/work.js` (role, title, copy, tags, outcome).
   The `*stars*` in an outcome mark what the case-study row emphasises.
2. Add its row icon as `<template class="work-icon" data-ws="your-id">` in `#caseStudiesBody`.

The role and outcome links come from the entry itself — there's no separate
connection list to update.

In both cases the tests will tell you if you miss the template, point an icon at
a file that isn't there, or reference a role that doesn't exist.

*Designed & hand-coded with AI assistance. No templates were harmed in the making of this site.*
