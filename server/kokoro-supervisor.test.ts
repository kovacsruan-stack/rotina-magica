import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { isKokoroHealthy, startKokoroViaScript, stopKokoroProcess } from './kokoro-supervisor.ts';

test('isKokoroHealthy returns false for non-existent or down port', async () => {
  // Porta aleatória alta não utilizada
  const result = await isKokoroHealthy('http://127.0.0.1:59999', 500);
  assert.equal(result.healthy, false);
});

test('isKokoroHealthy detects healthy endpoint correctly', async () => {
  const mockServer = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', engine: 'kokoro', version: '0.7.16' }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const address = mockServer.address() as { port: number };
  const mockUrl = `http://127.0.0.1:${address.port}`;

  try {
    const result = await isKokoroHealthy(mockUrl, 1000);
    assert.equal(result.healthy, true);
    assert.equal(result.data?.status, 'ok');
    assert.equal(result.data?.engine, 'kokoro');
  } finally {
    await new Promise<void>((resolve) => mockServer.close(() => resolve()));
  }
});

test('startKokoroViaScript reuses existing healthy instance without spawning', async () => {
  const mockServer = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok' }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const address = mockServer.address() as { port: number };
  const mockUrl = `http://127.0.0.1:${address.port}`;

  try {
    const res = await startKokoroViaScript({ serviceUrl: mockUrl });
    assert.equal(res.reused, true);
    assert.equal(res.started, false);
    assert.equal(res.pid, undefined);
  } finally {
    await new Promise<void>((resolve) => mockServer.close(() => resolve()));
  }
});

test('startKokoroViaScript reports error when script path is missing', async () => {
  const res = await startKokoroViaScript({
    serviceUrl: 'http://127.0.0.1:59998',
    scriptPath: 'D:/non_existent_folder/missing_start.ps1'
  });
  assert.equal(res.started, false);
  assert.equal(res.reused, false);
  assert.ok(res.error?.includes('Script de inicialização não encontrado'));
});

test('stopKokoroProcess safely ignores undefined or invalid pids without throwing', () => {
  assert.doesNotThrow(() => stopKokoroProcess(undefined));
  assert.doesNotThrow(() => stopKokoroProcess(0));
  assert.doesNotThrow(() => stopKokoroProcess(-1));
});
