# Pentest Agent — Knowledge Base Architecture & Plan

> Status: **proposal + exemplars** (first pass). Scope of this pass: **web application**, organised around a **WSTG / PTES / ATT&CK blend**, using an **index + tiered-skills** architecture. Review the exemplars (`container_skills/web/web-index`, `container_skills/web-access-control`, `container_skills/web-ssti`) against this plan before I mass-produce the rest.

---

## 1. The thesis

The model at the core is the bottleneck. We don't fix that by waiting for a better model — we fix it by making the *current* model behave like a senior tester. A senior tester is not smarter token-for-token; they are **systematic** (they never forget to check a class of bug), they have **recall** (payloads, quirks, bypasses memorised), and they have **judgement about when to stop**. All three are externalisable into a knowledge base.

So the KB has three jobs:

1. **Coverage** — guarantee every relevant vuln class gets considered (the methodology backbone).
2. **Recall** — supply exact payloads, tool flags, and bypasses on demand (the skill bodies).
3. **Discipline** — encode triage order, evidence standards, safety rails, and stop conditions (skill structure + playbooks).

A flat pile of markdown achieves none of these reliably once it grows. The architecture below is what makes it scale.

---

## 2. How retrieval works today (and why we build around it)

`deepagents.SkillsMiddleware` already implements **progressive disclosure**, which is the right primitive:

- On agent start it scans each `sources` path for `*/SKILL.md`, parses the YAML frontmatter, and injects **only `name` + `description`** of every skill into the system prompt.
- The agent reads the **full** `SKILL.md` (via `read_file`) only when a task matches a description.
- `SKILL.md` can reference **bundled sibling files** (`references/`, `payloads/`, scripts) that the agent loads on demand — a second tier of disclosure.

Consequences that shape every design decision:

- **The `description` field is the retrieval index.** It is the *only* thing the model sees for an unloaded skill. It must be written for recall, not for humans — keywords + symptoms + "load this when…".
- **Context cost = number of skills × description length.** ~7 skills today is free. At 50–100 skills the flat description list becomes noise and the model picks wrong or skips. This is the scaling wall, and the reason for the **index/router** layer (§4).
- **Skill body length is only paid when loaded.** So we can afford deep skills — *provided* the body is itself tiered so the agent reads the 200-line overview, not the 2,000-line payload dump, unless it needs to.

### 2a. Integration gap to fix first (important)

`container_skills/` is built into the image at `/app/skills/` (Dockerfile line 171), **but nothing loads it**:

- Every `agent.md` has `skills: []`.
- `create_pentest_agent` never passes `skills=` to `create_deep_agent`.

So today the library is dead weight — `SkillsMiddleware` is never instantiated with it. The fix is one line per consumer. Two options:

- **Per-subagent (preferred):** give each agent the skill source it should see, e.g. in `agents/exploit/agent.md`:
  ```yaml
  skills:
    - /app/skills/
  ```
  This keeps recon from seeing exploitation payloads it shouldn't act on, and lets us scope skill visibility per role.
- **Orchestrator-wide:** pass `skills=["/app/skills/"]` in `create_pentest_agent`. Simpler, but every agent sees everything.

Recommendation: per-subagent, scoped by role (recon sees recon/enumeration skills; scanner + exploit see the vuln-class skills; reporter sees reporting skills). The taxonomy in §3 is laid out so this scoping is a clean prefix match.

> Note on `sources` paths: they are resolved through the **backend** (the Docker container's filesystem), so they must be container paths (`/app/skills/...`), never host repo paths. The exemplars assume `/app/skills/`.

---

## 3. Taxonomy

One directory per skill, `SKILL.md` required, deep material in subfolders.
Skills are **grouped into role directories** (`web/`, `recon/`, `tool/`,
`report/`) because `SkillsMiddleware` sources are *directories* — it scans a
source's immediate subfolders for `SKILL.md` and cannot filter a flat folder by
name prefix. Grouping is therefore what makes the per-role scoping in §2a real:
each agent's `skills:` points at the group(s) it should see. Names keep the
`web-`/`recon-` prefix inside the group for readability and to keep the
namespace flat in `web-index`.

```
container_skills/
├── web/                          # source for scanner + exploit agents   <-- THIS PASS
│   ├── web-index/                # ROUTER. WSTG/PTES map -> which skill to load. Read first.
│   ├── web-access-control/       # IDOR / BOLA / BFLA / forced browsing   [EXEMPLAR]
│   ├── web-ssti/                 # server-side template injection          [EXEMPLAR]
│   ├── web-sqli/                 # (migrated from sqli-techniques)
│   ├── web-xss/                  # (migrated from xss-payloads)
│   ├── web-ssrf/                 # (migrated from ssrf-chains)
│   ├── web-auth/                 # (migrated from auth-bypass)
│   ├── web-xxe/
│   ├── web-deserialization/
│   ├── web-file-upload/
│   ├── web-path-traversal/
│   ├── web-command-injection/
│   ├── web-csrf/
│   ├── web-open-redirect/
│   ├── web-cors-misconfig/
│   ├── web-host-header/
│   ├── web-jwt/
│   ├── web-business-logic/
│   ├── web-race-conditions/
│   ├── web-cache-poisoning/
│   ├── web-request-smuggling/
│   ├── web-graphql/
│   ├── web-prototype-pollution/
│   ├── web-secrets-exposure/
│   └── web-rate-limit-mfa/
│
├── recon/                        # source for recon agent
│   ├── recon-subdomains/         # (migrated from dns-recon)
│   ├── recon-cloud/              # (migrated from cloud-recon)
│   └── recon-web-discovery/
│
├── tool/                         # shared cookbooks (scanner + exploit)
│   ├── tool-burp/                # (migrated from burp-extensions)
│   ├── tool-sqlmap/
│   ├── tool-ffuf/
│   └── tool-nuclei/
│
├── report/                       # source for reporter agent
│   ├── report-writeup/
│   └── report-severity-cvss/
│
├── api/                          # (next pass) REST/GraphQL/gRPC, OWASP API Top 10
├── net/                          # (later) infra, AD, lateral movement
└── mobile/                       # (later) Android/iOS, MASVS
```

Wiring (Dockerfile already copies `container_skills/ → /app/skills/`):

| Agent | `skills:` sources |
|---|---|
| recon | `/app/skills/recon/` |
| scanner | `/app/skills/web/`, `/app/skills/tool/` |
| exploit | `/app/skills/web/`, `/app/skills/tool/` |
| reporter | `/app/skills/report/` |

Migration note: the 7 existing skills map cleanly — `sqli-techniques→web/web-sqli`,
`xss-payloads→web/web-xss`, `ssrf-chains→web/web-ssrf`, `auth-bypass→web/web-auth`,
`dns-recon→recon/recon-subdomains`, `cloud-recon→recon/recon-cloud`,
`burp-extensions→tool/tool-burp`. Their existing payload content is folded into
the new skill's `references/`, then upgraded to the tiered anatomy (§5).

---

## 4. The index / router (the scaling fix)

A single skill, `web-index`, whose `description` makes it the **first** thing every scanner/exploit agent reads:

> `description: "MASTER INDEX. Read FIRST before any web testing. Maps OWASP WSTG categories and observed symptoms to the exact skill to load next…"`

Its body is a **decision table**: *symptom / WSTG category → skill name to load*. Two wins:

- **Coverage:** the agent walks the WSTG categories as a checklist, so it can't silently skip "business logic" or "access control" the way a flat list invites.
- **Routing:** the agent reads one ~200-line index and then jumps straight to the right deep skill, instead of weighing 50 descriptions every turn.

This means individual skill `description`s can be terse (they're a backstop); the index carries the routing intelligence. It also gives us a place to encode **phase ordering** (PTES) and, later, **ATT&CK technique IDs** for the red-team evolution without touching every skill.

The router is plain markdown — **no code changes**. It scales to hundreds of skills because the model's per-turn decision is "which row of the index," not "which of N descriptions."

---

## 5. Skill anatomy (the template)

Every `web-*` skill follows the same shape so the agent always knows where to look. The body is **tiered**: cheap triage up top, expensive payload dumps pushed into `references/` loaded only when needed.

```
web-<class>/
├── SKILL.md            # Tier 1: ~150-250 lines. Always-on-demand.
└── references/         # Tier 2: loaded only when SKILL.md points there.
    ├── exploitation.md
    ├── waf-bypass.md
    └── tool-cookbook.md
```

`SKILL.md` sections, in order:

1. **Frontmatter** — `name`, retrieval-optimised `description` (symptoms + keywords + "load when…"), optional `allowed-tools`.
2. **When to use / When NOT to use** — kills false triggers, saves context.
3. **WSTG / ATT&CK mapping** — anchors coverage and future red-team mapping.
4. **Triage decision tree** — *given what you observe, what's the next single action.* This is the senior-tester judgement layer.
5. **Quick confirm (safe)** — the minimal, non-destructive payloads to prove the class exists. Synthetic markers only.
6. **Evidence to capture** — exactly what to save and where (`/workspace/<agent>/...`), so the reporter has clean inputs.
7. **Escalation & stop conditions** — when to go deeper, when to stop, when to ask the human. Encodes the "no further than PoC" rule.
8. **Pointers to `references/`** — "for blind/OOB, read `references/exploitation.md`."
9. **Safety / scope rails** — repeated locally so a freshly-loaded skill carries its own guardrails.

`references/*` hold the exhaustive material: full payload libraries, per-engine/per-DBMS exploitation, WAF bypass matrices, tool flag cookbooks, OOB/blind chains.

### Authoring checklist (quality bar)

- [ ] `description` names the *symptoms* an agent would observe, not just the vuln name.
- [ ] Quick-confirm payloads are **non-destructive** and use synthetic markers (`PENTEST-MARKER`, `test@example.com`).
- [ ] Every external action says **where to save evidence**.
- [ ] There's an explicit **stop condition**.
- [ ] Deep/noisy content is in `references/`, not in `SKILL.md`.
- [ ] Scope rails restated in-skill.
- [ ] Cross-links use skill names that exist in `web-index`.

---

## 6. Methodology blend (the "let me blend" choice)

- **PTES → phases / agents.** The orchestrator's phase ordering (recon → scan → exploit → report) is PTES. `web-index` annotates each skill with its PTES phase so the orchestrator can sequence.
- **OWASP WSTG → web coverage.** The `web-index` decision table *is* WSTG (WSTG-ATHZ, WSTG-INPV, WSTG-SESS, WSTG-BUSL, etc.). This is what makes web coverage provably complete rather than vibes-based.
- **OWASP API Top 10 → api-\*** next pass.
- **MITRE ATT&CK → red-team evolution.** Each skill carries an `ATT&CK:` line (mostly N/A for pure web today). When the project grows toward red teaming, ATT&CK technique IDs become the backbone for `net-*`/post-ex skills and for chaining, exactly the way WSTG is the backbone for web now.

---

## 7. Memory / feedback loop (make the agent learn)

Today `memory/AGENTS.md` gets a "Lessons from <target>" append per run. Good start; three upgrades:

1. **Structure the memory** so it's retrievable, not a growing wall of text: split into `false-positives.md`, `tool-quirks.md`, `target-notes/<target>.md`. Same progressive-disclosure logic as skills.
2. **Promote recurring lessons into skills.** A lesson seen 3× ("WAF X blocks `SLEEP` but not `BENCHMARK`") should graduate from memory into the relevant skill's `references/waf-bypass.md`. This is the loop that makes the KB compound over time — worth a periodic (human-reviewed) "memory → skill" consolidation pass.
3. **Per-target context file** the orchestrator reads at engagement start, so prior findings on a re-tested target aren't re-discovered from zero.

---

## 8. Roadmap

| Pass | Content | Notes |
|------|---------|-------|
| **0 (this)** | Plan + `web-index` + 2 tiered exemplars + wiring fix | establishes the pattern |
| 1 | Complete `web/` (~25 skills), migrate the 7 existing | depth-first on web |
| 2 | `recon/` + `tool/` cookbooks + `report/` | rounds out the web engagement loop |
| 3 | `api/` (OWASP API Top 10) | high overlap with web |
| 4 | Memory restructure + memory→skill consolidation | the compounding loop |
| 5 | `net/` + ATT&CK backbone | the red-team turn |
| 6 | `mobile/` (MASVS) | most specialised |

### Depth passes (recurring, interleaved)

Breadth passes (above) establish **coverage** — every class has a solid Tier-1
`SKILL.md` and the structure for Tier-2 `references/`. **Depth passes** revisit a
group and enrich the `references/` from **specialized knowledge repositories**
rather than from generation alone. This is deliberately separated from breadth
because the failure modes differ: breadth risks *gaps*, depth risks *stale or
wrong payloads* — so depth material should be sourced, dated, and attributed.

Process for a depth pass on a group (e.g. re-run `web/` for depth):

1. Pull from the curated source(s) for that class — e.g. PayloadsAllTheThings,
   HackTricks, PortSwigger Web Security Academy, SecLists, Exploit-DB, the OWASP
   WSTG/cheat-sheets, GTFOBins, vendor advisories, CVE PoCs.
2. Fold new techniques/payloads/bypasses into the skill's `references/*` (the
   noisy tier), keeping `SKILL.md` (the triage tier) lean.
3. Tag added material with **source + date** so it can be re-validated and so the
   memory→skill loop (§7) doesn't duplicate it.
4. Prune anything superseded; flag anything that needs a live target to verify.

Cadence: interleave depth passes after every 1–2 breadth passes, prioritising the
classes most used in real engagements (access-control, sqli, ssrf, auth, deser).
A skill's frontmatter may carry `metadata: { depth_pass: <date>, sources: [...] }`
so we can see at a glance which skills are enriched vs still Tier-1-only.

---

## 9. What's in this first pass (review these)

- `container_skills/web/web-index/SKILL.md` — the WSTG router.
- `container_skills/web-access-control/` — IDOR/BOLA/BFLA, tiered with `references/`.
- `container_skills/web-ssti/` — SSTI, tiered with per-engine exploitation in `references/`.

If the anatomy, the index routing, and the depth/safety balance look right, I'll (a) apply the wiring fix, (b) mass-produce the rest of `web-*`, and (c) upgrade the 7 existing skills into this shape.
