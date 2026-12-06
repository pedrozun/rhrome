# Builds a Rhrome release: optimized browser, installer with the browser inside, portable zip,
# and the signed update manifest.
#
#   pwsh scripts/release.ps1 [-Key "$env:USERPROFILE\.rhrome\rhrome-release.key"] [-Notes "…"] [-Tag beta]
#
# -Tag beta builds for the beta channel: the update manifest then points at the pre-release tagged
# "beta" (replaced with each beta) instead of "v<version>".
#
# Output goes to dist/. The signing key must never be committed.
param(
    [string]$Key = "$env:USERPROFILE\.rhrome\rhrome-release.key",
    [string]$Notes = "",
    [string]$Tag = ""
)
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
if ($Tag -and $Tag -ne "beta") { throw "-Tag must be empty (stable) or 'beta'" }

$version = (Select-String -Path Cargo.toml -Pattern '^version = "(.+)"' | Select-Object -First 1).Matches[0].Groups[1].Value
Write-Host "Rhrome $version"
if ($Tag -eq "beta" -and $version -notmatch '-') { throw "a beta needs a pre-release version such as 0.5.5-beta.1" }
if (-not $Tag -and $version -match '-') { throw "$version is a pre-release: build it with -Tag beta" }

cargo build --release -p rhrome-browser
if ($LASTEXITCODE) { throw "browser build failed" }
cargo build --release -p rhrome-update --bin rhrome-sign
if ($LASTEXITCODE) { throw "signer build failed" }

$env:RHROME_SETUP_PAYLOAD = (Resolve-Path target\release\rhrome.exe).Path
cargo build --release -p rhrome-setup
if ($LASTEXITCODE) { throw "installer build failed" }
Remove-Item Env:\RHROME_SETUP_PAYLOAD

New-Item -ItemType Directory -Force dist | Out-Null
Remove-Item dist\* -Force -ErrorAction SilentlyContinue
$setup = "dist\RhromeSetup-$version.exe"
Copy-Item target\release\RhromeSetup.exe $setup

$portable = "dist\portable"
New-Item -ItemType Directory -Force $portable | Out-Null
Copy-Item target\release\rhrome.exe, LICENSE, README.md $portable
Compress-Archive -Path "$portable\*" -DestinationPath "dist\Rhrome-$version-portable-x64.zip" -Force
Remove-Item $portable -Recurse -Force

if (Test-Path $Key) {
    $env:RHROME_RELEASE_TAG = $Tag
    & target\release\rhrome-sign.exe manifest $Key $setup $version dist $Notes
    $failed = $LASTEXITCODE
    Remove-Item Env:\RHROME_RELEASE_TAG -ErrorAction SilentlyContinue
    if ($failed) { throw "signing failed" }
} else {
    Write-Warning "Signing key not found at $Key - no update manifest produced."
}

Get-ChildItem dist | ForEach-Object {
    $hash = (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower()
    "{0,-40} {1,12:N0} bytes  {2}" -f $_.Name, $_.Length, $hash
}
