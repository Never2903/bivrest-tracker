import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyWorkspace, DATA_VERSION } from '../src/store/persistence.ts';
import { readSnapshot, snapshotOf, syncDecision } from '../src/sync/snapshot.ts';

const first = snapshotOf(createEmptyWorkspace());
const second = snapshotOf({ ...first.data, profile: { ...first.data.profile, name: 'На телефоне' } });
const third = snapshotOf({ ...first.data, profile: { ...first.data.profile, name: 'На компьютере' } });
const cloud = (revision, snapshot) => ({ revision, snapshot });
const local = (revision, snapshot, dirty) => ({ ...cloud(revision, snapshot), dirty });

test('First sign-in requires a choice for an empty account and pulls existing data on another device', () => {
  assert.equal(syncDecision(null, null), 'setup');
  assert.equal(syncDecision(local(null, first, true), null), 'push');
  assert.equal(syncDecision(null, cloud('first', first)), 'pull');
  assert.equal(syncDecision(local('first', first, false), cloud('second', second)), 'pull');
  assert.equal(syncDecision(local('first', first, false), cloud('first', first)), 'current');
});

test('Offline changes can write against their base revision, but concurrent revisions need a choice', () => {
  assert.equal(syncDecision(local('first', third, true), cloud('first', first)), 'push');
  assert.equal(syncDecision(local('first', third, true), cloud('second', second)), 'conflict');
  assert.equal(syncDecision(local(null, third, true), cloud('second', second)), 'conflict');
  assert.equal(syncDecision(local('first', third, true), null), 'missing');
});

test('A lost upload response is acknowledged even if Postgres reordered object keys', () => {
  const reordered = { ...second, data: { ...second.data, profile: Object.fromEntries(Object.entries(second.data.profile).reverse()) } };
  assert.equal(syncDecision(local('first', second, true), cloud('second', reordered)), 'acknowledge');
});

test('Cloud snapshots reject newer or incomplete formats before modifying any data', () => {
  assert.throws(() => readSnapshot({ ...first, version: DATA_VERSION + 1 }), /версия/);
  assert.throws(() => readSnapshot({ ...first, data: { tasks: [] } }));
  assert.equal(readSnapshot(first).data.profile.name, first.data.profile.name);
});
