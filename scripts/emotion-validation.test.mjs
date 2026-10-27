import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/emotionValidation.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { isEmotion, isConfidence, EMOTION_MIN_CONFIDENCE, EMOTION_TTL_MS } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('rejects malformed or invented emotion labels', () => {
  for (const invalid of [null, undefined, {}, ['engagement'], 'happy', 'ENGAGEMENT', '', '__proto__', 'uncertain']) assert.equal(isEmotion(invalid), false);
  for (const valid of ['engagement', 'confusion', 'boredom', 'frustration']) assert.equal(isEmotion(valid), true);
});
test('confidence accepts zero as a real value and rejects coercion/non-finite values', () => {
  for (const valid of [0, 0.5, 1]) assert.equal(isConfidence(valid), true);
  for (const invalid of ['0.9', null, undefined, NaN, Infinity, -0.1, 1.01, {}]) assert.equal(isConfidence(invalid), false);
  assert.ok(EMOTION_MIN_CONFIDENCE > 0 && EMOTION_MIN_CONFIDENCE <= 1);
  assert.ok(EMOTION_TTL_MS > 0 && EMOTION_TTL_MS <= 60_000);
});
