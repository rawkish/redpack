<#
  fetch.ps1 -- Windows/PowerShell version of fetch.sh.

  Populate resources/ for COPY into the pentest-sandbox image. Run ONCE
  (or to refresh). Downloads the heavy, static resources so the image build
  doesn't re-download them every time (mirrors how Burp is vendored):
    * SecLists (full)                 -> resources\seclists.tar.gz
    * trusted DNS resolvers            -> resources\resolvers.txt
    * Go/Rust release single-binaries  -> resources\bin\<tool>

  These artefacts are gitignored; THIS script is committed. Tool versions are
  NOT pinned -- each binary is resolved from its GitHub "latest" release.

  Requirements: PowerShell 5+, and 'tar' (built into Windows 10/11).
  Usage:  powershell -File resources\fetch.ps1
#>

$ErrorActionPreference = "Stop"
# Windows PowerShell 5.1 defaults to TLS 1.0/1.1; GitHub requires TLS 1.2+.
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Bin = Join-Path $Dir "bin"
New-Item -ItemType Directory -Force -Path $Bin | Out-Null
$Tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("fetch_" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $Tmp | Out-Null

function Note($m) { Write-Host "[*] $m" -ForegroundColor Cyan }
function Warn($m) { Write-Host "[!] $m" -ForegroundColor Yellow }

# Optional GitHub token avoids the 60 req/h unauthenticated API rate limit.
$Headers = @{ "User-Agent" = "pentest-fetch" }
if ($env:GITHUB_TOKEN) { $Headers["Authorization"] = "Bearer $($env:GITHUB_TOKEN)" }

# --- SecLists (full, ~1 GB) ---
$SecList = Join-Path $Dir "seclists.tar.gz"
if (Test-Path $SecList) {
    Note "SecLists already present (delete resources\seclists.tar.gz to refresh)."
} else {
    Note "Downloading SecLists (full, ~1 GB)..."
    Invoke-WebRequest -Uri "https://github.com/danielmiessler/SecLists/archive/refs/heads/master.tar.gz" -OutFile $SecList -Headers $Headers -UseBasicParsing
}

# --- Trusted DNS resolvers ---
Note "Downloading trusted DNS resolvers..."
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/trickest/resolvers/main/resolvers.txt" -OutFile (Join-Path $Dir "resolvers.txt") -Headers $Headers -UseBasicParsing

# --- ysoserial (Java deserialization gadget chains -- uberjar) ---
Note "Downloading ysoserial (uberjar)..."
Invoke-WebRequest -Uri "https://github.com/frohoff/ysoserial/releases/latest/download/ysoserial-all.jar" -OutFile (Join-Path $Dir "ysoserial-all.jar") -Headers $Headers -UseBasicParsing

# --- GitHub release single-binaries (linux/amd64) ---
function Get-GhBin($repo, $name, $rx) {
    Note "Fetching $name (latest from $repo)..."
    # Pull raw JSON and regex the download URLs (robust across PS versions --
    # avoids PS 5.1's flaky object parsing of the GitHub API response). Prefer the
    # marked 'latest' release; fall back to the releases list for repos that don't
    # mark one (404 on /releases/latest).
    $json = ""
    try {
        $json = (Invoke-WebRequest -Uri "https://api.github.com/repos/$repo/releases/latest" -Headers $Headers -UseBasicParsing).Content
    } catch { $json = "" }
    if ($json -notmatch "browser_download_url") {
        try {
            $json = (Invoke-WebRequest -Uri "https://api.github.com/repos/$repo/releases" -Headers $Headers -UseBasicParsing).Content
        } catch {
            Warn "  GitHub API failed for ${repo}: $($_.Exception.Message) -- skipping $name."
            return
        }
    }
    $pattern = '"browser_download_url":\s*"([^"]+)"'
    $urls = [regex]::Matches($json, $pattern) | ForEach-Object { $_.Groups[1].Value }
    $url = $urls | Where-Object { $_ -match $rx } | Select-Object -First 1
    if (-not $url) {
        Warn "  no asset matching /$rx/ for $repo -- skipping $name."
        return
    }

    $f = Join-Path $Tmp ([System.IO.Path]::GetFileName($url))
    Invoke-WebRequest -Uri $url -OutFile $f -Headers $Headers -UseBasicParsing
    $x = Join-Path $Tmp "x_$name"
    New-Item -ItemType Directory -Force -Path $x | Out-Null

    if ($f -match '\.zip$') {
        Expand-Archive -Path $f -DestinationPath $x -Force
    } elseif ($f -match '\.(tar\.gz|tgz)$') {
        tar -xzf $f -C $x
    } else {
        Copy-Item $f (Join-Path $x $name)
    }

    # Locate the binary (exact name first, else first file).
    $found = Get-ChildItem -Path $x -Recurse -File | Where-Object { $_.Name -eq $name } | Select-Object -First 1
    if (-not $found) { $found = Get-ChildItem -Path $x -Recurse -File | Select-Object -First 1 }
    if (-not $found) {
        Warn "  could not locate $name binary in archive."
        return
    }

    Copy-Item $found.FullName (Join-Path $Bin $name) -Force
    Note "  -> bin\$name"
}

# Patterns match case-insensitively (PS default) against the asset URL. Accept
# both ProjectDiscovery (linux_amd64) and goreleaser (Linux_x86_64) conventions.
Get-GhBin "projectdiscovery/dnsx"        "dnsx"        'linux[_-]amd64\.zip$'
Get-GhBin "projectdiscovery/subfinder"   "subfinder"   'linux[_-]amd64\.zip$'
Get-GhBin "projectdiscovery/naabu"       "naabu"       'linux[_-]amd64\.zip$'
Get-GhBin "projectdiscovery/interactsh"  "interactsh-client" 'interactsh-client.*linux[_-]amd64\.zip$'
Get-GhBin "lc/gau"                       "gau"         'linux[_-](amd64|x86_64)\.tar\.gz$'
Get-GhBin "hahwul/dalfox"                "dalfox"      'linux[_-](amd64|x86_64)\.tar\.gz$'
Get-GhBin "PentestPad/subzy"             "subzy"       'linux[_-](amd64|x86_64)\.tar\.gz$'
Get-GhBin "sensepost/gowitness"          "gowitness"   'linux[_-]amd64$'
Get-GhBin "epi052/feroxbuster"           "feroxbuster" 'x86_64-linux-feroxbuster\.tar\.gz$'
Get-GhBin "trufflesecurity/trufflehog"   "trufflehog"  'linux[_-](amd64|x86_64)\.tar\.gz$'
Get-GhBin "gitleaks/gitleaks"   "gitleaks"  '.*linux_x64\.tar\.gz$'

Remove-Item -Recurse -Force $Tmp
Note "Done. resources\ is populated. Next:  docker build -t pentest-sandbox ."
