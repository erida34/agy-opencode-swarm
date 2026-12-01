# OpenCode Swarm Delegation Rule

When executing implementation tasks inside `/swarm`, subagents, or when asked to use OpenCode:

1. **Delegate code writing to OpenCode**: Do not write large modules or multi-file implementations directly with `write_file` / `edit_file`. Load and follow the `opencode-swarm` skill to run OpenCode in non-interactive mode.
2. **Pick the right model & spend tokens on review**: Check `~/.gemini/opencode-swarm-models.json` (via `delegate.mjs --show-config`) and choose an OpenCode `--model` from the user's configured list matching task complexity (if no config exists yet and you are talking to the user directly, ask them which models from `opencode models` to configure). Write a clear, scoped prompt (1–4 files per call), then inspect only the returned `git diff` and test results.
3. **Targeted fixes only**: After OpenCode finishes, run the project's tests/linters. Fix minor issues directly with `edit_file`, or resume the OpenCode session (`--session <id>`) for larger revisions.
4. **Isolate parallel workers**: In `/swarm`, always spawn coding workers with `workspace: "share"` or `workspace: "branch"` so parallel OpenCode processes never overwrite each other's files.
