# OpenCode Swarm Delegation Rule

When executing implementation tasks inside `/swarm`, subagents, or when asked to use OpenCode:

1. **Delegate code writing to OpenCode**: Do not write large modules or multi-file implementations directly with `write_file` / `edit_file`. Load and follow the `opencode-swarm` skill to run OpenCode in non-interactive mode.
2. **Pick the right model & spend tokens on review**: Choose an OpenCode `--model` matching the task complexity (`opencode-go/gpt-6-luna` or `opencode-go/deepseek-v4-pro` for hard architecture/logic, `opencode-go/claude-haiku-5-5` or `opencode-go/mimo-v2.6-pro` for UI/modules, `opencode-go/deepseek-v4.1-flash` for tests/boilerplate). Write a clear, scoped prompt, then inspect only the returned `git diff` and test results.
3. **Targeted fixes only**: After OpenCode finishes, run the project's tests/linters. Fix minor issues directly with `edit_file`, or resume the OpenCode session (`--session <id>`) for larger revisions.
4. **Isolate parallel workers**: In `/swarm`, always spawn coding workers with `workspace: "share"` or `workspace: "branch"` so parallel OpenCode processes never overwrite each other's files.
