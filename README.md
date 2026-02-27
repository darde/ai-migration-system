# Migration Workflow System (mws)

A multi-agent CLI that migrates codebases between frameworks using Claude AI. Four specialized agents — Analyzer, Planner, Executor, and Verifier — work in sequence, each following an Observe → Think → Act loop.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [API Key Setup](#api-key-setup)
- [Quick Start](#quick-start)
- [Commands](#commands)
  - [migrate](#migrate)
  - [resume](#resume)
  - [status](#status)
  - [history](#history)
  - [version](#version)
  - [help](#help)
- [Migration Types](#migration-types)
- [How the Pipeline Works](#how-the-pipeline-works)
- [Session Management](#session-management)
- [Data Storage](#data-storage)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

- Node.js 20.6 or later
- An [Anthropic API key](https://console.anthropic.com/)

## Installation

```bash
# Clone the repository
git clone <repo-url>
cd taller-migration-workflow-system

# Install dependencies
npm install

# Build
npm run build
```

## API Key Setup

The system requires an Anthropic API key. You have three options:

**Option 1 — `.env` file (recommended)**

```bash
cp .env.example .env
# Edit .env and set:
# ANTHROPIC_API_KEY=sk-ant-...
```

Then prefix every command with `--env-file`:

```bash
node --env-file .env dist/index.js <command> [options]
```

**Option 2 — Export in shell**

```bash
export ANTHROPIC_API_KEY=sk-ant-...
node dist/index.js <command> [options]
```

**Option 3 — Inline per command**

```bash
ANTHROPIC_API_KEY=sk-ant-... node dist/index.js <command> [options]
```

---

## Quick Start

```bash
# Full migration — React hooks project → Vue 3
node --env-file .env dist/index.js migrate \
  --source ./my-react-app \
  --output ./my-vue-app \
  --type react-to-vuejs

# Dry run first — see the plan before writing any files
node --env-file .env dist/index.js migrate \
  --source ./my-react-app \
  --type react-to-vuejs \
  --dry-run

# Check what sessions have been run
node --env-file .env dist/index.js history
```

---

## Commands

### `migrate`

Runs a full migration pipeline: Analyze → Plan → Execute → Verify.

```bash
node --env-file .env dist/index.js migrate [options]
```

#### Options

| Flag | Type | Required | Default | Description |
|---|---|---|---|---|
| `--source <path>` | string | **Yes** | — | Path to the source project to migrate |
| `--output <path>` | string | No | `<source>-migrated` | Path where the migrated project will be written |
| `--type <type>` | string | No | `custom` | Migration type (see [Migration Types](#migration-types)) |
| `--dry-run` | boolean | No | `false` | Analyze and plan only — no files are written |
| `--verbose` | boolean | No | `false` | Print every ReAct step (Observe / Think / Act) |
| `--max-steps <n>` | number | No | all steps | Stop execution after N steps |
| `--start-from <n>` | number | No | `1` | Skip steps before order number N (useful after partial failures) |

#### Examples

```bash
# React hooks → Vue 3, full migration
node --env-file .env dist/index.js migrate \
  --source ./todo \
  --output ./todo-vue \
  --type react-to-vuejs

# CommonJS → ESM, dry run only (no file writes)
node --env-file .env dist/index.js migrate \
  --source ./my-lib \
  --type commonjs-to-esm \
  --dry-run

# React class components → hooks, verbose output
node --env-file .env dist/index.js migrate \
  --source ./my-app \
  --type react-class-to-hooks \
  --verbose

# Custom migration, write to explicit output path
node --env-file .env dist/index.js migrate \
  --source ./legacy-app \
  --output ./modern-app \
  --type webpack-to-vite

# Run only the first 5 steps
node --env-file .env dist/index.js migrate \
  --source ./big-project \
  --type react-to-vuejs \
  --max-steps 5

# Resume from step 6 after a partial run
node --env-file .env dist/index.js migrate \
  --source ./big-project \
  --type react-to-vuejs \
  --start-from 6
```

---

### `resume`

Resumes a previously paused or failed migration session from its last checkpoint. Analysis and planning are skipped if they completed successfully; only the remaining execution and verification phases are re-run.

```bash
node --env-file .env dist/index.js resume [options]
```

#### Options

| Flag | Type | Required | Default | Description |
|---|---|---|---|---|
| `--session <id>` | string | **Yes** | — | Session ID to resume (from `history` or session output) |
| `--verbose` | boolean | No | `false` | Print every ReAct step |

#### Examples

```bash
# Resume a session
node --env-file .env dist/index.js resume \
  --session 8d51c418-93f6-4881-b534-19b02fb213d3

# Resume with verbose output
node --env-file .env dist/index.js resume \
  --session 8d51c418-93f6-4881-b534-19b02fb213d3 \
  --verbose
```

> **Tip:** Press `Ctrl+C` during any migration to pause it cleanly. The session is saved and you can resume it later with the ID printed on exit.

---

### `status`

Shows the current state of a specific session: status, source/output paths, and a step-by-step breakdown of completed, failed, and pending steps.

```bash
node dist/index.js status [options]
```

#### Options

| Flag | Type | Required | Description |
|---|---|---|---|
| `--session <id>` | string | **Yes** | Session ID to inspect |

#### Example

```bash
node dist/index.js status --session 8d51c418-93f6-4881-b534-19b02fb213d3
```

#### Sample output

```
[mws] Migration Workflow System v1.0.0
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Session: 8d51c418-93f6-4881-b534-19b02fb213d3
Type:    react-to-vuejs
Source:  /Users/you/todo
Output:  /Users/you/todo-vue

Plan: 12 steps total
  Completed: 9
  Failed:    1
  Pending:   2
```

---

### `history`

Lists all migration sessions that have been run, most recent first.

```bash
node dist/index.js history
```

No flags. Does not require an API key.

#### Sample output

```
Migration History
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  8d51c418...  completed     react-to-vuejs          /Users/you/todo
  94a33007...  failed        react-to-vuejs          /Users/you/todo
  3f2a1b09...  completed     commonjs-to-esm         /Users/you/lib
```

---

### `version`

Prints the current version of the CLI.

```bash
node dist/index.js version
```

---

### `help`

Prints a short usage reference in the terminal.

```bash
node dist/index.js help
# or
node dist/index.js --help
```

---

## Migration Types

Pass one of these values to `--type`. Any other string is accepted as a **custom** migration description and passed directly to the AI agents.

| `--type` value | What it migrates |
|---|---|
| `react-to-vuejs` | React (JSX + hooks) → Vue 3 (Single File Components + Composition API) |
| `react-class-to-hooks` | React class components → functional components with hooks |
| `commonjs-to-esm` | `require()` / `module.exports` → `import` / `export` |
| `express-to-fastify` | Express.js routes and middleware → Fastify |
| `custom` | Use the literal string `"custom"` to be prompted for a description, or pass any free-form string (e.g. `webpack-to-vite`, `angular-to-react`) directly |

### Custom migration example

```bash
# Any descriptive string works — the agents reason from it
node --env-file .env dist/index.js migrate \
  --source ./my-app \
  --type webpack-to-vite
```

---

## How the Pipeline Works

Every `migrate` run goes through four phases:

```
[1/4] Analyzing    — reads the source project, detects the framework,
                     identifies all files to migrate and their patterns

[2/4] Planning     — creates an ordered migration plan with one step per
                     file, resolves dependencies between files using
                     topological sort

[3/4] Executing    — transforms files one step at a time; static assets
                     (CSS, images, fonts) are copied unchanged; code files
                     are transformed by a focused Claude call

[4/4] Verifying    — checks npm dependency compatibility, validates that
                     all imports resolve, checks TypeScript syntax,
                     and runs the test suite if one is present
```

Each phase is checkpointed to disk. If a run is interrupted or fails, `resume` picks up from the last successful checkpoint.

### `--dry-run` mode

With `--dry-run`, only phases 1 and 2 run. The migration plan is printed but no output files are written. Use this to review what the system intends to do before committing.

### `--verbose` mode

With `--verbose`, every step of every agent's internal reasoning loop is printed to the terminal:

```
  [OBSERVE] Analyze the codebase at /Users/you/todo ...
  [THINK]   I'll start by listing the directory structure...
  [ACT]     list_directory({"path":"/Users/you/todo","recursive":true})
  [OBSERVE] {"entries":[...],"count":8}
  [THINK]   I can see this is a React 19 project with a single App.jsx...
```

---

## Session Management

Sessions are identified by a UUID printed at the start of every run and stored in `data/migrations/sessions/`.

### Pause and resume

Press `Ctrl+C` at any point during a migration. The session is saved with status `paused` and the session ID is printed:

```
Interrupted — saving session state...
Session paused. Resume with: mws resume --session 8d51c418-...
```

Resume it later:

```bash
node --env-file .env dist/index.js resume --session 8d51c418-...
```

### Partial execution with `--max-steps` and `--start-from`

For large projects, you can run the migration in chunks:

```bash
# Run steps 1–10
node --env-file .env dist/index.js migrate \
  --source ./big-app \
  --type react-to-vuejs \
  --max-steps 10

# Continue from step 11
node --env-file .env dist/index.js migrate \
  --source ./big-app \
  --type react-to-vuejs \
  --start-from 11
```

---

## Data Storage

All session and pattern data is stored under `data/migrations/` relative to the directory where you run the CLI:

```
data/migrations/
├── sessions/
│   ├── index.json                        # Summary index of all sessions
│   └── <session-id>.json                 # Full session including plan and results
└── patterns/
    ├── react-to-vuejs.json               # Learned patterns from past migrations
    ├── react-class-to-hooks.json
    ├── commonjs-to-esm.json
    └── express-to-fastify.json
```

Learned patterns are written after each successful migration and reused by the Planner agent in future runs of the same migration type.

---

## Troubleshooting

### `ANTHROPIC_API_KEY environment variable is not set`

The API key is not available to the process. Use one of the three setup methods in [API Key Setup](#api-key-setup). The most reliable is:

```bash
node --env-file .env dist/index.js migrate ...
```

### `Planning failed: Max iterations reached`

The Planner agent ran out of reasoning steps. This can happen with very large projects. Options:

1. Re-run — the Planner now uses `add_steps_batch` which handles large plans in one call, so a re-run usually succeeds.
2. If it fails repeatedly, the source project may be too large. Run with `--max-steps 20` to migrate in chunks.

### `Planning failed: unexpected tool_use_id found in tool_result blocks`

A stale session had a corrupted message window. Start a fresh run rather than resuming:

```bash
node --env-file .env dist/index.js migrate \
  --source ./my-app \
  --type react-to-vuejs
```

### `npm error ERESOLVE unable to resolve dependency tree` (in the output project)

The Executor chose a plugin version incompatible with the Vite version. Open the output project's `package.json` and align the versions. For `@vitejs/plugin-vue@^5.x`, use `vite@^6.0.0`. For `@vitejs/plugin-vue@^6.x`, use `vite@^7.0.0`.

### `Failed to resolve import "./assets/main.css"` (in the output project)

A CSS or asset file is referenced in the migrated code but was not copied. Copy it manually from the source project to match the import path, then re-run `npm run dev`.

### A step fails during execution

The session is checkpointed after every step. Use `status` to see which step failed, fix the output file manually if needed, then resume:

```bash
node dist/index.js status --session <id>
node --env-file .env dist/index.js resume --session <id>
```
