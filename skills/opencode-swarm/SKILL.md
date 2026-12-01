---
name: opencode-swarm
description: Delegate code generation and multi-file edits to OpenCode CLI (`opencode run`) from Antigravity /swarm workers or subagents, returning a compact summary and git diff so Antigravity spends tokens only on planning, diff review, and testing.
---

# OpenCode Swarm Delegation

Use this skill to offload code generation to **OpenCode** while keeping **Antigravity** focused on architecture, verification, and targeted edits.

## Prerequisites

- `opencode` CLI installed and authenticated (`opencode models` to list available `provider/model` IDs).
- `node` and `git` available on `PATH`.

## First-Time Model Setup (Onboarding)

Before running OpenCode for the first time (or when the user asks to configure/install `opencode-swarm` models):

1. Check if a user model roster already exists:
   ```bash
   node "<skill-dir>/scripts/delegate.mjs" --show-config
   ```
2. If `"configured": false` (or the user wants to change models):
   - Run `opencode models` to list the models available in the user's OpenCode installation.
   - **Ask the user** (via `ask_question` with multi-select or direct reply) which models they want workers to use and which one should be the default.
   - Save their choices:
     ```bash
     node "<skill-dir>/scripts/delegate.mjs" --set-models "model1,model2,..." --default-model "model1"
     ```
   This saves `~/.gemini/opencode-swarm-models.json`, which `delegate.mjs` uses automatically.

## For `/swarm` Coordinators

When spawning coding workers in `/swarm`:

1. **Isolate workspaces**: Always pass `workspace: "share"` (or `"branch"`) to `swarm` `add` so parallel `opencode` runs have separate working copies.
2. **Brief workers to delegate**: Tell each worker in its `brief` to load `opencode-swarm`, delegate implementation to OpenCode via `delegate.mjs`, and report back only after reviewing `git diff` and running tests.
3. **Optional model override**: If you want workers to use a specific OpenCode model (e.g. a fast local or coding model), include `--model <provider/model>` in the brief.

## For Workers & Subagents

Run the wrapper script located next to this skill (`scripts/delegate.mjs`) inside your working directory:

```bash
node "<skill-dir>/scripts/delegate.mjs" \
  --cwd "<working-directory>" \
  --prompt "Implement X in src/foo.ts. Constraints: ... Acceptance criteria: ..."
```

Optional flags:
- `--model <provider/model>` — choose the model based on task complexity (see Model Routing below, or check `opencode models`).
- `--session <id>` — continue a previous OpenCode session for follow-up fixes.
- `--max-diff <chars>` — cap returned `git diff` length (default `12000`).
- `--timeout <sec>` — execution timeout in seconds (default `300`).

### Model Routing (Auto-Selection)

1. Run `node "<skill-dir>/scripts/delegate.mjs" --show-config` (or read `~/.gemini/opencode-swarm-models.json`).
2. If the user configured a model roster, **pick `--model` ONLY from that list** based on task complexity (or omit `--model` to use `defaultModel`).
3. If no config exists and you are in a non-interactive `/swarm` worker, use these defaults (if available in `opencode models`):
   - `opencode-go/claude-haiku-5-5` — reliable default, Flutter/UI, strict spec adherence
   - `opencode-go/gpt-6-luna` — complex architecture, networking/sync, tricky rules
   - `opencode-go/deepseek-v4-pro` — heavy logic, algorithms, state reducers
   - `opencode-go/mimo-v2.6-pro` — standard feature modules & screens
   - `opencode-go/deepseek-v4.1-flash` — unit tests, boilerplate, simple fixes

> **Scope tip:** Keep each `delegate.mjs` call scoped to 1–4 files so OpenCode finishes reliably without hitting timeouts.

### Token-Saving Workflow

1. **Write a crisp spec**: Include exact file paths, existing patterns to follow, and edge cases in `--prompt` so OpenCode succeeds in one shot.
2. **Review the diff, not whole files**: `delegate.mjs` prints `session_id`, `git status --short`, `git diff --stat`, and a bounded `git diff`. Avoid re-reading entire files with `read_file` unless the diff is ambiguous.
3. **Verify & fix**: Run the relevant test/build command. For a 1–5 line fix, use `edit_file` directly; for bigger changes, re-run `delegate.mjs --session <id> --prompt "..."`.
