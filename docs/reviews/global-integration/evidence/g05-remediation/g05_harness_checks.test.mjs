import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkRouteMarkers,
  evaluateHarnessExit,
  shouldExempt401,
  shouldExemptConsoleError,
  shouldExemptFailedRequest,
  isUnexpectedResponse,
} from '../g04/g04_harness_checks.mjs';

test('401 exemption applies only to pre-login refresh and intentional negative login', () => {
  assert.equal(shouldExempt401({ status: 401, url: 'http://127.0.0.1:8000/api/v1/auth/refresh', isLoggedIn: false, expectNegativeLogin401: false }), true);
  assert.equal(shouldExempt401({ status: 401, url: 'http://127.0.0.1:8000/api/v1/auth/refresh', isLoggedIn: true, expectNegativeLogin401: false }), false);
  assert.equal(shouldExempt401({ status: 401, url: 'http://127.0.0.1:8000/api/v1/auth/login', isLoggedIn: false, expectNegativeLogin401: true }), true);
  assert.equal(shouldExempt401({ status: 401, url: 'http://127.0.0.1:8000/api/v1/auth/login', isLoggedIn: false, expectNegativeLogin401: false }), false);
  assert.equal(shouldExempt401({ status: 401, url: 'http://127.0.0.1:8000/api/v1/student/courses', isLoggedIn: true, expectNegativeLogin401: false }), false);
});

test('Console 401 is not blanket-suppressed after login', () => {
  assert.equal(shouldExemptConsoleError({ text: 'Failed to load resource: the server responded with a status of 401 (Unauthorized)', isLoggedIn: true, expectNegativeLogin401: false }), false);
  assert.equal(shouldExemptConsoleError({ text: 'Uncaught TypeError: boom', isLoggedIn: false, expectNegativeLogin401: false }), false);
  assert.equal(shouldExemptConsoleError({ text: 'status of 401 (Unauthorized)', url: 'http://localhost/api/v1/auth/refresh' }), false);
  assert.equal(shouldExemptConsoleError({ text: 'status of 401 (Unauthorized)', url: 'http://localhost/api/v1/auth/refresh', observedResponse: { status: 401, url: 'http://localhost/api/v1/auth/refresh', method: 'POST', expected: true, isLoggedIn: false, testCase: 'unauthenticated-refresh' } }), true);
  assert.equal(shouldExemptConsoleError({ text: 'status of 401 (Unauthorized)', url: 'http://localhost/api/v1/private', isLoggedIn: false, expectNegativeLogin401: false }), false);
});

test('response handling fails for all unexpected client errors', () => {
  for (const status of [400, 409, 422, 429]) assert.equal(isUnexpectedResponse({ status, url: 'http://localhost/api/v1/example', isLoggedIn: true }), true);
});

test('Failed requests are not blanket-exempted', () => {
  assert.equal(shouldExemptFailedRequest('net::ERR_ABORTED'), false);
  assert.equal(shouldExemptFailedRequest('net::ERR_CONNECTION_REFUSED'), false);
  const navigation = { error: 'net::ERR_ABORTED', method: 'GET', startedAt: 100, navigationAt: 120, failedAt: 130 };
  assert.equal(shouldExemptFailedRequest(navigation), true);
  assert.equal(shouldExemptFailedRequest({ ...navigation, method: 'POST' }), false);
  assert.equal(shouldExemptFailedRequest({ ...navigation, navigationAt: null }), false);
  assert.equal(shouldExemptFailedRequest({ ...navigation, startedAt: 125 }), false);
  const component = { error: 'net::ERR_ABORTED', method: 'GET', startedAt: 100, failedAt: 130, requestId: 'one', signalAbortAt: 125, componentCleanup: true };
  assert.equal(shouldExemptFailedRequest(component), true);
  assert.equal(shouldExemptFailedRequest({ ...component, requestId: null }), false);
  assert.equal(shouldExemptFailedRequest({ ...component, componentCleanup: false }), false);
  assert.equal(shouldExemptFailedRequest({ ...component, method: 'POST' }), false);
});

test('Route-specific marker check fails if only generic shell text exists without route marker', () => {
  assert.equal(checkRouteMarkers('Sidebar Navigation Shell Generic Text > 20 chars', ['Người dùng', 'Tài chính']).ok, false);
  assert.equal(checkRouteMarkers('Quản lý Người dùng và phân quyền hệ thống', ['Người dùng', 'Tài chính']).ok, true);
});

test('Harness fails with exitCode=1 on unexpected consoleError, pageError, failedRequest, 401/403/404, or 5xx', () => {
  const base = {
    authResults: [{ name: 'ok', pass: true }],
    routeResults: [{ name: 'ok', pass: true }],
    responsiveResults: [{ name: 'ok', pass: true }],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    httpErrors: [],
    notesRequests: [],
  };
  assert.equal(evaluateHarnessExit(base).exitCode, 0);
  assert.equal(evaluateHarnessExit({ ...base, consoleErrors: [{ text: 'err' }] }).exitCode, 1);
  assert.equal(evaluateHarnessExit({ ...base, pageErrors: [{ text: 'unhandled' }] }).exitCode, 1);
  assert.equal(evaluateHarnessExit({ ...base, failedRequests: [{ error: 'net::ERR_FAILED' }] }).exitCode, 1);
  assert.equal(evaluateHarnessExit({ ...base, httpErrors: [{ status: 401, url: '/api/v1/x' }] }).exitCode, 1);
  assert.equal(evaluateHarnessExit({ ...base, httpErrors: [{ status: 403, url: '/api/v1/x' }] }).exitCode, 1);
  assert.equal(evaluateHarnessExit({ ...base, httpErrors: [{ status: 404, url: '/api/v1/x' }] }).exitCode, 1);
  assert.equal(evaluateHarnessExit({ ...base, httpErrors: [{ status: 500, url: '/api/v1/x' }] }).exitCode, 1);
});
