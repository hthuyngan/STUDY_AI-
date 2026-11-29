import { authenticatedFetch } from '../auth'
import { ApiError } from '../api'

export async function contentRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await authenticatedFetch(path, init?.signal ?? AbortSignal.timeout(15000), init ?? {})
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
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
          : typeof payload === 'object' && payload !== null && 'title' in payload
            ? String((payload as { title: unknown }).title)
            : `Yêu cầu thất bại (${response.status})`
    throw new ApiError(response.status, msg)
  }

  return payload as T
}

export function expectObject(data: unknown, context: string): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ApiError(502, `Phản hồi không hợp lệ từ ${context}.`)
  }
  return data as Record<string, unknown>
}

export function expectArray<T>(data: unknown, context: string): T[] {
  if (Array.isArray(data)) return data as T[]
  if (data && typeof data === 'object' && 'items' in data && Array.isArray((data as { items: unknown }).items)) {
    return (data as { items: T[] }).items
  }
  throw new ApiError(502, `Phản hồi danh sách không hợp lệ từ ${context}.`)
}

export function expectPaged<T>(data: unknown, context: string): { items: T[]; total: number; page: number; pageSize: number } {
  if (Array.isArray(data)) {
    return { items: data as T[], total: data.length, page: 1, pageSize: data.length || 20 }
  }
  const obj = expectObject(data, context)
  if (!Array.isArray(obj.items)) {
    throw new ApiError(502, `Thiếu danh sách items từ ${context}.`)
  }
  return {
    items: obj.items as T[],
    total: typeof obj.total === 'number' ? obj.total : typeof obj.totalCount === 'number' ? obj.totalCount : obj.items.length,
    page: typeof obj.page === 'number' ? obj.page : 1,
    pageSize: typeof obj.pageSize === 'number' ? obj.pageSize : 20,
  }
}
