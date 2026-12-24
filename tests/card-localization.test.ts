import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCardLocalization } from '../src/data/card-dictionary.ts';
import {
  createCardCache,
  setupCardStorage,
} from './helpers/card-localization.ts';

test('uses a complete fresh cache and still fetches on manual refresh', async (t) => {
  const cache = createCardCache();
  const storage = setupCardStorage(t, cache);
  const cached = await loadCardLocalization();
  assert.equal(cached.source, 'cache');
  assert.equal(cached.updatedAt, cache.updatedAt);
  assert.equal(cached.dictionary['Example Card'], '缓存译名');
  assert.deepEqual(cached.namesByDbfId, { '1': '缓存译名' });
  assert.equal(storage.requests.length, 0);

  const refresh = loadCardLocalization(true);
  assert.equal(storage.requests.length, 2);
  // 自动加载也应复用已经进行中的手动更新，不能再返回旧缓存。
  const automatic = loadCardLocalization();
  assert.equal(storage.requests.length, 2);
  storage.completeNetwork();
  const updated = await refresh;
  assert.strictEqual(await automatic, updated);
  assert.equal(updated.source, 'network');
  assert.equal(updated.dictionary['Example Card'], '新译名');
  assert.equal(storage.writes.length, 1);
  assert.equal(
    updated.updatedAt,
    (storage.writes[0] as typeof cache).updatedAt,
  );
  const reloaded = loadCardLocalization();
  assert.equal(storage.requests.length, 2);
  assert.deepEqual(await reloaded, { ...updated, source: 'cache' });
});

test('shares startup network loading with manual refresh and releases the task after success', async (t) => {
  const storage = setupCardStorage(t, { ...createCardCache(), updatedAt: 0 });
  const startup = loadCardLocalization();
  const manual = loadCardLocalization(true);
  assert.equal(storage.requests.length, 2);
  storage.completeNetwork();
  const result = await startup;
  assert.strictEqual(await manual, result);
  assert.equal(result.source, 'network');
  assert.equal(storage.writes.length, 1);

  const next = loadCardLocalization(true);
  assert.equal(storage.requests.length, 4);
  storage.completeNetwork(2, '再次更新');
  assert.equal((await next).namesByDbfId['1'], '再次更新');
  assert.equal(storage.writes.length, 2);
});

test('falls back to validated stale cache for all waiters and permits retry', async (t) => {
  const storage = setupCardStorage(t, { ...createCardCache(), updatedAt: 0 });
  const startup = loadCardLocalization();
  const manual = loadCardLocalization(true);
  assert.equal(storage.requests.length, 2);
  storage.failNetwork();
  const result = await startup;
  assert.strictEqual(await manual, result);
  assert.equal(result.source, 'stale-cache');
  assert.equal(result.namesByDbfId['1'], '缓存译名');
  assert.equal(storage.writes.length, 0);

  const retry = loadCardLocalization(true);
  assert.equal(storage.requests.length, 4);
  storage.completeNetwork(2);
  assert.equal((await retry).source, 'network');
});

test('releases a rejected shared task so a later update can succeed', async (t) => {
  const storage = setupCardStorage(t);
  const startup = loadCardLocalization();
  const manual = loadCardLocalization(true);
  const rejected = Promise.all([
    assert.rejects(startup, /网络请求失败/),
    assert.rejects(manual, /网络请求失败/),
  ]);
  assert.equal(storage.requests.length, 2);
  storage.failNetwork();
  await rejected;
  const retry = loadCardLocalization(true);
  assert.equal(storage.requests.length, 4);
  storage.completeNetwork(2);
  assert.equal((await retry).source, 'network');
});

test('ignores malformed cache entries and replaces them from the network', async (t) => {
  const storage = setupCardStorage(t);
  const invalidEntries: unknown[] = [
    undefined,
    null,
    {},
    [null],
    ['not a pair'],
    [['key']],
    [['key', 1]],
    [[1, 'value']],
    [['key', 'value', 'extra']],
    Array(1),
  ];
  const fields = [
    'entries',
    'renderIdsByDbfId',
    'namesByDbfId',
    'textsByDbfId',
    'flavorsByDbfId',
    'keywordEntries',
  ];
  const invalidCaches = [
    undefined,
    null,
    {},
    { ...createCardCache(), schemaVersion: 5 },
    { ...createCardCache(), schemaVersion: 99 },
    ...[NaN, Infinity, -1, 'today'].map((updatedAt) => ({
      ...createCardCache(),
      updatedAt,
    })),
    ...fields.flatMap((field) =>
      invalidEntries.map((entries) => ({
        ...createCardCache(),
        [field]: entries,
      })),
    ),
  ];
  for (const cache of invalidCaches) {
    storage.setCache(cache);
    const startIndex = storage.requests.length;
    const loading = loadCardLocalization();
    assert.equal(storage.requests.length, startIndex + 2);
    storage.completeNetwork(startIndex);
    const result = await loading;
    assert.equal(result.source, 'network');
    assert.equal(result.namesByDbfId['1'], '新译名');
  }
});

test('rejects unusable responses without replacing a working cache', async (t) => {
  const storage = setupCardStorage(t, createCardCache());
  for (const responseText of [
    '[]',
    '{}',
    '[{}]',
    '[{"id":"CARD_1","name":"没有编号"}]',
  ]) {
    const start = storage.requests.length;
    const loading = loadCardLocalization(true);
    storage.requests[start].onload({
      status: 200,
      responseText: '[{"id":"CARD_1","name":"Example Card"}]',
    });
    storage.requests[start + 1].onload({ status: 200, responseText });
    const result = await loading;
    assert.equal(result.source, 'stale-cache');
    assert.equal(result.namesByDbfId['1'], '缓存译名');
    assert.equal(storage.writes.length, 0);
  }
  storage.setCache(undefined);
  const loading = loadCardLocalization();
  for (const request of storage.requests.slice(-2)) {
    request.onload({ status: 200, responseText: '[]' });
  }
  await assert.rejects(loading);
  assert.equal(storage.writes.length, 0);
});

test('does not fall back to incomplete, malformed or unsupported caches', async (t) => {
  const storage = setupCardStorage(t);
  for (const invalid of [
    { namesByDbfId: undefined },
    { namesByDbfId: [null] },
    { entries: [] },
    { namesByDbfId: [] },
    { renderIdsByDbfId: [] },
    { schemaVersion: 5 },
  ]) {
    storage.setCache({ ...createCardCache(), ...invalid });
    const start = storage.requests.length;
    const rejected = assert.rejects(loadCardLocalization(), /网络请求失败/);
    storage.failNetwork(start);
    await rejected;
  }
  assert.equal(storage.writes.length, 0);
});

test('does not treat future-dated cache as fresh', async (t) => {
  const storage = setupCardStorage(t, {
    ...createCardCache(),
    updatedAt: Date.now() + 86_400_000,
  });
  const loading = loadCardLocalization();
  assert.equal(storage.requests.length, 2);
  storage.completeNetwork();
  assert.equal((await loading).source, 'network');
});

test('continues network loading if storage cannot be read', async (t) => {
  const storage = setupCardStorage(t);
  storage.failCacheReads();
  const loading = loadCardLocalization();
  assert.equal(storage.requests.length, 2);
  storage.completeNetwork();
  assert.equal((await loading).source, 'network');
});

test('keeps successful network data if writing the cache fails', async (t) => {
  const storage = setupCardStorage(t, { ...createCardCache(), updatedAt: 0 });
  storage.failCacheWrites();
  const warning = t.mock.method(console, 'warn', () => {});
  const loading = loadCardLocalization();
  storage.completeNetwork();
  const result = await loading;
  assert.equal(result.source, 'network');
  assert.equal(result.namesByDbfId['1'], '新译名');
  assert.equal(warning.mock.callCount(), 1);
});
