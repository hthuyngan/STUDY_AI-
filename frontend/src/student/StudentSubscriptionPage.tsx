import { useEffect, useRef, useState } from 'react'
import { authenticatedFetch } from '../auth'
import { planBenefits, subscriptionRequest, subscriptionStatus, type Plan, type StudentSubscription, type SubscriptionPurchase, type Page } from '../subscriptionApi'
import { ErrorState, PageHeader, errorText, fmt, fmtDate, useResource } from './studentShared'

export default function StudentSubscriptionPage() {
  const [recordsPage, setRecordsPage] = useState(1)
  const [purchasesPage, setPurchasesPage] = useState(1)
  const pageSize = 10
  const { state, reload } = useResource(async signal => {
    const [current, plans, wallet, purchases] = await Promise.all([
      subscriptionRequest<StudentSubscription>(`me?page=${recordsPage}&pageSize=${pageSize}`, signal),
      subscriptionRequest<Plan[]>('plans', signal),
      authenticatedFetch('/api/v1/wallet', signal).then(async response => { if (!response.ok) throw new Error('Không thể tải số dư ví.'); return response.json() as Promise<{ balanceVnd: number }> }),
      subscriptionRequest<Page<SubscriptionPurchase>>(`purchases?page=${purchasesPage}&pageSize=${pageSize}`, signal),
    ])
    return { current, plans, wallet, purchases }
  }, [recordsPage, purchasesPage])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [qr, setQr] = useState<{ id: string; amountVnd: number; transferReference: string; expiresAt: string; bankBin: string; accountNumber: string; accountHolder: string; qrImageUrl: string; status: string } | null>(null)
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [pendingOrderId, setPendingOrderId] = useState('')
  const checkoutIdempotency = useRef<{ scope: string; key: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void authenticatedFetch('/api/v1/payments/orders', controller.signal).then(async response => {
      if (!response.ok) return
      const orders = await response.json() as { id: string; purpose: string; status: string }[]
      const existing = orders.find(order => order.purpose === 'subscription' && ['pending_payment', 'awaiting_verification'].includes(order.status))
      if (!existing || controller.signal.aborted) return
      setPendingOrderId(existing.id)
      const detailsResponse = await authenticatedFetch(`/api/v1/payments/orders/${encodeURIComponent(existing.id)}/vietqr`, controller.signal)
      if (!detailsResponse.ok) return
      const details = await detailsResponse.json() as Omit<NonNullable<typeof qr>, 'status'>
      setQr({ ...details, status: existing.status })
    }).catch(() => undefined)
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!pendingOrderId) return
    const timer = window.setInterval(() => {
      void authenticatedFetch(`/api/v1/payments/orders/${encodeURIComponent(pendingOrderId)}`, AbortSignal.timeout(12000)).then(async response => {
        if (!response.ok) return
        const updated = await response.json() as { status: string }
        setQr(current => current?.id === pendingOrderId ? { ...current, status: updated.status } : current)
        if (['confirmed', 'expired', 'cancelled', 'rejected'].includes(updated.status)) {
          setPendingOrderId(''); checkoutIdempotency.current = null
          if (updated.status === 'confirmed') { setSuccess('Thanh toán đã được xác nhận và gói đã được kích hoạt.'); reload() }
        }
      }).catch(() => undefined)
    }, 8000)
    return () => window.clearInterval(timer)
  }, [pendingOrderId, reload])

  async function purchase(plan: Plan, method: 'wallet' | 'vietqr') {
    setCheckoutBusy(true); setError(''); setSuccess(''); setQr(null)
    const scope = `${method}:${plan.id}`
    if (checkoutIdempotency.current?.scope !== scope) checkoutIdempotency.current = { scope, key: crypto.randomUUID() }
    const key = checkoutIdempotency.current.key
    try {
      const response = await authenticatedFetch(method === 'wallet' ? '/api/v1/subscriptions/purchases/wallet' : '/api/v1/payments/orders', AbortSignal.timeout(20000), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify(method === 'wallet' ? { planId: plan.id } : { purpose: 'subscription', planId: plan.id }),
      })
      if (!response.ok) { const body = await response.json().catch(() => null) as { detail?: string } | null; throw new Error(body?.detail || 'Không thể tạo yêu cầu mua gói.') }
      const result = await response.json() as { id: string; status?: string }
      if (method === 'wallet') { checkoutIdempotency.current = null; setSuccess('Đăng ký đã được ghi nhận theo số dư ví.'); reload(); return }
      setPendingOrderId(result.id)
      const qrResponse = await authenticatedFetch(`/api/v1/payments/orders/${encodeURIComponent(result.id)}/vietqr`, AbortSignal.timeout(15000))
      if (!qrResponse.ok) throw new Error('Đơn hàng đã được tạo nhưng thông tin VietQR chưa tải được. Hãy tải lại trang và kiểm tra đơn hàng.')
      const details = await qrResponse.json() as Omit<NonNullable<typeof qr>, 'status'>
      setQr({ ...details, status: 'pending_payment' })
    } catch (err) { setError(errorText(err)) }
    finally { setCheckoutBusy(false) }
  }

  async function reportSubscriptionTransfer() {
    if (!qr) return
    setCheckoutBusy(true); setError('')
    try {
      const response = await authenticatedFetch(`/api/v1/payments/orders/${encodeURIComponent(qr.id)}/report-transfer`, AbortSignal.timeout(15000), { method: 'POST' })
      if (!response.ok) { const body = await response.json().catch(() => null) as { detail?: string } | null; throw new Error(body?.detail || 'Chưa gửi được thông tin chuyển khoản.') }
      setQr({ ...qr, status: 'awaiting_verification' }); setSuccess('Đang chờ đối soát. Gói sẽ được kích hoạt sau khi thanh toán được xác nhận.')
    } catch (err) { setError(errorText(err)) }
    finally { setCheckoutBusy(false) }
  }

  async function cancelSubscriptionOrder() {
    if (!qr) return
    setCheckoutBusy(true); setError('')
    try {
      const response = await authenticatedFetch(`/api/v1/payments/orders/${encodeURIComponent(qr.id)}/cancel`, AbortSignal.timeout(15000), { method: 'POST' })
      if (!response.ok) { const body = await response.json().catch(() => null) as { detail?: string } | null; throw new Error(body?.detail || 'Chưa hủy được đơn thanh toán.') }
      const updated = await response.json() as { status: string }
      setQr({ ...qr, status: updated.status }); setPendingOrderId(''); checkoutIdempotency.current = null; setSuccess('Đơn thanh toán đã được hủy.')
    } catch (err) { setError(errorText(err)) }
    finally { setCheckoutBusy(false) }
  }

  async function request(planId: string) {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await subscriptionRequest('requests', AbortSignal.timeout(12000), { planId })
      setSuccess('Đã gửi yêu cầu. Bạn có thể theo dõi trạng thái bên dưới.')
      reload()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const data = state.kind === 'ready' ? state.data : null
  const pending = data?.current.requests.items.some(item => item.status === 'pending')
  const name = (id: string) => data?.plans.find(plan => plan.id === id)?.name ?? id
  return <div className="student-page">
    <PageHeader title="Gói học tập" description="Theo dõi hạn mức AI và gửi yêu cầu đổi gói." />
    {state.kind === 'loading' && <p role="status">Đang tải gói học tập…</p>}
    {state.kind === 'error' && <ErrorState message={state.message} retry={reload} />}
    {error && <p className="student-inline-error" role="alert">{error}</p>}
    {success && <p role="status">{success}</p>}
    {data && <>
      <section className="student-surface student-settings-card student-current-plan">
        <h2>Gói hiện tại · {data.current.plan.name}</h2>
        <p>Còn {fmt(data.current.remaining)} / {fmt(data.current.plan.dailyAiRequestLimit)} lượt AI hôm nay. Lượt được làm mới lúc 00:00 UTC.</p>
        {planBenefits(data.current.plan).length > 0 && <ul>{planBenefits(data.current.plan).map((benefit, index) => <li key={index}>{benefit}</li>)}</ul>}
        {data.current.subscription?.expiresAt && <p>Hết hạn {fmtDate(data.current.subscription.expiresAt)}</p>}
      </section>
      <section className="student-surface student-settings-card student-plans-section">
        <h2>Các gói có thể đăng ký</h2>
        <p>Số dư ví: {fmt(data.wallet.balanceVnd)} ₫</p>
        {data.current.plan.id !== 'free' && data.current.subscription?.status === 'active' && data.current.subscription.expiresAt && <p>Gói hiện tại có hiệu lực đến {fmtDate(data.current.subscription.expiresAt)}. Chính sách gia hạn và đổi gói chưa được thiết lập, nên hệ thống không cho mua chồng gói.</p>}
        {pending && <p>Bạn có một yêu cầu đang chờ duyệt.</p>}
        <div className="student-plan-grid">{data.plans.filter(plan => plan.id !== 'free').map(plan => {
          const isCurrent = plan.id === data.current.plan.id
          const currentSubscription = data.current.plan.id !== 'free' && data.current.subscription?.status === 'active'
          const walletInsufficient = data.wallet.balanceVnd < plan.priceVndMonthly
          const checkoutDisabled = checkoutBusy || pending || Boolean(pendingOrderId) || currentSubscription
          return <article className={`student-plan-card${isCurrent ? ' current' : ''}`} key={plan.id}>
          <div className="student-plan-card-heading"><div><h3>{plan.name}</h3><p className="student-plan-price">{fmt(plan.priceVndMonthly)} ₫<span> / tháng</span></p></div>{plan.id === data.current.plan.id && <span className="student-plan-badge">Đang sử dụng</span>}</div>
          <p className="student-plan-quota">{fmt(plan.dailyAiRequestLimit)} lượt AI mỗi ngày</p>
          <ul className="student-plan-benefits">{planBenefits(plan).map((benefit, index) => <li key={index}>{benefit}</li>)}</ul>
          <div className="student-plan-actions"><button className="cm-btn cm-btn-primary" disabled={checkoutDisabled || walletInsufficient} onClick={() => void purchase(plan, 'wallet')}>{checkoutBusy ? 'Đang xử lý…' : walletInsufficient ? 'Không đủ số dư ví' : 'Thanh toán bằng ví'}</button>
          <button className="cm-btn" disabled={checkoutDisabled} onClick={() => void purchase(plan, 'vietqr')}>{checkoutBusy ? 'Đang xử lý…' : 'Chuyển khoản VietQR'}</button>
          <button className="cm-btn" disabled={busy || pending || plan.id === data.current.plan.id} onClick={() => void request(plan.id)}>
            {plan.id === data.current.plan.id ? 'Đang sử dụng' : 'Yêu cầu gói ' + plan.name}
          </button></div>
        </article>
        })}</div>
        {!data.plans.some(plan => plan.id !== 'free') && <p>Hiện chưa có gói nâng cấp.</p>}
      </section>
      {qr && <section className="student-surface student-wallet-qr" aria-live="polite"><h2>Thanh toán gói qua VietQR</h2><p>Trạng thái: {qr.status === 'awaiting_verification' ? 'Đang chờ đối soát' : qr.status === 'confirmed' ? 'Đã xác nhận' : qr.status === 'expired' ? 'Đã hết hạn' : qr.status === 'cancelled' ? 'Đã hủy' : qr.status}</p><p>Giá gói: <strong>{fmt(qr.amountVnd)} ₫</strong></p><p>Ngân hàng: {qr.bankBin} · Tài khoản: {qr.accountNumber} · {qr.accountHolder}</p><p>Nội dung chuyển khoản: <strong>{qr.transferReference}</strong> <button type="button" className="cm-btn" onClick={() => void navigator.clipboard.writeText(qr.transferReference).catch(() => setError('Không thể sao chép. Vui lòng chọn và sao chép nội dung chuyển khoản.'))}>Sao chép</button></p><p>Hạn thanh toán: {fmtDate(qr.expiresAt)}</p><img src={qr.qrImageUrl} alt="Mã VietQR thanh toán gói" width="240" height="240" /><p>Gói chỉ được kích hoạt sau khi khoản thanh toán được quản trị viên xác nhận.</p>{qr.status === 'pending_payment' && <><button type="button" className="cm-btn cm-btn-primary" disabled={checkoutBusy} onClick={() => void reportSubscriptionTransfer()}>Tôi đã chuyển khoản</button><button type="button" className="cm-btn" disabled={checkoutBusy} onClick={() => void cancelSubscriptionOrder()}>Hủy đơn</button></>}</section>}
      <section className="student-surface student-settings-card">
        <h2>Lịch sử mua gói</h2>
        {data.purchases.items.length ? <ul>{data.purchases.items.map(item => <li key={item.id}>{name(item.planId)} · {fmt(item.amountVnd)} ₫ · {item.paymentMethod === 'wallet' ? 'Ví học tập' : 'VietQR'} · {fmtDate(item.purchasedAt)}</li>)}</ul> : <p>{data.purchases.total ? 'Không có giao dịch trên trang này.' : 'Chưa có giao dịch mua gói.'}</p>}
        <div className="student-pagination" aria-label="Phân trang lịch sử mua gói"><span>Trang {data.purchases.page}/{Math.max(Number.isFinite(data.purchases.totalPages) ? data.purchases.totalPages : 0, 1)} · {fmt(data.purchases.total)} giao dịch</span><button type="button" className="cm-btn cm-btn-sm" disabled={data.purchases.page <= 1 || state.kind === 'loading'} onClick={() => setPurchasesPage(value => Math.max(1, value - 1))}>Trước</button><button type="button" className="cm-btn cm-btn-sm" disabled={state.kind === 'loading' || data.purchases.page >= (Number.isFinite(data.purchases.totalPages) ? Math.max(data.purchases.totalPages, 1) : 1)} onClick={() => setPurchasesPage(value => value + 1)}>Tiếp</button></div>
      </section>
      <section className="student-surface student-settings-card">
        <h2>Yêu cầu đã gửi</h2>
        {data.current.requests.items.length ? <ul>{data.current.requests.items.map(item => <li key={item.id}>{name(item.planId)} · {subscriptionStatus[item.status] ?? item.status} · {fmtDate(item.createdAt)}</li>)}</ul> : <p>{data.current.requests.total ? 'Không có yêu cầu trên trang này.' : 'Bạn chưa gửi yêu cầu.'}</p>}
        <div className="student-pagination" aria-label="Phân trang yêu cầu đăng ký"><span>Trang {data.current.requests.page}/{Math.max(Number.isFinite(data.current.requests.totalPages) ? data.current.requests.totalPages : 0, 1)} · {fmt(data.current.requests.total)} yêu cầu</span><button type="button" className="cm-btn cm-btn-sm" disabled={data.current.requests.page <= 1 || state.kind === 'loading'} onClick={() => setRecordsPage(value => Math.max(1, value - 1))}>Trước</button><button type="button" className="cm-btn cm-btn-sm" disabled={state.kind === 'loading' || data.current.requests.page >= (Number.isFinite(data.current.requests.totalPages) ? Math.max(data.current.requests.totalPages, 1) : 1)} onClick={() => setRecordsPage(value => value + 1)}>Tiếp</button></div>
        <h2>Lịch sử thay đổi</h2>
        {data.current.history.items.length ? <ul>{data.current.history.items.map(item => <li key={item.id}>{subscriptionStatus[item.action] ?? item.action} · {name(item.fromPlanId)} → {name(item.toPlanId)} · {fmtDate(item.createdAt)}</li>)}</ul> : <p>{data.current.history.total ? 'Không có thay đổi trên trang này.' : 'Chưa có thay đổi gói.'}</p>}
        <div className="student-pagination" aria-label="Phân trang lịch sử đăng ký"><span>Trang {data.current.history.page}/{Math.max(Number.isFinite(data.current.history.totalPages) ? data.current.history.totalPages : 0, 1)} · {fmt(data.current.history.total)} thay đổi</span><button type="button" className="cm-btn cm-btn-sm" disabled={data.current.history.page <= 1 || state.kind === 'loading'} onClick={() => setRecordsPage(value => Math.max(1, value - 1))}>Trước</button><button type="button" className="cm-btn cm-btn-sm" disabled={state.kind === 'loading' || data.current.history.page >= (Number.isFinite(data.current.history.totalPages) ? Math.max(data.current.history.totalPages, 1) : 1)} onClick={() => setRecordsPage(value => value + 1)}>Tiếp</button></div>
      </section>
    </>}
  </div>
}
