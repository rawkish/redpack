# Backlog

Tracks what the skills assume but is owned outside the KB (infra/image), plus the
remaining KB roadmap. Skills are written; these make them actually run.

## 1. Sandbox image — CLI tools (finalized set)

Recon/DNS: `nmap` `naabu` `subfinder` `dnsx` `dnsgen` `dnsutils` `gau` `httpx`
`katana` `gowitness` `cloud_enum`  (subdomain takeover via nuclei `-tags takeover`)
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
- [x] `op-stealth-and-rate` — built + wired into recon/scanner/exploit playbooks (standing rule)
- [x] `recon-js-analysis` — built (current tools only: katana/gau/xnLinkFinder/trufflehog/gitleaks + python source-map recovery)
- [ ] recon depth (remaining) — `recon-osint` (needs API keys+egress), `recon-tech-cve` (add searchsploit)
- [ ] reporting — `report-evidence`, `report-retest`, `report-templates`
- [ ] methodology — `meth-pre-engagement` (scope/RoE/authorization), cleanup
- [ ] `net/` (AD/Kerberos/SMB-relay/pivot/priv-esc) — the red-team turn
- [ ] `mobile/` (Frida/objection/MobSF, MASVS)
- [ ] memory restructure + memory→skill consolidation (KB plan §7)
- [ ] **depth passes** — enrich `references/` from specialized repos (KB plan §8)

## 5b. Architecture — next iteration (under review)

- [ ] **Hybrid plan-and-execute** (evaluated, deferred). Replace the monolithic
  exploit phase with: (a) keep batch automated sweep as a safety net; (b) a
  **planner** that turns recon+scan output into a *prioritized, capped* test-case
  queue, walking web-index/WSTG as a mandatory coverage checklist; (c) a generic
  **tester** sub-agent (one definition, dispatched per case) executing one scoped
  case each under a **global rate/concurrency budget** (small batches / shared Burp
  proxy chokepoint); (d) a holistic/chain pass + aggregate/dedup → report.
  - Wins: rabbit-hole containment is *structural* (small scoped units), coverage
    is an explicit auditable artifact, blurry scanner/exploit seam dissolves.
  - Open flaws to solve before adopting: planner coverage = single point of failure
    (mitigate with WSTG checklist + keep batch sweep); combinatorial explosion
    (cap/prioritize the queue); shared rate-limit vs isolated-agent coordination
    (route all through one proxy); cross-cutting/chain bugs (explicit chain cases +
    final pass); don't atomize efficient batch tools (nuclei/nikto stay batch).
  - Interim: the 3 prompt-level fixes (seam, observations hand-off, budgets) are
    done and reusable in this architecture.

## 6. RoE notes (carry into engagements)

- Anti-bot/CAPTCHA bypass & brute-force are **authorization-gated** — prefer client
  IP-whitelisting / test env / test creds over defeating controls.
- TEST-account credentials only; never hardcode real creds or solver-service keys.
