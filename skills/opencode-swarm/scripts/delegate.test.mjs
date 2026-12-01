import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildOpenCodeArgs, loadModelConfig, parseArgs, parseOpenCodeOutput, saveModelConfig, truncateDiff, writeDebugLog } from './delegate.mjs';

const opts = parseArgs(['--cwd', '.', '--model', 'openai/gpt-5', '--session', 'ses_123', '--prompt', 'Add unit tests']);
assert.equal(opts.model, 'openai/gpt-5');
assert.equal(opts.session, 'ses_123');
assert.equal(opts.prompt, 'Add unit tests');

const args = buildOpenCodeArgs(opts);
assert.deepEqual(args, [
  'run', '--auto', '--archived', '--standalone', '--format', 'json',
  '--model', 'openai/gpt-5', '--session', 'ses_123', 'Add unit tests',
]);

const parsed = parseOpenCodeOutput('{"sessionID":"ses_99","part":{"text":"Done"}}\nplain line\n');
assert.equal(parsed.sessionId, 'ses_99');
assert.equal(parsed.summary, 'Done\nplain line');

assert.equal(truncateDiff('abc', 10), 'abc');
assert.match(truncateDiff('x'.repeat(50), 10), /truncated at 10 chars/);

const tmpLog = join(tmpdir(), `opencode-swarm-test-${Date.now()}.jsonl`);
writeDebugLog({ ok: true, model: 'test' }, tmpLog);
assert.equal(existsSync(tmpLog), true);
assert.equal(JSON.parse(readFileSync(tmpLog, 'utf8').trim()).ok, true);
rmSync(tmpLog, { force: true });

const tmpCfg = join(tmpdir(), `opencode-swarm-cfg-${Date.now()}.json`);
saveModelConfig({ defaultModel: 'm1', models: [{ id: 'm1' }, { id: 'm2' }] }, tmpCfg);
const loadedCfg = loadModelConfig(tmpCfg);
assert.equal(loadedCfg.defaultModel, 'm1');
assert.equal(loadedCfg.models.length, 2);
rmSync(tmpCfg, { force: true });

console.log('delegate.test.mjs: all assertions passed');
