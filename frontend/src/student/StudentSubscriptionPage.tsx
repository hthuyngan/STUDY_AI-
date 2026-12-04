import { useEffect, useState } from 'react'
import { authenticatedFetch } from '../auth'
import { planBenefits, subscriptionRequest, subscriptionStatus, type Plan, type StudentSubscription } from '../subscriptionApi'
import { ErrorState, PageHeader, errorText, fmt, fmtDate, useResource } from './studentShared'

export default function StudentSubscriptionPage() {
  const { state, reload } = useResource(async signal => {
    const [current, plans, wallet, purchases] = await Promise.all([
      subscriptionRequest<StudentSubscription>('me', signal),
      subscriptionRequest<Plan[]>('plans', signal),
      authenticatedFetch('/api/v1/wallet', signal).then(async response => { if (!response.ok) throw new Error('Không thể tải số dư ví.'); return response.json() as Promise<{ balanceVnd: number }> }),
      subscriptionRequest<{ id: string; planId: string; paymentMethod: string; amountVnd: number; purchasedAt: string }[]>('purchases', signal),
    ])
    return { current, plans, wallet, purchases }
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [qr, setQr] = useState<{ id: string; amountVnd: number; transferReference: string; expiresAt: string; bankBin: string; accountNumber: string; accountHolder: string; qrImageUrl: string; status: string } | null>(null)
  const [checkoutBusy, setCheckoutBusy] = useState(false)

  useEffect(() => {
    if (!qr || !['pending_payment', 'awaiting_verification'].includes(qr.status)) return
    const timer = window.setInterval(() => {
      void authenticatedFetch(`/api/v1/payments/orders/${encodeURIComponent(qr.id)}`, AbortSignal.timeout(12000)).then(async response => {
        if (!response.ok) return
        const updated = await response.json() as { status: string }
        setQr(current => current?.id === qr.id ? { ...current, status: updated.status } : current)
        if (updated.status === 'confirmed') { setSuccess('Thanh toán đã được xác nhận và gói đã được kích hoạt.'); reload() }
      }).catch(() => undefined)
    }, 8000)
    return () => window.clearInterval(timer)
  }, [qr?.id, qr?.status, reload])

  async function purchase(plan: Plan, method: 'wallet' | 'vietqr') {
    setCheckoutBusy(true); setError(''); setSuccess(''); setQr(null)
    const key = crypto.randomUUID()
    try {
      const response = await authenticatedFetch(method === 'wallet' ? '/api/v1/subscriptions/purchases/wallet' : '/api/v1/payments/orders', AbortSignal.timeout(20000), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify(method === 'wallet' ? { planId: plan.id } : { purpose: 'subscription', planId: plan.id }),
      })
      if (!response.ok) { const body = await response.json().catch(() => null) as { detail?: string } | null; throw new Error(body?.detail || 'Không thể tạo yêu cầu mua gói.') }
      const result = await response.json() as { id: string; status?: string }
      if (method === 'wallet') { setSuccess('Đăng ký đã được ghi nhận theo số dư ví.'); reload(); return }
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
  const pending = data?.current.requests.some(item => item.status === 'pending')
  const name = (id: string) => data?.plans.find(plan => plan.id === id)?.name ?? id
  return <div className="student-page">
    <PageHeader title="Gói học tập" description="Theo dõi hạn mức AI và gửi yêu cầu đổi gói." />
    {state.kind === 'loading' && <p role="status">Đang tải gói học tập…</p>}
    {state.kind === 'error' && <ErrorState message={state.message} retry={reload} />}
    {error && <p className="student-inline-error" role="alert">{error}</p>}
    {success && <p role="status">{success}</p>}
    {data && <>
      <section className="student-surface student-settings-card">
        <h2>Gói hiện tại · {data.current.plan.name}</h2>
        <p>Còn {fmt(data.current.remaining)} / {fmt(data.current.plan.dailyAiRequestLimit)} lượt AI hôm nay. Lượt được làm mới lúc 00:00 UTC.</p>
        {planBenefits(data.current.plan).length > 0 && <ul>{planBenefits(data.current.plan).map((benefit, index) => <li key={index}>{benefit}</li>)}</ul>}
        {data.current.subscription?.expiresAt && <p>Hết hạn {fmtDate(data.current.subscription.expiresAt)}</p>}
      </section>
      <section className="student-surface student-settings-card">
        <h2>Các gói có thể đăng ký</h2>
        <p>Số dư ví: {fmt(data.wallet.balanceVnd)} ₫</p>
        {data.current.plan.id !== 'free' && data.current.subscription?.status === 'active' && data.current.subscription.expiresAt && <p>Gói hiện tại có hiệu lực đến {fmtDate(data.current.subscription.expiresAt)}. Chính sách gia hạn và đổi gói chưa được thiết lập, nên hệ thống không cho mua chồng gói.</p>}
        {pending && <p>Bạn có một yêu cầu đang chờ duyệt.</p>}
        {data.plans.filter(plan => plan.id !== 'free').map(plan => <article key={plan.id}>
          <h3>{plan.name}</h3>
          <p>{fmt(plan.priceVndMonthly)} ₫/tháng · {fmt(plan.dailyAiRequestLimit)} lượt AI/ngày</p>
          <ul>{planBenefits(plan).map((benefit, index) => <li key={index}>{benefit}</li>)}</ul>
          <button className="cm-btn cm-btn-primary" disabled={checkoutBusy || pending || (data.current.plan.id !== 'free' && data.current.subscription?.status === 'active')} onClick={() => void purchase(plan, 'wallet')}>Thanh toán bằng ví</button>{' '}
          <button className="cm-btn" disabled={checkoutBusy || pending || (data.current.plan.id !== 'free' && data.current.subscription?.status === 'active')} onClick={() => void purchase(plan, 'vietqr')}>Chuyển khoản VietQR</button>
          <button className="cm-btn cm-btn-primary" disabled={busy || pending || plan.id === data.current.plan.id} onClick={() => void request(plan.id)}>
            {plan.id === data.current.plan.id ? 'Đang sử dụng' : 'Yêu cầu gói ' + plan.name}
          </button>
        </article>)}
        {!data.plans.some(plan => plan.id !== 'free') && <p>Hiện chưa có gói nâng cấp.</p>}
      </section>
      {qr && <section className="student-surface student-wallet-qr" aria-live="polite"><h2>Thanh toán gói qua VietQR</h2><p>Trạng thái: {qr.status === 'awaiting_verification' ? 'Đang chờ đối soát' : qr.status === 'confirmed' ? 'Đã xác nhận' : qr.status}</p><p>Giá gói: <strong>{fmt(qr.amountVnd)} ₫</strong></p><p>Ngân hàng: {qr.bankBin} · Tài khoản: {qr.accountNumber} · {qr.accountHolder}</p><p>Nội dung chuyển khoản: <strong>{qr.transferReference}</strong></p><p>Hạn thanh toán: {fmtDate(qr.expiresAt)}</p><img src={qr.qrImageUrl} alt="Mã VietQR thanh toán gói" width="240" height="240" /><p>Gói chỉ được kích hoạt sau khi khoản thanh toán được quản trị viên xác nhận.</p>{qr.status === 'pending_payment' && <button type="button" className="cm-btn cm-btn-primary" disabled={checkoutBusy} onClick={() => void reportSubscriptionTransfer()}>Tôi đã chuyển khoản</button>}</section>}
      <section className="student-surface student-settings-card">
        <h2>Lịch sử mua gói</h2>
        {data.purchases.length ? <ul>{data.purchases.map(item => <li key={item.id}>{name(item.planId)} · {fmt(item.amountVnd)} ₫ · {item.paymentMethod === 'wallet' ? 'Ví học tập' : 'VietQR'} · {fmtDate(item.purchasedAt)}</li>)}</ul> : <p>Chưa có giao dịch mua gói.</p>}
      </section>
      <section className="student-surface student-settings-card">
        <h2>Yêu cầu đã gửi</h2>
        {data.current.requests.length ? <ul>{data.current.requests.map(item => <li key={item.id}>{name(item.planId)} · {subscriptionStatus[item.status] ?? item.status} · {fmtDate(item.createdAt)}</li>)}</ul> : <p>Bạn chưa gửi yêu cầu.</p>}
        <h2>Lịch sử thay đổi</h2>
        {data.current.history.length ? <ul>{data.current.history.map(item => <li key={item.id}>{subscriptionStatus[item.action] ?? item.action} · {name(item.fromPlanId)} → {name(item.toPlanId)} · {fmtDate(item.createdAt)}</li>)}</ul> : <p>Chưa có thay đổi gói.</p>}
      </section>
    </>}
  </div>
}
