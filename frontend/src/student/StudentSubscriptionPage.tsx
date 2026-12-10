import { useRef, useState } from 'react'
import { authenticatedFetch } from '../auth'
import { planBenefits, subscriptionRequest, subscriptionStatus, type Plan, type StudentSubscription, type SubscriptionPurchase, type Page } from '../subscriptionApi'
import { ErrorState, PageHeader, errorText, fmt, fmtDate, useResource } from './studentShared'

export default function StudentSubscriptionPage({ openWallet }: { openWallet: () => void }) {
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
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [checkoutBusy, setCheckoutBusy] = useState(false)

  async function purchase(plan: Plan) {
    setCheckoutBusy(true); setError(''); setSuccess('')
    const key = crypto.randomUUID()
    try {
      const response = await authenticatedFetch('/api/v1/subscriptions/purchases/wallet', AbortSignal.timeout(20000), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify({ planId: plan.id }),
      })
      if (!response.ok) { const body = await response.json().catch(() => null) as { detail?: string } | null; throw new Error(body?.detail || 'Không thể tạo yêu cầu mua gói.') }
      setSuccess('Đăng ký đã được ghi nhận theo số dư ví.')
      reload()
    } catch (err) { setError(errorText(err)) }
    finally { setCheckoutBusy(false) }
  }

  const data = state.kind === 'ready' ? state.data : null
  const name = (id: string) => data?.plans.find(plan => plan.id === id)?.name ?? id
  return <div className="student-page">
    <PageHeader title="Gói học tập" description="Theo dõi quyền lợi và mua gói bằng số dư ví." />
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
        <div className="student-plan-grid">{data.plans.filter(plan => plan.id !== 'free').map(plan => {
          const isCurrent = plan.id === data.current.plan.id
          const currentSubscription = data.current.plan.id !== 'free' && data.current.subscription?.status === 'active'
          const walletInsufficient = data.wallet.balanceVnd < plan.priceVndMonthly
          const checkoutDisabled = checkoutBusy || currentSubscription
          return <article className={`student-plan-card${isCurrent ? ' current' : ''}`} key={plan.id}>
          <div className="student-plan-card-heading"><div><h3>{plan.name}</h3><p className="student-plan-price">{fmt(plan.priceVndMonthly)} ₫<span> / tháng</span></p></div>{plan.id === data.current.plan.id && <span className="student-plan-badge">Đang sử dụng</span>}</div>
          <p className="student-plan-quota">{fmt(plan.dailyAiRequestLimit)} lượt AI mỗi ngày</p>
          <ul className="student-plan-benefits">{planBenefits(plan).map((benefit, index) => <li key={index}>{benefit}</li>)}</ul>
          <div className="student-plan-actions"><button className="cm-btn cm-btn-primary" disabled={checkoutDisabled || walletInsufficient || isCurrent} onClick={() => void purchase(plan)}>{checkoutBusy ? 'Đang xử lý…' : walletInsufficient ? 'Không đủ số dư ví' : isCurrent ? 'Đang sử dụng' : 'Mua bằng ví'}</button>
          {walletInsufficient && <button type="button" className="cm-btn" onClick={openWallet}>Nạp tiền vào ví</button>}</div>
        </article>
        })}</div>
        {!data.plans.some(plan => plan.id !== 'free') && <p>Hiện chưa có gói nâng cấp.</p>}
      </section>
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
