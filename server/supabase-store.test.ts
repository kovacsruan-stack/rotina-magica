import test from 'node:test';
import assert from 'node:assert/strict';
import { SupabaseSnapshotStore, createInitialDatabase } from './store.ts';

const config = {
  url: 'https://example.supabase.co',
  serviceRoleKey: 'test-service-role-key-not-a-real-secret',
  schema: 'public'
};

function mockFetch(handler: (url: URL, init?: RequestInit) => Response | Promise<Response>) {
  const previous = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    return handler(new URL(typeof input === 'string' ? input : input.toString()), init);
  }) as typeof fetch;
  return () => { globalThis.fetch = previous; };
}

test('SupabaseSnapshotStore initializes a missing snapshot and writes the empty schema once', async () => {
  const requests: Array<{ method: string; url: string; body?: any }> = [];
  const restore = mockFetch((url, init) => {
    const method = init?.method || 'GET';
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    requests.push({ method, url: url.toString(), body });

    if (method === 'GET') {
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify([body]), { status: 201, headers: { 'Content-Type': 'application/json' } });
  });

  try {
    const store = new SupabaseSnapshotStore(config);
    await store.initialize();

    assert.deepEqual(store.getSnapshot(), createInitialDatabase());
    assert.equal(requests.length, 2);
    assert.equal(requests[0].method, 'GET');
    assert.match(requests[0].url, /\/rest\/v1\/rotina_magica_app_state\?select=/);
    assert.equal(requests[1].method, 'POST');
    assert.equal(requests[1].body.id, 1);
    assert.equal(requests[1].body.revision, 0);
    assert.deepEqual(requests[1].body.data, createInitialDatabase());
  } finally {
    restore();
  }
});

test('SupabaseSnapshotStore loads existing state and persists successful transactions with next revision', async () => {
  const initial = createInitialDatabase();
  initial.families.push({
    id: 'family-test',
    familyName: 'Family Test',
    guardianName: 'Guardian',
    email: 'family@example.test',
    passwordHash: 'hash',
    parentPinHash: 'hash',
    planTier: 'free',
    stripeSubscriptionStatus: 'inactive',
    createdAt: '2026-10-20T00:00:00.000Z'
  });
  const writes: any[] = [];
  const restore = mockFetch((url, init) => {
    const method = init?.method || 'GET';
    if (method === 'GET') {
      return new Response(JSON.stringify([{ id: 1, revision: 7, data: initial, updated_at: '2026-10-20T00:00:00Z' }]), {
        status: 200, headers: { 'Content-Type': 'application/json' }
      });
    }
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    writes.push({ url: url.toString(), body, headers: new Headers(init?.headers) });
    return new Response(JSON.stringify([body]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  try {
    const store = new SupabaseSnapshotStore(config);
    await store.initialize();
    assert.equal(store.getSnapshot().families.length, 1);

    await store.transact((db) => {
      db.children.push({
        id: 'child-test',
        familyId: 'family-test',
        name: 'Child',
        avatarId: 'fox',
        themeColor: 'sky',
        status: 'active',
        createdAt: '2026-10-20T00:00:00.000Z'
      });
    });

    assert.equal(writes.length, 1);
    assert.equal(writes[0].body.revision, 8);
    assert.equal(writes[0].body.data.children.length, 1);
    assert.match(writes[0].url, /id=eq\.1&revision=eq\.7/);
    assert.equal(writes[0].headers.get('Prefer'), 'return=representation');
    assert.equal(writes[0].body.revision, 8);
    assert.equal(store.getSnapshot().children.length, 1);
  } finally {
    restore();
  }
});

test('SupabaseSnapshotStore rolls back memory when remote persistence fails', async () => {
  const restore = mockFetch((url, init) => {
    if ((init?.method || 'GET') === 'GET') {
      return new Response(JSON.stringify([{ id: 1, revision: 3, data: createInitialDatabase(), updated_at: '2026-10-20T00:00:00Z' }]), {
        status: 200, headers: { 'Content-Type': 'application/json' }
      });
    }
    return new Response(JSON.stringify({ message: 'simulated write failure' }), {
      status: 503, headers: { 'Content-Type': 'application/json' }
    });
  });

  try {
    const store = new SupabaseSnapshotStore(config);
    await store.initialize();

    await assert.rejects(store.transact((db) => {
      db.families.push({
        id: 'not-saved',
        familyName: 'Not Saved',
        guardianName: 'Guardian',
        email: 'not-saved@example.test',
        passwordHash: 'hash',
        parentPinHash: 'hash',
        planTier: 'free',
        stripeSubscriptionStatus: 'inactive',
        createdAt: '2026-10-20T00:00:00.000Z'
      });
    }), /Supabase write failed/);

    assert.equal(store.getSnapshot().families.length, 0);
  } finally {
    restore();
  }
});


test('SupabaseSnapshotStore normalizes older snapshots with missing collections', async () => {
  const restore = mockFetch((url, init) => {
    if ((init?.method || 'GET') === 'GET') {
      return new Response(JSON.stringify([{
        id: 1,
        revision: 2,
        data: { families: [{ id: 'legacy-family' }] },
        updated_at: '2026-10-20T00:00:00Z'
      }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  try {
    const store = new SupabaseSnapshotStore(config);
    await store.initialize();
    const snapshot = store.getSnapshot();
    assert.deepEqual(snapshot.families, [{ id: 'legacy-family' }]);
    assert.deepEqual(snapshot.children, []);
    assert.deepEqual(snapshot.passwordResetTokens, []);
    assert.deepEqual(snapshot.billingEvents, []);
    assert.equal(Object.keys(snapshot).length, 10);
  } finally {
    restore();
  }
});

test('SupabaseSnapshotStore refuses a persisted row whose data is not an object', async () => {
  const restore = mockFetch(() => new Response(JSON.stringify([{
    id: 1, revision: 4, data: null, updated_at: '2026-10-20T00:00:00Z'
  }]), { status: 200, headers: { 'Content-Type': 'application/json' } }));

  try {
    const store = new SupabaseSnapshotStore(config);
    await assert.rejects(store.initialize(), /row has invalid data/);
  } finally {
    restore();
  }
});


test('SupabaseSnapshotStore rejects stale revisions and refreshes the newer remote snapshot', async () => {
  let reads = 0;
  const remote = createInitialDatabase();
  remote.families.push({
    id: 'other-process-write',
    familyName: 'Remote Family',
    guardianName: 'Guardian',
    email: 'remote@example.test',
    passwordHash: 'hash',
    parentPinHash: 'hash',
    planTier: 'free',
    stripeSubscriptionStatus: 'inactive',
    createdAt: '2026-10-21T00:00:00.000Z'
  });
  const restore = mockFetch((url, init) => {
    if ((init?.method || 'GET') === 'GET') {
      reads += 1;
      const row = reads === 1
        ? { id: 1, revision: 12, data: createInitialDatabase(), updated_at: '2026-10-21T00:00:00Z' }
        : { id: 1, revision: 13, data: remote, updated_at: '2026-10-21T00:01:00Z' };
      return new Response(JSON.stringify([row]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    assert.equal(init?.method, 'PATCH');
    assert.match(url.search, /revision=eq\.12/);
    // PostgREST returns an empty representation when the revision predicate no longer matches.
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  try {
    const store = new SupabaseSnapshotStore(config);
    await store.initialize();

    await assert.rejects(store.transact((db) => {
      db.families.push({
        id: 'stale-write',
        familyName: 'Stale Write',
        guardianName: 'Guardian',
        email: 'stale@example.test',
        passwordHash: 'hash',
        parentPinHash: 'hash',
        planTier: 'free',
        stripeSubscriptionStatus: 'inactive',
        createdAt: '2026-10-21T00:00:00.000Z'
      });
    }), /Supabase revision conflict/);

    assert.equal(store.getSnapshot().families.length, 1);
    assert.equal(store.getSnapshot().families[0].id, 'other-process-write');
    assert.equal(reads, 2);
  } finally {
    restore();
  }
});
