const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const CLEAN_GUID_DB_REGEX = /^StudyAIDb_Clean_([0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;

export function isValidCleanGuidDbName(dbName) {
  if (typeof dbName !== 'string') return false;
  const trimmed = dbName.trim();
  if (trimmed.toLowerCase() === 'studyaidb') return false;
  return CLEAN_GUID_DB_REGEX.test(trimmed);
}

export function validateAllowedApiOrigin(apiOrigin) {
  let parsed;
  try {
    parsed = new URL(apiOrigin);
  } catch {
    throw new Error(`Seeder blocked: invalid API origin '${apiOrigin}'.`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Seeder blocked: unsupported API protocol '${parsed.protocol}'.`);
  }
  if (!LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Seeder blocked: non-loopback API host '${parsed.hostname}' is not permitted.`);
  }
  return parsed.origin;
}

export async function verifyTestingServerTarget(apiOrigin, adminToken, fetchImpl = fetch) {
  const origin = validateAllowedApiOrigin(apiOrigin);
  if (!adminToken) {
    throw new Error('Seeder blocked: missing Admin token for server-side Testing verification.');
  }

  let res;
  try {
    res = await fetchImpl(`${origin}/api/v1/admin/system/testing-runtime-verification`, {
      method: 'GET',
      redirect: 'error',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  } catch (err) {
    throw new Error(`Seeder blocked: failed to reach server-side verification endpoint (${err.message}).`);
  }

  if (!res || !res.ok) {
    throw new Error(`Seeder blocked: server-side Testing verification failed with HTTP ${res?.status ?? 'unknown'}.`);
  }
  if (res.redirected || res.url !== `${origin}/api/v1/admin/system/testing-runtime-verification`) {
    throw new Error('Seeder blocked: verification response came from an unexpected endpoint.');
  }

  let payload;
  try {
    payload = await res.json();
  } catch {
    throw new Error('Seeder blocked: invalid JSON from server-side Testing verification endpoint.');
  }

  if (payload?.isTesting !== true || payload?.environment !== 'Testing') {
    throw new Error(`Seeder blocked: server environment is '${payload?.environment ?? 'unknown'}', expected 'Testing'.`);
  }

  if (payload?.isIsolatedCleanDatabase !== true || !isValidCleanGuidDbName(payload?.databaseName)) {
    throw new Error(`Seeder blocked: server database '${payload?.databaseName ?? 'unknown'}' is not an authorized StudyAIDb_Clean_{GUID}.`);
  }

  return {
    verified: true,
    environment: payload.environment,
    databaseName: payload.databaseName,
  };
}
