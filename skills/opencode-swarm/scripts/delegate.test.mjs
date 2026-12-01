import assert from 'node:assert/strict';
import { buildOpenCodeArgs, parseArgs, parseOpenCodeOutput, truncateDiff } from './delegate.mjs';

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

console.log('delegate.test.mjs: all assertions passed');
