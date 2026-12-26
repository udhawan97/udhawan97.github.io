// Served inside a closure with the standard web-vitals build and bucket sizes.
const endpoint = new URL('/v1', document.currentScript.src);
const report = { layout: matchMedia('(max-width: 760px)').matches ? 'mobile' : 'desktop' };

for (const [metric, step] of Object.entries(steps)) {
  webVitals['on' + metric](({ value }) => {
    if (Number.isFinite(value) && value >= 0) {
      report[metric] = Math.min(101, Math.ceil(value / step));
    }
  });
}

// The library finalizes measurements in the capture phase. Send only once,
// even if the tab becomes visible again or returns from the back/forward cache.
function flush() {
  if (document.visibilityState !== 'hidden') return;
  document.removeEventListener('visibilitychange', flush);
  if (Object.keys(report).length === 1 || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  fetch(endpoint, {
    method: 'POST', body: JSON.stringify(report), keepalive: true,
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'
  }).catch(() => {}); // Best effort. Never queue, persist or retry a report.
}
document.addEventListener('visibilitychange', flush);
