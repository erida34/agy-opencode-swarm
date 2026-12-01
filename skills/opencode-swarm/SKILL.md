---
name: opencode-swarm
description: Delegate code generation and multi-file edits to OpenCode CLI (`opencode run`) from Antigravity /swarm workers or subagents, returning a compact summary and git diff so Antigravity spends tokens only on planning, diff review, and testing.
---

# OpenCode Swarm Delegation

Use this skill to offload code generation to **OpenCode** while keeping **Antigravity** focused on architecture, verification, and targeted edits.

## Prerequisites

- `opencode` CLI installed and authenticated (`opencode models` to list available `provider/model` IDs).
- `node` and `git` available on `PATH`.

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

Unless the coordinator pins a specific model, pick the best fit from these 5 models and pass `--model <id>`:

| Model ID | Best For |
| :--- | :--- |
| `opencode-go/gpt-6-luna` | Complex architecture, networking/sync, tricky game rules, hard debugging |
| `opencode-go/deepseek-v4-pro` | Heavy logic, algorithms, state reducers, multi-file refactors |
| `opencode-go/claude-haiku-5-5` | Clean Flutter/UI widgets, strict spec adherence, targeted edits |
| `opencode-go/mimo-v2.6-pro` | Standard feature modules, game screens, medium-complexity tasks |
| `opencode-go/deepseek-v4.1-flash` | Fast iteration, unit tests, boilerplate, simple mini-games, small fixes |

### Token-Saving Workflow

1. **Write a crisp spec**: Include exact file paths, existing patterns to follow, and edge cases in `--prompt` so OpenCode succeeds in one shot.
2. **Review the diff, not whole files**: `delegate.mjs` prints `session_id`, `git status --short`, `git diff --stat`, and a bounded `git diff`. Avoid re-reading entire files with `read_file` unless the diff is ambiguous.
3. **Verify & fix**: Run the relevant test/build command. For a 1–5 line fix, use `edit_file` directly; for bigger changes, re-run `delegate.mjs --session <id> --prompt "..."`.
