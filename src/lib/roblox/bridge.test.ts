import assert from 'node:assert/strict';
import test from 'node:test';
import { createRobloxRuntime, isRobloxScenePrint, parseRobloxSceneOutput } from './bridge.ts';

test('parses scene markers while preserving ordinary output', () => {
  const result = parseRobloxSceneOutput([
    'hello',
    '__PLAYGROUND_ROBLOX_PART__\t426c7565\t1.5\t2\t3\t4\t1\t2\t0.1\t0.2\t0.3\t0\t1.57\t0',
  ].join('\n'));

  assert.equal(result.output, 'hello');
  assert.equal(result.truncated, false);
  assert.deepEqual(result.parts, [{
    name: 'Blue',
    position: [1.5, 2, 3],
    size: [4, 1, 2],
    color: [0.1, 0.2, 0.3],
    rotation: [0, 1.57, 0],
  }]);
});

test('keeps malformed scene output visible instead of silently dropping it', () => {
  const malformed = '__PLAYGROUND_ROBLOX_PART__\tinvalid\tNaN';
  const result = parseRobloxSceneOutput(malformed);

  assert.equal(result.output, malformed);
  assert.deepEqual(result.parts, []);
});

test('wraps user code with the Roblox bridge and recognizes bridge prints', () => {
  const code = createRobloxRuntime('print("hello")');
  assert.match(code, /Instance\.new/);
  assert.ok(code.endsWith('if not __ok then error(__error, 0) end\n'));
  assert.equal(isRobloxScenePrint([{ type: 'string', value: '__PLAYGROUND_ROBLOX_PART__\tname' }]), true);
  assert.equal(isRobloxScenePrint([{ type: 'string', value: 'hello' }]), false);
});
