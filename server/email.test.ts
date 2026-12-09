import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isTransactionalEmailConfigured, sendTransactionalEmail } from './email.ts';

const originalApiKey = process.env.RESEND_API_KEY;
const originalFrom = process.env.EMAIL_FROM;
const originalFetch = globalThis.fetch;

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

test('Resend email: reports configuration only when both required variables exist', () => {
  try {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    assert.equal(isTransactionalEmailConfigured(), false);

    process.env.RESEND_API_KEY = '  re_test_key  ';
    assert.equal(isTransactionalEmailConfigured(), false);

    process.env.EMAIL_FROM = 'Rotina Mágica <noreply@example.test>';
    assert.equal(isTransactionalEmailConfigured(), true);
  } finally {
    restoreEnv('RESEND_API_KEY', originalApiKey);
    restoreEnv('EMAIL_FROM', originalFrom);
  }
});

test('Resend email: sends the expected authenticated payload', async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  try {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.EMAIL_FROM = 'Rotina Mágica <noreply@example.test>';
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response(JSON.stringify({ id: 'email_test_123' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }) as typeof fetch;

    await sendTransactionalEmail({
      to: 'person@example.test',
      subject: 'Código de recuperação',
      text: 'Seu código é 123456',
      html: '<p>Seu código é <strong>123456</strong></p>'
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.equal(calls[0].init?.method, 'POST');
    const headers = new Headers(calls[0].init?.headers);
    assert.equal(headers.get('Authorization'), 'Bearer re_test_key');
    assert.equal(headers.get('Content-Type'), 'application/json');
    assert.deepEqual(JSON.parse(String(calls[0].init?.body)), {
      from: 'Rotina Mágica <noreply@example.test>',
      to: ['person@example.test'],
      subject: 'Código de recuperação',
      text: 'Seu código é 123456',
      html: '<p>Seu código é <strong>123456</strong></p>'
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv('RESEND_API_KEY', originalApiKey);
    restoreEnv('EMAIL_FROM', originalFrom);
  }
});

test('Resend email: rejects missing configuration without making a request', async () => {
  let requested = false;
  try {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    globalThis.fetch = (async () => {
      requested = true;
      return new Response(null, { status: 200 });
    }) as typeof fetch;

    await assert.rejects(
      sendTransactionalEmail({ to: 'person@example.test', subject: 'Test', text: 'Test' }),
      /não configurado/
    );
    assert.equal(requested, false);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv('RESEND_API_KEY', originalApiKey);
    restoreEnv('EMAIL_FROM', originalFrom);
  }
});

test('Resend email: hides provider response body when request fails', async () => {
  try {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.EMAIL_FROM = 'Rotina Mágica <noreply@example.test>';
    globalThis.fetch = (async () => new Response(
      JSON.stringify({ message: 'private provider details', token: 'must-not-leak' }),
      { status: 422 }
    )) as typeof fetch;

    await assert.rejects(
      sendTransactionalEmail({ to: 'person@example.test', subject: 'Test', text: 'Test' }),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /HTTP 422/);
        assert.equal(error.message.includes('private provider details'), false);
        assert.equal(error.message.includes('must-not-leak'), false);
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv('RESEND_API_KEY', originalApiKey);
    restoreEnv('EMAIL_FROM', originalFrom);
  }
});
