import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/backendConfig.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { backendConfigurationError } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const url = 'https://bloeocknznzuqzbaocdd.supabase.co';
const jwt = role => `header.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.signature`;

test('missing configuration produces a setup reason instead of initializing the backend', () => {
  assert.ok(backendConfigurationError(undefined, undefined));
  assert.ok(backendConfigurationError(url, ''));
  assert.ok(backendConfigurationError('', 'public-test-key'));
});
test('only HTTPS backends or local development HTTP are accepted', () => {
  assert.ok(backendConfigurationError('not-a-url', 'public-test-key'));
  assert.ok(backendConfigurationError('http://example.com', 'public-test-key'));
  assert.equal(backendConfigurationError('http://127.0.0.1:54321', 'public-test-key'), null);
  assert.equal(backendConfigurationError(url, 'public-test-key'), null);
});
test('server credentials are rejected without echoing their contents', () => {
  for (const key of ['sb_secret_example-test-value', jwt('service_role')]) {
    const error = backendConfigurationError(url, key);
    assert.ok(error);
    assert.equal(error.includes(key), false);
  }
  assert.equal(backendConfigurationError(url, jwt('anon')), null);
  assert.equal(backendConfigurationError(url, 'sb_publishable_example-test-value'), null);
});
