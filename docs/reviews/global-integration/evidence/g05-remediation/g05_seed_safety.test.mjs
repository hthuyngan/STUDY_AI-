import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidCleanGuidDbName, validateAllowedApiOrigin, verifyTestingServerTarget } from '../g04/g04_seed_safety.mjs';

function makeMockFetch(status, body) {
  return async () => ({
    ok: status >= 200 && status < 300,
    status,
    url: 'http://127.0.0.1:8000/api/v1/admin/system/testing-runtime-verification',
    json: async () => body,
  });
}

test('Testing + valid StudyAIDb_Clean_{GUID} succeeds', async () => {
  const res = await verifyTestingServerTarget(
    'http://127.0.0.1:8000',
    'admin-jwt',
    makeMockFetch(200, {
      isTesting: true,
      environment: 'Testing',
      isIsolatedCleanDatabase: true,
      databaseName: 'StudyAIDb_Clean_a1b2c3d4e5f64789a0b1c2d3e4f5a6b7',
    }),
  );
  assert.equal(res.verified, true);
  assert.equal(res.environment, 'Testing');
});

test('redirected or wrong verification response endpoint is rejected', async () => {
  for (const url of ['http://127.0.0.1:9999/api/v1/admin/system/testing-runtime-verification', 'http://127.0.0.1:8000/other']) {
    let redirectMode;
    await assert.rejects(verifyTestingServerTarget('http://127.0.0.1:8000', 'admin-jwt', async (_url, options) => {
      redirectMode = options.redirect;
      return { ok: true, status: 200, url, redirected: true, json: async () => ({}) };
    }), /unexpected endpoint/);
    assert.equal(redirectMode, 'error');
  }
});

test('Development server is rejected before mutation', async () => {
  await assert.rejects(
    verifyTestingServerTarget(
      'http://127.0.0.1:8000',
      'admin-jwt',
      makeMockFetch(200, {
        isTesting: false,
        environment: 'Development',
        isIsolatedCleanDatabase: false,
        databaseName: null,
      }),
    ),
    /expected 'Testing'/i,
  );
});

test('Production server is rejected before mutation', async () => {
  await assert.rejects(
    verifyTestingServerTarget(
      'http://127.0.0.1:8000',
      'admin-jwt',
      makeMockFetch(200, {
        isTesting: false,
        environment: 'Production',
        isIsolatedCleanDatabase: false,
        databaseName: null,
      }),
    ),
    /expected 'Testing'/i,
  );
});

test('StudyAIDb is rejected even if environment says Testing', async () => {
  assert.equal(isValidCleanGuidDbName('StudyAIDb'), false);
  await assert.rejects(
    verifyTestingServerTarget(
      'http://127.0.0.1:8000',
      'admin-jwt',
      makeMockFetch(200, {
        isTesting: true,
        environment: 'Testing',
        isIsolatedCleanDatabase: false,
        databaseName: 'StudyAIDb',
      }),
    ),
    /not an authorized StudyAIDb_Clean_/i,
  );
});

test('Invalid GUID in Clean database name is rejected', async () => {
  assert.equal(isValidCleanGuidDbName('StudyAIDb_Clean_not-a-guid'), false);
  assert.equal(isValidCleanGuidDbName('StudyAIDb_Clean_12345'), false);
  await assert.rejects(
    verifyTestingServerTarget(
      'http://127.0.0.1:8000',
      'admin-jwt',
      makeMockFetch(200, {
        isTesting: true,
        environment: 'Testing',
        isIsolatedCleanDatabase: true,
        databaseName: 'StudyAIDb_Clean_invalidguid',
      }),
    ),
    /not an authorized StudyAIDb_Clean_/i,
  );
});

test('Missing environment verification (404 / non-200) fails closed', async () => {
  await assert.rejects(
    verifyTestingServerTarget('http://127.0.0.1:8000', 'admin-jwt', makeMockFetch(404, {})),
    /HTTP 404/i,
  );
});

test('Fake or mismatched non-loopback endpoint is rejected before network call', async () => {
  assert.throws(() => validateAllowedApiOrigin('https://api.studyai.prod.example.com'), /non-loopback/i);
  assert.throws(() => validateAllowedApiOrigin('ftp://127.0.0.1:8000'), /unsupported API protocol/i);
  await assert.rejects(
    verifyTestingServerTarget('https://evil.example.com', 'admin-jwt', () => {
      throw new Error('Should not have called fetch');
    }),
    /non-loopback/i,
  );
});
