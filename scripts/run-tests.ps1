<#
.SYNOPSIS
  Runs the General Store Maestro suite and builds the "General store Results" HTML report.

.EXAMPLE
  .\scripts\run-tests.ps1                         # everything in flows/config.yaml
  .\scripts\run-tests.ps1 -Suite regression       # full regression (suites are listed in config/app.json -> suites)
  .\scripts\run-tests.ps1 -Suite smoke            # smoke suite
  .\scripts\run-tests.ps1 -Suite e2e              # one module (home, products, cart, website, e2e)
  .\scripts\run-tests.ps1 -Tags smoke             # smoke only
  .\scripts\run-tests.ps1 -Tags home -ExcludeTags data-driven
  .\scripts\run-tests.ps1 -Flows flows\home\HOME-07_data_driven_shoppers.yaml   # re-run specific flows
  .\scripts\run-tests.ps1 -Device <device-serial> # pick a device (else config/app.json deviceId, else the only one connected)

  If PowerShell blocks scripts, run:  powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1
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
