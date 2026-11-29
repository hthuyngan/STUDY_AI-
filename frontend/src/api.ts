import { authenticatedFetch, AuthError } from './auth'

export type Range = '7d' | '30d' | '90d'
export interface Dashboard {
  metrics: {
    totalUsers: number; activeUsers: number; learnersCount: number; teachersCount: number;
    newUsersInRange: number; completedLessonsTotal: number; aiRequestsInRange: number;
    aiErrorRatePercent: number; openSupportTicketsCount: number | null; systemStatus: string;
    rangeStartUtc: string; rangeEndUtc: string;
  }
  attentionItems: { id: string; title: string; description: string; severity: string; timestamp: string }[]
  recentActivities: { id: string; actor: string; action: string; targetType: string; targetId: string; timestamp: string }[]
}
export interface Analytics { trends: { date: string; aiRequests: number; aiErrors: number }[] }
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

// Dashboard data uses authenticated, read-only GET requests.
async function get(path: string, signal: AbortSignal): Promise<unknown> {
  let response: Response
  try {
    response = await authenticatedFetch(`/api/v1/admin/${path}`, signal)
  } catch (error) {
    if (signal.aborted) throw error
    if (error instanceof AuthError) throw new ApiError(error.status, error.message)
    throw new ApiError(0, 'Không thể kết nối đến máy chủ. Kiểm tra kết nối API rồi tải lại dữ liệu.')
  }
  if (!response.ok) {
    if (response.status === 401) throw new ApiError(401, 'Bạn cần một phiên đăng nhập hợp lệ để xem dữ liệu quản trị.')
    if (response.status === 403) throw new ApiError(403, 'Tài khoản hiện tại không có quyền truy cập dữ liệu quản trị.')
    throw new ApiError(response.status, 'Máy chủ chưa trả về dữ liệu. Vui lòng thử lại sau.')
  }
  try { return await response.json() } catch { throw new ApiError(502, 'Phản hồi API không hợp lệ. Chưa thể hiển thị số liệu.') }
}
export async function getDashboard(range: Range, signal: AbortSignal): Promise<Dashboard> {
  const data = await get(`dashboard?range=${range}`, signal) as Dashboard
  const keys = ['totalUsers', 'activeUsers', 'learnersCount', 'teachersCount', 'newUsersInRange', 'completedLessonsTotal', 'aiRequestsInRange', 'aiErrorRatePercent'] as const
  if (!data?.metrics || keys.some(key => typeof data.metrics[key] !== 'number' || !Number.isFinite(data.metrics[key])) || !Array.isArray(data.attentionItems) || !Array.isArray(data.recentActivities)) {
    throw new ApiError(502, 'Dữ liệu tổng quan chưa đúng định dạng API. Không thể hiển thị số liệu.')
  }
  return data
}
export async function getAnalytics(range: Range, signal: AbortSignal): Promise<Analytics> {
  const data = await get(`analytics?range=${range}`, signal) as Analytics
  if (!Array.isArray(data?.trends) || data.trends.some(point => !Number.isFinite(point.aiRequests) || !Number.isFinite(point.aiErrors) || !Number.isFinite(Date.parse(point.date)))) {
    throw new ApiError(502, 'Dữ liệu biểu đồ chưa đúng định dạng API.')
  }
  return data
}
