export function shouldExempt401({ status, url, isLoggedIn, expectNegativeLogin401 }) {
  if (status !== 401) return false;
  if (!isLoggedIn && url.includes('/api/v1/auth/refresh')) return true;
  if (expectNegativeLogin401 && url.includes('/api/v1/auth/login')) return true;
  return false;
}

export function shouldExemptConsoleError({ text, isLoggedIn, expectNegativeLogin401 }) {
  if (!text.includes('status of 401 (Unauthorized)')) return false;
  // Only exempt 401 console noise during pre-login bootstrap (/auth/refresh) or intentional negative login test
  return !isLoggedIn || expectNegativeLogin401;
}

export function shouldExemptFailedRequest(errorText) {
  return errorText === 'net::ERR_ABORTED';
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
