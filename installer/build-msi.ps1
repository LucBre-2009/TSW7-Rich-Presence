$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$PublishDir = Join-Path $ProjectRoot 'release\win-unpacked\'
$MsiDir = Join-Path $ProjectRoot 'release\installer'
$MsiPath = Join-Path $MsiDir 'TSW7-Rich-Presence-Setup.msi'

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js is required. Install the current LTS version first.' }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw 'npm was not found. Reinstall Node.js with npm.' }
if (-not (Get-Command wix -ErrorAction SilentlyContinue)) { throw 'WiX Toolset CLI was not found. Install it with: dotnet tool install --global wix' }

Set-Location $ProjectRoot
Write-Host '[1/3] Installing project dependencies...'
npm install
if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }

Write-Host '[2/3] Packaging the Electron application for Windows x64...'
npx --yes electron-builder --win dir --x64
if ($LASTEXITCODE -ne 0) { throw 'electron-builder failed.' }
if (-not (Test-Path (Join-Path $PublishDir 'TSW7 Rich Presence.exe'))) { throw 'Packaged application executable was not found.' }

New-Item -ItemType Directory -Force -Path $MsiDir | Out-Null
Write-Host '[3/3] Preparing WiX UI extension...'
wix extension add -g WixToolset.UI.wixext
if ($LASTEXITCODE -ne 0) { throw 'Could not install the WiX UI extension.' }

Write-Host '[3/3] Building MSI installer...'
wix build (Join-Path $PSScriptRoot 'Product.wxs') -arch x64 -ext WixToolset.UI.wixext -d "PublishDir=$PublishDir" -o $MsiPath
if ($LASTEXITCODE -ne 0) { throw 'WiX failed to build the MSI.' }
Write-Host "MSI created: $MsiPath" -ForegroundColor Green
