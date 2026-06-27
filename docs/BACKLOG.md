# Backlog

Tracks what the skills assume but is owned outside the KB (infra/image), plus the
remaining KB roadmap. Skills are written; these make them actually run.

## 1. Sandbox image — CLI tools (finalized set)

Recon/DNS: `nmap` `naabu` `subfinder` `dnsx` `dnsgen` `dnsutils` `gau` `httpx`
`katana` `gowitness` `cloud_enum` `subzy`
Content/params: `ffuf` `feroxbuster` `arjun` `xnLinkFinder`
Vuln: `nuclei` `nikto` `sqlmap` `dalfox` `commix` `sstimap` `jwt_tool` `wpscan`
`graphw00f` `clairvoyance` `wafw00f` `testssl.sh` `git-dumper`
Exploit/OOB: `interactsh-client` `ysoserial` `phpggc`
Secrets: `trufflehog` `gitleaks`
Creds: `hydra` `john`  ·  MFA: `pyotp`
Browser: `patchright` (+ Chromium)  ·  Proxy: `burpsuite` (Pro)

Status: **provision + smoke-test each in the image.** Skills reference these by name.

## 2. Resources / data packs

- [ ] **SecLists** at `/usr/share/seclists/` (DNS, content-discovery, params, creds, payloads)
- [ ] DNS **resolvers** at `/usr/share/seclists/resolvers.txt`
- [ ] nuclei templates pre-updated (already baked)

## 3. Burp extensions (BApps) to pre-load

Configure **Jython + JRuby**, then auto-load via Burp user config:

Access/authz: **Autorize**, **AuthMatrix** · Scan: **ActiveScan++**, **Backslash
Powered Scanner**, **Param Miner** · Injection: **HTTP Request Smuggler**, **Turbo
Intruder** · Deser: **Java Deserialization Scanner**, **Freddy** · Tokens: **JWT
Editor** · API: **InQL** · OOB: **Collaborator Everywhere** · Evasion:
**Hackvertor**, **IP Rotate**, **Distribute Damage** · Upload: **Upload Scanner** ·
Versions: **Retire.js**, **Software Vulnerability Scanner** · Workflow: **Logger++**,
**Stepper**, **Piper**, **Copy As curl/python**. (DOM Invader = built-in, enable it.)

Mapping per skill: see `tool-burp`.

## 4. Runtime tool wiring (deepagents)

- [x] `browser_session` (stealth) exposed; exploit+scanner `tools:` updated
- [ ] confirm CLI tools reachable from agents' `execute`
- [ ] `interactsh-client` callable by scanner/recon (not only exploit)

## 5. KB roadmap (skills still to build)

- [ ] `api/` group — OWASP API Top 10 (REST/GraphQL/gRPC, OpenAPI import)
- [ ] `op-stealth-and-rate` — pacing/jitter/IP-rotation (avoid getting blocked)
- [ ] recon depth — `recon-osint`, `recon-js-analysis`, `recon-tech-cve`
- [ ] reporting — `report-evidence`, `report-retest`, `report-templates`
- [ ] methodology — `meth-pre-engagement` (scope/RoE/authorization), cleanup
- [ ] `net/` (AD/Kerberos/SMB-relay/pivot/priv-esc) — the red-team turn
- [ ] `mobile/` (Frida/objection/MobSF, MASVS)
- [ ] memory restructure + memory→skill consolidation (KB plan §7)
- [ ] **depth passes** — enrich `references/` from specialized repos (KB plan §8)

## 6. RoE notes (carry into engagements)

- Anti-bot/CAPTCHA bypass & brute-force are **authorization-gated** — prefer client
  IP-whitelisting / test env / test creds over defeating controls.
- TEST-account credentials only; never hardcode real creds or solver-service keys.
