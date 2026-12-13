import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, CheckCircle2, Clock, Copy, Landmark, RefreshCw, ShieldCheck, Wallet as WalletIcon, XCircle } from 'lucide-react'
import { authenticatedFetch } from '../auth'
import QRCode from 'qrcode'
import { ErrorState, PageHeader, errorText, fmt, fmtDate } from './studentShared'

type Wallet = { id: string; balanceVnd: number; totalDepositedVnd: number; totalSpentVnd: number; currency: string }
type Transaction = { id: number; type: string; amountVnd: number; balanceAfterVnd: number; reference: string; description?: string | null; createdAt: string }
type Order = { id: string; purpose?: string; amountVnd: number; status: string; expiresAt: string; createdAt?: string; transferReference: string }
type Qr = { orderId: string; amountVnd: number; transferReference: string; expiresAt: string; bankBin?: string; accountNumber?: string; accountHolder?: string; qrImageUrl?: string; mode?: 'demo' | 'live'; simulated?: boolean; instructions?: string }
type Withdrawal = { id: string; amountVnd: number; bankName: string; accountNumber: string; accountHolder: string; status: 'processing' | 'succeeded' | 'failed' | 'unknown'; createdAt: string }
type PaymentMode = { mode: 'demo' | 'live'; provider?: string; topUpsEnabled: boolean; withdrawalsEnabled: boolean; livePayoutEnabled: boolean; liveTopUpConfirmation: boolean }

const QUICK_AMOUNTS = [50000, 100000, 200000, 500000, 1000000]

const ORDER_STATUS_TEXT: Record<string, string> = {
  pending_payment: 'Chờ thanh toán',
  awaiting_verification: 'Đang chờ kiểm tra',
  confirmed: 'Đã xác nhận',
  rejected: 'Bị từ chối',
  expired: 'Đã hết hạn',
  cancelled: 'Đã hủy',
}

async function request<T>(path: string, signal?: AbortSignal, init?: RequestInit): Promise<T> {
  const response = await authenticatedFetch(`/api/v1/${path}`, signal ?? AbortSignal.timeout(15000), init)
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null
    throw new Error(body?.detail || 'Không thể tải dữ liệu ví.')
  }
  return response.json() as Promise<T>
}

const vnd = (amount: number) => `${fmt(amount)} ₫`

export default function StudentWalletPage() {
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [recentOrders, setRecentOrders] = useState<Order[]>([])
  const [order, setOrder] = useState<Order | null>(null)
  const [qr, setQr] = useState<Qr | null>(null)
  const [amount, setAmount] = useState('50000')
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [idempotencyScope, setIdempotencyScope] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [checkingOrder, setCheckingOrder] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'credit' | 'debit'>('all')
  const [bankName, setBankName] = useState('Demo Bank')
  const [accountNumber, setAccountNumber] = useState('0000000000')
  const [accountHolder, setAccountHolder] = useState('NGUYEN VAN A')
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([])
  const [demoQrDataUrl, setDemoQrDataUrl] = useState('')
  const [paymentMode, setPaymentMode] = useState<PaymentMode | null>(null)

  const activeOrderId = order?.id
  const activeOrderStatus = order?.status

  const openOrderQr = useCallback(async (targetOrder: Order) => {
    setOrder(targetOrder)
    if (targetOrder.status === 'pending_payment' || targetOrder.status === 'awaiting_verification') {
      try {
        const details = await request<Qr>(`payments/orders/${encodeURIComponent(targetOrder.id)}/vietqr`)
        setQr(details)
      } catch {
        setQr(null)
      }
    } else {
      setQr(null)
    }
  }, [])

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [summary, ledger, ordersList, withdrawalRows] = await Promise.all([
        request<Wallet>('wallet'),
        request<{ items: Transaction[] }>('wallet/transactions?page=1&pageSize=30'),
        request<Order[]>('payments/orders').catch(() => []),
        request<Withdrawal[]>('payments/withdrawals').catch(() => []),
      ])
      setWallet(summary)
      setTransactions(ledger.items)
      setRecentOrders(ordersList)
      setWithdrawals(withdrawalRows)

      if (!activeOrderId) {
        const pendingTopup = ordersList.find(
          item => (item.purpose === 'wallet_topup' || !item.purpose) &&
            (item.status === 'pending_payment' || item.status === 'awaiting_verification'),
        )
        if (pendingTopup) {
          void openOrderQr(pendingTopup)
        }
      }
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setLoading(false)
    }
  }, [activeOrderId, openOrderQr])

  useEffect(() => { void reload() }, [reload])
  useEffect(() => {
    void request<PaymentMode>('payments/mode')
      .then(setPaymentMode)
      .catch(() => setPaymentMode({ mode: 'live', topUpsEnabled: false, withdrawalsEnabled: false, livePayoutEnabled: false, liveTopUpConfirmation: false }))
  }, [])

  useEffect(() => {
    if (qr?.mode !== 'demo' || !activeOrderId) {
      setDemoQrDataUrl('')
      return
    }
    void QRCode.toDataURL(`AITUTOR-DEMO|${activeOrderId}|${qr.amountVnd}|${qr.transferReference}`, { width: 240, margin: 2, errorCorrectionLevel: 'M' })
      .then(setDemoQrDataUrl)
      .catch(() => setDemoQrDataUrl(''))
  }, [qr?.mode, qr?.amountVnd, qr?.transferReference, activeOrderId])

  useEffect(() => {
    if (!activeOrderId || !['pending_payment', 'awaiting_verification'].includes(activeOrderStatus ?? '')) return
    const timer = window.setInterval(() => {
      void request<Order>(`payments/orders/${encodeURIComponent(activeOrderId)}`).then(next => {
        setOrder(next)
        if (['confirmed', 'expired', 'cancelled', 'rejected'].includes(next.status)) {
          setIdempotencyKey('')
          setIdempotencyScope('')
        }
        if (next.status === 'confirmed') {
          setNotice('Nạp tiền thành công! Số dư ví đã được cập nhật.')
          void reload()
        }
      }).catch(() => undefined)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [activeOrderId, activeOrderStatus, reload])

  async function checkOrderNow() {
    if (!order) return
    setCheckingOrder(true)
    setError('')
    try {
      const next = await request<Order>(`payments/orders/${encodeURIComponent(order.id)}`)
      setOrder(next)
      if (next.status === 'confirmed') {
        setNotice('Nạp tiền thành công! Số dư ví đã được cập nhật.')
        setIdempotencyKey('')
        setIdempotencyScope('')
        await reload()
      } else if (next.status === 'expired' || next.status === 'cancelled' || next.status === 'rejected') {
        setNotice(`Đơn hàng hiện ở trạng thái: ${ORDER_STATUS_TEXT[next.status] ?? next.status}.`)
        await reload()
      } else {
        setNotice('Hệ thống chưa ghi nhận giao dịch khớp mới. Vui lòng thử lại sau vài giây nếu bạn vừa chuyển khoản.')
      }
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setCheckingOrder(false)
    }
  }

  async function createTopup() {
    const value = Number(amount)
    if (!Number.isSafeInteger(value) || value <= 0) {
      setError('Nhập số tiền nguyên dương bằng VND.')
      return
    }
    const scope = String(value)
    const key = idempotencyScope === scope && idempotencyKey ? idempotencyKey : crypto.randomUUID()
    setIdempotencyKey(key)
    setIdempotencyScope(scope)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const created = await request<Order>('payments/orders', undefined, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify({ purpose: 'wallet_topup', amountVnd: value }),
      })
      setOrder(created)
      const details = await request<Qr>(`payments/orders/${encodeURIComponent(created.id)}/vietqr`)
      setQr(details)
      setRecentOrders(prev => [created, ...prev.filter(x => x.id !== created.id)])
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  async function reportTransfer() {
    if (!order) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const updated = await request<Order>(`payments/orders/${encodeURIComponent(order.id)}/report-transfer`, undefined, { method: 'POST' })
      setOrder(updated)
      setNotice('Đã gửi thông tin chuyển khoản. Số dư chỉ thay đổi sau khi hệ thống xác nhận thanh toán.')
      setIdempotencyKey('')
      setIdempotencyScope('')
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  async function cancelOrder() {
    if (!order) return
    setBusy(true)
    setError('')
    try {
      const updated = await request<Order>(`payments/orders/${encodeURIComponent(order.id)}/cancel`, undefined, { method: 'POST' })
      setOrder(updated)
      setNotice('Đơn nạp tiền đã được hủy.')
      setIdempotencyKey('')
      setIdempotencyScope('')
      await reload()
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  async function confirmDemoTopup() {
    if (!order || qr?.mode !== 'demo') return
    setBusy(true)
    setError('')
    try {
      const updated = await request<Order>(`payments/orders/${encodeURIComponent(order.id)}/demo-confirm`, undefined, { method: 'POST' })
      setOrder(updated)
      setNotice('Nạp tiền mô phỏng thành công. Không có giao dịch ngân hàng thật.')
      setIdempotencyKey('')
      setIdempotencyScope('')
      await reload()
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  async function requestWithdrawal() {
    const value = Number(amount)
    if (!Number.isSafeInteger(value) || value <= 0) {
      setError('Nhập số tiền nguyên dương bằng VND.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await request<Withdrawal>('payments/withdrawals', undefined, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ amountVnd: value, bankName, accountNumber, accountHolder }),
      })
      setNotice('Yêu cầu rút tiền Demo đã được tạo; tiền đang được giữ cho đến khi có kết quả chi trả xác định.')
      await reload()
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  async function simulatePayout(id: string, outcome: 'succeeded' | 'failed' | 'unknown') {
    setBusy(true)
    setError('')
    try {
      await request<Withdrawal>(`payments/withdrawals/${encodeURIComponent(id)}/demo-outcome`, undefined, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outcome }),
      })
      setNotice(outcome === 'unknown' ? 'Kết quả chưa xác định; tiền vẫn bị giữ.' : outcome === 'failed' ? 'Payout mô phỏng thất bại; tiền đã được trả lại ví.' : 'Payout mô phỏng thành công.')
      await reload()
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  async function copyValue(field: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedField(field)
      window.setTimeout(() => setCopiedField(current => (current === field ? null : current)), 1800)
    } catch {
      setError('Không thể sao chép tự động. Vui lòng chọn và sao chép thủ công.')
    }
  }

  const filteredTransactions = useMemo(
    () => (ledgerFilter === 'all' ? transactions : transactions.filter(item => item.type === ledgerFilter)),
    [ledgerFilter, transactions],
  )

  const qrImageSrc = qr?.mode === 'demo' ? demoQrDataUrl : qr?.qrImageUrl

  return (
    <div className="student-page">
      <PageHeader title="Ví học tập" description="Nạp tiền qua VietQR SePay, theo dõi đơn nạp và sổ cái giao dịch cá nhân." />
      {loading && <p role="status">Đang tải ví…</p>}
      {error && <p className="student-inline-error" role="alert">{error}</p>}
      {notice && <p className="student-wallet-notice" role="status"><CheckCircle2 size={15} /><span>{notice}</span></p>}

      {!loading && !error && wallet && (
        <>
          <section className="student-metrics" aria-label="Tổng quan ví">
            <div className="student-metric">
              <span className="student-metric-label">Số dư hiện tại<WalletIcon size={16} /></span>
              <strong>{vnd(wallet.balanceVnd)}</strong>
              <p>Sẵn sàng thanh toán khóa học &amp; gói học</p>
            </div>
            <div className="student-metric">
              <span className="student-metric-label">Đã nạp</span>
              <strong>{vnd(wallet.totalDepositedVnd)}</strong>
              <p>Tổng tiền ghi có hợp lệ</p>
            </div>
            <div className="student-metric">
              <span className="student-metric-label">Đã sử dụng</span>
              <strong>{vnd(wallet.totalSpentVnd)}</strong>
              <p>Học phí &amp; gói học tập</p>
            </div>
          </section>

          {paymentMode?.topUpsEnabled ? (
            <section className="student-surface student-settings-card student-topup-card">
              <div className="student-section-head">
                <div>
                  <span className="student-section-icon"><Landmark size={17} /></span>
                  <div>
                    <h2>Nạp tiền vào ví</h2>
                    <p>
                      {paymentMode.mode === 'demo'
                        ? 'Trong Demo, mã tham chiếu và xác nhận đều mô phỏng; không chuyển tiền thật.'
                        : paymentMode.liveTopUpConfirmation
                          ? 'Thanh toán được xác nhận tự động qua SePay API Polling. Chỉ chuyển đúng số tiền và nội dung.'
                          : 'Thanh toán LIVE chưa sẵn sàng.'}
                    </p>
                  </div>
                </div>
                <span className={`student-mode-pill ${paymentMode.mode === 'demo' ? 'demo' : paymentMode.liveTopUpConfirmation ? 'live' : 'off'}`}>
                  {paymentMode.mode === 'demo' ? 'Chế độ Demo' : paymentMode.liveTopUpConfirmation ? 'SePay Tự động (LIVE)' : 'Tạm khóa'}
                </span>
              </div>

              <div className="student-quick-amounts" role="group" aria-label="Chọn nhanh mệnh giá">
                {QUICK_AMOUNTS.map(preset => (
                  <button
                    key={preset}
                    type="button"
                    className={`student-amount-chip ${Number(amount) === preset ? 'active' : ''}`}
                    onClick={() => setAmount(String(preset))}
                  >
                    {vnd(preset)}
                  </button>
                ))}
              </div>

              <div className="student-topup-form-row">
                <label className="student-field">
                  Số tiền cần nạp (VND)
                  <input inputMode="numeric" type="number" min="1" step="1000" value={amount} onChange={event => setAmount(event.target.value)} />
                </label>
                <button type="button" className="cm-btn cm-btn-primary" disabled={busy} onClick={() => void createTopup()}>
                  {busy ? 'Đang tạo yêu cầu…' : 'Tạo mã VietQR nạp tiền'}
                </button>
              </div>

              {qr && order && (
                <div className="student-wallet-qr-panel" aria-live="polite">
                  <div className="student-wallet-qr-visual">
                    {qrImageSrc && (
                      <img
                        src={qrImageSrc}
                        alt={qr.mode === 'demo' ? `QR mô phỏng cho đơn Demo ${order.id}` : `Mã VietQR cho đơn hàng ${order.id}`}
                        width="240"
                        height="240"
                      />
                    )}
                    <small>
                      {qr.mode === 'demo'
                        ? 'Mã này chỉ chứa dữ liệu mô phỏng của AITutor; không gửi đến ngân hàng.'
                        : 'Mở ứng dụng ngân hàng và quét mã VietQR để điền sẵn số tiền & nội dung.'}
                    </small>
                  </div>

                  <div className="student-wallet-qr-details">
                    <div className="student-wallet-qr-head">
                      <h3>{qr.mode === 'demo' ? 'Mã nạp tiền Demo' : 'Thông tin chuyển khoản VietQR'}</h3>
                      <span className={`student-order-badge ${order.status}`}>
                        {ORDER_STATUS_TEXT[order.status] ?? order.status}
                      </span>
                    </div>

                    <dl className="student-transfer-dl">
                      <div>
                        <dt>Số tiền chính xác</dt>
                        <dd>
                          <strong>{vnd(qr.amountVnd)}</strong>
                          <button type="button" className="student-copy-btn" onClick={() => void copyValue('amount', String(qr.amountVnd))}>
                            {copiedField === 'amount' ? <><Check size={13} /> Đã sao chép</> : <><Copy size={13} /> Sao chép</>}
                          </button>
                        </dd>
                      </div>
                      {qr.mode !== 'demo' && (
                        <>
                          <div>
                            <dt>Ngân hàng / Chủ tài khoản</dt>
                            <dd><span>BIN {qr.bankBin} · {qr.accountHolder}</span></dd>
                          </div>
                          <div>
                            <dt>Số tài khoản nhận</dt>
                            <dd>
                              <code>{qr.accountNumber}</code>
                              {qr.accountNumber && (
                                <button type="button" className="student-copy-btn" onClick={() => void copyValue('account', qr.accountNumber!)}>
                                  {copiedField === 'account' ? <><Check size={13} /> Đã sao chép</> : <><Copy size={13} /> Sao chép</>}
                                </button>
                              )}
                            </dd>
                          </div>
                        </>
                      )}
                      <div>
                        <dt>Nội dung chuyển khoản</dt>
                        <dd>
                          <code className="student-transfer-ref">{qr.transferReference}</code>
                          <button type="button" className="student-copy-btn" onClick={() => void copyValue('ref', qr.transferReference)}>
                            {copiedField === 'ref' ? <><Check size={13} /> Đã sao chép</> : <><Copy size={13} /> Sao chép</>}
                          </button>
                        </dd>
                      </div>
                      <div>
                        <dt>Hạn thanh toán</dt>
                        <dd><span>{fmtDate(qr.expiresAt)}</span></dd>
                      </div>
                    </dl>

                    {['pending_payment', 'awaiting_verification'].includes(order.status) && (
                      <div className="student-polling-banner" role="status">
                        <Clock size={15} />
                        <span>
                          {order.status === 'awaiting_verification'
                            ? 'Đã ghi nhận báo chuyển khoản. Hệ thống SePay vẫn đang tự động đối soát mỗi 5 giây…'
                            : 'Hệ thống đang tự động kiểm tra giao dịch ngân hàng mỗi 5 giây…'}
                        </span>
                        <button type="button" className="cm-btn cm-btn-sm" disabled={checkingOrder} onClick={() => void checkOrderNow()}>
                          <RefreshCw size={13} className={checkingOrder ? 'spin' : ''} /> Kiểm tra ngay
                        </button>
                      </div>
                    )}

                    <div className="student-qr-actions">
                      {order.status === 'pending_payment' && qr.mode === 'demo' && (
                        <button type="button" className="cm-btn cm-btn-primary" disabled={busy} onClick={() => void confirmDemoTopup()}>
                          Xác nhận thanh toán mô phỏng
                        </button>
                      )}
                      {order.status === 'pending_payment' && qr.mode !== 'demo' && (
                        <button type="button" className="cm-btn" disabled={busy} onClick={() => void reportTransfer()}>
                          Tôi đã chuyển khoản
                        </button>
                      )}
                      {order.status === 'pending_payment' && (
                        <button type="button" className="cm-btn" disabled={busy} onClick={() => void cancelOrder()}>
                          Hủy yêu cầu
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <section className="student-surface student-settings-card">
              <div className="student-section-head">
                <div>
                  <span className="student-section-icon"><ShieldCheck size={17} /></span>
                  <div>
                    <h2>Nạp tiền</h2>
                    <p role="status">Nạp tiền LIVE đang tạm khóa vì SePay chưa được cấu hình xác nhận. Vui lòng thử lại sau.</p>
                  </div>
                </div>
                <span className="student-mode-pill off"><XCircle size={13} /> Chưa kích hoạt</span>
              </div>
            </section>
          )}

          {paymentMode?.withdrawalsEnabled && (
            <section className="student-surface student-settings-card">
              <h2>Rút tiền {withdrawals.some(x => x.id.startsWith('wd_')) ? 'Demo' : ''}</h2>
              <p>Demo chỉ ghi nhận trạng thái mô phỏng. LIVE payout chưa được kích hoạt.</p>
              <label className="student-field">Ngân hàng<input value={bankName} onChange={e => setBankName(e.target.value)} maxLength={80} /></label>
              <label className="student-field">Số tài khoản<input value={accountNumber} onChange={e => setAccountNumber(e.target.value)} maxLength={40} /></label>
              <label className="student-field">Chủ tài khoản<input value={accountHolder} onChange={e => setAccountHolder(e.target.value)} maxLength={120} /></label>
              <label className="student-field">Số tiền (VND)<input inputMode="numeric" type="number" min="1" step="1000" value={amount} onChange={event => setAmount(event.target.value)} /></label>
              <button type="button" className="cm-btn" disabled={busy} onClick={() => void requestWithdrawal()}>Tạo yêu cầu rút tiền</button>
              <ul>
                {withdrawals.map(w => (
                  <li key={w.id}>
                    {vnd(w.amountVnd)} · {w.bankName} · {w.status === 'unknown' || w.status === 'processing' ? 'Đang xử lý, tiền vẫn được giữ' : w.status === 'succeeded' ? 'Thành công (Demo)' : 'Thất bại (Demo)'}
                    {(w.status === 'processing' || w.status === 'unknown') && (
                      <div>
                        <button type="button" disabled={busy} onClick={() => void simulatePayout(w.id, 'succeeded')}>Mô phỏng thành công</button>
                        <button type="button" disabled={busy} onClick={() => void simulatePayout(w.id, 'failed')}>Mô phỏng thất bại</button>
                        <button type="button" disabled={busy} onClick={() => void simulatePayout(w.id, 'unknown')}>Chưa rõ kết quả</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {recentOrders.length > 0 && (
            <section className="student-surface">
              <div className="student-section-head">
                <div>
                  <div>
                    <h2>Đơn nạp tiền gần đây</h2>
                    <p>Chọn đơn đang chờ để mở lại mã VietQR thanh toán</p>
                  </div>
                </div>
              </div>
              <div className="student-order-list">
                {recentOrders.slice(0, 8).map(item => (
                  <div className="student-order-row" key={item.id}>
                    <div>
                      <strong>{vnd(item.amountVnd)} · <code>{item.transferReference}</code></strong>
                      <small>{item.createdAt ? fmtDate(item.createdAt) : ''} · Hạn {fmtDate(item.expiresAt)}</small>
                    </div>
                    <div className="student-order-row-right">
                      <span className={`student-order-badge ${item.status}`}>{ORDER_STATUS_TEXT[item.status] ?? item.status}</span>
                      {(item.status === 'pending_payment' || item.status === 'awaiting_verification') && item.id !== order?.id && (
                        <button type="button" className="cm-btn cm-btn-sm" onClick={() => void openOrderQr(item)}>
                          Mở mã QR
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="student-surface">
            <div className="student-section-head">
              <div>
                <div>
                  <h2>Lịch sử giao dịch</h2>
                  <p>30 giao dịch gần nhất trên sổ ví</p>
                </div>
              </div>
              <div className="student-ledger-controls">
                <div className="student-ledger-filters" role="group" aria-label="Lọc sổ ví">
                  {([['all', 'Tất cả'], ['credit', 'Tiền vào'], ['debit', 'Chi tiêu']] as const).map(([key, label]) => (
                    <button key={key} type="button" className={`cm-btn cm-btn-sm ${ledgerFilter === key ? 'active' : ''}`} onClick={() => setLedgerFilter(key)}>
                      {label}
                    </button>
                  ))}
                </div>
                <button type="button" className="cm-btn" onClick={() => void reload()}>Làm mới</button>
              </div>
            </div>
            {filteredTransactions.length === 0 ? (
              <p className="student-muted">Chưa có giao dịch phù hợp.</p>
            ) : (
              <div className="student-wallet-ledger">
                {filteredTransactions.map(item => (
                  <article key={item.id}>
                    <div>
                      <strong>{item.description || (item.type === 'credit' ? 'Nạp tiền' : 'Chi tiêu')}</strong>
                      <small>{fmtDate(item.createdAt)} · {item.reference}</small>
                    </div>
                    <b className={item.type === 'credit' ? 'credit' : 'debit'}>
                      {item.type === 'credit' ? '+' : '−'}{vnd(item.amountVnd)}
                    </b>
                    <span>Số dư sau giao dịch: {vnd(item.balanceAfterVnd)}</span>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {error && !wallet && <ErrorState message={error} retry={() => void reload()} />}
    </div>
  )
}
