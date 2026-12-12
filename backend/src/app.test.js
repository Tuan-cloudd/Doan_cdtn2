import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

const previousClientUrl = process.env.CLIENT_URL;
const previousCorsOrigins = process.env.CORS_ORIGINS;
process.env.CLIENT_URL = 'http://allowed.test';
process.env.CORS_ORIGINS = '';
const { default: app } = await import('./app.js');
if (previousClientUrl === undefined) delete process.env.CLIENT_URL;
else process.env.CLIENT_URL = previousClientUrl;
if (previousCorsOrigins === undefined) delete process.env.CORS_ORIGINS;
else process.env.CORS_ORIGINS = previousCorsOrigins;

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test('root and liveness endpoints respond without a database connection', async () => {
  const [root, health] = await Promise.all([
    fetch(`${baseUrl}/`),
    fetch(`${baseUrl}/health`)
  ]);

  assert.equal(root.status, 200);
  assert.deepEqual(await root.json(), { status: 'ok', message: 'StudyShare API is running' });
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
});

test('security headers are applied to health responses', async () => {
  const response = await fetch(`${baseUrl}/health`);

  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-powered-by'), null);
});

test('CORS allows the configured client origin', async () => {
  const response = await fetch(`${baseUrl}/health`, {
    headers: { Origin: 'http://allowed.test' }
  });

  assert.equal(response.headers.get('access-control-allow-origin'), 'http://allowed.test');
});

test('CORS does not grant an unconfigured origin access', async () => {
  const response = await fetch(`${baseUrl}/health`, {
    headers: { Origin: 'http://untrusted.test' }
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('unknown non-API routes return a localized 404 response', async () => {
  const response = await fetch(`${baseUrl}/missing-route`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { message: 'Không tìm thấy API: GET /missing-route' });
});

test('local health endpoint serves 100 concurrent requests and reports latency', async (context) => {
  const requestCount = 100;
  const workerCount = 20;
  const latencies = [];
  const started = performance.now();

  await Promise.all(Array.from({ length: workerCount }, async () => {
    for (let request = 0; request < requestCount / workerCount; request += 1) {
      const requestStarted = performance.now();
      const response = await fetch(`${baseUrl}/health`);
      latencies.push(performance.now() - requestStarted);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { status: 'ok' });
    }
  }));

  const sortedLatencies = [...latencies].sort((left, right) => left - right);
  const p95 = sortedLatencies[Math.ceil(sortedLatencies.length * 0.95) - 1];
  const elapsed = performance.now() - started;
  context.diagnostic(
    `Local HTTP health benchmark: ${latencies.length}/${requestCount} passed, ` +
    `${workerCount} concurrent workers, total ${elapsed.toFixed(1)} ms, ` +
    `p50 ${sortedLatencies[Math.floor(sortedLatencies.length * 0.5)].toFixed(2)} ms, ` +
    `p95 ${p95.toFixed(2)} ms, max ${sortedLatencies[sortedLatencies.length - 1].toFixed(2)} ms. ` +
    'No database is involved in this health-endpoint benchmark.'
  );
});
