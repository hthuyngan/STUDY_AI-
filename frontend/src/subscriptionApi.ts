import { authenticatedFetch } from './auth'

export type Plan = {
  id: string
  name: string
  priceVndMonthly: number
  dailyAiRequestLimit: number
  benefitsJson: string
  isActive: boolean
}

export type Subscription = {
  id: string
  userId: string
  planId: string
  status: string
  expiresAt: string | null
  rowVersion: string
}

export type PlanRequest = { id: string; userId: string; planId: string; status: string; createdAt: string }
export type PlanHistory = { id: number; userId: string; action: string; fromPlanId: string; toPlanId: string; createdAt: string }
export type Page<T> = { items: T[]; page: number; pageSize: number; total: number; totalPages: number }
export type AdminSubscriptions = {
  plans: Plan[]
  subscriptions: Subscription[]
  subscriptionPage: number
  subscriptionPageSize: number
  subscriptionTotal: number
  subscriptionTotalPages: number
  requests: PlanRequest[]
  requestPage: number
  requestPageSize: number
  requestsTotal: number
  requestsTotalPages: number
  history: PlanHistory[]
  historyPage: number
  historyPageSize: number
  historyTotal: number
  historyTotalPages: number
  usageToday: number
  activePaid: number
}
export type SubscriptionPurchase = { id: string; planId: string; paymentMethod: string; amountVnd: number; purchasedAt: string }
export type StudentSubscription = {
  plan: Plan
  used: number
  remaining: number
  subscription: Subscription | null
  requests: Page<PlanRequest>
  history: Page<PlanHistory>
}

export async function subscriptionRequest<T>(path: string, signal: AbortSignal, body?: unknown, method = 'POST'): Promise<T> {
  const response = await authenticatedFetch('/api/v1/subscriptions/' + path, signal, body === undefined ? {} : {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null) as { detail?: string } | null
    throw new Error(error?.detail || 'Máy chủ chưa xử lý được yêu cầu gói đăng ký.')
  }
  return response.json() as Promise<T>
}

export function planBenefits(plan: Plan): string[] {
  try {
    const values: unknown = JSON.parse(plan.benefitsJson)
    return Array.isArray(values) ? values.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export const subscriptionStatus: Record<string, string> = {
  pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối', active: 'Đang áp dụng',
  expired: 'Hết hạn', cancelled: 'Đã hủy', replaced: 'Đã chuyển gói',
  grant: 'Cấp gói', renew: 'Gia hạn', cancel: 'Hủy gói', switch: 'Chuyển gói',
}
