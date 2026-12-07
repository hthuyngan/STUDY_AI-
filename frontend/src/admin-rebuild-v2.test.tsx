import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const apiMocks = vi.hoisted(() => ({
  listUsers: vi.fn(), getUserDetail: vi.fn(), getAdminUserWallet: vi.fn(), getAdminUserSubscriptions: vi.fn(),
  createUser: vi.fn(), deleteUser: vi.fn(), resetPassword: vi.fn(), revokeSessions: vi.fn(), updateUser: vi.fn(), updateUserStatus: vi.fn(), updateUserRole: vi.fn(),
}))
vi.mock('./api', async importOriginal => ({ ...(await importOriginal<typeof import('./api')>()), ...apiMocks, ApiError: class ApiError extends Error { constructor(public status: number, message: string) { super(message) } } }))
const subscriptionMocks = vi.hoisted(() => ({ subscriptionRequest: vi.fn() }))
vi.mock('./subscriptionApi', () => ({ ...subscriptionMocks, planBenefits: (plan: { benefitsJson: string }) => JSON.parse(plan.benefitsJson), subscriptionStatus: {} }))
const authMocks = vi.hoisted(() => ({ authenticatedFetch: vi.fn() }))
vi.mock('./auth', () => ({ ...authMocks, AuthError: class AuthError extends Error { constructor(public status: number, message: string) { super(message) } } }))
const contentMocks = vi.hoisted(() => ({ contentRequest: vi.fn() }))
vi.mock('./content/contentApi', () => ({ ...contentMocks }))

import UserManagement from './UserManagement'
import SubscriptionsManagement from './SubscriptionsManagement'
import PaymentsManagement from './PaymentsManagement'
import AdminCoursesManagement from './AdminCoursesManagement'
import { saveAiProvider } from './api'

afterEach(() => { cleanup(); vi.restoreAllMocks() })
const page = { plans: [], subscriptions: [], subscriptionPage: 1, subscriptionPageSize: 20, subscriptionTotal: 0, subscriptionTotalPages: 0, requests: [], requestPage: 1, requestPageSize: 20, requestsTotal: 0, requestsTotalPages: 0, history: [], historyPage: 1, historyPageSize: 20, historyTotal: 0, historyTotalPages: 0, usageToday: 0, activePaid: 0 }

describe('Admin V2 frontend API workflows', () => {
  it('loads user wallet only when its detail tab is selected and renders no-wallet state', async () => {
    apiMocks.listUsers.mockResolvedValue({ items: [{ id: 'u1', email: 'learner@example.test', displayName: 'An', role: 'learner', status: 'active', isDeleted: false, createdAt: '2026-01-01' }], page: 1, pageSize: 10, total: 1, totalPages: 1 })
    apiMocks.getUserDetail.mockResolvedValue({ id: 'u1', email: 'learner@example.test', displayName: 'An', role: 'learner', status: 'active', isDeleted: false, createdAt: '2026-01-01', learningProgress: null })
    apiMocks.getAdminUserWallet.mockResolvedValue({ hasWallet: false, balanceVnd: 0, totalDepositedVnd: 0, totalSpentVnd: 0, transactions: { items: [], totalCount: 0, page: 1, pageSize: 10 } })
    render(<UserManagement />)
    await screen.findByText('learner@example.test')
    fireEvent.click(screen.getByText('learner@example.test'))
    await screen.findByText('Thông tin hồ sơ')
    expect(apiMocks.getAdminUserWallet).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Ví tiền' }))
    expect(await screen.findByText(/chưa có ví/i)).toBeTruthy()
    expect(apiMocks.getAdminUserWallet).toHaveBeenCalledWith('u1', 1, 10)
  })

  it('creates a subscription plan through the backend contract and blocks repeat submit while busy', async () => {
    let finishWrite: ((value: unknown) => void) | undefined
    subscriptionMocks.subscriptionRequest.mockImplementation((path: string) => path === 'admin' ? Promise.resolve(page) : new Promise(resolve => { finishWrite = resolve }))
    render(<SubscriptionsManagement />)
    await screen.findByText('Danh mục gói')
    fireEvent.click(screen.getByRole('button', { name: /Tạo gói/ }))
    fireEvent.change(screen.getByLabelText('Mã gói'), { target: { value: 'premium_v2' } })
    fireEvent.change(screen.getByLabelText('Tên gói'), { target: { value: 'Premium' } })
    fireEvent.change(screen.getByLabelText('Giá tháng (VND)'), { target: { value: '99000' } })
    fireEvent.change(screen.getByLabelText('Giới hạn lượt AI/ngày'), { target: { value: '40' } })
    fireEvent.change(screen.getByLabelText(/Quyền lợi/), { target: { value: 'Học AI' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu gói' }))
    await waitFor(() => expect(subscriptionMocks.subscriptionRequest).toHaveBeenCalledWith('admin/plans', expect.any(AbortSignal), expect.objectContaining({ id: 'premium_v2', priceVndMonthly: 99000, dailyAiRequestLimit: 40, benefits: ['Học AI'], isActive: true }), 'POST'))
    const saving = await screen.findByRole('button', { name: 'Đang lưu…' })
    expect((saving as HTMLButtonElement).disabled).toBe(true)
    expect(subscriptionMocks.subscriptionRequest.mock.calls.filter(([path]) => path === 'admin/plans')).toHaveLength(1)
    finishWrite?.({})
  })

  it('requires a bank reference and confirms before reviewing a VietQR order', async () => {
    const calls: { url: string; init?: RequestInit }[] = []
    authMocks.authenticatedFetch.mockImplementation(async (url: string, _signal: AbortSignal, init?: RequestInit) => {
      calls.push({ url, init })
      const body = url.includes('admin/orders?') ? { items: [{ id: 'ord1', userId: 'u1', purpose: 'wallet_topup', amountVnd: 50000, status: 'awaiting_verification', createdAt: '2026-01-01', transferReference: 'R1' }], total: 1, page: 1, pageSize: 25 }
        : url.includes('late-transfers') || url.includes('/audit') ? []
          : url.includes('bank-account') ? { bankBin: '970415', accountNumber: '123', accountHolder: 'AITUTOR', isActive: true }
            : url.includes('reconciliation') ? { count: 0, discrepancies: [] } : { ok: true }
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<PaymentsManagement />)
    fireEvent.click(screen.getByRole('button', { name: 'Giao dịch' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Đối soát' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ghi nhận quyết định' }))
    expect(await screen.findByText(/Nhập mã giao dịch ngân hàng/)).toBeTruthy()
    expect(calls.some(x => x.url.includes('/orders/ord1/review'))).toBe(false)
    fireEvent.change(screen.getByLabelText('Mã giao dịch ngân hàng'), { target: { value: 'BANK-123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ghi nhận quyết định' }))
    await waitFor(() => expect(calls.some(x => x.url.includes('/payments/admin/orders/ord1/review') && x.init?.method === 'POST')).toBe(true))
    const call = calls.find(x => x.url.includes('/payments/admin/orders/ord1/review'))
    expect(JSON.parse(String(call?.init?.body))).toMatchObject({ confirm: true, bankTransactionReference: 'BANK-123', receivedAmountVnd: 50000 })
    expect(window.confirm).toHaveBeenCalled()
  })

  it('posts approval only for a pending teacher course and refreshes the API list', async () => {
    const course = { id: 'c1', teacherId: 't1', title: 'Đại số', description: 'Mô tả', subject: 'Toán', grade: '12', priceVnd: 10000, status: 'pending', submittedAt: '2026-01-01', createdAt: '2026-01-01', updatedAt: '2026-01-01' }
    const calls: string[] = []
    authMocks.authenticatedFetch.mockImplementation(async (url: string, _signal: AbortSignal, init?: RequestInit) => {
      calls.push(`${init?.method ?? 'GET'} ${url}`)
      const body = url.endsWith('/c1') ? { course, teacher: { id: 't1', displayName: 'Teacher', email: 't@example.test' } }
        : { items: url.includes('status=approved') || url.includes('status=rejected') ? [] : [course], totalCount: url.includes('status=approved') || url.includes('status=rejected') ? 0 : 1, page: 1, pageSize: 20 }
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<AdminCoursesManagement />)
    fireEvent.click(await screen.findByRole('button', { name: 'Chi tiết' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Duyệt khóa học' }))
    await waitFor(() => expect(calls.some(x => x === 'POST /api/v1/admin/courses/c1/approve')).toBe(true))
    expect((await screen.findByRole('status')).textContent).toContain('Khóa học đã được duyệt.')
    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Từ chối' }))
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))
    expect(await screen.findByText('Nhập lý do từ chối.')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Lý do từ chối'), { target: { value: 'Thiếu mục tiêu học tập.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))
    await waitFor(() => expect(calls.some(x => x === 'POST /api/v1/admin/courses/c1/reject')).toBe(true))
  })

  it('shows an authorization error when the course API denies access', async () => {
    authMocks.authenticatedFetch.mockResolvedValue(new Response(JSON.stringify({ detail: 'Không có quyền.' }), { status: 403, headers: { 'Content-Type': 'application/json' } }))
    render(<AdminCoursesManagement />)
    expect(await screen.findByRole('alert')).toBeTruthy()
  })

  it('omits a blank AI key from the update body so the saved secret remains unchanged', async () => {
    authMocks.authenticatedFetch.mockResolvedValue(new Response(JSON.stringify({ id: 'p1', provider: 'gemini', hasApiKey: true }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    await saveAiProvider('p1', { name: 'Gemini', provider: 'gemini', model: 'model-v1', enabled: true, version: 'v1' })
    const init = authMocks.authenticatedFetch.mock.calls.at(-1)?.[2] as RequestInit
    expect(JSON.parse(String(init.body))).not.toHaveProperty('apiKey')
  })
})
