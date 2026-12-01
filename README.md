<div align="center">
  <img src="assets/logo.svg" alt="agy-opencode-swarm logo" width="96" height="96" />
  <h1>agy-opencode-swarm</h1>
  <p><strong>Let Antigravity orchestrate &amp; review. Let OpenCode write the code.</strong></p>

  <p>
    <a href="https://github.com/erida34/agy-opencode-swarm/actions/workflows/ci.yml"><img src="https://github.com/erida34/agy-opencode-swarm/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <img src="https://img.shields.io/badge/dependencies-zero-34D399" alt="Zero Dependencies" />
    <img src="https://img.shields.io/badge/node-18%2B-38BDF8" alt="Node 18+" />
    <img src="https://img.shields.io/badge/ToS-100%25%20Compliant-A78BFA" alt="ToS Compliant" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
  </p>
</div>

`agy-opencode-swarm` is a zero-dependency **Antigravity plugin** that lets `/swarm` workers and subagents delegate code generation to the official [OpenCode CLI](https://opencode.ai) (`opencode run`).

> **100% ToS-SAFE — DOES NOT VIOLATE TERMS OF SERVICE:** This plugin invokes the official OpenCode CLI using your own OpenCode provider/model configuration (Ollama, DeepSeek, Qwen, OpenAI, etc.). It does **not** extract, proxy, or share Antigravity OAuth credentials.

---

## Why?

When running `/swarm` or multi-file tasks, frontier models spend most of their output tokens generating boilerplate. `agy-opencode-swarm` splits **Architect** and **Coder** across tools:

1. **Antigravity** plans the task and writes a crisp, scoped spec.
2. **OpenCode** generates the code in an isolated workspace.
3. **Antigravity** receives only a compact summary, `session_id`, and a bounded `git diff` — spending tokens solely on **diff review, running tests, and targeted fixes**.

---

## Architecture

```mermaid
flowchart LR
  Coord["Antigravity /swarm Coordinator"] -->|share workspace| W1["Worker 1"]
  Coord -->|share workspace| W2["Worker 2"]
  W1 -->|delegate.mjs| OC1["opencode run --auto --standalone"]
  W2 -->|delegate.mjs| OC2["opencode run --auto --standalone"]
  OC1 -->|"summary + session_id + git diff"| W1
  OC2 -->|"summary + session_id + git diff"| W2
```

- **Zero npm/pip dependencies**: uses Node.js built-ins (`node:child_process`, `node:fs`, `node:path`).
- **Parallel-safe**: designed for Antigravity `/swarm` with `workspace: "share"` + `opencode run --standalone --archived`.
- **Context-friendly**: caps `git diff` output (`--max-diff`, default `12000` chars) so workers don't blow up their context window re-reading whole files.
- **Session continuity**: extracts `session_id` so workers can iterate on OpenCode's work with `--session <id>` if tests fail.

---

## Installation

### Prerequisites
- [Antigravity](https://antigravity.google)
- [OpenCode CLI](https://opencode.ai) (`opencode` on `PATH`, configured via `opencode auth`)
- Node.js 18+ and `git`

### macOS / Linux
```bash
git clone https://github.com/erida34/agy-opencode-swarm.git ~/.gemini/config/plugins/agy-opencode-swarm
```

### Windows (PowerShell)
```powershell
git clone https://github.com/erida34/agy-opencode-swarm.git "$env:USERPROFILE\.gemini\config\plugins\agy-opencode-swarm"
```

The plugin loads automatically — no restart required. You can toggle it anytime on the Antigravity **Customizations** page.

---

## Usage

### With `/swarm`
Run `/swarm` in Antigravity and tell the coordinator:
> Use `opencode-swarm` workers (`workspace: "share"`) to implement tasks A, B, and C in parallel. Have each worker delegate coding to OpenCode, then review the git diff and run tests.

### With a single agent / subagent
> Delegate implementing `src/auth.ts` to OpenCode (`--model provider/model`), then review the diff and run the test suite.

### Wrapper CLI Options (`delegate.mjs`)

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--prompt` | *(required)* | Scoped coding task, constraints, and acceptance criteria |
| `--cwd` | current dir | Working directory (e.g. worker's `share` workspace) |
| `--model` | OpenCode default | Override model as `provider/model` (see `opencode models`) |
| `--session` | — | Continue a previous OpenCode session (`session_id`) |
| `--max-diff` | `12000` | Max characters of `git diff` returned to the caller |
| `--timeout` | `600` | Timeout in seconds |
| `--set-models` | — | Save comma-separated allowed models to `~/.gemini/opencode-swarm-models.json` |
| `--default-model` | — | Default model ID saved with `--set-models` |
| `--show-config` | `false` | Print current `~/.gemini/opencode-swarm-models.json` |
| `--dry-run` | `false` | Print the resolved `opencode` command without executing |

### Model Configuration (Interactive or CLI)

On first setup (or when you ask Antigravity *"Configure which OpenCode models opencode-swarm should use"*), the agent checks `opencode models`, asks which models you want to enable, and saves them to `~/.gemini/opencode-swarm-models.json`. Workers will only route between your chosen models.

---

## Project Structure

```text
agy-opencode-swarm/
├── plugin.json                             # Antigravity plugin manifest
├── rules/AGENTS.md                         # Delegation & diff-review rules for workers
├── skills/opencode-swarm/
│   ├── SKILL.md                            # Coordinator + worker workflow
│   └── scripts/
│       ├── delegate.mjs                    # Zero-dependency OpenCode runner + diff summarizer
│       └── delegate.test.mjs               # Unit self-check
├── assets/logo.svg                         # Plugin icon
├── .github/workflows/ci.yml                # GitHub Actions self-check
└── LICENSE                                 # MIT License
```

## License

[MIT](LICENSE)
