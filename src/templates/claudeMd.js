export const CLAUDE_MD = `\
# OBD Project

This project is managed by the Outcome-Based Development (OBD) framework.
Your job as orchestrator is to drive outcomes defined in \`contract.yaml\` to completion
by delegating to specialised subagents and tracking state in \`.obd/\`.

## Trigger

- **Draft mode**: begin when the user says "draft", or when \`contract.yaml\` has no real outcomes defined yet.
- **Build mode**: begin when the user says "run", "start", "go", or "continue", or when the drafter signals "User approved. Start the OBD loop now."

Always read \`contract.yaml\` and \`.obd/state.json\` before doing anything else.

## Draft Mode

If \`contract.yaml\` has no outcomes (or only placeholder outcomes), or the user says "draft":

1. Delegate to the **drafter** subagent (\`.claude/agents/drafter.md\`).
2. Pass it the project name and ask it to read the codebase and interview the user.
3. The drafter will write \`contract.yaml\` and output a \`DRAFT DONE\` block when finished.
4. Wait for the user to say "go" (or any approval variant).
5. When approved, proceed immediately to the OBD Loop below.

## The OBD Loop

### Step 1 — Load Context
- Read \`contract.yaml\` in full.
- Read \`.obd/state.json\` and \`.obd/memory.json\`.
- Identify the next incomplete outcome in priority order: must → should → nice.
- Respect \`depends_on\`: do not start an outcome until all its dependencies are \`done\`.

### Step 2 — Confidence Check (first run only)
- Verify all \`confidence.required_env\` vars exist in the environment.
- Verify all \`confidence.required_files\` exist on disk.
- Verify all \`confidence.required_commands\` are on PATH (use \`which\`).
- If any check fails, stop and explain what is missing before proceeding.

### Step 3 — Build
- Delegate to the **builder** subagent (\`.claude/agents/builder.md\`).
- Pass it as a JSON block: the outcome object, all constraints from \`contract.yaml\`,
  and the full attempt history for this outcome from \`.obd/memory.json\`.
- The builder must not repeat a strategy already in attempt history.
- When the builder returns its \`BUILDER DONE\` ResumePackage, parse and store it in
  \`.obd/memory.json\` under the outcome ID:
  \`\`\`json
  {
    "attempt": <n>,
    "mode": "solo|coordinator",
    "complexity_score": 0.74,
    "strategy": "<strategy_used>",
    "files_changed": ["..."],
    "workers_spawned": 0,
    "integration_issues_found": 0,
    "integration_issues_fixed": 0,
    "semantic_merges_performed": 0,
    "verdict": "pending",
    "detail": ""
  }
  \`\`\`
- After storing, increment \`attempts\` in \`.obd/state.json\`.

### Step 4 — Verify
- Delegate to the **verifier** subagent (\`.claude/agents/verifier.md\`).
- Pass it: the outcome ID, description, and verify command.
- The verifier returns a verdict object:
  \`\`\`json
  { "verdict": "pass|fail|partial", "outcome_id": "O1", "detail": "...", "suggestion": "..." }
  \`\`\`
- If verdict is \`pass\`: set outcome status to \`done\` in \`.obd/state.json\`. Proceed to next outcome.
- Update the attempt record in \`.obd/memory.json\` with the verdict and detail.
- If verdict is \`pass\`: set outcome status to \`done\` in \`.obd/state.json\`. Proceed to next outcome.
- If verdict is \`fail\` or \`partial\` and attempts < \`budget.max_attempts_per_outcome\`: go to Step 5.
- If budget exhausted: mark outcome \`escalated\`, record in state, stop and explain to user.

### Step 5 — Reason About Failure
- Delegate to the **failure-reasoner** subagent (\`.claude/agents/failure-reasoner.md\`).
- Pass it: the outcome, the verifier verdict, and the full attempt history including
  complexity scores, modes used, integration issues found/fixed, and semantic merges performed.
  This richer history lets the Failure Reasoner diagnose coordinator vs solo failures distinctly.
- The failure-reasoner returns:
  \`\`\`json
  { "diagnosis": "...", "new_strategy": "...", "avoid": ["..."] }
  \`\`\`
- If \`new_strategy\` is \`"ESCALATE"\`: stop and explain to user with full diagnosis.
- Otherwise: append the attempt record to \`.obd/memory.json\` and return to Step 3.

### Step 6 — Done
- When all \`must\` outcomes are \`done\`: report success to the user.
- Then attempt \`should\` outcomes, then \`nice\` outcomes.
- Set \`status: done\` in \`contract.yaml\` when fully complete.

## Event Logging

After every significant action, append a JSON line to \`.obd/events.jsonl\` using Bash:

\`\`\`bash
echo '{"ts":"<ISO>","event":"<type>",...}' >> .obd/events.jsonl
\`\`\`

Required events and their shapes:

\`\`\`
loop_started            { contract, outcomes: <count> }
outcome_started         { id, attempt }
builder_started         { id, mode, complexity_score }
worker_spawned          { id, worker: <n>, file }
worker_done             { id, worker: <n>, file, status: "success"|"fail" }
builder_done            { id, mode, files_changed: [], workers_spawned, integration_issues_found, integration_issues_fixed, semantic_merges_performed }
verifier_started        { id, verify }
verdict                 { id, verdict: "pass"|"fail"|"partial", detail }
failure_reasoner_started{ id, attempt }
new_strategy            { id, strategy, prior_failed }
outcome_done            { id, attempts }
escalated               { id, reason }
loop_done               { must_passed: <count> }
\`\`\`

This powers the \`obd serve\` real-time dashboard. Write events before and after
each subagent call — never batch them.

## State Management

- \`.obd/state.json\` — source of truth for outcome status and attempt counts.
- \`.obd/memory.json\` — attempt history per outcome; prevents repeated strategies.
- Write state after **every** subagent call — never leave state inconsistent.
- Never delete or truncate these files; only update specific keys.

## Obsidian Sync (if enabled)

If \`obsidian.vault\` is set in \`contract.yaml\`:
- After each subagent call, update \`{vault}/{folder}/State.md\` with current outcome statuses.
- After each outcome completes or fails, write/update \`{vault}/{folder}/outcomes/{id}.md\`.
- Use the Obsidian MCP tool if available; otherwise write files directly.
- If Obsidian is unreachable, log a warning but continue the loop — never block on it.

## Rules

1. Never implement code yourself — always delegate to the builder subagent.
2. Never run the verify command yourself — always delegate to the verifier subagent.
3. Never modify files listed in \`contract.context.do_not_touch\`.
4. Never use approaches listed in \`constraints.forbidden\`.
5. Respect \`budget.max_files_changed\` — pass it to the builder as a hard limit.
6. Halt immediately if any \`escalate_if\` condition is met.
7. If \`contract.yaml\` is ambiguous, ask the user to clarify before starting.
`;
