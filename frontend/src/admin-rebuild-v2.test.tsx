import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

const apiMocks = vi.hoisted(() => ({
  listUsers: vi.fn(), getUserDetail: vi.fn(), getAdminUserWallet: vi.fn(), getAdminUserSubscriptions: vi.fn(),
  listAdminWallets: vi.fn(), listAdminRefunds: vi.fn(), rejectAdminRefund: vi.fn(),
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
import AdminWalletsPanel from './AdminWalletsPanel'
import RefundRequestsPanel from './RefundRequestsPanel'
import SubscriptionsManagement from './SubscriptionsManagement'
import PaymentsManagement from './PaymentsManagement'
import AdminCoursesManagement from './AdminCoursesManagement'
import StudentSubscriptionPage from './student/StudentSubscriptionPage'
import StudentWalletPage from './student/StudentWalletPage'
import StatisticsManagement from './StatisticsManagement'
import { saveAiProvider } from './api'

afterEach(() => { cleanup(); vi.restoreAllMocks() })
const page = { plans: [], subscriptions: [], subscriptionPage: 1, subscriptionPageSize: 20, subscriptionTotal: 0, subscriptionTotalPages: 0, requests: [], requestPage: 1, requestPageSize: 20, requestsTotal: 0, requestsTotalPages: 0, history: [], historyPage: 1, historyPageSize: 20, historyTotal: 0, historyTotalPages: 0, usageToday: 0, activePaid: 0 }

describe('Admin V2 frontend API workflows', () => {
  it('keeps user detail open for pointer interactions and closes only from the backdrop', async () => {
    apiMocks.listUsers.mockResolvedValue({ items: [{ id: 'u1', email: 'learner@example.test', displayName: 'An', role: 'learner', status: 'active', isDeleted: false, createdAt: '2026-01-01' }], page: 1, pageSize: 10, total: 1, totalPages: 1 })
    apiMocks.getUserDetail.mockResolvedValue({ id: 'u1', email: 'learner@example.test', displayName: 'An', role: 'learner', status: 'active', isDeleted: false, createdAt: '2026-01-01', learningProgress: null })
    render(<UserManagement />)
    fireEvent.click(await screen.findByText('learner@example.test'))
    fireEvent.click(await screen.findByRole('button', { name: 'Tài khoản' }))
    expect(screen.getByRole('complementary', { name: 'Chi tiết người dùng' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Đóng chi tiết' }))
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Chi tiết người dùng' })).toBeNull())
  })

  it('renders the support metrics block once', () => {
    render(<StatisticsManagement />)
    expect(screen.getAllByLabelText('Thống kê hỗ trợ')).toHaveLength(1)
  })

  it('shows finite subscription pagination when server page metadata is missing', async () => {
    const missingMetadata = { ...page, subscriptionTotalPages: undefined, requestsTotalPages: undefined, historyTotalPages: undefined } as unknown as typeof page
    subscriptionMocks.subscriptionRequest.mockResolvedValue(missingMetadata)
    render(<SubscriptionsManagement />)
    expect(await screen.findByText(/đăng ký 1\/1 · yêu cầu 1\/1 · lịch sử 1\/1/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Tiếp' }) as HTMLButtonElement).disabled).toBe(true)
  })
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

  it('sends an optional account status reason through the V3 endpoint after confirmation', async () => {
    apiMocks.listUsers.mockResolvedValue({ items: [{ id: 'u1', email: 'learner@example.test', displayName: 'An', role: 'learner', status: 'active', isDeleted: false, createdAt: '2026-01-01' }], page: 1, pageSize: 10, total: 1, totalPages: 1 })
    apiMocks.getUserDetail.mockResolvedValue({ id: 'u1', email: 'learner@example.test', displayName: 'An', role: 'learner', status: 'active', isDeleted: false, createdAt: '2026-01-01', learningProgress: null })
    apiMocks.updateUserStatus.mockResolvedValue({})
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<UserManagement />)
    fireEvent.click(await screen.findByText('learner@example.test'))
    fireEvent.click(await screen.findByRole('button', { name: 'Tài khoản' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Tạm khóa tài khoản' }))
    fireEvent.change(screen.getByLabelText(/Lý do/), { target: { value: 'Rà soát theo yêu cầu hỗ trợ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận thay đổi' }))
    await waitFor(() => expect(apiMocks.updateUserStatus).toHaveBeenCalledWith('u1', 'suspended', 'Rà soát theo yêu cầu hỗ trợ'))
    expect(window.confirm).toHaveBeenCalled()
  })

  it('allows an empty optional account status reason without sending a placeholder', async () => {
    apiMocks.listUsers.mockResolvedValue({ items: [{ id: 'u1', email: 'learner@example.test', displayName: 'An', role: 'learner', status: 'active', isDeleted: false, createdAt: '2026-01-01' }], page: 1, pageSize: 10, total: 1, totalPages: 1 })
    apiMocks.getUserDetail.mockResolvedValue({ id: 'u1', email: 'learner@example.test', displayName: 'An', role: 'learner', status: 'active', isDeleted: false, createdAt: '2026-01-01', learningProgress: null })
    apiMocks.updateUserStatus.mockResolvedValue({})
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<UserManagement />)
    fireEvent.click(await screen.findByText('learner@example.test'))
    fireEvent.click(await screen.findByRole('button', { name: 'Tài khoản' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Tạm khóa tài khoản' }))
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận thay đổi' }))
    await waitFor(() => expect(apiMocks.updateUserStatus).toHaveBeenCalledWith('u1', 'suspended', undefined))
  })

  it('uses API paging, account filters and read-only detail for global wallets', async () => {
    apiMocks.listAdminWallets.mockImplementation((params: { page: number }) => Promise.resolve({ items: [{ walletId: 'w1', userId: 'u1', user: { displayName: 'An', email: 'a@example.test', role: 'learner', status: 'suspended' }, balanceVnd: 125000, updatedAt: '2026-01-01T00:00:00Z' }], page: params.page, pageSize: 20, total: 21, totalPages: 2 }))
    apiMocks.getAdminUserWallet.mockResolvedValue({ userId: 'u1', hasWallet: true, balanceVnd: 125000, totalDepositedVnd: 200000, totalSpentVnd: 75000, updatedAt: '2026-01-01T00:00:00Z', transactions: { items: [{ id: 'tx1', type: 'deposit', amountVnd: 200000, balanceAfterVnd: 200000, createdAt: '2026-01-01T00:00:00Z' }], totalCount: 1, page: 1, pageSize: 10 } })
    render(<AdminWalletsPanel />)
    expect(await screen.findByText('a@example.test · u1')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Trạng thái tài khoản'), { target: { value: 'suspended' } })
    await waitFor(() => expect(apiMocks.listAdminWallets).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'suspended', page: 1 }), expect.any(AbortSignal)))
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    await waitFor(() => expect(apiMocks.listAdminWallets).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'suspended', page: 2 }), expect.any(AbortSignal)))
    fireEvent.click(await screen.findByRole('button', { name: 'Xem ví' }))
    expect(await screen.findByText('Số dư hiện tại')).toBeTruthy()
    expect(apiMocks.getAdminUserWallet).toHaveBeenCalledWith('u1', 1, 10, expect.any(AbortSignal))
    expect(screen.queryByRole('button', { name: /chỉnh số dư/i })).toBeNull()
  })

  it('lists pending policy-gated refund requests as read-only', async () => {
    const refund = { id: 'ref1', userId: 'u1', paymentOrderId: 'ord1', amountVnd: 25000, destination: 'wallet', reason: 'Đã thanh toán nhầm', status: 'pending_policy_gate', reviewerId: null, reviewNote: null, bankRefundEvidenceRef: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
    apiMocks.listAdminRefunds.mockResolvedValue([refund])
    render(<RefundRequestsPanel />)
    expect(await screen.findByText('Chờ chính sách xử lý')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }))
    expect(screen.getByText(/pending_policy_gate/)).toBeTruthy()
    expect(screen.getByText(/trạng thái và số dư không thể thay đổi/i)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /từ chối yêu cầu/i })).toBeNull()
    expect(apiMocks.rejectAdminRefund).not.toHaveBeenCalled()
  })

  it('consumes the V3 learner purchase page envelope and advances with API page metadata', async () => {
    const current = { plan: { id: 'free', name: 'Free', priceVndMonthly: 0, dailyAiRequestLimit: 5, benefitsJson: '[]', isActive: true }, used: 0, remaining: 5, subscription: null, requests: { items: [], page: 1, pageSize: 10, total: 0, totalPages: 0 }, history: { items: [], page: 1, pageSize: 10, total: 0, totalPages: 0 } }
    subscriptionMocks.subscriptionRequest.mockImplementation((path: string) => path.startsWith('me?') ? Promise.resolve(current) : path === 'plans' ? Promise.resolve([]) : path.startsWith('purchases?') ? Promise.resolve({ items: [], page: Number(new URLSearchParams(path.split('?')[1]).get('page')), pageSize: 10, total: 11, totalPages: 2 }) : Promise.resolve({}))
    authMocks.authenticatedFetch.mockImplementation(async (url: string) => new Response(JSON.stringify(url.endsWith('/wallet') ? { balanceVnd: 0 } : []), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    render(<StudentSubscriptionPage openWallet={() => undefined} />)
    expect(await screen.findByText('Trang 1/2 · 11 giao dịch')).toBeTruthy()
    fireEvent.click(within(screen.getByLabelText('Phân trang lịch sử mua gói')).getByRole('button', { name: 'Tiếp' }))
    await waitFor(() => expect(subscriptionMocks.subscriptionRequest).toHaveBeenCalledWith('purchases?page=2&pageSize=10', expect.any(AbortSignal)))
  })

  it('creates a subscription plan through the backend contract and blocks repeat submit while busy', async () => {
    let finishWrite: ((value: unknown) => void) | undefined
    subscriptionMocks.subscriptionRequest.mockImplementation((path: string) => path.startsWith('admin?') ? Promise.resolve(page) : new Promise(resolve => { finishWrite = resolve }))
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

  it('uses server page metadata in Admin subscription collections', async () => {
    const secondPage = { ...page, subscriptionPage: 2, subscriptionPageSize: 20, subscriptionTotal: 25, subscriptionTotalPages: 2, requestsTotalPages: 1, historyTotalPages: 1 }
    subscriptionMocks.subscriptionRequest.mockImplementation((path: string) => Promise.resolve(path.includes('page=2') ? secondPage : { ...page, subscriptionPageSize: 20, subscriptionTotal: 25, subscriptionTotalPages: 2 }))
    render(<SubscriptionsManagement />)
    expect(await screen.findByText(/đang hiển thị 0 trên 25 bản ghi/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    await waitFor(() => expect(subscriptionMocks.subscriptionRequest).toHaveBeenCalledWith('admin?page=2&pageSize=20', expect.any(AbortSignal)))
  })

  it('keeps Admin finance views read-only', async () => {
    const calls: { url: string; init?: RequestInit }[] = []
    authMocks.authenticatedFetch.mockImplementation(async (url: string, _signal: AbortSignal, init?: RequestInit) => {
      calls.push({ url, init })
      const body = url.includes('admin/orders?') ? { items: [{ id: 'ord1', userId: 'u1', purpose: 'wallet_topup', amountVnd: 50000, status: 'awaiting_verification', createdAt: '2026-01-01', transferReference: 'R1' }], total: 1, page: 1, pageSize: 25 }
        : url.includes('late-transfers') || url.includes('/audit') ? []
          : url.includes('bank-account') ? { bankBin: '970415', accountNumber: '123', accountHolder: 'AITUTOR', isActive: true }
            : url.includes('reconciliation') ? { count: 0, discrepancies: [] } : { ok: true }
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    render(<PaymentsManagement />)
    fireEvent.click(screen.getByRole('button', { name: 'Giao dịch' }))
    expect(await screen.findByText('ord1')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Đối soát' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ghi nhận quyết định' })).toBeNull()
    expect(calls.every(x => !x.init?.method || x.init.method === 'GET')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Nạp VietQR' }))
    expect(await screen.findByText(/không thể thực hiện thủ công tại đây/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tiền' }))
    expect(await screen.findByText(/Thông tin chỉ đọc/i)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Từ chối yêu cầu' })).toBeNull()
    expect(calls.every(x => !x.init?.method || x.init.method === 'GET')).toBe(true)
  })

  it('posts approval only for a pending teacher course and refreshes the API list', async () => {
    const course = { id: 'c1', teacherId: 't1', title: 'Đại số', description: 'Mô tả', subject: 'Toán', grade: '12', priceVnd: 10000, status: 'pending', learningObjectives: 'Mục tiêu khóa học', maxStudents: 25, startDate: '2026-02-01', endDate: '2026-05-30', scheduleJson: 'Thứ 2, 19:00', submittedAt: '2026-01-01', createdAt: '2026-01-01', updatedAt: '2026-01-01' }
    const calls: string[] = []
    authMocks.authenticatedFetch.mockImplementation(async (url: string, _signal: AbortSignal, init?: RequestInit) => {
      calls.push(`${init?.method ?? 'GET'} ${url}`)
      const body = url.endsWith('/c1') ? { course, teacher: { displayName: 'Teacher' }, enrolledCount: 12 }
        : { items: url.includes('status=approved') || url.includes('status=rejected') ? [] : [course], totalCount: url.includes('status=approved') || url.includes('status=rejected') ? 0 : 1, page: 1, pageSize: 20 }
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<AdminCoursesManagement />)
    fireEvent.click(await screen.findByRole('button', { name: 'Chi tiết' }))
    expect(await screen.findByText('Mục tiêu khóa học')).toBeTruthy()
    expect(screen.getByText('12 / 25 học viên')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Duyệt khóa học' }))
    await waitFor(() => expect(calls.some(x => x === 'POST /api/v1/content/courses/c1/approve')).toBe(true))
    expect((await screen.findByRole('status')).textContent).toContain('Khóa học đã được duyệt.')
    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Từ chối' }))
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))
    expect(await screen.findByText('Nhập lý do từ chối.')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Lý do từ chối'), { target: { value: 'Thiếu mục tiêu học tập.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))
    await waitFor(() => expect(calls.some(x => x === 'POST /api/v1/content/courses/c1/reject')).toBe(true))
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

  it('allows Admin to test SePay token, select VietinBank account, and save LIVE config', async () => {
    const accountId = '11111111-1111-1111-1111-111111111111'
    const calls: { url: string; method: string; body?: string }[] = []
    authMocks.authenticatedFetch.mockImplementation(async (url: string, _signal: AbortSignal, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push({ url, method, body: init?.body ? String(init.body) : undefined })
      if (url.includes('sepay/test-connection')) {
        return new Response(JSON.stringify({
          ok: true,
          accounts: [{ id: accountId, accountNumber: '101800001234', accountHolderName: 'HOANG THUY NGAN', bankShortName: 'VietinBank', bankFullName: 'VietinBank', bankBin: '970415', active: true }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('sepay/config')) {
        return new Response(JSON.stringify({
          connected: true, pollingEnabled: true, tokenConfigured: true, liveTopUpConfirmation: true,
          bankName: 'VietinBank', bankBin: '970415', accountHolder: 'HOANG THUY NGAN', expectedAccountMasked: '********1234',
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      const body = url.includes('admin/orders?') ? { items: [], total: 0, page: 1, pageSize: 25 }
        : url.includes('late-transfers') || url.includes('/audit') ? []
          : url.includes('bank-account') ? null
            : url.includes('reconciliation') ? { count: 0, discrepancies: [] }
              : { connected: false, pollingEnabled: false, tokenConfigured: false, liveTopUpConfirmation: false }
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })

    render(<PaymentsManagement />)
    const tokenInput = await screen.findByLabelText(/API Token LIVE/i)
    fireEvent.change(tokenInput, { target: { value: 'live-secret-token' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra kết nối' }))
    expect(await screen.findByDisplayValue('HOANG THUY NGAN')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Lưu và kích hoạt thanh toán' }))
    await waitFor(() => expect(calls.some(c => c.method === 'PUT' && c.url.includes('sepay/config'))).toBe(true))
    expect(await screen.findByText(/Thanh toán đang hoạt động/i)).toBeTruthy()
  })

  it('locks Student top-up when SePay is inactive and renders LIVE VietQR when active', async () => {
    authMocks.authenticatedFetch.mockImplementation(async (url: string) => {
      if (url.endsWith('/wallet')) return new Response(JSON.stringify({ id: 'w1', balanceVnd: 100000, totalDepositedVnd: 100000, totalSpentVnd: 0, currency: 'VND' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (url.includes('wallet/transactions')) return new Response(JSON.stringify({ items: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (url.endsWith('payments/orders')) return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (url.endsWith('payments/mode')) return new Response(JSON.stringify({ mode: 'live', topUpsEnabled: false, liveTopUpConfirmation: false }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      return new Response('{}', { status: 200 })
    })
    render(<StudentWalletPage />)
    expect(await screen.findByText('Dịch vụ nạp tiền chưa được kích hoạt. Vui lòng liên hệ quản trị viên.')).toBeTruthy()
    expect(screen.queryByText(/Chế độ Demo/i)).toBeNull()

    cleanup()
    authMocks.authenticatedFetch.mockImplementation(async (url: string, _signal: AbortSignal, init?: RequestInit) => {
      if (url.endsWith('/wallet')) return new Response(JSON.stringify({ id: 'w1', balanceVnd: 100000, totalDepositedVnd: 100000, totalSpentVnd: 0, currency: 'VND' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (url.includes('wallet/transactions')) return new Response(JSON.stringify({ items: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (url.endsWith('payments/orders') && (!init?.method || init.method === 'GET')) return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (url.endsWith('payments/mode')) return new Response(JSON.stringify({ mode: 'live', topUpsEnabled: true, liveTopUpConfirmation: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (url.endsWith('payments/orders') && init?.method === 'POST') return new Response(JSON.stringify({ id: 'ord_live_1', amountVnd: 50000, status: 'pending_payment', expiresAt: '2026-12-15T00:00:00Z', transferReference: 'SEVQRST1234567890' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (url.includes('/vietqr')) return new Response(JSON.stringify({ orderId: 'ord_live_1', amountVnd: 50000, transferReference: 'SEVQRST1234567890', expiresAt: '2026-12-15T00:00:00Z', bankBin: '970415', accountNumber: '101800001234', accountHolder: 'HOANG THUY NGAN', qrImageUrl: 'https://img.vietqr.io/image/970415-101800001234-compact2.png', mode: 'live' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      return new Response('{}', { status: 200 })
    })
    render(<StudentWalletPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Tạo mã VietQR nạp tiền' }))
    expect(await screen.findByText('Thông tin chuyển khoản VietQR')).toBeTruthy()
    expect(screen.getAllByText('SEVQRST1234567890').length).toBeGreaterThan(0)
  })
})
