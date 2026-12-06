import { useCallback, useEffect, useState } from 'react'
import { authenticatedFetch } from '../auth'
import { ErrorState, PageHeader, errorText, fmt, fmtDate } from './studentShared'

type Wallet = { id: string; balanceVnd: number; totalDepositedVnd: number; totalSpentVnd: number; currency: string }
type Transaction = { id: number; type: string; amountVnd: number; balanceAfterVnd: number; reference: string; description?: string | null; createdAt: string }
type Order = { id: string; amountVnd: number; status: string; expiresAt: string; transferReference: string }
type Qr = { orderId: string; amountVnd: number; transferReference: string; expiresAt: string; bankBin: string; accountNumber: string; accountHolder: string; qrImageUrl: string }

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
  const [order, setOrder] = useState<Order | null>(null)
  const [qr, setQr] = useState<Qr | null>(null)
  const [amount, setAmount] = useState('50000')
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [idempotencyScope, setIdempotencyScope] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [copied, setCopied] = useState(false)

  const reload = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [summary, ledger] = await Promise.all([
        request<Wallet>('wallet'),
        request<{ items: Transaction[] }>('wallet/transactions?page=1&pageSize=20'),
      ])
      setWallet(summary); setTransactions(ledger.items)
    } catch (reason) { setError(errorText(reason)) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void reload() }, [reload])

  async function createTopup() {
    const value = Number(amount)
    if (!Number.isSafeInteger(value) || value <= 0) { setError('Nhập số tiền nguyên dương bằng VND.'); return }
    const scope = String(value)
    const key = idempotencyScope === scope && idempotencyKey ? idempotencyKey : crypto.randomUUID()
    setIdempotencyKey(key); setIdempotencyScope(scope); setBusy(true); setError(''); setNotice('')
    try {
      const created = await request<Order>('payments/orders', undefined, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify({ purpose: 'wallet_topup', amountVnd: value }) })
      setOrder(created)
      const details = await request<Qr>(`payments/orders/${encodeURIComponent(created.id)}/vietqr`)
      setQr(details)
    } catch (reason) { setError(errorText(reason)) }
    finally { setBusy(false) }
  }

  async function reportTransfer() {
    if (!order) return
    setBusy(true); setError(''); setNotice('')
    try {
      const updated = await request<Order>(`payments/orders/${encodeURIComponent(order.id)}/report-transfer`, undefined, { method: 'POST' })
      setOrder(updated); setNotice('Đã gửi thông tin chuyển khoản. Số dư chỉ thay đổi sau khi hệ thống xác nhận thanh toán.')
      setIdempotencyKey(''); setIdempotencyScope('')
    } catch (reason) { setError(errorText(reason)) }
    finally { setBusy(false) }
  }

  async function cancelOrder() {
    if (!order) return
    setBusy(true); setError('')
    try {
      const updated = await request<Order>(`payments/orders/${encodeURIComponent(order.id)}/cancel`, undefined, { method: 'POST' })
      setOrder(updated); setNotice('Đơn nạp tiền đã được hủy.'); setIdempotencyKey(''); setIdempotencyScope('')
    } catch (reason) { setError(errorText(reason)) }
    finally { setBusy(false) }
  }

  async function copyReference() {
    if (!qr) return
    try { await navigator.clipboard.writeText(qr.transferReference); setCopied(true); window.setTimeout(() => setCopied(false), 1800) }
    catch { setError('Không thể sao chép tự động. Vui lòng chọn và sao chép nội dung chuyển khoản.') }
  }

  useEffect(() => {
    if (!order || !['pending_payment', 'awaiting_verification'].includes(order.status)) return
    const timer = window.setInterval(() => {
      void request<Order>(`payments/orders/${encodeURIComponent(order.id)}`).then(next => {
        setOrder(next)
        if (['confirmed', 'expired', 'cancelled', 'rejected'].includes(next.status)) { setIdempotencyKey(''); setIdempotencyScope('') }
        if (next.status === 'confirmed') { setNotice('Thanh toán đã được xác nhận.'); void reload() }
      }).catch(() => undefined)
    }, 8000)
    return () => window.clearInterval(timer)
  }, [order?.id, order?.status, reload])

  return <div className="student-page">
    <PageHeader title="Ví học tập" description="Theo dõi số dư và các giao dịch của bạn." />
    {loading && <p role="status">Đang tải ví…</p>}
    {error && <p className="student-inline-error" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!loading && !error && wallet && <>
      <section className="student-metrics" aria-label="Tổng quan ví">
        <div className="student-metric"><span className="student-metric-label">Số dư hiện tại</span><strong>{vnd(wallet.balanceVnd)}</strong><p>VND</p></div>
        <div className="student-metric"><span className="student-metric-label">Đã nạp</span><strong>{vnd(wallet.totalDepositedVnd)}</strong></div>
        <div className="student-metric"><span className="student-metric-label">Đã sử dụng</span><strong>{vnd(wallet.totalSpentVnd)}</strong></div>
      </section>
      <section className="student-surface student-settings-card">
        <h2>Nạp tiền qua VietQR</h2>
        <p>Khoản nạp sẽ được cộng vào ví sau khi quản trị viên đối soát giao dịch.</p>
        <label className="student-field">Số tiền (VND)<input inputMode="numeric" type="number" min="1" step="1000" value={amount} onChange={event => setAmount(event.target.value)} /></label>
        <button type="button" className="cm-btn cm-btn-primary" disabled={busy} onClick={() => void createTopup()}>{busy ? 'Đang tạo yêu cầu…' : 'Tạo yêu cầu nạp tiền'}</button>
        {qr && order && <div className="student-wallet-qr" aria-live="polite">
          <h3>Chuyển khoản theo thông tin đơn hàng</h3>
          <p>Trạng thái: <strong>{order.status === 'confirmed' ? 'Đã xác nhận' : order.status === 'awaiting_verification' ? 'Đang chờ kiểm tra' : order.status === 'expired' ? 'Đã hết hạn' : order.status === 'cancelled' ? 'Đã hủy' : 'Chờ thanh toán'}</strong></p>
          <p>Số tiền chính xác: <strong>{vnd(qr.amountVnd)}</strong></p>
          <p>Ngân hàng: {qr.bankBin} · Tài khoản: {qr.accountNumber} · {qr.accountHolder}</p>
          <p>Nội dung chuyển khoản: <strong>{qr.transferReference}</strong> <button type="button" className="cm-btn" onClick={() => void copyReference()}>{copied ? 'Đã sao chép' : 'Sao chép'}</button></p>
          <p>Hạn thanh toán: {fmtDate(qr.expiresAt)}</p>
          <img src={qr.qrImageUrl} alt={`Mã VietQR cho đơn hàng ${order.id}`} width="240" height="240" />
          {order.status === 'pending_payment' && <button type="button" className="cm-btn" disabled={busy} onClick={() => void reportTransfer()}>Tôi đã chuyển khoản</button>}
          {order.status === 'pending_payment' && <button type="button" className="cm-btn" disabled={busy} onClick={() => void cancelOrder()}>Hủy yêu cầu</button>}
          {order.status === 'awaiting_verification' && <p role="status">Đang chờ quản trị viên đối soát. Chưa cộng tiền vào ví.</p>}
        </div>}
      </section>
      <section className="student-surface">
        <div className="student-section-head"><div><div><h2>Lịch sử giao dịch</h2><p>20 giao dịch gần nhất</p></div></div><button type="button" className="cm-btn" onClick={() => void reload()}>Làm mới</button></div>
        {transactions.length === 0 ? <p className="student-muted">Chưa có giao dịch.</p> : <div className="student-wallet-ledger">{transactions.map(item => <article key={item.id}><div><strong>{item.description || (item.type === 'credit' ? 'Nạp tiền' : 'Chi tiêu')}</strong><small>{fmtDate(item.createdAt)} · {item.reference}</small></div><b className={item.type === 'credit' ? 'credit' : 'debit'}>{item.type === 'credit' ? '+' : '−'}{vnd(item.amountVnd)}</b><span>Số dư sau giao dịch: {vnd(item.balanceAfterVnd)}</span></article>)}</div>}
      </section>
    </>}
    {error && !wallet && <ErrorState message={error} retry={() => void reload()} />}
  </div>
}
