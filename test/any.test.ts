import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fit } from '../src/fit.ts';
import type { PisteStatus, TerrainPiste } from '../src/types.ts';

const status = { name: 'X', difficulty: 'black', state: 'open', grooming: 'none' } as PisteStatus, run = (o: object) => ({ name: 'X', maxPct: 70, flatM: 300, ...o }) as TerrainPiste;
test('without a reader in mind no piste is good or to avoid', () => {
  assert.equal(fit({ discipline: 'ski', level: 'any' }, status, [run({})]).verdict, 'ok');
  assert.equal(fit({ discipline: 'ski', level: 'any' }, status, [run({ maxPct: 5, flatM: 0 })]).verdict, 'ok');
  assert.equal(fit({ discipline: 'ski', level: 'any' }, status, []).verdict, 'unknown');
});
