import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PhotoBag } from '../src/photos/shuffle.ts';

test('each allowed photo is drawn once before any photo repeats', () => {
  const bag = new PhotoBag(), ids = ['a', 'b', 'c', 'd'];
  const cycle = ids.map(() => bag.next(ids));
  assert.equal(new Set(cycle).size, ids.length);
  assert.notEqual(bag.next(ids), cycle.at(-1));
});
test('withdrawn limited-access photos are immediately removed from the bag', () => {
  const bag = new PhotoBag(); bag.next(['private', 'allowed']);
  for (let i = 0; i < 10; i++) assert.equal(bag.next(['allowed']), 'allowed');
  assert.equal(bag.next([]), undefined);
});
test('empty, duplicate and single-photo libraries remain usable', () => {
  const bag = new PhotoBag(); assert.equal(bag.next([]), undefined);
  assert.equal(bag.next(['one', 'one']), 'one'); assert.equal(bag.next(['one']), 'one');
});
