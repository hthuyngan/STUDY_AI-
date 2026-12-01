import { useState } from 'react'
import { planBenefits, subscriptionRequest, subscriptionStatus, type Plan, type StudentSubscription } from '../subscriptionApi'
import { ErrorState, PageHeader, errorText, fmt, fmtDate, useResource } from './studentShared'

export default function StudentSubscriptionPage() {
  const { state, reload } = useResource(async signal => {
    const [current, plans] = await Promise.all([
      subscriptionRequest<StudentSubscription>('me', signal),
      subscriptionRequest<Plan[]>('plans', signal),
    ])
    return { current, plans }
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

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
        {data.current.subscription?.expiresAt && <p>Hết hạn {fmtDate(data.current.subscription.expiresAt)}</p>}
      </section>
      <section className="student-surface student-settings-card">
        <h2>Các gói có thể đăng ký</h2>
        {pending && <p>Bạn có một yêu cầu đang chờ duyệt.</p>}
        {data.plans.filter(plan => plan.id !== 'free').map(plan => <article key={plan.id}>
          <h3>{plan.name}</h3>
          <p>{fmt(plan.priceVndMonthly)} ₫/tháng · {fmt(plan.dailyAiRequestLimit)} lượt AI/ngày</p>
          <ul>{planBenefits(plan).map((benefit, index) => <li key={index}>{benefit}</li>)}</ul>
          <button className="cm-btn cm-btn-primary" disabled={busy || pending || plan.id === data.current.plan.id} onClick={() => void request(plan.id)}>
            {plan.id === data.current.plan.id ? 'Đang sử dụng' : 'Yêu cầu gói ' + plan.name}
          </button>
        </article>)}
        {!data.plans.some(plan => plan.id !== 'free') && <p>Hiện chưa có gói nâng cấp.</p>}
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
