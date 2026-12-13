import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, CheckCircle2, Clock, Copy, Landmark, RefreshCw, ShieldCheck, Wallet as WalletIcon, XCircle } from 'lucide-react'
import { authenticatedFetch } from '../auth'
import { ErrorState, PageHeader, errorText, fmt, fmtDate } from './studentShared'

type Wallet = { id: string; balanceVnd: number; totalDepositedVnd: number; totalSpentVnd: number; currency: string }
type Transaction = { id: number; type: string; amountVnd: number; balanceAfterVnd: number; reference: string; description?: string | null; createdAt: string }
type Order = { id: string; purpose?: string; amountVnd: number; status: string; expiresAt: string; createdAt?: string; transferReference: string }
type Qr = { orderId: string; amountVnd: number; transferReference: string; expiresAt: string; bankBin?: string; accountNumber?: string; accountHolder?: string; qrImageUrl?: string; mode?: string; instructions?: string }
type PaymentMode = { mode: 'live' | string; provider?: string; topUpsEnabled: boolean; liveTopUpConfirmation: boolean }

const QUICK_AMOUNTS = [50000, 100000, 200000, 500000, 1000000]

const ORDER_STATUS_TEXT: Record<string, string> = {
  pending_payment: 'Chờ thanh toán',
  awaiting_verification: 'Đang xác nhận',
  confirmed: 'Thanh toán thành công',
  rejected: 'Cần đối soát',
  expired: 'Hết hạn',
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
      const [summary, ledger, ordersList] = await Promise.all([
        request<Wallet>('wallet'),
        request<{ items: Transaction[] }>('wallet/transactions?page=1&pageSize=30'),
        request<Order[]>('payments/orders').catch(() => []),
      ])
      setWallet(summary)
      setTransactions(ledger.items)
      setRecentOrders(ordersList)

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
      .catch(() => setPaymentMode({ mode: 'live', topUpsEnabled: false, liveTopUpConfirmation: false }))
  }, [])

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
          setNotice('Thanh toán thành công! Số dư ví đã được cập nhật.')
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
        setNotice('Thanh toán thành công! Số dư ví đã được cập nhật.')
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
    if (!paymentMode?.liveTopUpConfirmation) {
      setError('Dịch vụ nạp tiền chưa được kích hoạt. Vui lòng liên hệ quản trị viên.')
      return
    }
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
      setNotice('Đã gửi thông báo chuyển khoản. Số dư chỉ cộng sau khi SePay đối soát giao dịch thật thành công.')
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

  const liveReady = Boolean(paymentMode?.liveTopUpConfirmation)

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

          {liveReady ? (
            <section className="student-surface student-settings-card student-topup-card">
              <div className="student-section-head">
                <div>
                  <span className="student-section-icon"><Landmark size={17} /></span>
                  <div>
                    <h2>Nạp tiền vào ví</h2>
                    <p>Thanh toán được xác nhận tự động qua SePay. Vui lòng chuyển đúng số tiền và nội dung bắt đầu bằng SEVQR.</p>
                  </div>
                </div>
                <span className="student-mode-pill live">SePay LIVE</span>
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
                    {qr.qrImageUrl && (
                      <img
                        src={qr.qrImageUrl}
                        alt={`Mã VietQR cho đơn hàng ${order.id}`}
                        width="240"
                        height="240"
                      />
                    )}
                    <small>Mở ứng dụng ngân hàng và quét mã VietQR để điền sẵn số tiền &amp; nội dung.</small>
                  </div>

                  <div className="student-wallet-qr-details">
                    <div className="student-wallet-qr-head">
                      <h3>Thông tin chuyển khoản VietQR</h3>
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
                            ? 'Đang xác nhận giao dịch qua SePay. Hệ thống tự động kiểm tra mỗi 5 giây…'
                            : 'Hệ thống đang tự động kiểm tra giao dịch ngân hàng mỗi 5 giây…'}
                        </span>
                        <button type="button" className="cm-btn cm-btn-sm" disabled={checkingOrder} onClick={() => void checkOrderNow()}>
                          <RefreshCw size={13} className={checkingOrder ? 'spin' : ''} /> Kiểm tra ngay
                        </button>
                      </div>
                    )}

                    <div className="student-qr-actions">
                      {order.status === 'pending_payment' && (
                        <>
                          <button type="button" className="cm-btn" disabled={busy} onClick={() => void reportTransfer()}>
                            Tôi đã chuyển khoản
                          </button>
                          <button type="button" className="cm-btn" disabled={busy} onClick={() => void cancelOrder()}>
                            Hủy yêu cầu
                          </button>
                        </>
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
                    <p role="status">Dịch vụ nạp tiền chưa được kích hoạt. Vui lòng liên hệ quản trị viên.</p>
                  </div>
                </div>
                <span className="student-mode-pill off"><XCircle size={13} /> Chưa kích hoạt</span>
              </div>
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
