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
- `--model <provider/model>` — override OpenCode's default model (check `opencode models`).
- `--session <id>` — continue a previous OpenCode session for follow-up fixes.
- `--max-diff <chars>` — cap returned `git diff` length (default `12000`).
- `--timeout <sec>` — execution timeout in seconds (default `300`).

### Token-Saving Workflow

1. **Write a crisp spec**: Include exact file paths, existing patterns to follow, and edge cases in `--prompt` so OpenCode succeeds in one shot.
2. **Review the diff, not whole files**: `delegate.mjs` prints `session_id`, `git status --short`, `git diff --stat`, and a bounded `git diff`. Avoid re-reading entire files with `read_file` unless the diff is ambiguous.
3. **Verify & fix**: Run the relevant test/build command. For a 1–5 line fix, use `edit_file` directly; for bigger changes, re-run `delegate.mjs --session <id> --prompt "..."`.
