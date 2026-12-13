import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, Landmark, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import AdminWalletsPanel from './AdminWalletsPanel'
import RefundRequestsPanel from './RefundRequestsPanel'
import { authenticatedFetch } from './auth'

type Order = {
  id: string
  userId: string
  purpose: string
  amountVnd: number
  planIdSnapshot?: string | null
  transferReference: string
  status: string
  expiresAt: string
  createdAt: string
  bankTransactionReference?: string | null
  lateTransferReference?: string | null
  lateTransferAmountVnd?: number | null
  lateTransferEvidence?: string | null
  lateTransferResolution?: string | null
}
type Page = { items: Order[]; total: number; page: number; pageSize: number }
type Audit = { id: number; actorId: string; action: string; entityId: string; detail?: string | null; createdAt: string }
type ProviderStatus = {
  provider?: string
  pollingEnabled: boolean
  tokenConfigured?: boolean
  liveTopUpConfirmation: boolean
  livePayoutEnabled?: boolean
  lastSuccessAt?: string | null
  lastError?: string | null
  nextRequestAt?: string | null
  expectedAccountMasked?: string
}
type BankAccount = {
  id: number
  bankBin: string
  accountNumber: string
  accountHolder: string
  isActive: boolean
  updatedAt?: string
} | null
type Discrepancy = { id: string; userId: string; balance: number; ledger: number }
type ReconciliationResult = { count?: number; discrepancies?: Discrepancy[] } | null

const money = (n: number) => `${new Intl.NumberFormat('vi-VN').format(n)} ₫`
const date = (value: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))

const ORDER_STATUS_META: Record<string, { label: string; tone: 'completed' | 'pending' | 'rejected' | 'muted' }> = {
  confirmed: { label: 'Đã xác nhận', tone: 'completed' },
  pending_payment: { label: 'Chờ thanh toán', tone: 'pending' },
  awaiting_verification: { label: 'Chờ kiểm tra', tone: 'pending' },
  rejected: { label: 'Đã từ chối', tone: 'rejected' },
  expired: { label: 'Hết hạn', tone: 'muted' },
  cancelled: { label: 'Đã hủy', tone: 'muted' },
}

function formatPollingError(code?: string | null): string | null {
  if (!code) return null
  if (code === 'rate_limited') return 'SePay đang giới hạn tần suất (HTTP 429). Worker sẽ tự động chờ theo Retry-After.'
  if (code === 'provider_error') return 'Không kết nối được SePay API v2 hoặc token không hợp lệ. Kiểm tra lại kết nối mạng và API Token LIVE.'
  if (code === 'transfer_time_in_future') return 'Có giao dịch có mốc thời gian vượt quá hiện tại; con trỏ đang giữ lại để đối soát tiếp.'
  return code
}

async function api<T>(path: string): Promise<T> {
  const response = await authenticatedFetch(`/api/v1/${path}`, AbortSignal.timeout(20000))
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null
    throw new Error(body?.detail || `Yêu cầu thất bại (${response.status}).`)
  }
  return response.json() as Promise<T>
}

export default function PaymentsManagement() {
  const [page, setPage] = useState<Page | null>(null)
  const [late, setLate] = useState<Order[]>([])
  const [audit, setAudit] = useState<Audit[]>([])
  const [reconciliation, setReconciliation] = useState<ReconciliationResult>(null)
  const [provider, setProvider] = useState<ProviderStatus | null>(null)
  const [bankAccount, setBankAccount] = useState<BankAccount>(null)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [pageNumber, setPageNumber] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [lastLoadedAt, setLastLoadedAt] = useState<string | null>(null)
  const [tab, setTab] = useState<'overview' | 'orders' | 'late' | 'wallets' | 'refunds' | 'audit'>('overview')
  const [summary, setSummary] = useState<{ total: number; pending: number; confirmed: number; rejected: number } | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const query = new URLSearchParams({ page: String(pageNumber), pageSize: '25' })
      if (status) query.set('status', status)
      if (search.trim()) query.set('q', search.trim())
      const [orders, lateOrders, logs, check, all, pending, confirmed, rejected, providerStatus, bank] = await Promise.all([
        api<Page>(`payments/admin/orders?${query}`),
        api<Order[]>('payments/admin/late-transfers'),
        api<Audit[]>('payments/admin/audit'),
        api<ReconciliationResult>('payments/admin/reconciliation'),
        api<Page>('payments/admin/orders?page=1&pageSize=1'),
        api<Page>('payments/admin/orders?status=awaiting_verification&page=1&pageSize=1'),
        api<Page>('payments/admin/orders?status=confirmed&page=1&pageSize=1'),
        api<Page>('payments/admin/orders?status=rejected&page=1&pageSize=1'),
        api<ProviderStatus>('payments/admin/provider-status'),
        api<BankAccount>('payments/admin/bank-account').catch(() => null),
      ])
      setPage(orders)
      setLate(lateOrders)
      setAudit(logs)
      setReconciliation(check)
      setProvider(providerStatus)
      setBankAccount(bank)
      setSummary({ total: all.total, pending: pending.total, confirmed: confirmed.total, rejected: rejected.total })
      setLastLoadedAt(new Date().toISOString())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không tải được dữ liệu tài chính.')
    } finally {
      setLoading(false)
    }
  }, [pageNumber, search, status])

  useEffect(() => { void reload() }, [reload])

  useEffect(() => {
    if (!autoRefresh) return
    const timer = window.setInterval(() => { void reload() }, 15000)
    return () => window.clearInterval(timer)
  }, [autoRefresh, reload])

  const pollingReadiness = useMemo(() => {
    if (!provider) return { label: 'Đang kiểm tra', tone: 'muted' as const }
    if (provider.liveTopUpConfirmation && !provider.lastError) return { label: 'Sẵn sàng xác nhận LIVE', tone: 'completed' as const }
    if (provider.liveTopUpConfirmation && provider.lastError) return { label: 'Đang có cảnh báo đồng bộ', tone: 'pending' as const }
    if (provider.pollingEnabled) return { label: 'Chưa đủ điều kiện LIVE', tone: 'pending' as const }
    return { label: 'Đang tắt Polling', tone: 'muted' as const }
  }, [provider])

  const discrepancies = Array.isArray(reconciliation?.discrepancies) ? reconciliation.discrepancies : []
  const reconciledWalletCount = typeof reconciliation?.count === 'number' ? reconciliation.count : null
  const formattedPollingError = formatPollingError(provider?.lastError)

  return (
    <div className="admin-page finance-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">TÀI CHÍNH &amp; SEPAY POLLING</div>
          <h1>Tài chính</h1>
          <p>Theo dõi giao dịch, trạng thái đồng bộ SePay API Polling và đối chiếu sổ ví. Số dư chỉ thay đổi qua sổ giao dịch.</p>
        </div>
        <div className="page-actions">
          <label className="finance-auto-toggle">
            <input type="checkbox" checked={autoRefresh} onChange={e => setAutoRefresh(e.target.checked)} />
            <span>Tự làm mới (15s)</span>
          </label>
          <button className="um-btn-secondary finance-refresh-btn" disabled={loading} onClick={() => void reload()}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {lastLoadedAt && <div className="finance-sync-meta">Cập nhật giao diện lúc {date(lastLoadedAt)}{autoRefresh ? ' · Đang tự động làm mới mỗi 15 giây' : ''}</div>}
      {error && <p className="error-banner" role="alert">{error}</p>}

      <nav className="admin-tabs" aria-label="Phân hệ tài chính">
        {([
          ['overview', 'Tổng quan'],
          ['orders', 'Giao dịch'],
          ['late', 'Nạp VietQR'],
          ['wallets', 'Ví người dùng'],
          ['refunds', 'Hoàn tiền'],
          ['audit', 'Nhật ký'],
        ] as const).map(([key, label]) => (
          <button key={key} aria-current={tab === key ? 'page' : undefined} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </nav>

      {tab === 'overview' && (
        <>
          <section className="metrics" aria-label="Chỉ số giao dịch tài chính">
            {[
              { label: 'Tổng giao dịch', value: summary?.total, hint: 'Mọi đơn nạp ví & gói học' },
              { label: 'Chờ xác nhận', value: summary?.pending, hint: 'Đang chờ đối soát / kiểm tra' },
              { label: 'Đã xác nhận', value: summary?.confirmed, hint: 'Đã ghi nhận vào sổ giao dịch' },
              { label: 'Đã từ chối', value: summary?.rejected, hint: 'Không khớp điều kiện thanh toán' },
            ].map(item => (
              <article className="metric" key={item.label}>
                <span className="metric-label">{item.label}</span>
                <strong className="metric-value">{item.value == null ? '—' : new Intl.NumberFormat('vi-VN').format(item.value)}</strong>
                <p>{item.hint}</p>
              </article>
            ))}
          </section>

          <p className="um-muted finance-overview-note">
            Pending không phải doanh thu đã nhận. Tiền nạp ví được ghi nhận riêng và không được xác nhận thủ công tại màn hình Admin.
          </p>

          <div className="finance-overview-grid">
            <section className="panel finance-card">
              <div className="panel-header">
                <div>
                  <h2><Landmark size={16} /> Đồng bộ SePay</h2>
                  <p>Trạng thái worker SePay API v2 Polling cục bộ (chu kỳ 30 giây, chỉ đọc giao dịch vào).</p>
                </div>
                <span className={`um-status ${pollingReadiness.tone}`}>{pollingReadiness.label}</span>
              </div>

              <div className="finance-checklist">
                <div className="finance-check-item">
                  <span>Cấu hình Polling</span>
                  <strong>{provider?.pollingEnabled ? <><CheckCircle2 size={14} className="finance-ok" /> Đang bật</> : <><XCircle size={14} className="finance-off" /> Đang tắt</>}</strong>
                </div>
                <div className="finance-check-item">
                  <span>API Token LIVE (session)</span>
                  <strong>{provider?.tokenConfigured ? <><CheckCircle2 size={14} className="finance-ok" /> Đã nạp</> : <><XCircle size={14} className="finance-off" /> Chưa nạp</>}</strong>
                </div>
                <div className="finance-check-item">
                  <span>Số tài khoản kỳ vọng</span>
                  <strong>{provider?.expectedAccountMasked ? <code>{provider.expectedAccountMasked}</code> : 'Chưa cấu hình'}</strong>
                </div>
                <div className="finance-check-item">
                  <span>Tài khoản nhận tiền (DB)</span>
                  <strong>
                    {bankAccount
                      ? `${bankAccount.accountHolder} · ${bankAccount.accountNumber} (BIN ${bankAccount.bankBin})${bankAccount.isActive ? '' : ' · Đang khóa'}`
                      : 'Chưa cấu hình trong hệ thống'}
                  </strong>
                </div>
                <div className="finance-check-item">
                  <span><Clock size={13} /> Lần đồng bộ thành công</span>
                  <strong>{provider?.lastSuccessAt ? date(provider.lastSuccessAt) : 'Chưa có'}</strong>
                </div>
                <div className="finance-check-item">
                  <span>Lần kiểm tra tiếp theo</span>
                  <strong>{provider?.nextRequestAt ? date(provider.nextRequestAt) : '—'}</strong>
                </div>
              </div>

              {formattedPollingError && (
                <div className="um-error finance-inline-alert" role="alert">
                  <AlertTriangle size={16} />
                  <span>Đồng bộ gặp lỗi: {formattedPollingError}</span>
                </div>
              )}

              {!provider?.liveTopUpConfirmation && (
                <details className="finance-setup-guide">
                  <summary>Điều kiện để kích hoạt SePay LIVE Polling cục bộ</summary>
                  <ul>
                    <li>Tạo cấu hình tài khoản ngân hàng nhận tiền đang hoạt động (<code>bank_account_configs</code>, <code>IsActive = 1</code>) khớp với <code>ExpectedAccountNumber</code>.</li>
                    <li>Khởi chạy Backend với biến môi trường phiên: <code>PaymentProviders__SePay__Polling__Enabled=true</code>, <code>ApiToken</code>, <code>ExpectedAccountNumber</code>, <code>BankAccountId</code> và <code>StartFrom</code>.</li>
                    <li>Sau khi worker kiểm tra kết nối SePay thành công lần đầu, trạng thái sẽ chuyển sang <strong>Sẵn sàng xác nhận LIVE</strong> và Student có thể tạo mã VietQR LIVE.</li>
                  </ul>
                </details>
              )}
            </section>

            <section className="panel finance-card">
              <div className="panel-header">
                <div>
                  <h2><ShieldCheck size={16} /> Đối chiếu số dư ví</h2>
                  <p>So sánh số dư ví hiện tại với tổng sổ cái giao dịch (`wallet_transactions`); màn hình chỉ đọc.</p>
                </div>
                <span className={`um-status ${discrepancies.length === 0 ? 'completed' : 'rejected'}`}>
                  {discrepancies.length === 0 ? 'Khớp sổ 100%' : `${discrepancies.length} ví lệch`}
                </span>
              </div>

              <div className="finance-reconcile-stats">
                <div>
                  <span>Số ví đã kiểm tra</span>
                  <strong>{reconciledWalletCount ?? '—'}</strong>
                </div>
                <div>
                  <span>Số ví sai lệch</span>
                  <strong>{discrepancies.length}</strong>
                </div>
              </div>

              {discrepancies.length > 0 && (
                <div className="cm-table-wrap">
                  <table className="cm-table">
                    <thead>
                      <tr><th>Ví</th><th>Người dùng</th><th>Số dư</th><th>Sổ cái</th></tr>
                    </thead>
                    <tbody>
                      {discrepancies.map(item => (
                        <tr key={item.id}>
                          <td><code>{item.id}</code></td>
                          <td><code>{item.userId}</code></td>
                          <td>{money(item.balance)}</td>
                          <td>{money(item.ledger)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <details className="finance-json-toggle">
                <summary>Xem dữ liệu đối chiếu JSON gốc</summary>
                <pre className="finance-json">{JSON.stringify(reconciliation, null, 2)}</pre>
              </details>
            </section>
          </div>
        </>
      )}

      {tab === 'wallets' && <AdminWalletsPanel />}
      {tab === 'refunds' && <RefundRequestsPanel />}

      {tab === 'orders' && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Lịch sử đơn thanh toán</h2>
              <p>Đơn nạp ví là khoản phải trả cho người dùng cho đến khi được sử dụng.</p>
            </div>
          </div>
          <div className="finance-panel-body">
            <div className="um-toolbar">
              <label className="finance-filter-field">
                <span>Tìm kiếm</span>
                <input
                  className="um-search"
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPageNumber(1) }}
                  placeholder="Mã đơn, người dùng, mã chuyển khoản"
                />
              </label>
              <label className="finance-filter-field">
                <span>Trạng thái</span>
                <select className="cm-select" value={status} onChange={e => { setStatus(e.target.value); setPageNumber(1) }}>
                  <option value="">Tất cả</option>
                  {['pending_payment', 'awaiting_verification', 'confirmed', 'rejected', 'expired', 'cancelled'].map(value => (
                    <option key={value} value={value}>{ORDER_STATUS_META[value]?.label ?? value}</option>
                  ))}
                </select>
              </label>
            </div>
            {loading ? (
              <p role="status">Đang tải lịch sử thanh toán…</p>
            ) : (
              <div className="cm-table-wrap">
                <table className="cm-table">
                  <thead>
                    <tr>
                      <th>Đơn / Người dùng</th>
                      <th>Loại</th>
                      <th>Mã chuyển khoản</th>
                      <th>Số tiền</th>
                      <th>Trạng thái</th>
                      <th>Tham chiếu ngân hàng</th>
                      <th>Ngày tạo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!page?.items.length && <tr><td colSpan={7}>Không có đơn phù hợp.</td></tr>}
                    {page?.items.map(order => {
                      const meta = ORDER_STATUS_META[order.status] ?? { label: order.status, tone: 'muted' as const }
                      return (
                        <tr key={order.id}>
                          <td><strong>{order.id}</strong><small className="finance-sub">{order.userId}</small></td>
                          <td>{order.purpose === 'wallet_topup' ? 'Nạp ví (khoản phải trả)' : `Gói ${order.planIdSnapshot ?? ''}`}</td>
                          <td><code>{order.transferReference || '—'}</code></td>
                          <td><strong>{money(order.amountVnd)}</strong></td>
                          <td><span className={`um-status ${meta.tone}`}>{meta.label}</span></td>
                          <td>{order.bankTransactionReference || '—'}</td>
                          <td>{date(order.createdAt)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="um-paging">
              <span>{page?.total ?? 0} đơn · trang {pageNumber}</span>
              <div>
                <button disabled={pageNumber <= 1 || loading} onClick={() => setPageNumber(p => p - 1)}>Trước</button>
                <button disabled={!page || pageNumber * page.pageSize >= page.total || loading} onClick={() => setPageNumber(p => p + 1)}>Tiếp</button>
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === 'late' && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Lịch sử nạp VietQR</h2>
              <p>Chuyển khoản trễ được hiển thị để tra cứu. Xác nhận tiền cần tích hợp provider và không thể thực hiện thủ công tại đây.</p>
            </div>
          </div>
          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead>
                <tr><th>Đơn</th><th>Người dùng</th><th>Đơn dự kiến</th><th>Trạng thái</th><th>Chứng từ đã ghi nhận</th></tr>
              </thead>
              <tbody>
                {!late.length && <tr><td colSpan={5}>Không có giao dịch cần tra cứu.</td></tr>}
                {late.map(item => (
                  <tr key={item.id}>
                    <td><code>{item.id}</code></td>
                    <td><code>{item.userId}</code></td>
                    <td>{money(item.amountVnd)}</td>
                    <td><span className="um-status pending">{item.lateTransferResolution || item.status}</span></td>
                    <td>
                      {item.lateTransferReference
                        ? `${item.lateTransferReference} · ${money(item.lateTransferAmountVnd ?? 0)} · ${item.lateTransferEvidence || 'Không có ghi chú'}`
                        : 'Chưa có'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'audit' && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Nhật ký tài chính</h2>
              <p>500 bản ghi kiểm toán gần nhất từ hệ thống thanh toán và SePay Polling.</p>
            </div>
          </div>
          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead>
                <tr><th>Thời gian</th><th>Actor</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr>
              </thead>
              <tbody>
                {!audit.length && <tr><td colSpan={5}>Chưa có bản ghi.</td></tr>}
                {audit.map(row => (
                  <tr key={row.id}>
                    <td>{date(row.createdAt)}</td>
                    <td><code>{row.actorId}</code></td>
                    <td><code>{row.action}</code></td>
                    <td><code>{row.entityId}</code></td>
                    <td>{row.detail || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
