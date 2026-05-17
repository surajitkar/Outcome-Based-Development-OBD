export const CONTRACT_YAML = `\
id: {name}
name: {name}
version: 1
author: ""
created: {date}
# active | paused | done
status: active
# tracker: github   # filled in by obd init if GitHub repo detected

# Builder mode (solo or coordinator) is set per project via the CLI:
#   obd mode coordinator    — all outcomes built with parallel workers
#   obd mode solo           — all outcomes built sequentially (default)
#   obd mode default        — fall back to solo
# Stored in .obd/builder_mode. Not configured in this file.

# High-level goal — prose only, no implementation details
goal: >
  Describe the high-level goal of this project in one or two sentences.

context:
  stack:
    language: ""       # e.g. typescript
    runtime: ""        # e.g. node 22
    framework: ""      # e.g. express
    database: ""       # e.g. postgres
  paths:
    source: src/
    tests: tests/
    output: dist/
  existing: []         # files/dirs already in the project
  do_not_touch: []     # builder must never modify these paths

outcomes:
  # must — blocking: all must pass before completion
  must:
    - id: O1
      description: "Describe the first required outcome"
      verify: "echo 'replace with a real shell command that exits 0 on success'"
      depends_on: []

  # should — best-effort: attempted after must, non-blocking
  should:
    - id: O2
      description: "Describe a strongly desired outcome"
      verify: "echo 'replace with verify command'"
      depends_on: [O1]

  # nice — bonus: only attempted after must + should pass
  nice:
    - id: O3
      description: "Describe a nice-to-have outcome"
      verify: ""
      depends_on: []

constraints:
  forbidden:
    - "Do not use any package not already in package.json"
  required:
    - "All public functions must have JSDoc comments"

budget:
  max_attempts_per_outcome: 5   # halt and escalate after this many failures
  max_files_changed: 15         # builder may not touch more files per attempt
  max_tokens_per_attempt: 8000  # soft cap — builder should stay under this

escalate_if:
  - "Same error appears 3 times in a row"
  - "Verifier cannot be run due to a missing tool or command"

confidence:
  required_env: []              # env vars that must exist before builder runs
  required_files: []            # files that must exist (e.g. .env, config.json)
  required_commands: []         # commands that must be on PATH (e.g. docker, psql)

# Uncomment and fill in if Obsidian integration is enabled
# obsidian:
#   vault: ~/Documents/Obsidian
#   folder: obd/{name}
`;
