import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/functionError.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { functionErrorMessage } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('classroom setup and access errors survive Supabase non-2xx wrapping', async () => {
  for (const [status, message] of [[503, 'Live video is not configured'], [403, 'Class membership required'], [410, 'Invite expired']]) {
    const context = new Response(JSON.stringify({ error: message }), { status });
    assert.equal(await functionErrorMessage({ context }, 'Could not join'), message);
    assert.equal(context.bodyUsed, false);
  }
});

test('non-JSON gateway and network failures retain a useful fallback', async () => {
  assert.equal(await functionErrorMessage({ context: new Response('<html>Gateway unavailable</html>') }, 'Try again'), 'Try again');
  assert.equal(await functionErrorMessage(new Error('Network offline'), 'Try again'), 'Network offline');
  assert.equal(await functionErrorMessage(null, 'Try again'), 'Try again');
});
