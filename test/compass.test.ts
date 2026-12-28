import assert from 'node:assert/strict';
import { test } from 'node:test';
// @ts-expect-error plain JavaScript of the page
import { clear, eighth, facing } from '../web/compass.js';

test('compass: the camera looks away from where it stands', () => {
  assert.equal(facing(180), 0); // standing in the south, looking north
  assert.equal(facing(0), 180);
  assert.equal(facing(270), 90);
  // Turning adds up beyond a full circle, either way.
  assert.equal(facing(540), 0);
  assert.equal(facing(-450), 90);
});

test('compass: a bearing is named by the nearest of eight directions, and just west of north is north', () => {
  assert.deepEqual([0, 22, 23, 90, 180, 337, 338, 359.9].map(eighth), [0, 0, 1, 2, 4, 7, 0, 0]);
});

test('compass: the ring is clear in front and nearly gone behind', () => {
  assert.equal(clear(200, 200), 1);
  assert.ok(clear(20, 200) < 0.2);
});
