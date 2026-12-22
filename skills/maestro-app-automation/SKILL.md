---
name: "maestro-app-automation"
description: "Build a Maestro UI test project for any Android app on Windows, module by module with approvals: explore, plan, JSON data, HTML report, bug files, E2E and regression suites."
---

# Maestro app automation

Takes an Android app from nothing to a full Maestro regression suite with an HTML report and evidenced bug files.

Proven on: Windows, PowerShell 5.1, Maestro CLI 2.10.0, Node.js 24, one Samsung phone (1080x2400). iOS, Mac and Linux were not tried. Say so if the user needs them.

## Rules that always apply

1. **Ask, never assume or invent.** If the expected behaviour is unknown, ask. If there is no answer, leave the test out and record why in the README.
2. **Plan, explain, get approval, then build.** Every module gets its own plan.
3. **Building and running are two approvals.** Approval to build is not approval to run. Ask again before each test run. One approval covers the run it was given for.
4. **One module at a time.** Do not start the next until the current one is run, reported and accepted.
5. **Nothing hardcoded in flows.** Test data, expected texts, element ids, timeouts, app id and report title live in JSON. The one exception is listed under "Maestro problems already solved".
6. **A failing test that shows a real bug stays failing.** Never loosen an assertion to get a pass.
7. **No secrets in JSON or git.** If the app needs a login, ask for a test account and how to supply it. Maestro reads shell variables that start with `MAESTRO_`; check the current Maestro docs before relying on it.

## Phase 0: Ask first

Ask only for what the user has not already said:
- App: package name or APK, version, and whether it is already installed
- Device: which phone or emulator, and whether the screen can be kept unlocked
- Project folder on the PC
- Report title (offer `<App name> Results`)
- Any spec, requirements or business rules
- Who sets bug severity: the user, or you as a suggestion
- Whether clearing the app's data before each test is acceptable

Then check the tools without changing anything: `maestro --version`, `adb devices`, `node --version`, `java -version`. Tell the user what is missing, and ask before installing.

## Phase 1: Explore by hand

Get a yes before touching the device. Use adb only: taps, screenshots, and `adb shell uiautomator dump`. Write no flows yet.

Visit every screen and save `exploration/<app>-exploration.md` with:
- Date, device, app version, activities
- A screen map (which action leads where)
- Per screen: a table of element, resource-id and notes, plus the default values
- Exact messages (toasts, dialogs, validation), copied character by character
- Behaviour of Back, both the app's button and the phone's
- **Observations to confirm:** anything odd. These are not bugs yet.

Save a screenshot for each oddity, because it becomes bug evidence later.

Then ask the user:
1. Which observations are bugs, and what is the correct behaviour for each?
2. Is this module list and order right? (Usually one module per screen in the order a user meets them, then E2E and regression.)

## Phase 2: Repeat for each module

### 2a. Plan
Save `plans/plan-NN-<module>.md` containing:
- Status line: "waiting for approval. Nothing is built or run yet."
- Test case table: ID, scenario, expected result, tags
- New data, locator and subflow files
- Tests expected to fail, and on which bug
- What is not included
- Numbered questions

Cover: screen loads with defaults, happy path, each validation message, invalid input, boundaries (first and last list item, empty, several), state kept or lost after Back, and data-driven rows. Cover invalid input only where the user confirmed the rule.

Plan 01 also covers the project setup. **Stop and wait for approval.**

### 2b. Build
In this order: locators, data, subflows, flows, `flows/config.yaml`, `config/app.json` (modules and suites), README test table.

Check without the device: run `node scripts/build-data.js`, confirm every `output.*` path used in a flow exists in the JSON, and confirm every `runFlow` path exists. Report what was built and say it has not been run.

### 2c. Run
**Ask for approval to run.** Say which suite, which device and roughly how long. Then run it with `run-tests.ps1`.

### 2d. Sort the failures
For each failure read the error, screenshot and Maestro log, then decide:
- **Test problem** (locator, timing, scrolling): fix it and re-run only those flows with `-Flows`, within the approval given or after asking.
- **App bug:** write a bug file and keep the test failing.
- **Unclear:** ask the user which behaviour is right.

After fixes, offer one full run of the module as its reference report.

### 2e. Report back
Give passed and total, each failure with its bug, the report link, and what comes next. Save the user's decisions to project memory if there is one.

## Phase 3: E2E and regression

Plan and approve it like any other module.
- Suggest a few journeys: the happy path through every screen, a change-your-mind path (add, go back, remove, continue), and one journey per user row in the data.
- Build journeys from existing subflows. Put their data in `data/e2e.json`.
- For data-driven journeys use one flow file per row, passing a row index, so one failure does not hide the others.
- `smoke` is the few critical tests. `regression` is everything.
- Finish with a full regression run (after approval) as the reference report.

## Project layout

```
<Project>/
  config/app.json        app id, device, report title, timeouts, modules, suites
  data/<module>.json     test data and expected texts
  data/common.json       texts shared by several modules
  locators/<screen>.json element ids, one file per screen
  subflows/common/       launch_app.yaml
  subflows/<module>/     reusable steps with parameters, never run alone
  flows/config.yaml      module folders in the suite
  flows/<module>/        one test case per file
  scripts/               build-data.js, run-tests.ps1, generate-report.js
  reports/<timestamp>/   index.html, junit.xml, run-info.json, artifacts/
  bugs/                  README.md index, BUG-NNN.md, evidence/
  README.md
  .gitignore
```

`.gitignore`:
```
.generated/
reports/*
!reports/.gitkeep
```

`flows/config.yaml` (add one line per module as it is built):
```yaml
flows:
  - "login/*"
```

`config/app.json` (replace every example value; `modules` maps a test ID prefix to its display name):
```json
{
  "appId": "com.example.app",
  "deviceId": "",
  "reportTitle": "Example App Results",
  "timeouts": { "screenLoad": 10000, "toast": 4000, "listScroll": 180000, "dialog": 4000, "webLoad": 15000 },
  "retries": { "longPress": 3, "listSwipes": 10 },
  "modules": { "LOGIN": "Login", "E2E": "End-to-end" },
  "suites": ["regression", "smoke", "login", "e2e"]
}
```

The README covers: requirements, layout, how data works, run commands, tags, the test case table, tests left out and why, and how to add a module.

## How data reaches the flows

Maestro's JavaScript cannot read files, so `build-data.js` merges all JSON into `.generated/testdata.js` before each run:

| Source | In flows |
|---|---|
| `config/app.json` | `output.config` |
| `data/login.json` | `output.login` (raw) and `output.loginRegex` (escaped) |
| `locators/login.json` | `output.loc.login` |

Maestro `text:` selectors are regular expressions. Use the `Regex` copy in `text:` selectors, and the raw copy in `inputText`. Work out totals and other derived values from the data in a script instead of typing them in.

`subflows/common/launch_app.yaml`, called first by every test (replace the wait locator with the first screen's main element):
```yaml
appId: ${APP_ID}
---
- runScript: ../../.generated/testdata.js
- launchApp:
    appId: ${output.config.appId}
    clearState: true
    stopApp: true
- extendedWaitUntil:
    visible:
      id: ${output.loc.login.submitButton}
    timeout: ${output.config.timeouts.screenLoad}
```

Example subflow, `subflows/login/enter_username.yaml`:
```yaml
# Clears the username field and types ${USERNAME}.
# Params: USERNAME
appId: ${APP_ID}
---
- tapOn:
    id: ${output.loc.login.usernameField}
- eraseText
- inputText: ${USERNAME}
- hideKeyboard
```

Example test, `flows/login/LOGIN-02_empty_username.yaml`:
```yaml
appId: ${APP_ID}
name: "LOGIN-02 Empty username shows a message"
tags:
  - login
  - smoke
  - regression
  - negative
---
- runFlow: ../../subflows/common/launch_app.yaml
- runFlow: ../../subflows/login/submit_form.yaml
- extendedWaitUntil:
    visible:
      text: ${output.loginRegex.messages.emptyUsername}
    timeout: ${output.config.timeouts.toast}
```

Loop over data rows:
```yaml
- evalScript: ${output.row = 0}
- repeat:
    while:
      true: ${output.row < output.login.validUsers.length}
    commands:
      - runFlow:
          file: ../../subflows/login/enter_username.yaml
          env:
            USERNAME: ${output.login.validUsers[output.row].username}
      - evalScript: ${output.row = output.row + 1}
```

Conventions:
- Test ID is `<PREFIX>-NN`, or `<PREFIX>-NN-N` for one file per data row. The flow `name:` starts with the ID.
- Every test has its module tag and `regression`. Add `smoke`, `negative` or `data-driven` where they fit.
- Each subflow starts with a comment giving its purpose and parameters.
- To pass a list to a subflow, use `JSON.stringify(...)` and `JSON.parse` it inside.
- Tests are independent: each starts from a clean app.

## Maestro problems already solved

Seen with Maestro 2.10.0. Check them again on other versions.
- **Regex text:** a price like `$120.00` never matches as raw text. Use the `Regex` copy.
- **Flow names become Windows folder names:** do not use `: \ / * ? " < > |` in `name:`.
- **Swipe coordinates and `visibilityPercentage` must be literal values,** because Maestro reads them before data is loaded. This is the only allowed hardcoding. Comment it.
- **`index:` counts after the other filters,** so it cannot prove order by text. Use `rightOf:` and `below:`.
- **Repeated buttons in a list:** target the button with `below:` the item's name.
- **Long lists:** give `scrollUntilVisible` a long timeout. The last item can sit half hidden, so use `visibilityPercentage: 50`.
- **`scrollUntilVisible` goes one way.** Keep list data in on-screen order or handle both directions.
- **`longPressOn` may work only in the first test of a run.** Fallback: a swipe with the same start and end and `duration: 1500`, repeated until the dialog shows.
- **WebViews may expose no ids.** Recognise them by the app root being present and the native toolbar being gone.
- **PowerShell 5.1 writes JSON with a BOM.** The scripts strip it.
- **PowerShell blocks scripts:** use `powershell -ExecutionPolicy Bypass -File ...`.
- **"Failed to record heartbeat"** in the log was harmless.
- **Screen locks mid-run:** with the user's yes, `adb shell svc power stayon usb`. Undo with `adb shell svc power stayon false`.

## Bug files

One file per bug, `bugs/BUG-NNN.md`, plus a row in `bugs/README.md` (ID, title, module, severity, status). Copy evidence into `bugs/evidence/`, because report folders are git-ignored.

```markdown
# BUG-001: <what is wrong, in one line>

| Field | Value |
|---|---|
| Module | <module> |
| Severity (suggested) | <High / Medium / Low> |
| Priority (suggested) | <P1 / P2 / P3> |
| Found | <date, manual exploration or run folder> |
| Device | <model, app version> |

**Steps**
1. ...

**Expected:** <and who or what confirmed it>

**Actual:** ...

**Evidence**
- `evidence/BUG-001_1_<what>.png`

**Automated check:** `LOGIN-02 Empty username shows a message` (fails until fixed).
```

The report links a bug to a test when the bug file names it in backticks as `` `ID title` ``. Name only tests that fail because of that bug.

## Running

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Suite smoke
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Suite regression
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Suite login
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Flows flows\login\LOGIN-02_empty_username.yaml
```

The report shows totals, a summary by module, known bugs behind failing tests, a warning for failures with no known bug, and each test with its error, last screenshots and log.

## Scripts

Create these three files exactly as written. They hold no app-specific values.

### scripts/build-data.js

```js
#!/usr/bin/env node
/**
 * Merges the JSON source files into .generated/testdata.js, which Maestro loads with runScript.
 *   config/app.json       -> output.config
 *   data/<name>.json      -> output.<name> and output.<name>Regex (strings regex-escaped)
 *   locators/<name>.json  -> output.loc.<name>
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, '.generated');
const outFile = path.join(outDir, 'testdata.js');

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (err) {
    console.error(`[build-data] Invalid JSON in ${path.relative(root, file)}: ${err.message}`);
    process.exit(1);
  }
}

function jsonFilesIn(dir) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full).filter((f) => f.endsWith('.json')).sort()
    .map((f) => ({ key: path.basename(f, '.json'), file: path.join(full, f) }));
}

const reserved = new Set(['config', 'loc']);
const escapeRegex = (v) => {
  if (typeof v === 'string') return v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (Array.isArray(v)) return v.map(escapeRegex);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, escapeRegex(x)]));
  return v;
};
const lines = [
  '// AUTO-GENERATED by scripts/build-data.js. Do not edit. Change the JSON files instead.',
  `output.config = ${JSON.stringify(readJson(path.join(root, 'config', 'app.json')))};`,
];

for (const { key, file } of jsonFilesIn('data')) {
  if (reserved.has(key)) {
    console.error(`[build-data] data/${key}.json uses a reserved name (${[...reserved].join(', ')})`);
    process.exit(1);
  }
  if (key.endsWith('Regex')) {
    console.error(`[build-data] data/${key}.json: names ending in "Regex" are reserved`);
    process.exit(1);
  }
  const data = readJson(file);
  lines.push(`output.${key} = ${JSON.stringify(data)};`);
  lines.push(`output.${key}Regex = ${JSON.stringify(escapeRegex(data))};`);
}

const loc = {};
for (const { key, file } of jsonFilesIn('locators')) loc[key] = readJson(file);
lines.push(`output.loc = ${JSON.stringify(loc)};`);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outFile, lines.join('\n') + '\n', 'utf8');
console.log(`[build-data] Wrote ${path.relative(root, outFile)}`);
```

Data and locator file names must be valid JavaScript names: letters, digits and underscores, no hyphens.

### scripts/run-tests.ps1

```powershell
<#
.SYNOPSIS
  Runs the Maestro suite and builds the HTML report (title in config/app.json -> reportTitle).
.EXAMPLE
  .\scripts\run-tests.ps1 -Suite regression     # suites are listed in config/app.json -> suites
  .\scripts\run-tests.ps1 -Tags smoke -ExcludeTags data-driven
  .\scripts\run-tests.ps1 -Flows a.yaml,b.yaml  # re-run specific flows
  .\scripts\run-tests.ps1 -Device <serial>      # else config deviceId, else the only one connected
#>
param(
  [string]$Suite = "",
  [string]$Tags = "",
  [string]$ExcludeTags = "",
  [string]$Device = "",
  [string[]]$Flows = @()
)

$ErrorActionPreference = "Stop"
$Flows = @($Flows | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# 1. Build test data from JSON
node "$root\scripts\build-data.js"
if ($LASTEXITCODE -ne 0) { throw "Test data build failed." }

# 2. Read settings
$config = Get-Content "$root\config\app.json" -Raw | ConvertFrom-Json
if (-not $Device) { $Device = $config.deviceId }

# A suite is a tag: every test carries its module tag, "regression", and "smoke" where it applies.
if ($Suite) {
  if ($config.suites -notcontains $Suite) { throw "Unknown suite '$Suite'. Use one of: $($config.suites -join ', ')" }
  if ($Tags) { throw "Use either -Suite or -Tags, not both." }
  $Tags = $Suite
}

# 3. Prepare run folder
$stamp  = Get-Date -Format "yyyyMMdd-HHmmss"
$runDir = Join-Path $root "reports\$stamp"
New-Item -ItemType Directory -Force -Path "$runDir\artifacts" | Out-Null

@{
  startedAt   = (Get-Date).ToString("s")
  suite       = $Suite
  tags        = $Tags
  excludeTags = $ExcludeTags
  device      = $Device
  flows       = ($Flows -join ", ")
  appId       = $config.appId
} | ConvertTo-Json | Set-Content "$runDir\run-info.json" -Encoding UTF8

# 4. Run Maestro
$maestroArgs = @()
if ($Device) { $maestroArgs += @("--device", $Device) }
$targets = if ($Flows.Count) { $Flows | ForEach-Object { (Resolve-Path $_).Path } } else { @("$root\flows") }
$maestroArgs += @("test") + $targets
$maestroArgs += @(
  "-e", "APP_ID=$($config.appId)",
  "--format", "JUNIT",
  "--output", "$runDir\junit.xml",
  "--test-output-dir", "$runDir\artifacts",
  "--test-suite-name", $config.reportTitle)
if ($Tags)        { $maestroArgs += "--include-tags=$Tags" }
if ($ExcludeTags) { $maestroArgs += "--exclude-tags=$ExcludeTags" }

Write-Host "maestro $($maestroArgs -join ' ')"
& maestro @maestroArgs
$maestroExit = $LASTEXITCODE

# 5. Build the HTML report (always, even when tests fail)
node "$root\scripts\generate-report.js" "$runDir"
Write-Host "Report: $runDir\index.html"
exit $maestroExit
```

### scripts/generate-report.js

```js
#!/usr/bin/env node
/**
 * Builds the HTML report for one run folder:  node scripts/generate-report.js reports/<timestamp>
 * Reads junit.xml, run-info.json, artifacts/**   Writes index.html
 * Title: config/app.json -> reportTitle. Modules: test ID prefix -> config/app.json -> modules.
 * Known bugs: any bugs/BUG-*.md that names a test in backticks is linked to that test.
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

// Screenshots and logs. Maestro writes artifacts/<date>/<flow name>/..., so match on the folder path.
const shots = [];
const logs = [];
(function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    const rel = path.relative(runDir, p).split(path.sep).join('/');
    if (e.isDirectory()) walk(p);
    else if (/\.png$/i.test(e.name)) shots.push(rel);
    else if (e.name === 'maestro.log') logs.push(rel);
  }
})(path.join(runDir, 'artifacts'));
const used = new Set();
for (const t of tests) {
  const mine = shots.filter((s) => s.split('/').includes(t.name)).sort();
  mine.forEach((s) => used.add(s));
  t.shots = mine.slice(-3); // the last one is the failure point
  t.log = logs.find((l) => l.split('/').includes(t.name));
}
const otherShots = shots.filter((s) => !used.has(s));

// Summary
const count = (st) => tests.filter((t) => t.status === st).length;
const total = tests.length, passed = count('passed'), failed = count('failed'), skipped = count('skipped');
const rate = total ? Math.round((passed / total) * 100) : 0;
const duration = tests.reduce((s, t) => s + t.time, 0).toFixed(1);

const moduleNames = [...moduleOrder.map((k) => modules[k]), 'Other'];
const moduleRows = moduleNames.map((m) => {
  const ts = tests.filter((t) => t.module === m);
  if (!ts.length) return '';
  const p = ts.filter((t) => t.status === 'passed').length, f = ts.filter((t) => t.status === 'failed').length;
  return `<tr><td>${esc(m)}</td><td>${ts.length}</td><td class="num ok">${p}</td><td class="num bad">${f}</td><td>${Math.round((p / ts.length) * 100)}%</td></tr>`;
}).join('');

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
<table id="tests"><thead><tr><th>Test</th><th>Status</th><th>Time</th><th>Details</th></tr></thead><tbody>${rows}</tbody></table>`
  : `<div class="empty">No results found in junit.xml. Check the console output of the run.</div>`}
${otherShots.length ? `<h3>Other screenshots</h3><div class="shots">${otherShots.map(img).join('')}</div>` : ''}
</main>
<script>
document.querySelectorAll('.filters button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.filters button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
  document.querySelectorAll('#tests tbody tr').forEach(r=>r.style.display=(b.dataset.f==='all'||r.classList.contains(b.dataset.f))?'':'none');
});
</script>
</body></html>`;

fs.writeFileSync(path.join(runDir, 'index.html'), html, 'utf8');
console.log(`[report] ${title}: ${passed}/${total} passed -> ${path.join(runDir, 'index.html')}`);
```

If the report shows fewer tests than expected, compare `junit.xml` with the flows folder first: the tags or `flows/config.yaml` are the usual cause.