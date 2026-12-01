#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** Parse CLI flags for the OpenCode delegate wrapper. */
export function parseArgs(argv) {
  const opts = { cwd: process.cwd(), maxDiff: 12000, timeout: 300, dryRun: false, promptParts: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--cwd' && argv[i + 1]) opts.cwd = resolve(argv[++i]);
    else if (arg === '--model' && argv[i + 1]) opts.model = argv[++i];
    else if (arg === '--session' && argv[i + 1]) opts.session = argv[++i];
    else if (arg === '--max-diff' && argv[i + 1]) opts.maxDiff = Number(argv[++i]) || 12000;
    else if (arg === '--timeout' && argv[i + 1]) opts.timeout = Number(argv[++i]) || 300;
    else if (arg === '--prompt' && argv[i + 1]) opts.promptParts.push(argv[++i]);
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

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.prompt) {
    console.log('Usage: node delegate.mjs [--cwd DIR] [--model PROVIDER/MODEL] [--session ID] [--max-diff N] [--timeout SEC] --prompt "task"');
    process.exit(opts.help ? 0 : 1);
  }
  if (!existsSync(opts.cwd)) {
    console.error(`Error: cwd does not exist: ${opts.cwd}`);
    process.exit(1);
  }

  const ocArgs = buildOpenCodeArgs(opts);
  if (opts.dryRun) {
    console.log(JSON.stringify({ cwd: opts.cwd, command: 'opencode', args: ocArgs }, null, 2));
    return;
  }

  const res = spawnSync('opencode', ocArgs, {
    cwd: opts.cwd,
    encoding: 'utf8',
    timeout: opts.timeout * 1000,
    shell: process.platform === 'win32',
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024,
  });

  if (res.error) {
    console.error(`Failed to launch opencode: ${res.error.message}`);
    process.exit(1);
  }

  const parsed = parseOpenCodeOutput(res.stdout || '');
  const status = runGit(opts.cwd, ['status', '--short']);
  const stat = runGit(opts.cwd, ['diff', '--stat']);
  const diff = truncateDiff(runGit(opts.cwd, ['diff']), opts.maxDiff);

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
