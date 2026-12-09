export function shouldExempt401({ status, url, isLoggedIn, expectNegativeLogin401 }) {
  if (status !== 401) return false;
  let path;
  try { path = new URL(url).pathname; } catch { return false; }
  if (!isLoggedIn && path === '/api/v1/auth/refresh') return true;
  if (!isLoggedIn && expectNegativeLogin401 && path === '/api/v1/auth/login') return true;
  return false;
}

export function shouldExemptConsoleError({ text, url, observedResponse }) {
  return text.includes('status of 401 (Unauthorized)') && !!observedResponse &&
    observedResponse.status === 401 && observedResponse.url === url &&
    observedResponse.method === 'POST' && observedResponse.expected === true &&
    observedResponse.isLoggedIn === false && !!observedResponse.testCase;
}

export function isUnexpectedResponse({ status, url, isLoggedIn, expectNegativeLogin401 }) {
  return status >= 400 && !shouldExempt401({ status, url, isLoggedIn, expectNegativeLogin401 });
}

export function shouldExemptFailedRequest(event) {
  if (!event || typeof event !== 'object') return false;
  return event.error === 'net::ERR_ABORTED' && event.method === 'GET' &&
    ((event.navigationAt != null && event.startedAt <= event.navigationAt &&
    event.failedAt >= event.navigationAt && event.failedAt - event.navigationAt < 3000) ||
    (Boolean(event.requestId) && event.componentCleanup === true && event.signalAbortAt != null && event.signalAbortAt >= event.startedAt - 100 &&
    Math.abs(event.failedAt - event.signalAbortAt) < 1000));
}

export function checkRouteMarkers(bodyText, expectedMarkers = []) {
  const text = String(bodyText || '');
  const matched = expectedMarkers.some(marker => text.includes(marker));
  return {
    ok: text.trim().length > 20 && (expectedMarkers.length === 0 || matched),
    matchedMarkers: expectedMarkers.filter(marker => text.includes(marker)),
  };
}

export function evaluateHarnessExit({
  authResults = [],
  routeResults = [],
  responsiveResults = [],
  consoleErrors = [],
  pageErrors = [],
  failedRequests = [],
  httpErrors = [],
  notesRequests = [],
}) {
  const all = [...authResults, ...routeResults, ...responsiveResults];
  const fails = all.filter(x => !x.pass);
  const shouldFail =
    fails.length > 0 ||
    consoleErrors.length > 0 ||
    pageErrors.length > 0 ||
    failedRequests.length > 0 ||
    httpErrors.length > 0 ||
    notesRequests.length > 0;
  return {
    shouldFail,
    exitCode: shouldFail ? 1 : 0,
    failedAssertions: fails.length,
    consoleErrorCount: consoleErrors.length,
    pageErrorCount: pageErrors.length,
    failedRequestCount: failedRequests.length,
    httpErrorCount: httpErrors.length,
    notesRequestCount: notesRequests.length,
  };
}
