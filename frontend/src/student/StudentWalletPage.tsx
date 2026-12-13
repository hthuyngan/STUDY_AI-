import { useCallback, useEffect, useState } from 'react'
import { authenticatedFetch } from '../auth'
import QRCode from 'qrcode'
import { ErrorState, PageHeader, errorText, fmt, fmtDate } from './studentShared'

type Wallet = { id: string; balanceVnd: number; totalDepositedVnd: number; totalSpentVnd: number; currency: string }
type Transaction = { id: number; type: string; amountVnd: number; balanceAfterVnd: number; reference: string; description?: string | null; createdAt: string }
type Order = { id: string; amountVnd: number; status: string; expiresAt: string; transferReference: string }
type Qr = { orderId: string; amountVnd: number; transferReference: string; expiresAt: string; bankBin?: string; accountNumber?: string; accountHolder?: string; qrImageUrl?: string; mode?: 'demo' | 'live'; simulated?: boolean; instructions?: string }
type Withdrawal = { id: string; amountVnd: number; bankName: string; accountNumber: string; accountHolder: string; status: 'processing' | 'succeeded' | 'failed' | 'unknown'; createdAt: string }
type PaymentMode = { mode: 'demo' | 'live'; topUpsEnabled: boolean; withdrawalsEnabled: boolean; livePayoutEnabled: boolean; liveTopUpConfirmation: boolean }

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
  const [bankName, setBankName] = useState('Demo Bank')
  const [accountNumber, setAccountNumber] = useState('0000000000')
  const [accountHolder, setAccountHolder] = useState('NGUYEN VAN A')
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([])
  const [demoQrDataUrl, setDemoQrDataUrl] = useState('')
  const [paymentMode, setPaymentMode] = useState<PaymentMode | null>(null)
  const activeOrderId = order?.id
  const activeOrderStatus = order?.status

  const reload = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [summary, ledger, withdrawalRows] = await Promise.all([
        request<Wallet>('wallet'),
        request<{ items: Transaction[] }>('wallet/transactions?page=1&pageSize=20'),
        request<Withdrawal[]>('payments/withdrawals').catch(() => []),
      ])
      setWallet(summary); setTransactions(ledger.items); setWithdrawals(withdrawalRows)
    } catch (reason) { setError(errorText(reason)) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void reload() }, [reload])
  useEffect(() => { void request<PaymentMode>('payments/mode').then(setPaymentMode).catch(() => setPaymentMode({ mode: 'live', topUpsEnabled: false, withdrawalsEnabled: false, livePayoutEnabled: false, liveTopUpConfirmation: false })) }, [])
  useEffect(() => {
    if (qr?.mode !== 'demo' || !activeOrderId) { setDemoQrDataUrl(''); return }
    void QRCode.toDataURL(`AITUTOR-DEMO|${activeOrderId}|${qr.amountVnd}|${qr.transferReference}`, { width: 240, margin: 2, errorCorrectionLevel: 'M' }).then(setDemoQrDataUrl).catch(() => setDemoQrDataUrl(''))
  }, [qr?.mode, qr?.amountVnd, qr?.transferReference, activeOrderId])

  useEffect(() => {
    if (!order || (order.status !== 'pending_payment' && order.status !== 'awaiting_verification')) return
    const timer = window.setInterval(() => {
      void request<Order>(`payments/orders/${encodeURIComponent(order.id)}`).then(updated => {
        setOrder(updated)
        if (updated.status === 'confirmed') {
          setNotice('Nạp tiền thành công! Số dư ví đã được cập nhật.')
          void reload()
        }
      }).catch(() => {})
    }, 5000)
    return () => window.clearInterval(timer)
  }, [order, reload])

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

  async function confirmDemoTopup() {
    if (!order || qr?.mode !== 'demo') return
    setBusy(true); setError('')
    try { const updated = await request<Order>(`payments/orders/${encodeURIComponent(order.id)}/demo-confirm`, undefined, { method: 'POST' }); setOrder(updated); setNotice('Nạp tiền mô phỏng thành công. Không có giao dịch ngân hàng thật.'); setIdempotencyKey(''); setIdempotencyScope(''); await reload() }
    catch (reason) { setError(errorText(reason)) } finally { setBusy(false) }
  }

  async function requestWithdrawal() {
    const value = Number(amount)
    if (!Number.isSafeInteger(value) || value <= 0) { setError('Nhập số tiền nguyên dương bằng VND.'); return }
    setBusy(true); setError('')
    try { await request<Withdrawal>('payments/withdrawals', undefined, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ amountVnd: value, bankName, accountNumber, accountHolder }) }); setNotice('Yêu cầu rút tiền Demo đã được tạo; tiền đang được giữ cho đến khi có kết quả chi trả xác định.'); await reload() }
    catch (reason) { setError(errorText(reason)) } finally { setBusy(false) }
  }

  async function simulatePayout(id: string, outcome: 'succeeded' | 'failed' | 'unknown') {
    setBusy(true); setError('')
    try { await request<Withdrawal>(`payments/withdrawals/${encodeURIComponent(id)}/demo-outcome`, undefined, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ outcome }) }); setNotice(outcome === 'unknown' ? 'Kết quả chưa xác định; tiền vẫn bị giữ.' : outcome === 'failed' ? 'Payout mô phỏng thất bại; tiền đã được trả lại ví.' : 'Payout mô phỏng thành công.'); await reload() }
    catch (reason) { setError(errorText(reason)) } finally { setBusy(false) }
  }

  async function copyReference() {
    if (!qr) return
    try { await navigator.clipboard.writeText(qr.transferReference); setCopied(true); window.setTimeout(() => setCopied(false), 1800) }
    catch { setError('Không thể sao chép tự động. Vui lòng chọn và sao chép nội dung chuyển khoản.') }
  }

  useEffect(() => {
    if (!activeOrderId || !['pending_payment', 'awaiting_verification'].includes(activeOrderStatus ?? '')) return
    const timer = window.setInterval(() => {
      void request<Order>(`payments/orders/${encodeURIComponent(activeOrderId)}`).then(next => {
        setOrder(next)
        if (['confirmed', 'expired', 'cancelled', 'rejected'].includes(next.status)) { setIdempotencyKey(''); setIdempotencyScope('') }
        if (next.status === 'confirmed') { setNotice('Thanh toán đã được xác nhận.'); void reload() }
      }).catch(() => undefined)
    }, 8000)
    return () => window.clearInterval(timer)
  }, [activeOrderId, activeOrderStatus, reload])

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
      {paymentMode?.topUpsEnabled ? <section className="student-surface student-settings-card">
        <h2>Nạp tiền</h2>
        <p>{paymentMode.mode === 'demo' ? 'Trong Demo, mã tham chiếu và xác nhận đều mô phỏng; không chuyển tiền thật.' : paymentMode.liveTopUpConfirmation ? 'Thanh toán được xác nhận tự động qua SePay. Chỉ chuyển đúng số tiền và nội dung cho đơn hàng.' : 'Thanh toán LIVE chưa sẵn sàng.'}</p>
        <label className="student-field">Số tiền (VND)<input inputMode="numeric" type="number" min="1" step="1000" value={amount} onChange={event => setAmount(event.target.value)} /></label>
        <button type="button" className="cm-btn cm-btn-primary" disabled={busy} onClick={() => void createTopup()}>{busy ? 'Đang tạo yêu cầu…' : 'Tạo yêu cầu nạp tiền'}</button>
        {qr && order && <div className="student-wallet-qr" aria-live="polite">
          <h3>{qr.mode === 'demo' ? 'Mã nạp tiền Demo' : 'Chuyển khoản theo thông tin đơn hàng'}</h3>
          {qr.mode === 'demo' && <>{demoQrDataUrl && <img src={demoQrDataUrl} alt={`QR mô phỏng cho đơn Demo ${order.id}`} width="240" height="240" />}<small>Mã này chỉ chứa dữ liệu mô phỏng của AITutor; không gửi đến ngân hàng.</small></>}
          <p>Trạng thái: <strong>{order.status === 'confirmed' ? 'Đã xác nhận' : order.status === 'awaiting_verification' ? 'Đang chờ kiểm tra' : order.status === 'expired' ? 'Đã hết hạn' : order.status === 'cancelled' ? 'Đã hủy' : 'Chờ thanh toán'}</strong></p>
          <p>Số tiền chính xác: <strong>{vnd(qr.amountVnd)}</strong></p>
          {qr.mode !== 'demo' && <p>Ngân hàng: {qr.bankBin} · Tài khoản: {qr.accountNumber} · {qr.accountHolder}</p>}
          <p>Nội dung chuyển khoản: <strong>{qr.transferReference}</strong> <button type="button" className="cm-btn" onClick={() => void copyReference()}>{copied ? 'Đã sao chép' : 'Sao chép'}</button></p>
          <p>Hạn thanh toán: {fmtDate(qr.expiresAt)}</p>
          {qr.qrImageUrl && <img src={qr.qrImageUrl} alt={`Mã VietQR cho đơn hàng ${order.id}`} width="240" height="240" />}
          {order.status === 'pending_payment' && qr.mode === 'demo' && <button type="button" className="cm-btn cm-btn-primary" disabled={busy} onClick={() => void confirmDemoTopup()}>Xác nhận thanh toán mô phỏng</button>}
          {order.status === 'pending_payment' && qr.mode !== 'demo' && <button type="button" className="cm-btn" disabled={busy} onClick={() => void reportTransfer()}>Tôi đã chuyển khoản</button>}
          {order.status === 'pending_payment' && <button type="button" className="cm-btn" disabled={busy} onClick={() => void cancelOrder()}>Hủy yêu cầu</button>}
          {order.status === 'awaiting_verification' && <p role="status">Đang chờ quản trị viên đối soát. Chưa cộng tiền vào ví.</p>}
        </div>}
      </section> : <section className="student-surface student-settings-card"><h2>Nạp tiền</h2><p role="status">Nạp tiền LIVE đang tạm khóa vì SePay chưa được cấu hình xác nhận. Vui lòng thử lại sau.</p></section>}
      {paymentMode?.withdrawalsEnabled && <section className="student-surface student-settings-card">
        <h2>Rút tiền {withdrawals.some(x => x.id.startsWith('wd_')) ? 'Demo' : ''}</h2>
        <p>Demo chỉ ghi nhận trạng thái mô phỏng. LIVE payout chưa được kích hoạt.</p>
        <label className="student-field">Ngân hàng<input value={bankName} onChange={e => setBankName(e.target.value)} maxLength={80} /></label>
        <label className="student-field">Số tài khoản<input value={accountNumber} onChange={e => setAccountNumber(e.target.value)} maxLength={40} /></label>
        <label className="student-field">Chủ tài khoản<input value={accountHolder} onChange={e => setAccountHolder(e.target.value)} maxLength={120} /></label>
        <label className="student-field">Số tiền (VND)<input inputMode="numeric" type="number" min="1" step="1000" value={amount} onChange={event => setAmount(event.target.value)} /></label>
        <button type="button" className="cm-btn" disabled={busy} onClick={() => void requestWithdrawal()}>Tạo yêu cầu rút tiền</button>
        <ul>{withdrawals.map(w => <li key={w.id}>{vnd(w.amountVnd)} · {w.bankName} · {w.status === 'unknown' || w.status === 'processing' ? 'Đang xử lý, tiền vẫn được giữ' : w.status === 'succeeded' ? 'Thành công (Demo)' : 'Thất bại (Demo)'}{(w.status === 'processing' || w.status === 'unknown') && <div><button type="button" disabled={busy} onClick={() => void simulatePayout(w.id, 'succeeded')}>Mô phỏng thành công</button><button type="button" disabled={busy} onClick={() => void simulatePayout(w.id, 'failed')}>Mô phỏng thất bại</button><button type="button" disabled={busy} onClick={() => void simulatePayout(w.id, 'unknown')}>Chưa rõ kết quả</button></div>}</li>)}</ul>
      </section>}
      <section className="student-surface">
        <div className="student-section-head"><div><div><h2>Lịch sử giao dịch</h2><p>20 giao dịch gần nhất</p></div></div><button type="button" className="cm-btn" onClick={() => void reload()}>Làm mới</button></div>
        {transactions.length === 0 ? <p className="student-muted">Chưa có giao dịch.</p> : <div className="student-wallet-ledger">{transactions.map(item => <article key={item.id}><div><strong>{item.description || (item.type === 'credit' ? 'Nạp tiền' : 'Chi tiêu')}</strong><small>{fmtDate(item.createdAt)} · {item.reference}</small></div><b className={item.type === 'credit' ? 'credit' : 'debit'}>{item.type === 'credit' ? '+' : '−'}{vnd(item.amountVnd)}</b><span>Số dư sau giao dịch: {vnd(item.balanceAfterVnd)}</span></article>)}</div>}
      </section>
    </>}
    {error && !wallet && <ErrorState message={error} retry={() => void reload()} />}
  </div>
}
