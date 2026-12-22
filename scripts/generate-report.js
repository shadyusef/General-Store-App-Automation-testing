#!/usr/bin/env node
/**
 * Builds the HTML report for one run folder created by run-tests.ps1.
 *   node scripts/generate-report.js reports/<timestamp>
 * Reads: junit.xml, run-info.json, artifacts/** (screenshots)   Writes: index.html
 * Report title comes from config/app.json -> reportTitle.
 * Module summary: test ID prefix (e.g. "HOME-01") -> config/app.json -> modules.
 * Known bugs: any bugs/BUG-*.md that names a test in backticks (e.g. `CART-09 ...`) is linked to that test.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const runDir = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(runDir)) {
  console.error('Usage: node scripts/generate-report.js <run folder>');
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(path.join(root, 'config', 'app.json'), 'utf8').replace(/^\uFEFF/, ''));
const title = config.reportTitle;
const readIf = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '') : null);
const runInfo = JSON.parse(readIf(path.join(runDir, 'run-info.json')) || '{}');
const xml = readIf(path.join(runDir, 'junit.xml')) || '';

const decode = (s = '') => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&#10;/g, '\n').replace(/&amp;/g, '&');
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attrs = (tag) => {
  const out = {};
  for (const m of tag.matchAll(/([\w:-]+)="([^"]*)"/g)) out[m[1]] = decode(m[2]);
  return out;
};

// Parse test cases
const tests = [];
for (const m of xml.matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g)) {
  const a = attrs(m[1]);
  const body = m[3] || '';
  const fail = body.match(/<(failure|error)\b([^>]*)>([\s\S]*?)<\/\1>|<(failure|error)\b([^>]*)\/>/);
  const skipped = /<skipped\b/.test(body);
  let message = '';
  if (fail) {
    const fa = attrs(fail[2] || fail[5] || '');
    message = [fa.message, decode(fail[3] || '')].filter(Boolean).join('\n').trim();
  }
  tests.push({
    name: a.name || a.id || 'Unnamed flow',
    time: parseFloat(a.time || '0'),
    status: fail ? 'failed' : skipped ? 'skipped' : 'passed',
    message,
  });
}
tests.sort((x, y) => x.name.localeCompare(y.name));

// Module of each test, from its ID prefix
const modules = config.modules || {};
const moduleOrder = Object.keys(modules);
for (const t of tests) {
  t.id = (t.name.match(/^([A-Z0-9]+-\d+(?:-\d+)?)/) || [])[1] || '';
  const prefix = t.id.split('-')[0];
  t.module = modules[prefix] || 'Other';
}

// Known bugs linked to tests
const bugsDir = path.join(root, 'bugs');
const bugs = [];
if (fs.existsSync(bugsDir)) {
  for (const f of fs.readdirSync(bugsDir).filter((n) => /^BUG-\d+\.md$/.test(n)).sort()) {
    const text = fs.readFileSync(path.join(bugsDir, f), 'utf8');
    const titleLine = (text.match(/^#\s*(.+)$/m) || [])[1] || f;
    const testIds = [...new Set([...text.matchAll(/`([A-Z0-9]+-\d+(?:-\d+)?) [^`]*`/g)].map((m) => m[1]))];
    bugs.push({ id: f.replace(/\.md$/, ''), file: f, title: titleLine, testIds });
  }
}
for (const t of tests) t.bugs = bugs.filter((b) => b.testIds.includes(t.id));
const bugLink = (b) => `<a href="${esc(path.relative(runDir, path.join(bugsDir, b.file)).split(path.sep).join('/'))}" target="_blank">${esc(b.id)}</a>`;

// Collect screenshots and link them to tests by flow name in the file name
const shots = [];
(function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.png$/i.test(e.name)) shots.push(path.relative(runDir, p).split(path.sep).join('/'));
  }
})(path.join(runDir, 'artifacts'));
// Maestro writes artifacts/<date>/<flow name>/..., so match on the folder path.
// Keep the last 3 screenshots per test (the failure point is the last one).
const logs = [];
(function walkLogs(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkLogs(p);
    else if (e.name === 'maestro.log') logs.push(path.relative(runDir, p).split(path.sep).join('/'));
  }
})(path.join(runDir, 'artifacts'));
const used = new Set();
for (const t of tests) {
  const mine = shots.filter((s) => s.split('/').includes(t.name)).sort();
  mine.forEach((s) => used.add(s));
  t.shots = mine.slice(-3);
  t.log = logs.find((l) => l.split('/').includes(t.name));
}
const otherShots = shots.filter((s) => !used.has(s));

// Summary
const count = (st) => tests.filter((t) => t.status === st).length;
const total = tests.length, passed = count('passed'), failed = count('failed'), skipped = count('skipped');
const rate = total ? Math.round((passed / total) * 100) : 0;
const duration = tests.reduce((s, t) => s + t.time, 0).toFixed(1);

// Per-module summary rows (in config order, then anything unmapped)
const moduleNames = [...moduleOrder.map((k) => modules[k]), 'Other'];
const moduleRows = moduleNames.map((m) => {
  const ts = tests.filter((t) => t.module === m);
  if (!ts.length) return '';
  const p = ts.filter((t) => t.status === 'passed').length, f = ts.filter((t) => t.status === 'failed').length;
  return `<tr><td>${esc(m)}</td><td>${ts.length}</td><td class="num ok">${p}</td><td class="num bad">${f}</td><td>${Math.round((p / ts.length) * 100)}%</td></tr>`;
}).join('');

// Known bugs behind the failing tests in this run
const failedIds = new Set(tests.filter((t) => t.status === 'failed').map((t) => t.id));
const bugRows = bugs.map((b) => {
  const hit = b.testIds.filter((id) => failedIds.has(id));
  return hit.length ? `<tr><td>${bugLink(b)}</td><td>${esc(b.title)}</td><td>${esc(hit.join(', '))}</td></tr>` : '';
}).join('');
const unexplained = tests.filter((t) => t.status === 'failed' && !t.bugs.length);

const img = (s) => `<a href="${esc(s)}" target="_blank"><img src="${esc(s)}" alt="screenshot"></a>`;
const rows = tests.map((t) => `
  <tr class="${t.status}">
    <td>${esc(t.name)}${t.bugs.length ? `<div class="bugs">Known bug: ${t.bugs.map(bugLink).join(', ')}</div>` : ''}</td>
    <td><span class="badge ${t.status}">${t.status.toUpperCase()}</span></td>
    <td>${t.time.toFixed(1)}s</td>
    <td>${t.message ? `<pre>${esc(t.message)}</pre>` : ''}${t.shots.length ? `<div class="shots">${t.shots.map(img).join('')}</div>` : ''}${t.log ? `<a class="log" href="${esc(t.log)}" target="_blank">Maestro log</a>` : ''}</td>
  </tr>`).join('');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  body{font-family:Segoe UI,Arial,sans-serif;margin:0;background:#f5f6f8;color:#1d2330}
  header{background:#1f8f4e;color:#fff;padding:24px 32px}
  header h1{margin:0 0 6px;font-size:26px} header p{margin:0;opacity:.9;font-size:14px}
  main{padding:24px 32px}
  .cards{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:24px}
  .card{background:#fff;border-radius:8px;padding:16px 20px;min-width:140px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
  .card b{display:block;font-size:28px} .card span{font-size:13px;color:#5b6475}
  .card.ok b{color:#1f8f4e} .card.bad b{color:#c62828}
  .filters{margin-bottom:12px} .filters button{margin-right:6px;padding:6px 12px;border:1px solid #ccd;border-radius:6px;background:#fff;cursor:pointer}
  .filters button.on{background:#1d2330;color:#fff}
  table{width:100%;border-collapse:collapse;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08)}
  th,td{text-align:left;padding:10px 14px;border-bottom:1px solid #eceef2;vertical-align:top;font-size:14px}
  th{background:#eef0f4}
  .badge{padding:3px 8px;border-radius:10px;font-size:12px;font-weight:600}
  .badge.passed{background:#e3f4ea;color:#1f8f4e}.badge.failed{background:#fde7e7;color:#c62828}.badge.skipped{background:#eee;color:#666}
  pre{white-space:pre-wrap;background:#fff6f6;border-left:3px solid #c62828;padding:8px;margin:0 0 8px;font-size:12px}
  .shots img{height:220px;margin:4px;border:1px solid #ddd;border-radius:4px}
  .log{font-size:12px}
  .empty{padding:24px;background:#fff;border-radius:8px}
  h2{font-size:18px;margin:24px 0 10px}
  table.small{margin-bottom:8px} .num.ok{color:#1f8f4e;font-weight:600} .num.bad{color:#c62828;font-weight:600}
  .bugs{font-size:12px;margin-top:4px;color:#8a5a00}
  .warn{background:#fff4e0;border-left:3px solid #e69500;padding:8px 12px;font-size:14px}
</style></head>
<body>
<header><h1>${esc(title)}</h1>
<p>Run ${esc(path.basename(runDir))} · App ${esc(runInfo.appId || config.appId)} · Device ${esc(runInfo.device || 'default')} · ${runInfo.suite ? 'Suite ' + esc(runInfo.suite) : 'Tags ' + esc(runInfo.tags || 'all')}${runInfo.excludeTags ? ' · Excluded ' + esc(runInfo.excludeTags) : ''}</p></header>
<main>
<div class="cards">
  <div class="card"><b>${total}</b><span>Total</span></div>
  <div class="card ok"><b>${passed}</b><span>Passed</span></div>
  <div class="card bad"><b>${failed}</b><span>Failed</span></div>
  <div class="card"><b>${skipped}</b><span>Skipped</span></div>
  <div class="card"><b>${rate}%</b><span>Pass rate</span></div>
  <div class="card"><b>${duration}s</b><span>Duration</span></div>
</div>
${moduleRows ? `<h2>Summary by module</h2>
<table class="small"><thead><tr><th>Module</th><th>Tests</th><th>Passed</th><th>Failed</th><th>Pass rate</th></tr></thead><tbody>${moduleRows}</tbody></table>` : ''}
${bugRows ? `<h2>Known bugs behind failing tests</h2>
<table class="small"><thead><tr><th>Bug</th><th>Title</th><th>Failing tests</th></tr></thead><tbody>${bugRows}</tbody></table>` : ''}
${unexplained.length ? `<p class="warn">Failing tests with no known bug linked (new bugs or test issues to look at): ${esc(unexplained.map((t) => t.id || t.name).join(', '))}</p>` : ''}
<h2>All tests</h2>
${total ? `<div class="filters"><button class="on" data-f="all">All</button><button data-f="passed">Passed</button><button data-f="failed">Failed</button></div>
<table><thead><tr><th>Test</th><th>Status</th><th>Time</th><th>Details</th></tr></thead><tbody>${rows}</tbody></table>`
  : `<div class="empty">No results found in junit.xml. Check the console output of the run.</div>`}
${otherShots.length ? `<h3>Other screenshots</h3><div class="shots">${otherShots.map(img).join('')}</div>` : ''}
</main>
<script>
document.querySelectorAll('.filters button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.filters button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
  document.querySelectorAll('tbody tr').forEach(r=>r.style.display=(b.dataset.f==='all'||r.classList.contains(b.dataset.f))?'':'none');
});
</script>
</body></html>`;

fs.writeFileSync(path.join(runDir, 'index.html'), html, 'utf8');
console.log(`[report] ${title}: ${passed}/${total} passed -> ${path.join(runDir, 'index.html')}`);
