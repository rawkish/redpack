# Pentest Agent — Architecture & Protocols

> **Read this first.** This is the orientation document for anyone (human or a fresh
> agent session) picking up this project. It explains what we're building, how the
> system is wired, and — most importantly — the **protocols and conventions** we've
> agreed on so they survive across sessions. For the deep knowledge-base design,
> see [`KNOWLEDGE_BASE_PLAN.md`](../KNOWLEDGE_BASE_PLAN.md).

---

## 1. What this project is

An **agentic penetration-testing system** built on the **deepagents SDK** (LangGraph
under the hood). An orchestrator LLM plans and delegates to specialist sub-agents
that run real tools (nmap, nuclei, sqlmap, ffuf, Burp Suite, …) inside a Docker
sandbox against an authorised target, and produce a professional report.

The long-term direction is to evolve from structured pentesting toward **red
teaming** (chaining, post-exploitation, lateral movement).

### The thesis (why the knowledge base matters)

The LLM at the core is the bottleneck. We do **not** wait for a better model — we
make the *current* model behave like a senior tester by externalising the three
things a senior tester has that a raw model lacks:

1. **Coverage** — never forget a vulnerability class (methodology backbone).
2. **Recall** — exact payloads, tool flags, bypasses, on demand (skill bodies).
3. **Discipline** — triage order, evidence standards, safety rails, stop conditions.

All three live in the knowledge base (§6). A robust KB + a smart retrieval
discipline lets a mid-tier model punch far above its weight.

---

## 2. System architecture (high level)

```
                 ┌─────────────────────────────┐
   user  ───────▶│   Orchestrator (LLM)        │  prompts/orchestrator.md
                 │   plans · delegates · synth │  (does NOT run tools itself)
                 └──────────────┬──────────────┘
                                │  `task` tool (spawns ephemeral sub-agents)
        ┌───────────────┬───────┴───────┬────────────────┐
        ▼               ▼               ▼                ▼
   ┌─────────┐    ┌─────────┐    ┌──────────┐    ┌──────────┐
   │  recon  │ ─▶ │ scanner │ ─▶ │ exploit  │ ─▶ │ reporter │
   └────┬────┘    └────┬────┘    └────┬─────┘    └────┬─────┘
        │ writes       │ writes       │ writes        │ writes
        ▼              ▼              ▼               ▼
   ════════════════ shared /workspace (Docker volume) ════════════════
   recon/summary.json   scanner/findings.json   exploit/poc_*.md   reporter/report.md
        + raw artefacts                          + evidence

   All sub-agents execute shell + tools through ONE shared backend:
   DockerExecBackend  →  the "pentest-sandbox" container
```

- **Backend:** `DockerExecBackend` (see `pentest_agent/backends/`). Every agent's
  file ops and `execute` calls run in the **same** container, so `/workspace` is a
  shared filesystem and `/app/skills/` holds the knowledge base.
- **Entry point:** `create_pentest_agent(model, container, target, …)` in
  `pentest_agent/agent.py` assembles everything and returns a compiled LangGraph
  runnable. Key wiring it does:
  - builds `runtime_tools = {"burp", "gui", "render_exec", "browser"}`,
  - auto-discovers sub-agents via `load_subagents()` (§4),
  - loads the orchestrator prompt from `prompts/orchestrator.md`,
  - injects the in-scope `target`,
  - mounts persistent memory at `/workspace/memory/AGENTS.md`.

---

## 3. Repository layout

```
pentest/
├── docs/ARCHITECTURE.md          ← you are here
├── KNOWLEDGE_BASE_PLAN.md        ← deep KB design + roadmap
├── Dockerfile                    ← builds the sandbox; COPY container_skills/ → /app/skills/
├── pentest_agent/
│   ├── agent.py                  ← create_pentest_agent() factory
│   ├── loader.py                 ← auto-discovers agents/ folders → SubAgent specs
│   ├── prompts/orchestrator.md   ← orchestrator system prompt
│   ├── agents/                   ← one folder per sub-agent
│   │   ├── recon/    (agent.md, playbook.md)
│   │   ├── scanner/  (agent.md, playbook.md)
│   │   ├── exploit/  (agent.md, playbook.md, tools.py)
│   │   └── reporter/ (agent.md, playbook.md, tools.py)
│   ├── container_skills/         ← the knowledge base (→ /app/skills/ in the image)
│   │   ├── web/    (web-index + 24 vuln-class skills, with references/)
│   │   ├── recon/  (recon-subdomains, recon-cloud, recon-web-discovery)
│   │   ├── tool/   (tool-burp, tool-sqlmap, tool-ffuf, tool-nuclei)
│   │   └── report/ (report-writeup, report-severity-cvss)
│   ├── backends/                 ← DockerExecBackend
│   ├── tools/                    ← burp_mcp, gui, render_exec, browser runtime tools
│   └── memory/AGENTS.md          ← persistent lessons (seed; runtime copy in /workspace)
└── workspace/                    ← example engagement output (recon/, scanner/, …)
```

---

## 4. Agent definition format (how sub-agents are declared)

Sub-agents are **data, not code** — `loader.py` auto-discovers every folder under
`agents/`. Each folder has:

| File | Required | Purpose |
|------|----------|---------|
| `agent.md` | yes | YAML frontmatter + identity/role/rules markdown body |
| `playbook.md` | no | Operational procedures, appended after the identity body |
| `tools.py` | no | Exports `get_tools(runtime_tools) -> list` for runtime tools |

`agent.md` frontmatter fields:

| Field | Meaning |
|-------|---------|
| `name` | Agent name (matches folder) |
| `description` | One-liner the orchestrator sees when choosing who to delegate to |
| `workspace` | Folder under `/workspace/` this agent owns (full read/write) |
| `peers` | Other agents' workspaces this agent may **read/write** |
| `skills` | Skill **source directories** handed to `SkillsMiddleware` (container paths) |
| `tools` | Keys into `runtime_tools` (e.g. `burp`, `gui`) |

The loader assembles each sub-agent's system prompt as `<agent.md body>` + `---` +
`<playbook.md>`, builds filesystem permissions from `workspace`/`peers` (§5.2), and
attaches tools + skill sources.

> **To add or change an agent you edit markdown, not Python.** This is deliberate —
> the prompts/playbooks ARE the product.

---

## 5. Sub-agent communication protocol  ⭐ (the most important section)

This is the protocol most likely to be misunderstood, and the one we spent real
effort getting right. **A fresh session must understand it before touching agent
prompts or the orchestrator.**

### 5.1 Two channels, very different fidelity

When the orchestrator spawns a sub-agent via the `task` tool:

1. **The task prompt string (low fidelity).** The sub-agent's message history is
   **wiped** and replaced with a *single* `HumanMessage` = the description the
   orchestrator typed. The sub-agent **cannot** see the orchestrator's
   conversation, other agents' work, or any prior messages. It is **stateless and
   isolated**, and returns **only its final assistant message** back to the
   orchestrator (intermediate steps/tool results are hidden). Note the orchestrator
   itself only ever saw each sub-agent's *final summary*, so anything it re-types is
   a summary-of-a-summary — **detail is lost at every hop.**

2. **The shared filesystem (high fidelity).** All agents share one Docker backend,
   so files written under `/workspace/` persist across agents. Non-message state
   (incl. the filesystem) is inherited by sub-agents. **This is the real data
   channel.** Big artefacts (full endpoint lists, scan output, PoC evidence) move
   through files, not through the prompt.

### 5.2 Filesystem & permissions

`loader._build_permissions(workspace, peers)` grants each agent:

- read/write to **its own** `/workspace/<workspace>/`,
- read/write to each **peer** `/workspace/<peer>/`,
- **deny** everything else under `/workspace/`,
- read/write to `/app/**` and `/tmp/**`.

Permission matching is **first-match-wins** (`_check_fs_permission` returns on the
first rule that matches). Because peer-allow rules are appended **before** the
catch-all deny, peers are readable. Current peer graph:

| Agent | workspace | peers (can read) |
|-------|-----------|------------------|
| recon | recon | — |
| scanner | scanner | recon |
| exploit | exploit | recon, scanner |
| reporter | reporter | recon, scanner, exploit |

So every downstream agent can already read recon's full output. The job of the
prompts is to make sure they **do**.

> **Known limitation — `execute` bypasses these rules.** The filesystem
> permissions (`deny /workspace/*/**`) are enforced **only by the file tools**
> (read/write/edit/ls/grep/glob). The `execute` tool runs an arbitrary shell in
> the **single shared** sandbox container, so any agent can `cat
> /workspace/scanner/findings.json` regardless of the deny rules. This is an
> accepted property of the shared-container model: the permissions express
> *intended* boundaries and shape agent behaviour — they are **not** a hard
> security sandbox between agents. True isolation would require a container per
> agent (or a command/path allowlist wrapping `execute`), which is out of scope
> for the current design.

### 5.3 The rules we enforce (conventions — keep these true)

- **Pass PATHS, never paraphrases.** The orchestrator's `task` description must
  hand over **artefact paths** and tell the agent to read them — never re-summarise
  findings in prose. (Encoded in `prompts/orchestrator.md` → "Context handoff".)
- **`/workspace/recon/summary.json` is the canonical engagement context.** It is
  the single source of truth for target facts: IPs, DNS, ports/services, **all**
  subdomains, **all** endpoints + parameters, tech stack, `interesting_findings`,
  `notes`. Recon must make it **complete**, not a highlight reel, and must **keep
  the raw artefacts** (`katana_endpoints.txt`, `ffuf_results.json`, `httpx.json`,
  `nmap_full.xml`, …) for agents that need more than the summary.
- **Every downstream agent loads context first.** scanner and exploit read
  `summary.json` (and raw artefacts when needed) **before** acting. This is written
  into their `agent.md` + `playbook.md` (exploit has an explicit "Phase 0").
- **Findings carry context forward.** scanner's `findings.json` items include
  `parameter`, `method`, `tech_context`, and optional `suggested_skill`, so exploit
  can act without re-deriving the attack surface.

> **Why this matters:** before these conventions, exploit read *only*
> `findings.json` and never saw recon's data — it was attacking blind to the tech
> stack, sibling endpoints, and dev/test subdomains. The plumbing (shared FS + read
> perms) already existed; the fix was making the prompts use it.

### 5.4 Engagement data-flow contract

```
recon    → /workspace/recon/summary.json   (canonical context, COMPLETE)
           + raw artefacts (kept on disk)
              │ read by ▼
scanner  → reads summary.json + raw artefacts
           → /workspace/scanner/findings.json  (each finding: url, parameter,
              method, severity, tech_context, suggested_skill, evidence_file)
              │ read by ▼
exploit  → reads summary.json (context) + findings.json (targets)
              + raw recon artefacts when a PoC needs more surface detail
           → /workspace/exploit/poc_<SCAN_ID>.md  (+ request/response/screenshot evidence)
              │ read by ▼
reporter → reads summary.json + findings.json + all poc_*.md
           → /workspace/reporter/report.md
```

Phase sequencing & gating (orchestrator): recon → (summary exists) → scanner →
(findings exist) → exploit **only for High/Critical** → reporter (always last).

---

## 6. The knowledge base (skills)

Full design + roadmap: [`KNOWLEDGE_BASE_PLAN.md`](../KNOWLEDGE_BASE_PLAN.md). Summary
of the protocols a contributor needs:

### 6.1 Progressive disclosure (the retrieval mechanism)

`deepagents.SkillsMiddleware` scans each **source directory's immediate
subfolders** for `SKILL.md`, and injects **only each skill's `name` + `description`**
into the system prompt. The agent reads the **full** `SKILL.md` (`read_file`) only
when a task matches, and `SKILL.md` may point to bundled `references/` files loaded
on demand (a second tier).

Consequences that drive every design choice:

- **`description` is the retrieval index** — the only thing the model sees for an
  unloaded skill. Write it for recall: symptoms + keywords + "load when…".
- **Context cost = #skills × description length.** Past ~50 skills a flat list gets
  noisy → we add an **index/router** skill (`web-index`).
- **Body length is only paid when loaded** → skills can be deep, *provided* the body
  is tiered (lean `SKILL.md`, heavy payloads in `references/`).

### 6.2 Grouped taxonomy + role-scoped sources

Skills live in **group directories** (`web/`, `recon/`, `tool/`, `report/`) because
`SkillsMiddleware` sources are *directories* — it can't filter a flat folder by
prefix. Each agent's `skills:` points at the group(s) it should see:

| Agent | skill sources |
|-------|---------------|
| recon | `/app/skills/recon/`, `/app/skills/tool/` |
| scanner | `/app/skills/web/`, `/app/skills/tool/` |
| exploit | `/app/skills/web/`, `/app/skills/tool/` |
| reporter | `/app/skills/report/` |

The Dockerfile copies `container_skills/ → /app/skills/`, so group subdirs map to
`/app/skills/web/` etc. **Sources are container paths, resolved through the backend
— never host paths.**

> **Wiring gotcha:** skills are dead weight unless an agent declares them. If you add
> a new group, add its `/app/skills/<group>/` to the relevant `agent.md`.

### 6.3 The router (`web-index`)

A single skill whose description says **"read FIRST"**. Its body is a WSTG decision
table: *observed symptom → which skill to load*. It gives **coverage** (a checklist
the agent can't silently skip) and **routing** (read one index, jump to one skill,
instead of weighing 25 descriptions every turn).

### 6.4 Skill anatomy (authoring template)

```
web-<class>/
├── SKILL.md            Tier 1 (~150-250 lines, always-on-demand)
└── references/         Tier 2 (loaded only when SKILL.md points there)
```

`SKILL.md` sections, in order: frontmatter (retrieval-optimised `description`) ·
When to use / NOT use · WSTG/ATT&CK mapping · triage decision tree · **safe**
quick-confirm · evidence to capture · escalation & **stop conditions** · pointers to
`references/` · safety rails.

**Authoring checklist:** description names *symptoms*; quick-confirm is
non-destructive with synthetic markers; every action says where to save evidence;
explicit stop condition; noisy payloads in `references/`; rails restated in-skill;
cross-links use skill names that exist in `web-index`.

### 6.5 Methodology blend

- **PTES** → phase ordering (recon→scan→exploit→report).
- **OWASP WSTG** → web coverage (the `web-index` table *is* WSTG).
- **OWASP API Top 10** → the upcoming `api/` group.
- **MITRE ATT&CK** → the red-team evolution; skills carry an `ATT&CK:` line for when
  `net/` and post-ex skills arrive.

### 6.6 Depth-pass protocol

Breadth passes establish coverage (a solid Tier-1 `SKILL.md` per class). **Depth
passes** revisit a group and enrich `references/` from **specialized repositories**
(PayloadsAllTheThings, HackTricks, PortSwigger Academy, SecLists, Exploit-DB,
GTFOBins, CVE PoCs), tagging added material with **source + date**. Kept separate
because breadth risks *gaps* while depth risks *stale/wrong payloads*. Interleave
after every 1–2 breadth passes; prioritise high-use classes (access-control, sqli,
ssrf, auth, deser).

---

## 7. Safety & scope rails (non-negotiable conventions)

Every skill and agent restates these so a freshly-loaded context still carries
them:

- **Scope:** test only agreed hosts/IPs/paths. An out-of-scope host found mid-run is
  noted, never probed.
- **Proof, not damage:** quick-confirm proves a class exists; **stop at the first
  clean PoC per finding.** No bulk data extraction.
- **Synthetic only:** use markers (`PENTEST-MARKER`, `test@example.com`); never
  exfiltrate real user data, secrets, or cloud credentials (confirm reachability,
  don't pull the keys).
- **Gated escalation:** RCE/destructive/auth-bypass PoCs use a **benign unique
  command** and require explicit authorisation; no shells, persistence, lateral
  movement, or DoS on production without sign-off.
- **Evidence:** save request/response/screenshots to the agent workspace; the
  reporter cites them. Redact real secrets/PII in evidence.

---

## 8. Memory / feedback loop

`/workspace/memory/AGENTS.md` is loaded into context and appended each engagement
with a `## Lessons from <target> <date>` section (tool quirks, false-positive
patterns, scope notes). **Planned upgrades** (KB plan §7): structure memory into
retrievable files, and a periodic **memory→skill consolidation** so a lesson seen
repeatedly graduates into the relevant skill's `references/` — the loop that makes
the KB compound over time.

### 8.1 Proposal — Store-scoped, bounded memory (researched, NOT yet implemented)

Two issues with the current setup: (1) `AGENTS.md` is **volume-coupled** to the
sandbox container rather than scoped through a LangGraph Store, and (2) it grows
**unbounded** (every engagement appends, nothing prunes).

The deepagents-idiomatic fix (see `docs/deepagents/memory.mdx`) is to route the
memory path to a `StoreBackend` via a `CompositeBackend`, keeping the existing
`DockerExecBackend` as the default route:

```python
backend = CompositeBackend(
    default=DockerExecBackend(container),          # /workspace/** as today
    routes={"/memories/": StoreBackend(            # cross-thread, namespaced
        namespace=lambda rt: (engagement_or_assistant_id,),
    )},
)
# create_deep_agent(..., backend=backend, store=<persistent store>, memory=["/memories/AGENTS.md"])
```

This makes memory Store-scoped (namespaced by engagement/agent, decoupled from
the container volume). For **bounded growth**, the doc's pattern is a background
**consolidation agent** on a cron that merges/prunes; self-hosted (no LangSmith
platform), the pragmatic equivalent is a size-capped, per-topic memory plus a
consolidation pass triggered after each engagement via the existing scheduler.
Requires adding a persistent `store=` to `create_deep_agent` (it currently uses
only a checkpointer). **Deferred pending decision** — captured here so it isn't
lost.

---

## 9. How to extend

**Add a skill:** create `container_skills/<group>/<skill-name>/SKILL.md` following
§6.4. Name must be lowercase-alphanumeric-hyphens and **match the directory**. Add a
routing row to `web-index` (or the relevant index). Put deep payloads in
`references/`. If it's a new *group*, add `/app/skills/<group>/` to the consuming
`agent.md` and confirm the Dockerfile copies it.

**Add a sub-agent:** create `agents/<name>/agent.md` (+ optional `playbook.md`,
`tools.py`). Set `workspace`, `peers` (who it reads), `skills` sources, `tools`. The
loader picks it up automatically; reference it in `orchestrator.md` if the
orchestrator should delegate to it.

**Change handoff behaviour:** edit `prompts/orchestrator.md` (delegation/sequencing)
and the relevant `agent.md`/`playbook.md`. Keep §5.3's conventions true.

**Validate skills** the way the middleware does: every `SKILL.md` needs valid YAML
frontmatter, `name` matching its directory, and `description` ≤ 1024 chars.

---

## 10. Current status & roadmap

**Done (web breadth pass + tool reconciliation):** 40 skills total —
`web/` (27: web-index + 24 vuln classes + `web-waf-evasion`, `web-captcha`;
14 `references/` files on the deepest), `recon/` (4: subdomains, cloud,
web-discovery, ports-services), `tool/` (7: burp, sqlmap, ffuf, nuclei, interactsh,
deserialization, auth-session), `report/` (2). Skills reconciled to the installed
toolset (dalfox, commix, SSTImap, graphw00f/clairvoyance, xnLinkFinder, gau,
trufflehog+gitleaks, interactsh, ysoserial/phpggc, subzy, gowitness, naabu/testssl,
stealth browser via `tool-auth-session`) and the Burp extension catalogue
(`tool-burp`). Skill sources wired into all four agents. Sub-agent communication
protocol fixed (§5). KB plan + this doc written.

> Infra note (owned outside the KB): the sandbox image must ship the finalized
> toolset + SecLists/resolvers + the Burp extensions (Autorize, Turbo Intruder,
> Param Miner, HTTP Request Smuggler, InQL, JWT Editor, Hackvertor, Logger++, …)
> with Jython/JRuby configured, plus the `browser_session` stealth tool
> (patchright/pyotp). Skills assume these are present.

**Roadmap** (KB plan §8): 2) round out `recon/`+`tool/`+`report/` · 3) `api/` (OWASP
API Top 10) · 4) memory restructure + memory→skill loop · 5) `net/` + ATT&CK
backbone (the red-team turn) · 6) `mobile/` (MASVS). **Depth passes** interleaved
throughout (§6.6).

---

## 11. Gotchas for a new session

- **Skills must be wired.** A `container_skills/` folder does nothing until an
  `agent.md` lists its `/app/skills/<group>/` source. (This was the original bug:
  the whole library shipped but was never loaded.)
- **Skill sources are container paths** (`/app/skills/...`), resolved through the
  Docker backend — not host repo paths.
- **`web-index` is read first** for web testing; keep its routing table in sync when
  you add/rename skills.
- **summary.json is the contract.** Don't let recon ship a thin summary or delete
  raw artefacts; downstream quality depends on it.
- **Shell vs file-tools view:** an agent's sandbox shell may see a slightly **stale
  mirror** of the project folder; the file tools (Read/Write/Edit) are
  authoritative. If a file looks short via shell right after an edit, it's mirror
  lag, not data loss.
