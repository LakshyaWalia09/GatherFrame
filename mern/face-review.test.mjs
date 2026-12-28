import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildGroups, decide, nextPair } from './face-review.mjs';

const face = (angle, offset = 0) => [[Math.cos(angle), Math.sin(angle)], [offset, 0]];
const photo = (id, ...faces) => ({ _id:id, faces });
const group = (id, ...photos) => ({ id, name:'', members:photos.map(photo=>({photo,index:0})) });

test('grouping keeps separate faces from the same frame and preserves existing memberships', async () => {
  const photos = [photo('a',face(0),face(0.05)),photo('b',face(0.02)),photo('c',face(0.04))];
  const state = { groups:[],decisions:{} };
  await buildGroups(state,photos);
  for (const group of state.groups) {
    assert.equal(group.members.length,new Set(group.members.map(item=>item.photo)).size);
  }
  assert.equal(state.groups.flatMap(group=>group.members).length,4);
  const saved = structuredClone(state);
  await buildGroups(state,photos);
  assert.deepEqual(state,saved);
});

test('a strong cross-photo match joins its group automatically', async () => {
  const state = { groups:[],decisions:{} };
  await buildGroups(state,[photo('a',face(0)),photo('b',face(0.1)),photo('c',face(2,1))]);
  assert.deepEqual(state.groups.map(group=>group.members.map(item=>item.photo)),[['a','b'],['c']]);
});

test('deferring a pair advances the queue and different-people decisions survive a merge', async () => {
  const a = group('a','one');
  const b = group('b','two');
  const c = group('c','three');
  const state = { groups:[a,b,c],decisions:{} };
  const photos = [photo('one',face(0)),photo('two',face(0.1)),photo('three',face(0.5))];
  assert.deepEqual(await nextPair(state,photos,0),['a','b']);
  assert.equal(decide(state,a,b,'skip',0),true);
  assert.deepEqual(await nextPair(state,photos,1),['b','c']);
  assert.deepEqual(await nextPair(state,photos,86_400_000),['a','b']);
  assert.equal(decide(state,b,c,'different'),true);
  assert.equal(decide(state,a,b,'same'),true);
  assert.equal(decide(state,a,c,'same'),false);
  assert.equal(await nextPair(state,photos),null);
});

test('a manual merge cannot combine faces that share an image', () => {
  const a = group('a','one','two');
  const b = group('b','one','three');
  const state = { groups:[a,b],decisions:{} };
  assert.equal(decide(state,a,b,'same'),false);
  assert.equal(state.groups.length,2);
});
