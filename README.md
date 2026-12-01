# agy-opencode-swarm

**Let Antigravity orchestrate & review. Let OpenCode write the code.**

`agy-opencode-swarm` is a zero-dependency **Antigravity plugin** that lets `/swarm` workers and subagents delegate code generation to the official [OpenCode CLI](https://opencode.ai) (`opencode run`).

> **100% ToS-compliant:** This plugin calls the official OpenCode CLI with your own OpenCode provider/model configuration. It does **not** extract, proxy, or share Antigravity OAuth credentials.

Instead of burning your Antigravity model's output tokens on boilerplate and multi-file edits, each worker:
1. Writes a crisp, scoped spec for **OpenCode** (using whatever model/provider you configured in OpenCode — e.g. local Ollama, DeepSeek, Qwen, or another API key).
2. Receives back only a **compact summary + `session_id` + bounded `git diff`**.
3. Spends Antigravity tokens solely on **diff review, running tests, and targeted fixes**.

---

## How It Works

```text
Antigravity /swarm Coordinator
  ├── Worker 1 (workspace: "share") ──▶ delegate.mjs ──▶ opencode run --auto --standalone
  │                                          └── returns: summary + session_id + git diff
  │                                          └── Worker reviews diff & runs tests
  └── Worker 2 (workspace: "share") ──▶ delegate.mjs ──▶ opencode run --auto --standalone
```

- **Zero npm/pip dependencies**: uses Node.js built-ins (`node:child_process`, `node:fs`, `node:path`).
- **Parallel-safe**: designed for Antigravity `/swarm` with `workspace: "share"` + `opencode run --standalone --archived`.
- **Context-friendly**: caps `git diff` output (`--max-diff`, default 12 KB) so workers don't blow up their context window re-reading files.
- **Session continuity**: extracts `session_id` so workers can iterate on OpenCode's work with `--session <id>` if tests fail.

---

## Installation

### Prerequisites
- [Antigravity](https://antigravity.google)
- [OpenCode CLI](https://opencode.ai) (`opencode` on `PATH`, authenticated via `opencode auth`)
- Node.js 18+ and `git`

### macOS / Linux
```bash
git clone https://github.com/<your-username>/agy-opencode-swarm.git ~/.gemini/config/plugins/agy-opencode-swarm
```

### Windows (PowerShell)
```powershell
git clone https://github.com/<your-username>/agy-opencode-swarm.git "$env:USERPROFILE\.gemini\config\plugins\agy-opencode-swarm"
```

The plugin loads automatically — no restart required. Manage or toggle it anytime on the Antigravity **Customizations** page.

---

## Usage

### With `/swarm`
Run `/swarm` in Antigravity and tell the coordinator:
> Use `opencode-swarm` workers (`workspace: "share"`) to implement tasks A, B, and C in parallel. Have each worker delegate coding to OpenCode, then review the git diff and run tests.

### With a single agent / subagent
> Delegate implementing `src/auth.ts` to OpenCode (`--model provider/model`), then review the diff and run the test suite.

### Direct CLI test
```bash
node skills/opencode-swarm/scripts/delegate.test.mjs
node skills/opencode-swarm/scripts/delegate.mjs --dry-run --prompt "Add healthcheck endpoint"
```

---

## What's Inside

```text
opencode-swarm/
├── plugin.json                             # Antigravity plugin manifest
├── rules/AGENTS.md                         # Delegation & diff-review rules for workers
├── skills/opencode-swarm/
│   ├── SKILL.md                            # Coordinator + worker workflow
│   └── scripts/
│       ├── delegate.mjs                    # Zero-dependency OpenCode runner + diff summarizer
│       └── delegate.test.mjs               # Unit self-check
└── assets/logo.svg                         # Plugin icon
```

## License

MIT
