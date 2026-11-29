import { authenticatedFetch } from '../auth'
import { ApiError } from '../api'

export async function contentRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await authenticatedFetch(path, init?.signal ?? AbortSignal.timeout(15000), init ?? {})
  } catch (error) {
    throw new ApiError(0, error instanceof Error ? error.message : 'Không kết nối được máy chủ.')
  }
  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = text
    }
  }
  if (!response.ok) {
    const msg =
      typeof payload === 'object' && payload !== null && 'message' in payload
        ? String((payload as { message: unknown }).message)
        : typeof payload === 'object' && payload !== null && 'error' in payload
          ? String((payload as { error: unknown }).error)
          : `Yêu cầu thất bại (${response.status})`
    throw new ApiError(response.status, msg)
  }
  return payload as T
}

export function asArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[]
  if (data && typeof data === 'object' && 'items' in data && Array.isArray((data as { items: unknown }).items)) {
    return (data as { items: T[] }).items
  }
  return []
}
