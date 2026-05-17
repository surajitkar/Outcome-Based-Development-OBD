# OBD — Outcome-Based Development

> *Define what done looks like. Let agents figure out how to get there.*

OBD is a zero-dependency Node.js CLI that turns Claude Code into an autonomous build loop. You describe success as machine-verifiable outcomes. Claude Code agents build, verify, and iterate until those outcomes pass — or tell you exactly why they can't.

---

## The Problem With Every Other Agentic Framework

Most agentic development tools fail in two predictable ways. OBD is built specifically to fix both.

### Problem 1 — Agents pattern-match instead of thinking from first principles

When you give an agent a task, it reaches for the most familiar solution. "This looks like an auth problem — I'll use JWT the way I always have." It doesn't ask whether JWT is actually required. It doesn't reason from the constraint. It inherits assumptions baked into its training and applies them without questioning them.

When that fails, it tries a variation of the same assumption. Then another variation. It never questions the foundation.

**First Principles thinking** starts from the other direction. The verify command is the only ground truth — a shell command that exits 0 or doesn't. Before writing a single line, you ask: *what must be physically true for this command to exit 0?* You derive the minimum mechanism that satisfies exactly that — not what the standard pattern is, not what you've seen before.

OBD encodes First Principles thinking into every agent in the system — the Builder, every dynamic worker the Builder spawns, and the Failure Reasoner. Each one starts from the verify command, not from familiarity.

### Problem 2 — Agents retry blindly instead of updating their beliefs

When an attempt fails, most frameworks propose a different strategy. But "different" is not the same as "better informed." Without explicit reasoning about what the failure evidence *means*, agents cycle through variations without converging.

**Bayesian thinking** treats each failed attempt as evidence that updates the model. Prior: what strategies are likely to work for this class of problem? Evidence: what does this specific failure tell us about which assumptions were wrong? Posterior: given everything we now know, which approach has the highest probability of passing the verify command?

OBD's Failure Reasoner outputs explicit prior assumptions, evidence-based updates, and posterior reasoning — not just "try something different." It detects patterns in failure data: did all attempts use the same underlying mechanism? Did coordinator mode fail due to integration, not implementation? The diagnosis is grounded in evidence, and the proposed strategy comes from the high-probability region.

---

## Why Not Spec-Driven Development?

Spec-driven development (giving an agent a detailed spec or PRD and saying "build this") has a predictable failure mode: **the agent builds something, declares it done, and moves on** — whether or not it actually works.

The fundamental problem is that a spec is a document. Documents can't verify themselves.

OBD shifts the contract from prose to shell commands:

| | Spec-Driven | OBD |
|---|---|---|
| **Contract** | "The login endpoint should return a JWT" | `curl -s -X POST /login -d '{"user":"test"}' \| jq -e '.token'` |
| **Verification** | Agent claims it's done | Shell exits 0 or it isn't done |
| **Failure** | Retry the same approach | Diagnose why, propose a different strategy |
| **Progress** | Opaque — you ask the agent | `obd status` + Obsidian notes |
| **Resumability** | Lost on session end | State persists in `.obd/` and your vault |

---

## How OBD Addresses the Five Critical Gaps in Multi-Agent Research

Research into multi-agent systems (notably AgentSpawn, Costa 2026) identifies five gaps that cause agentic systems to fail at complex, long-horizon tasks. OBD addresses each one explicitly.

### 1 — Stateful Memory Continuity

**The gap:** when a parent agent spawns a child, there is no automatic mechanism for transferring relevant memory. The child starts blind.

**How OBD addresses it:** The Builder writes a structured interface contract (`.obd/interface-{id}.md`) before spawning any worker. This contract defines shared types, function signatures, exports, and error formats — the specific memory each worker needs to do its job without diverging. Workers receive the verify command and their specific role in satisfying it. Nothing is left to assumption.

The orchestrator persists full attempt records in `.obd/memory.json` — not just "what strategy was tried" but complexity scores, mode used, worker results, integration issues found and fixed, semantic merges performed. The Failure Reasoner receives this complete ResumePackage, giving it richer evidence than any prior attempt history.

### 2 — Dynamic Skill Inheritance

**The gap:** agents rely on static capabilities defined before execution. Successful patterns from previous runs are lost.

**How OBD addresses it (v0.2 — Playbook):** OBD's next version introduces the **Playbook** — a global skill library at `~/.obd/playbook.json` that persists proven Builder strategies across projects and sessions. When an outcome passes, a skill extractor generalises the successful strategy into a parameterised template. Before each new build, the Builder receives relevant skills from the Playbook as starting points, with success rates from past applications.

The ResumePackage format introduced in v0.1 already captures everything the skill extractor will need — the data layer is ready.

### 3 — Resume-with-Context

**The gap:** long-horizon planning systems assume continuous execution. If the session ends, context is lost and the task must restart from scratch.

**How OBD addresses it:** State is never held in a Claude session. Everything persists to files between every agent call:

- `.obd/state.json` — outcome status and attempt counts
- `.obd/memory.json` — full attempt history with ResumePackage data per outcome

If Claude Code crashes, the session ends, or you close your laptop — `obd run` picks up exactly where it left off. The orchestrator reads state on startup, finds the next incomplete outcome, loads its attempt history, and continues. No loss, no restart.

### 4 — Runtime Complexity-Based Spawning

**The gap:** existing orchestration systems determine agent composition before execution, not adaptively based on what the task actually requires at runtime.

**How OBD addresses it:** The Builder measures three normalised complexity metrics before deciding whether to work alone or spawn workers:

- **I_f** — file interdependency count (how many files import from each other)
- **C_c** — cyclomatic complexity proxy (branch count in affected functions)
- **F_c** — failure cascade risk (did a prior coordinator attempt fail?)

Weighted spawn score: `S = (0.5 × I_f) + (0.3 × C_c) + (0.2 × F_c)`

If S ≥ 0.7 on a first attempt: Coordinator mode — the Builder decomposes and spawns parallel workers. Otherwise: Solo. Hard override: any previous coordinator failure forces Solo regardless of score.

The decision is auditable — the complexity score appears in the BUILDER DONE output and is stored in memory.json, giving the Failure Reasoner data to detect when the spawning decision itself was wrong.

### 5 — Inter-Agent Memory Coherence

**The gap:** multi-agent systems provide access control but lack consistency guarantees when agents make concurrent modifications to related code.

**How OBD addresses it:** Three layers:

**Prevention:** File ownership — each worker owns a specific set of files and must not touch anything else. Conflicts cannot occur if ownership is enforced.

**Alignment:** Interface contract — before spawning, the Builder writes a shared contract defining types, exports, and error formats. All workers conform to it. Logical divergence is prevented before it happens.

**Reconciliation:** Semantic merge — when logical conflicts exist despite prevention (same concern implemented differently across files), the Builder applies three-tier resolution:
- Tier 1: auto-merge for non-overlapping changes
- Tier 2: semantic merge — reason about the correct unified behaviour and rewrite both files to reconcile
- Tier 3: escalate to the orchestrator when the conflict requires information the Builder doesn't have

---

## How It Works

OBD scaffolds three things: a contract, an orchestrator loop, and four specialised agents.

```
contract.yaml           ← you define outcomes here
      │
      ▼
CLAUDE.md (Orchestrator)   ← reads the contract, drives the loop
      │
      ├── Drafter Agent      ← interviews you, writes contract.yaml from GitHub issues
      ├── Builder Agent      ← implements code (solo or coordinator mode)
      │     └── Dynamic workers (spawned at runtime via Agent tool)
      ├── Verifier Agent     ← runs the verify command, returns verdict
      └── Failure Reasoner   ← Bayesian diagnosis, proposes highest-probability strategy
```

### The Loop

1. **Load** — reads `contract.yaml`, `state.json`, `memory.json`
2. **Confidence check** — verifies required env vars, files, and commands exist
3. **Builder** — First Principles analysis → complexity metrics → Solo or Coordinator → implement
4. **Verifier** — runs your shell command, returns structured verdict
5. **On pass** — marks outcome done, moves to next
6. **On fail** — Failure Reasoner: prior → evidence → posterior → new strategy
7. **Repeat** — until all `must` outcomes pass, budget exhausted, or escalation condition met

---

## Quickstart

```bash
npm install -g obd

mkdir my-feature && cd my-feature
obd init "auth-module"

# Option A — let Claude draft the contract from your codebase
obd draft

# Option B — pull a GitHub issue directly
obd draft --issue 42

# Start building
obd run --godspeed
```

---

## CLI Reference

```
obd init [name]            Scaffold OBD files in current directory
obd draft                  Let Claude interview you and write contract.yaml
obd draft --issue <n>      Pull GitHub issue #n and use it to write contract.yaml
obd draft --godspeed       Autonomous draft mode (no permission prompts)
obd run                    Start the OBD build loop
obd run --godspeed         Fully autonomous — no permission prompts
obd status                 Show outcome progress from .obd/state.json
obd verify <id>            Run the verify command for a specific outcome
obd reset <id>             Clear attempt history for an outcome
obd open                   Open the OBD State.md in Obsidian
```

---

## contract.yaml anatomy

```yaml
goal: >
  Add JWT authentication to the Express API.

outcomes:
  must:
    - id: O1
      description: "POST /login returns a signed JWT for valid credentials"
      verify: "curl -sf -X POST http://localhost:3000/login -H 'Content-Type: application/json' -d '{\"username\":\"test\",\"password\":\"secret\"}' | jq -e '.token | length > 0'"
      depends_on: []

    - id: O2
      description: "Invalid credentials return 401"
      verify: "curl -s -o /dev/null -w '%{http_code}' -X POST http://localhost:3000/login -d '{\"username\":\"wrong\",\"password\":\"bad\"}' | grep -q 401"
      depends_on: [O1]

  should:
    - id: O3
      description: "Passwords are never stored or logged in plaintext"
      verify: "grep -r 'password' src/ | grep -v '.hash\\|bcrypt\\|test' | wc -l | grep -q '^0$'"
      depends_on: [O1]

budget:
  max_attempts_per_outcome: 5
  max_files_changed: 15
```

**Outcome quality rules:**
- One verify command, one concern
- The verify command must exit 0 on success, non-zero on failure
- Use `depends_on` to enforce ordering
- `must` = launch blocker. `should` = best-effort. `nice` = bonus

---

## Workflow: Engineering POV

1. Define outcomes in `contract.yaml` — each maps to a verify command you'd run anyway
2. Run `obd init`, fill in outcomes, run `obd run --godspeed`
3. Monitor via `obd status` or Obsidian
4. If escalated: Claude surfaces a specific question. Answer it, the loop continues.
5. Review the diff — the verify commands that passed are your acceptance tests

## Workflow: Product Manager POV

1. Write outcome descriptions in plain English — an engineer or Claude writes the verify commands
2. `must/should/nice` maps directly to launch blockers / required / polish
3. Obsidian shows `State.md` updating in real time — no status meetings needed
4. Escalations surface a specific question, not a vague "it's blocked"
5. When all `must` outcomes pass, the work is done — provably

---

## Obsidian Integration

`obd init` auto-detects your Obsidian vault. If you say yes:
- Creates `{vault}/obd/{project}/State.md` — live progress table
- Creates `{vault}/obd/{project}/outcomes/O1.md` etc. — attempt history per outcome
- Adds Obsidian MCP to `.claude/settings.local.json` so Claude updates your vault during the loop
- Writes vault path into `contract.yaml`

Run `obd open` to jump straight to `State.md` in Obsidian.

---

## GitHub Issues Integration

```bash
export GITHUB_PERSONAL_ACCESS_TOKEN=ghp_xxx
obd draft --issue 42
```

OBD fetches the issue title, description, and acceptance criteria via the GitHub MCP server, then the Drafter agent translates them into machine-verifiable outcomes. No manual rewriting.

`obd init` auto-detects if you're in a GitHub repo and asks whether to enable the integration. Config goes into `.mcp.json` (committed) and the token stays in your environment.

---

## Settings File Locations

| File | Purpose | Committed? |
|---|---|---|
| `.claude/settings.json` | Tool permissions (Read, Write, Bash, etc.) | Yes — shared with team |
| `.mcp.json` | GitHub MCP server config | Yes — token is env var reference |
| `.claude/settings.local.json` | Obsidian MCP (localhost) | No — gitignore this |

---

## State Files

**`.obd/state.json`** — outcome status:
```json
{
  "contract_id": "auth-module",
  "outcomes": {
    "O1": { "status": "done", "attempts": 2 },
    "O2": { "status": "in-progress", "attempts": 1 }
  }
}
```

**`.obd/memory.json`** — full attempt history (ResumePackage per attempt):
```json
{
  "O1": [
    {
      "attempt": 1,
      "mode": "coordinator",
      "complexity_score": 0.74,
      "strategy": "parallel workers with interface contract",
      "files_changed": ["src/middleware/auth.js", "src/routes/login.js"],
      "workers_spawned": 2,
      "integration_issues_found": 1,
      "integration_issues_fixed": 1,
      "semantic_merges_performed": 1,
      "verdict": "fail",
      "detail": "req.user.id type mismatch resolved but token expiry not set"
    }
  ]
}
```

State survives Claude Code restarts. `obd run` picks up exactly where it left off.

---

## Roadmap

**v0.1 (current)**
- Full build/verify/reason loop
- First Principles + Bayesian thinking in all agents
- Complexity-based spawning (I_f, C_c, F_c metrics)
- Semantic merge in integration review
- GitHub Issues + Obsidian integration
- `obd draft`, `obd run --godspeed`, `obd open`

**v0.2**
- **Playbook** — global skill library at `~/.obd/playbook.json`. Successful Builder strategies are extracted and generalised into reusable parameterised templates. Future builds start from proven patterns, not from scratch.
- `obd serve` — real-time web dashboard showing agent activity, spawning, verdicts, and attempt history as the loop runs

---

## Tech Stack

Zero npm dependencies. Node.js 18+ built-ins only: `fs`, `path`, `child_process`, `readline`, `os`, `http`.
