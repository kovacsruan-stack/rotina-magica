import test from 'node:test';
import assert from 'node:assert/strict';
import { SupabaseDbStore, createInitialDatabase } from './store.ts';

const config = {
  url: 'https://example.supabase.co',
  serviceRoleKey: 'test-service-role-key-that-is-long-enough',
  schema: 'rotina_magica'
};

function mockSupabase(initialPayload = createInitialDatabase(), initialVersion = 0) {
  let payload = structuredClone(initialPayload);
  let version = initialVersion;
  const requests: Array<{ url: string; body?: any }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input: any, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ url, body });
    if (url.includes('/rest/v1/app_state?')) {
      return new Response(JSON.stringify([{ id: 'singleton', version, payload }]), {
        status: 200, headers: { 'content-type': 'application/json' }
      });
    }
    if (url.endsWith('/rest/v1/rpc/save_app_state')) {
      if (body.p_expected_version !== version) {
        return new Response(JSON.stringify([{ saved: false, version }]), {
          status: 200, headers: { 'content-type': 'application/json' }
        });
      }
      payload = structuredClone(body.p_payload);
      version += 1;
      return new Response(JSON.stringify([{ saved: true, version }]), {
        status: 200, headers: { 'content-type': 'application/json' }
      });
    }
    return new Response('unexpected request', { status: 404 });
  };
  return {
    requests,
    state: () => ({ payload: structuredClone(payload), version }),
    restore: () => { globalThis.fetch = originalFetch; }
  };
}

test('SupabaseDbStore loads the singleton snapshot before reads', async () => {
  const mock = mockSupabase();
  try {
    const store = new SupabaseDbStore(config);
    await store.initialize();
    assert.deepEqual(store.getSnapshot(), createInitialDatabase());
    assert.equal(store.read((db) => db.families.length), 0);
    assert.equal(mock.requests.length, 1);
  } finally {
    mock.restore();
  }
});

test('SupabaseDbStore commits mutations using atomic versioned RPC', async () => {
  const mock = mockSupabase();
  try {
    const store = new SupabaseDbStore(config);
    await store.initialize();
    await store.transact((db) => {
      db.families.push({ id: 'fam-test', email: 'test@example.com' } as any);
    });
    assert.equal(mock.state().version, 1);
    assert.equal(mock.state().payload.families[0].id, 'fam-test');
    assert.ok(mock.requests.some((request) => request.url.endsWith('/rest/v1/rpc/save_app_state')));
  } finally {
    mock.restore();
  }
});

test('SupabaseDbStore rejects stale writes and refreshes its cache', async () => {
  const mock = mockSupabase();
  try {
    const store = new SupabaseDbStore(config);
    await store.initialize();
    // Simulate another instance committing after this instance loaded version 0.
    const externalStore = new SupabaseDbStore(config);
    await externalStore.initialize();
    await externalStore.transact((db) => {
      db.families.push({ id: 'fam-external', email: 'external@example.com' } as any);
    });

    await assert.rejects(
      store.transact((db) => {
        db.families.push({ id: 'fam-stale', email: 'stale@example.com' } as any);
      }),
      /Conflito de persistência/
    );
    assert.equal(store.read((db) => db.families.length), 1);
    assert.equal(store.read((db) => db.families[0].id), 'fam-external');
  } finally {
    mock.restore();
  }
});

test('SupabaseDbStore fails closed when the singleton row is missing', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('[]', {
    status: 200, headers: { 'content-type': 'application/json' }
  });
  try {
    const store = new SupabaseDbStore(config);
    await assert.rejects(store.initialize(), /Estado inicial ausente\/inválido/);
    assert.throws(() => store.read((db) => db.families.length), /ainda não foi inicializado/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
