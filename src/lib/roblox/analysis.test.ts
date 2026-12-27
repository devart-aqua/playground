import assert from 'node:assert/strict';
import test from 'node:test';
import { createRobloxAnalysisSource } from './analysis.ts';

test('adds only declarations for Roblox globals used by the user code', () => {
  const source = createRobloxAnalysisSource('--!strict\nlocal part = Instance.new("Part")\npart.Parent = workspace');

  assert.equal(source.prefixLines, 2);
  assert.match(source.code, /^--!strict\nlocal Instance: any = nil\nlocal workspace: any = nil\n/);
  assert.match(source.code, /local part = Instance\.new/);
});

test('does not modify code that uses no Roblox globals', () => {
  const code = 'print("hello")';
  assert.deepEqual(createRobloxAnalysisSource(code), { code, prefixLines: 0 });
});
