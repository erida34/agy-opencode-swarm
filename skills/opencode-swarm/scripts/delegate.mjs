#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';

export const DEFAULT_CONFIG_PATH = resolve(homedir(), '.gemini', 'opencode-swarm-models.json');

/** Load user-configured model roster if present. */
export function loadModelConfig(configPath = process.env.OPENCODE_SWARM_CONFIG || DEFAULT_CONFIG_PATH) {
  try {
    if (!existsSync(configPath)) return null;
    return JSON.parse(readFileSync(configPath, 'utf8'));
  } catch {
    return null;
  }
}

/** Save user-configured model roster to JSON. */
export function saveModelConfig(config, configPath = process.env.OPENCODE_SWARM_CONFIG || DEFAULT_CONFIG_PATH) {
  mkdirSync(dirname(configPath), { recursive: true });
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}

/** Parse CLI flags for the OpenCode delegate wrapper. */
export function parseArgs(argv) {
  const opts = { cwd: process.cwd(), maxDiff: 12000, timeout: 600, dryRun: false, promptParts: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--cwd' && argv[i + 1]) opts.cwd = resolve(argv[++i]);
    else if (arg === '--model' && argv[i + 1]) opts.model = argv[++i];
    else if (arg === '--session' && argv[i + 1]) opts.session = argv[++i];
    else if (arg === '--max-diff' && argv[i + 1]) opts.maxDiff = Number(argv[++i]) || 12000;
    else if (arg === '--timeout' && argv[i + 1]) opts.timeout = Number(argv[++i]) || 600;
    else if (arg === '--prompt' && argv[i + 1]) opts.promptParts.push(argv[++i]);
    else if (arg === '--set-models' && argv[i + 1]) opts.setModels = argv[++i];
    else if (arg === '--default-model' && argv[i + 1]) opts.defaultModel = argv[++i];
    else if (arg === '--show-config') opts.showConfig = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else opts.promptParts.push(arg);
  }
  opts.prompt = opts.promptParts.join(' ').trim();
  return opts;
}

/** Build `opencode run` arguments for non-interactive, isolated execution. */
export function buildOpenCodeArgs(opts) {
  const args = ['run', '--auto', '--archived', '--standalone', '--format', 'json'];
  if (opts.model) args.push('--model', opts.model);
  if (opts.session) args.push('--session', opts.session);
  args.push(opts.prompt);
  return args;
}

/** Resolve direct opencode.exe on Windows to bypass cmd.exe quoting issues. */
export function resolveOpenCodeBinary() {
  if (process.platform === 'win32' && process.env.APPDATA) {
    const nativeExe = resolve(process.env.APPDATA, 'npm', 'node_modules', '@opencode', 'cli', 'bin', 'opencode.exe');
    if (existsSync(nativeExe)) return { bin: nativeExe, shell: false };
  }
  return { bin: 'opencode', shell: process.platform === 'win32' };
}

/** Extract session ID and text summary from OpenCode JSONL or plain-text stdout. */
export function parseOpenCodeOutput(raw) {
  let sessionId = null;
  const textChunks = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const evt = JSON.parse(trimmed);
      sessionId ||= evt.sessionID || evt.session_id || evt.session?.id || null;
      const text = evt.part?.text || evt.text || evt.content || evt.message;
      if (typeof text === 'string' && text.trim()) textChunks.push(text.trim());
    } catch {
      textChunks.push(trimmed);
    }
  }
  return { sessionId, summary: textChunks.slice(-8).join('\n') };
}

/** Truncate diff text to keep the caller's context window compact. */
export function truncateDiff(diff, maxBytes) {
  if (!diff || diff.length <= maxBytes) return diff || '(no unstaged diff)';
  return `${diff.slice(0, maxBytes)}\n\n... [diff truncated at ${maxBytes} chars; run git diff <file> for full details]`;
}

function runGit(cwd, args) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  return res.status === 0 ? res.stdout.trim() : '';
}

/** Append one JSONL debug trace entry so runs can be inspected post-mortem. */
export function writeDebugLog(entry, logPath = process.env.OPENCODE_SWARM_LOG || resolve(homedir(), '.gemini', 'opencode-swarm-debug.jsonl')) {
  try {
    mkdirSync(dirname(logPath), { recursive: true });
    appendFileSync(logPath, `${JSON.stringify(entry)}\n`, 'utf8');
  } catch {
    // Never fail the coding run if debug logging cannot write.
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.showConfig) {
    console.log(JSON.stringify(loadModelConfig() || { configured: false, path: DEFAULT_CONFIG_PATH }, null, 2));
    return;
  }
  if (opts.setModels) {
    const models = opts.setModels.split(',').map((s) => s.trim()).filter(Boolean).map((id) => ({ id }));
    const cfg = { defaultModel: opts.defaultModel || models[0]?.id || null, models };
    saveModelConfig(cfg);
    console.log(JSON.stringify({ saved: DEFAULT_CONFIG_PATH, ...cfg }, null, 2));
    return;
  }
  if (opts.help || !opts.prompt) {
    console.log('Usage: node delegate.mjs [--cwd DIR] [--model PROVIDER/MODEL] [--session ID] [--max-diff N] [--timeout SEC] --prompt "task"');
    console.log('       node delegate.mjs --set-models "m1,m2" [--default-model m1] | --show-config');
    process.exit(opts.help ? 0 : 1);
  }
  if (!existsSync(opts.cwd)) {
    console.error(`Error: cwd does not exist: ${opts.cwd}`);
    process.exit(1);
  }

  const config = loadModelConfig();
  if (!opts.model && config?.defaultModel) opts.model = config.defaultModel;

  const ocArgs = buildOpenCodeArgs(opts);
  const { bin, shell } = resolveOpenCodeBinary();
  if (opts.dryRun) {
    console.log(JSON.stringify({ cwd: opts.cwd, command: bin, shell, args: ocArgs }, null, 2));
    return;
  }

  const startedAt = Date.now();
  const res = spawnSync(bin, ocArgs, {
    cwd: opts.cwd,
    encoding: 'utf8',
    timeout: opts.timeout * 1000,
    shell,
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024,
  });
  const durationMs = Date.now() - startedAt;

  if (res.error) {
    writeDebugLog({
      ts: new Date().toISOString(),
      cwd: opts.cwd,
      model: opts.model || 'default',
      sessionId: opts.session || null,
      durationMs,
      exitCode: 1,
      error: res.error.message,
      promptPreview: opts.prompt.slice(0, 200),
    });
    console.error(`Failed to launch opencode: ${res.error.message}`);
    process.exit(1);
  }

  const parsed = parseOpenCodeOutput(res.stdout || '');
  const status = runGit(opts.cwd, ['status', '--short']);
  const stat = runGit(opts.cwd, ['diff', '--stat']);
  const rawDiff = runGit(opts.cwd, ['diff']);
  const diff = truncateDiff(rawDiff, opts.maxDiff);

  writeDebugLog({
    ts: new Date().toISOString(),
    cwd: opts.cwd,
    model: opts.model || 'default',
    sessionId: parsed.sessionId || opts.session || null,
    durationMs,
    exitCode: res.status ?? 1,
    promptPreview: opts.prompt.slice(0, 200),
    summaryPreview: parsed.summary.slice(0, 400),
    diffChars: rawDiff.length,
    gitStatus: status,
    stderrPreview: (res.stderr || '').trim().slice(-300),
  });

  console.log('=== OPENCODE RESULT ===');
  console.log(`exit_code: ${res.status ?? 1}`);
  if (parsed.sessionId) console.log(`session_id: ${parsed.sessionId}`);
  if (parsed.summary) console.log(`\n--- summary ---\n${parsed.summary}`);
  if (res.stderr?.trim()) console.log(`\n--- stderr ---\n${res.stderr.trim().slice(-1500)}`);
  console.log(`\n--- git status ---\n${status || '(clean)'}`);
  if (stat) console.log(`\n--- git diff --stat ---\n${stat}`);
  console.log(`\n--- git diff ---\n${diff}`);

  process.exit(res.status ?? 1);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) main();
