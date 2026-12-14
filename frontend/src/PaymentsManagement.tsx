import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, Landmark, Lock, PauseCircle, PlayCircle, RefreshCw, ShieldCheck, Unlink, X, XCircle } from 'lucide-react'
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
  connected?: boolean
  pollingEnabled: boolean
  tokenConfigured?: boolean
  tokenDecryptionFailed?: boolean
  bankAccountId?: string | null
  bankName?: string | null
  bankBin?: string | null
  accountHolder?: string | null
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
type SePayDiscoveredAccount = {
  id: string
  accountNumber: string
  accountHolderName: string
  bankShortName: string
  bankFullName: string
  bankBin: string
  active: boolean
}
type Discrepancy = { id: string; userId: string; balance: number; ledger: number }
type ReconciliationResult = { count?: number; discrepancies?: Discrepancy[] } | null

const money = (n: number) => `${new Intl.NumberFormat('vi-VN').format(n)} ₫`
const date = (value: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))

const ORDER_STATUS_META: Record<string, { label: string; tone: 'completed' | 'pending' | 'rejected' | 'muted' }> = {
  confirmed: { label: 'Đã xác nhận', tone: 'completed' },
  pending_payment: { label: 'Chờ thanh toán', tone: 'pending' },
  awaiting_verification: { label: 'Đang xác nhận', tone: 'pending' },
  rejected: { label: 'Cần đối soát', tone: 'rejected' },
  expired: { label: 'Hết hạn', tone: 'muted' },
  cancelled: { label: 'Đã hủy', tone: 'muted' },
}

function formatPollingError(code?: string | null): string | null {
  if (!code) return null
  if (code === 'invalid_token') return 'API Token hết hiệu lực hoặc không hợp lệ. Vui lòng thay đổi API Token và kiểm tra lại kết nối.'
  if (code === 'rate_limited') return 'SePay đang giới hạn tần suất truy vấn. Hệ thống sẽ tự động thử lại sau ít phút.'
  if (code === 'provider_error') return 'Không kết nối được tới SePay API. Kiểm tra lại kết nối Internet hoặc API Token.'
  if (code === 'transfer_time_in_future') return 'Có giao dịch có mốc thời gian vượt quá hiện tại; hệ thống đang giữ lại để đối soát tiếp.'
  if (code === 'settlement_error') return 'Có lỗi khi đối soát giao dịch vào ví; đơn sẽ được tự động thử lại ở chu kỳ sau.'
  return 'Đồng bộ SePay gặp sự cố tạm thời. Vui lòng thử kiểm tra kết nối lại.'
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await authenticatedFetch(`/api/v1/${path}`, AbortSignal.timeout(20000), init)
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
  const [notice, setNotice] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [lastLoadedAt, setLastLoadedAt] = useState<string | null>(null)
  const [tab, setTab] = useState<'overview' | 'orders' | 'late' | 'wallets' | 'refunds' | 'audit'>('overview')
  const [summary, setSummary] = useState<{ total: number; pending: number; confirmed: number; rejected: number } | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)

  // SePay configuration form state (token is never persisted in browser storage).
  const [apiTokenInput, setApiTokenInput] = useState('')
  const [changingToken, setChangingToken] = useState(false)
  const [discoveredAccounts, setDiscoveredAccounts] = useState<SePayDiscoveredAccount[]>([])
  const [selectedAccountId, setSelectedAccountId] = useState('')
  const [manualAccountHolder, setManualAccountHolder] = useState('')
  const [manualBankBin, setManualBankBin] = useState('')
  const [manualAccountNumber, setManualAccountNumber] = useState('')
  const [manualBankName, setManualBankName] = useState('')
  const [sePayBusy, setSePayBusy] = useState(false)
  const [sePayError, setSePayError] = useState('')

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
      if (providerStatus.bankAccountId && !selectedAccountId) {
        setSelectedAccountId(providerStatus.bankAccountId)
      }
      if (bank && !manualAccountHolder) {
        setManualAccountHolder(bank.accountHolder || '')
        setManualBankBin(bank.bankBin || '')
        setManualAccountNumber(bank.accountNumber || '')
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không tải được dữ liệu tài chính.')
    } finally {
      setLoading(false)
    }
  }, [manualAccountHolder, pageNumber, search, selectedAccountId, status])

  useEffect(() => { void reload() }, [reload])

  useEffect(() => {
    if (!autoRefresh) return
    const timer = window.setInterval(() => { void reload() }, 15000)
    return () => window.clearInterval(timer)
  }, [autoRefresh, reload])

  function applySelectedAccount(acc: SePayDiscoveredAccount) {
    setSelectedAccountId(acc.id)
    setManualAccountNumber(acc.accountNumber)
    setManualBankBin(acc.bankBin)
    setManualAccountHolder(acc.accountHolderName)
    setManualBankName(acc.bankShortName || acc.bankFullName)
  }

  async function testSePayConnection() {
    setSePayBusy(true)
    setSePayError('')
    setNotice('')
    try {
      const payload = apiTokenInput.trim() ? { apiToken: apiTokenInput.trim() } : {}
      const result = await api<{ ok: boolean; accounts: SePayDiscoveredAccount[] }>('payments/admin/sepay/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      setDiscoveredAccounts(result.accounts)
      if (result.accounts.length > 0) {
        const preferred = result.accounts.find(a => a.id === selectedAccountId)
          ?? result.accounts.find(a => a.bankShortName.toLowerCase().includes('vietin'))
          ?? result.accounts[0]
        applySelectedAccount(preferred)
        setNotice(`Kết nối SePay thành công. Đã tìm thấy ${result.accounts.length} tài khoản ngân hàng.`)
      } else {
        setNotice('Kết nối SePay thành công nhưng chưa có tài khoản ngân hàng nào được liên kết trên SePay.')
      }
    } catch (reason) {
      setSePayError(reason instanceof Error ? reason.message : 'Không kiểm tra được kết nối SePay.')
    } finally {
      setSePayBusy(false)
    }
  }

  async function saveAndActivateSePay() {
    setSePayBusy(true)
    setSePayError('')
    setNotice('')
    try {
      const updated = await api<ProviderStatus>('payments/admin/sepay/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiToken: apiTokenInput.trim() || undefined,
          bankAccountId: selectedAccountId,
          accountNumber: manualAccountNumber.trim(),
          bankBin: manualBankBin.trim(),
          bankName: manualBankName.trim(),
          accountHolder: manualAccountHolder.trim(),
          enabled: true,
        }),
      })
      setProvider(updated)
      setApiTokenInput('')
      setChangingToken(false)
      setNotice('Đã lưu cấu hình bảo mật và kích hoạt thanh toán SePay LIVE.')
      window.setTimeout(() => { void reload() }, 1800)
    } catch (reason) {
      setSePayError(reason instanceof Error ? reason.message : 'Chưa lưu được cấu hình SePay.')
    } finally {
      setSePayBusy(false)
    }
  }

  async function toggleSePay(enabled: boolean) {
    setSePayBusy(true)
    setSePayError('')
    setNotice('')
    try {
      const updated = await api<ProviderStatus>('payments/admin/sepay/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      })
      setProvider(updated)
      setNotice(enabled ? 'Đã kích hoạt thanh toán SePay LIVE.' : 'Đã tạm dừng thanh toán SePay. Các đơn chờ vẫn được bảo toàn.')
      window.setTimeout(() => { void reload() }, 1200)
    } catch (reason) {
      setSePayError(reason instanceof Error ? reason.message : 'Không thể thay đổi trạng thái thanh toán.')
    } finally {
      setSePayBusy(false)
    }
  }

  async function disconnectSePay() {
    if (!window.confirm('Ngắt kết nối SePay sẽ xóa API Token đã lưu và tắt nạp tiền trực tuyến. Tiếp tục?')) return
    setSePayBusy(true)
    setSePayError('')
    setNotice('')
    try {
      const updated = await api<ProviderStatus>('payments/admin/sepay/connection', { method: 'DELETE' })
      setProvider(updated)
      setApiTokenInput('')
      setDiscoveredAccounts([])
      setSelectedAccountId('')
      setChangingToken(false)
      setNotice('Đã ngắt kết nối SePay và xóa API Token khỏi máy Local.')
      await reload()
    } catch (reason) {
      setSePayError(reason instanceof Error ? reason.message : 'Không thể ngắt kết nối SePay.')
    } finally {
      setSePayBusy(false)
    }
  }

  const connectionState = useMemo(() => {
    if (!provider) return { label: 'Đang kiểm tra', tone: 'muted' as const }
    if (provider.tokenDecryptionFailed || provider.lastError === 'invalid_token') {
      return { label: 'API Token hết hiệu lực hoặc không hợp lệ', tone: 'rejected' as const }
    }
    if (!provider.connected) return { label: 'Chưa kết nối', tone: 'muted' as const }
    if (provider.liveTopUpConfirmation) return { label: 'Thanh toán đang hoạt động', tone: 'completed' as const }
    if (provider.pollingEnabled) return { label: 'Đã kết nối · Đang xác minh đồng bộ', tone: 'pending' as const }
    return { label: 'Thanh toán đang tạm dừng', tone: 'pending' as const }
  }, [provider])

  const discrepancies = Array.isArray(reconciliation?.discrepancies) ? reconciliation.discrepancies : []
  const reconciledWalletCount = typeof reconciliation?.count === 'number' ? reconciliation.count : null
  const formattedPollingError = formatPollingError(provider?.lastError)
  const showTokenInput = !provider?.tokenConfigured || changingToken

  return (
    <div className="admin-page finance-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">TÀI CHÍNH &amp; SEPAY LIVE LOCAL</div>
          <h1>Tài chính</h1>
          <p>Kết nối SePay API Polling, quản lý tài khoản VietinBank nhận tiền, theo dõi giao dịch và đối chiếu sổ ví.</p>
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

      {lastLoadedAt && <div className="finance-sync-meta">Cập nhật lúc {date(lastLoadedAt)}{autoRefresh ? ' · Đang tự động làm mới mỗi 15 giây' : ''}</div>}
      {error && <p className="error-banner" role="alert">{error}</p>}
      {notice && <p className="um-notice" role="status"><CheckCircle2 size={15} /><span>{notice}</span></p>}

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
              { label: 'Cần đối soát', value: summary?.rejected, hint: 'Giao dịch lệch hoặc bị từ chối' },
            ].map(item => (
              <article className="metric" key={item.label}>
                <span className="metric-label">{item.label}</span>
                <strong className="metric-value">{item.value == null ? '—' : new Intl.NumberFormat('vi-VN').format(item.value)}</strong>
                <p>{item.hint}</p>
              </article>
            ))}
          </section>

          <div className="finance-overview-grid">
            <section className="panel finance-card sepay-connect-card">
              <div className="panel-header">
                <div className="sepay-card-title">
                  <span className="sepay-card-icon"><Landmark size={18} /></span>
                  <div>
                    <h2>Kết nối SePay</h2>
                    <p>Thanh toán trực tiếp trên AITutor</p>
                  </div>
                </div>
                <span className="sepay-live-pill">LIVE</span>
              </div>

              <div className="sepay-form-body">
                {showTokenInput ? (
                  <label className="sepay-field">
                    <span>API Token LIVE</span>
                    <div className="sepay-token-input-wrap">
                      <input
                        type="password"
                        autoComplete="off"
                        value={apiTokenInput}
                        onChange={e => setApiTokenInput(e.target.value)}
                        placeholder={provider?.tokenConfigured ? 'Nhập API Token LIVE mới để thay thế' : 'Dán API Token SePay LIVE'}
                      />
                      <Lock size={15} />
                    </div>
                  </label>
                ) : (
                  <div className="sepay-saved-token-row">
                    <div>
                      <span>API Token LIVE</span>
                      <strong>Đã mã hóa &amp; lưu an toàn trên máy Local</strong>
                    </div>
                    <button type="button" className="um-btn-secondary" onClick={() => setChangingToken(true)}>
                      Thay đổi API Token
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="sepay-test-btn"
                  disabled={sePayBusy || (showTokenInput && !apiTokenInput.trim() && !provider?.tokenConfigured)}
                  onClick={() => void testSePayConnection()}
                >
                  {sePayBusy ? 'Đang kiểm tra kết nối…' : 'Kiểm tra kết nối'}
                </button>

                {discoveredAccounts.length > 0 && (
                  <label className="sepay-field">
                    <span>Ngân hàng nhận tiền (từ SePay)</span>
                    <select
                      className="sepay-bank-select"
                      value={selectedAccountId}
                      onChange={e => {
                        const found = discoveredAccounts.find(a => a.id === e.target.value)
                        if (found) applySelectedAccount(found)
                      }}
                    >
                      {discoveredAccounts.map(acc => (
                        <option key={acc.id} value={acc.id}>
                          {(acc.bankShortName || acc.bankFullName || `BIN ${acc.bankBin}`)} · {acc.accountNumber} · {acc.accountHolderName || 'Chưa có tên chủ TK'}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {(discoveredAccounts.length > 0 || provider?.connected) && (
                  <div className="sepay-bank-details-grid">
                    <label className="sepay-field">
                      <span>Chủ tài khoản</span>
                      <input
                        value={manualAccountHolder}
                        onChange={e => setManualAccountHolder(e.target.value)}
                        placeholder="Ví dụ: NGUYEN VAN A"
                      />
                    </label>
                    <label className="sepay-field">
                      <span>Số tài khoản</span>
                      <input
                        value={manualAccountNumber}
                        onChange={e => setManualAccountNumber(e.target.value)}
                        placeholder="Số tài khoản nhận tiền"
                      />
                    </label>
                    <label className="sepay-field">
                      <span>Mã BIN ngân hàng</span>
                      <input
                        value={manualBankBin}
                        onChange={e => setManualBankBin(e.target.value)}
                        placeholder="Ví dụ: 970415 (VietinBank)"
                      />
                    </label>
                  </div>
                )}

                {sePayError && (
                  <div className="um-error finance-inline-alert-flush" role="alert">
                    <AlertTriangle size={15} />
                    <span>{sePayError}</span>
                  </div>
                )}

                <p className="sepay-security-note">
                  <ShieldCheck size={15} />
                  <span>API Token được mã hóa bằng Windows DPAPI và lưu bảo mật trên máy Local.</span>
                </p>

                <button
                  type="button"
                  className="sepay-primary-btn"
                  disabled={sePayBusy || !selectedAccountId || !manualAccountNumber.trim() || !manualBankBin.trim() || !manualAccountHolder.trim()}
                  onClick={() => void saveAndActivateSePay()}
                >
                  Lưu và kích hoạt thanh toán
                </button>

                {provider?.connected && (
                  <div className="sepay-secondary-actions">
                    {provider.pollingEnabled ? (
                      <button type="button" className="um-btn-secondary" disabled={sePayBusy} onClick={() => void toggleSePay(false)}>
                        <PauseCircle size={14} /> Tạm dừng thanh toán
                      </button>
                    ) : (
                      <button type="button" className="um-btn-secondary" disabled={sePayBusy} onClick={() => void toggleSePay(true)}>
                        <PlayCircle size={14} /> Kích hoạt thanh toán
                      </button>
                    )}
                    <button type="button" className="um-btn-secondary danger" disabled={sePayBusy} onClick={() => void disconnectSePay()}>
                      <Unlink size={14} /> Ngắt kết nối
                    </button>
                  </div>
                )}
              </div>
            </section>

            <div className="finance-right-stack">
              <section className="panel finance-card">
                <div className="panel-header">
                  <div>
                    <h2>Trạng thái kết nối &amp; Đồng bộ</h2>
                    <p>SePay API Polling chu kỳ 30 giây, tự động đối soát giao dịch vào.</p>
                  </div>
                  <span className={`um-status ${connectionState.tone}`}>{connectionState.label}</span>
                </div>

                <div className="finance-checklist">
                  <div className="finance-check-item">
                    <span>Trạng thái kết nối</span>
                    <strong>
                      {provider?.connected
                        ? <><CheckCircle2 size={14} className="finance-ok" /> Đã kết nối</>
                        : <><XCircle size={14} className="finance-off" /> Chưa kết nối</>}
                    </strong>
                  </div>
                  <div className="finance-check-item">
                    <span>Ngân hàng nhận tiền</span>
                    <strong>
                      {bankAccount
                        ? `${provider?.bankName ? `${provider.bankName} · ` : ''}${bankAccount.accountHolder} (BIN ${bankAccount.bankBin})`
                        : 'Chưa cấu hình'}
                    </strong>
                  </div>
                  <div className="finance-check-item">
                    <span>Số tài khoản</span>
                    <strong>{provider?.expectedAccountMasked ? <code>{provider.expectedAccountMasked}</code> : 'Chưa cấu hình'}</strong>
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
                    <span>{formattedPollingError}</span>
                  </div>
                )}
              </section>

              <section className="panel finance-card">
                <div className="panel-header">
                  <div>
                    <h2><ShieldCheck size={16} /> Đối chiếu số dư ví</h2>
                    <p>So sánh số dư ví hiện tại với tổng sổ cái giao dịch; màn hình chỉ đọc.</p>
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
                    <table className="cm-table finance-reconcile-table">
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
              <p>Đơn nạp ví là khoản phải trả cho người dùng cho đến khi được sử dụng. Nhấn vào từng dòng để xem chi tiết.</p>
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
                <table className="cm-table finance-orders-table">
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
                        <tr key={order.id} className="clickable" onClick={() => setSelectedOrder(order)}>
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

      {selectedOrder && (
        <div className="um-modal-backdrop" onClick={() => setSelectedOrder(null)}>
          <section className="um-modal" role="dialog" aria-modal="true" aria-label="Chi tiết giao dịch" onClick={e => e.stopPropagation()}>
            <header>
              <div>
                <h2>Chi tiết giao dịch</h2>
                <p>Thông tin chỉ đọc để tra cứu và đối chiếu.</p>
              </div>
              <button type="button" className="icon-button" aria-label="Đóng" onClick={() => setSelectedOrder(null)}><X size={18} /></button>
            </header>
            <div className="um-form">
              <dl className="finance-refund-fields">
                <dt>Mã đơn</dt><dd><code>{selectedOrder.id}</code></dd>
                <dt>Người dùng</dt><dd><code>{selectedOrder.userId}</code></dd>
                <dt>Số tiền</dt><dd><strong>{money(selectedOrder.amountVnd)}</strong></dd>
                <dt>Mã chuyển khoản</dt><dd><code>{selectedOrder.transferReference}</code></dd>
                <dt>Trạng thái</dt><dd>{ORDER_STATUS_META[selectedOrder.status]?.label ?? selectedOrder.status}</dd>
                <dt>Tham chiếu ngân hàng</dt><dd>{selectedOrder.bankTransactionReference || '—'}</dd>
                <dt>Ngày tạo</dt><dd>{date(selectedOrder.createdAt)}</dd>
                <dt>Hạn thanh toán</dt><dd>{selectedOrder.expiresAt ? date(selectedOrder.expiresAt) : '—'}</dd>
              </dl>
            </div>
          </section>
        </div>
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
            <table className="cm-table finance-late-table">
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
            <table className="cm-table finance-audit-table">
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
