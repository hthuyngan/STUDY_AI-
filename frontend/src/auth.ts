import { useSyncExternalStore } from 'react'

export interface AuthUser {
  id: string
  email: string | null
  displayName: string | null
  role: string
  status: string
  isDeleted: boolean
}
type Session =
  | { kind: 'checking' }
  | { kind: 'guest'; message?: string }
  | { kind: 'error'; message: string }
  | { kind: 'authenticated'; user: AuthUser }
interface AuthResponse { accessToken: string; tokenType: string; expiresIn: number; user: AuthUser }
interface UserResponse extends AuthUser { grade?: string | null; createdAt?: string }
export class AuthError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
let state: Session = { kind: 'checking' }
let token: string | null = null
let generation = 0
let refreshPending: Promise<boolean> | null = null
let restorePending: Promise<void> | null = null
const listeners = new Set<() => void>()
function publish(next: Session) { state = next; listeners.forEach(listener => listener()) }
export function useSession() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, () => state)
}
async function authRequest(path: string, body?: unknown): Promise<Response> {
  try {
    return await fetch(`/api/v1/auth/${path}`, {
      method: 'POST', credentials: 'include',
      headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(12000),
    })
  } catch { throw new AuthError(0, 'Không kết nối được máy chủ. Vui lòng kiểm tra kết nối rồi thử lại.') }
}
async function readSession(response: Response): Promise<AuthResponse> {
  if (!response.ok) {
    if (response.status === 401) throw new AuthError(401, 'Email hoặc mật khẩu chưa đúng.')
    if (response.status === 403) throw new AuthError(403, 'Tài khoản không được phép đăng nhập. Vui lòng liên hệ quản trị viên.')
    if (response.status === 429) throw new AuthError(429, 'Bạn đã thử quá nhiều lần. Vui lòng chờ vài phút rồi đăng nhập lại.')
    throw new AuthError(response.status, 'Máy chủ chưa xử lý được đăng nhập. Vui lòng thử lại sau.')
  }
  const result = await response.json().catch(() => null) as AuthResponse | null
  if (!result?.accessToken || result.tokenType?.toLowerCase() !== 'bearer' || !Number.isFinite(result.expiresIn) || result.expiresIn <= 0 || !result.user?.id || typeof result.user.role !== 'string' || result.user.status !== 'active' || result.user.isDeleted !== false) {
    throw new AuthError(502, 'Phản hồi xác thực không hợp lệ. Không thể mở phiên đăng nhập.')
  }
  return result
}
function accept(result: AuthResponse) {
  // Access tokens are deliberately never persisted to browser storage.
  token = result.accessToken
  publish({ kind: 'authenticated', user: result.user })
}
export async function login(email: string, password: string) {
  const current = ++generation
  token = null
  const result = await readSession(await authRequest('login', { email: email.trim(), password }))
  if (current !== generation) throw new AuthError(409, 'Phiên đăng nhập đã thay đổi. Vui lòng thử lại.')
  accept(result)
}
async function apiError(response: Response, fallback: string): Promise<AuthError> {
  const payload = await response.json().catch(() => null) as { detail?: unknown; errors?: Record<string, unknown> } | null
  const detail = typeof payload?.detail === 'string' ? payload.detail : Object.values(payload?.errors ?? {}).flatMap(value => Array.isArray(value) ? value : [value]).find(value => typeof value === 'string')
  if (response.status === 409) return new AuthError(409, typeof detail === 'string' ? detail : 'Email này đã được sử dụng.')
  if (response.status === 400 && typeof detail === 'string') return new AuthError(400, detail)
  if (response.status === 401) return new AuthError(401, 'Thông tin xác thực không hợp lệ hoặc phiên đã hết hạn.')
  if (response.status === 429) return new AuthError(429, 'Bạn đã thử quá nhiều lần. Vui lòng chờ rồi thử lại.')
  return new AuthError(response.status, fallback)
}
export async function register(displayName: string, email: string, password: string) {
  const current = ++generation
  token = null
  const response = await authRequest('register', { displayName: displayName.trim(), email: email.trim(), password })
  if (!response.ok) throw await apiError(response, 'Chưa tạo được tài khoản. Vui lòng kiểm tra thông tin rồi thử lại.')
  const result = await readSession(response)
  if (current !== generation) throw new AuthError(409, 'Phiên đăng nhập đã thay đổi. Vui lòng thử lại.')
  accept(result)
}
export function refreshSession(): Promise<boolean> {
  if (refreshPending) return refreshPending
  const current = generation
  refreshPending = (async () => {
    try {
      const response = await authRequest('refresh')
      if (response.status === 401 || response.status === 403) {
        if (generation === current) { token = null; publish({ kind: 'guest' }) }
        return false
      }
      const result = await readSession(response)
      if (generation !== current) return false
      accept(result)
      return true
    } catch (error) {
      if (generation === current) {
        token = null
        publish({ kind: 'error', message: error instanceof Error ? error.message : 'Không thể xác minh phiên đăng nhập.' })
      }
      throw error
    } finally { refreshPending = null }
  })()
  return refreshPending
}
export function restoreSession() {
  // Single startup restore prevents duplicate refresh-token rotation under StrictMode.
  if (!restorePending) restorePending = refreshSession().then(() => undefined).catch(() => undefined)
  return restorePending
}
export async function logout() {
  ++generation
  token = null
  try {
    const response = await authRequest('logout')
    if (!response.ok) throw new AuthError(response.status, 'Chưa đóng được phiên trên máy chủ.')
    publish({ kind: 'guest' })
  } catch {
    publish({ kind: 'guest', message: 'Đã xóa phiên trên trình duyệt này, nhưng chưa xác nhận đăng xuất trên máy chủ. Vui lòng thử lại khi có kết nối.' })
  }
}
export async function authenticatedFetch(url: string, signal: AbortSignal, init: RequestInit = {}): Promise<Response> {
  const current = generation
  const usedToken = token
  if (!usedToken) throw new AuthError(401, 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  const send = () => fetch(url, { ...init, credentials: 'include', headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(init.headers || {}) }, signal })
  let response = await send()
  if (response.status === 401 && !signal.aborted && current === generation) {
    const refreshed = token !== usedToken || await refreshSession()
    if (signal.aborted || current !== generation || !refreshed || !token) return response
    response = await send()
    if (response.status === 401 && current === generation) {
      token = null
      publish({ kind: 'guest', message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' })
    }
  }
  return response
}

export async function updateProfile(displayName: string): Promise<UserResponse> {
  const response = await authenticatedFetch('/api/v1/auth/me', AbortSignal.timeout(12000), {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName: displayName.trim() }),
  })
  if (!response.ok) throw await apiError(response, 'Chưa cập nhật được hồ sơ. Vui lòng thử lại.')
  const user = await response.json() as UserResponse
  if (state.kind === 'authenticated' && state.user.id === user.id) publish({ kind: 'authenticated', user })
  return user
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const response = await authenticatedFetch('/api/v1/auth/change-password', AbortSignal.timeout(12000), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword }),
  })
  if (!response.ok) throw await apiError(response, 'Chưa đổi được mật khẩu. Vui lòng thử lại.')
}
