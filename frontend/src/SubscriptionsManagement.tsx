import { useState, type FormEvent } from 'react'
import { planBenefits, subscriptionRequest, subscriptionStatus, type AdminSubscriptions, type Plan } from './subscriptionApi'
import { errorText, fmt, fmtDate, useResource } from './student/studentShared'

export default function SubscriptionsManagement() {
  const { state, reload } = useResource(signal => subscriptionRequest<AdminSubscriptions>('admin', signal))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [userId, setUserId] = useState('')
  const [planId, setPlanId] = useState('')
  const [days, setDays] = useState(30)
  const [editing, setEditing] = useState<Plan | null>(null)

  async function write(path: string, body: unknown, method = 'POST') {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await subscriptionRequest(path, AbortSignal.timeout(12000), body, method)
      setSuccess('Đã lưu thay đổi.')
      setEditing(null)
      reload()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  function savePlan(event: FormEvent<HTMLFormElement>, plan: Plan) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    void write('admin/plans/' + encodeURIComponent(plan.id), {
      priceVndMonthly: plan.id === 'free' ? 0 : Number(values.get('price')),
      dailyAiRequestLimit: Number(values.get('limit')),
      benefits: String(values.get('benefits')).split('\n').map(line => line.trim()).filter(Boolean),
      isActive: plan.id === 'free' || values.has('active'),
    }, 'PUT')
  }

  const data = state.kind === 'ready' ? state.data : null
  const learnerPath = (id: string) => 'admin/users/' + encodeURIComponent(id) + '/subscription'
  return <div className="admin-page">
    <div className="page-heading"><h1>Gói đăng ký</h1><button className="um-btn-secondary" onClick={reload} disabled={busy}>Tải lại</button></div>
    {state.kind === 'loading' && <p role="status">Đang tải gói đăng ký…</p>}
    {state.kind === 'error' && <p className="error-banner" role="alert">{state.message}</p>}
    {error && <p className="error-banner" role="alert">{error}</p>}
    {success && <p role="status">{success}</p>}
    {data && <>
      <section className="panel">
        <h2>Danh mục gói</h2><p>{fmt(data.activePaid)} gói trả phí đang áp dụng · {fmt(data.usageToday)} lượt AI thành công hôm nay (UTC)</p>
        {data.plans.map(plan => <div key={plan.id}>
          <p>{plan.name} · {fmt(plan.priceVndMonthly)} ₫/tháng · {fmt(plan.dailyAiRequestLimit)} lượt/ngày · {plan.isActive ? 'Đang mở' : 'Đã ngừng'}</p>
          <button className="um-btn-secondary" disabled={busy} onClick={() => setEditing(plan)}>Sửa gói {plan.name}</button>
        </div>)}
        {editing && <form className="cm-form-group" key={editing.id} onSubmit={event => savePlan(event, editing)}>
          <h3>Sửa gói {editing.name}</h3>
          <label>Giá tháng (₫)<input className="cm-input" name="price" type="number" min={0} defaultValue={editing.priceVndMonthly} disabled={editing.id === 'free'} required /></label>
          <label>Lượt AI mỗi ngày<input className="cm-input" name="limit" type="number" min={1} max={10000} defaultValue={editing.dailyAiRequestLimit} required /></label>
          <label>Quyền lợi (mỗi dòng một mục)<textarea className="cm-textarea" name="benefits" defaultValue={planBenefits(editing).join('\n')} /></label>
          <label><input type="checkbox" name="active" defaultChecked={editing.isActive} disabled={editing.id === 'free'} /> Đang mở đăng ký</label>
          <div className="um-toolbar">
            <button className="um-btn-primary" disabled={busy}>Lưu gói</button>
            <button className="um-btn-secondary" type="button" disabled={busy} onClick={() => setEditing(null)}>Đóng</button>
          </div>
        </form>}
      </section>
      <section className="panel">
        <h2>Cấp hoặc chuyển gói học sinh</h2>
        <form className="cm-form-group" onSubmit={event => {
          event.preventDefault()
          void write(learnerPath(userId.trim()), { action: 'grant', planId, days })
        }}>
          <label>Mã học sinh<input className="cm-input" value={userId} onChange={event => setUserId(event.target.value)} required /></label>
          <label>Gói<select className="cm-select" value={planId} onChange={event => setPlanId(event.target.value)} required>
            <option value="">Chọn gói</option>
            {data.plans.filter(plan => plan.id !== 'free' && plan.isActive).map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
          </select></label>
          <label>Số ngày cấp hoặc gia hạn<input className="cm-input" type="number" min={1} max={366} value={days} onChange={event => setDays(event.target.valueAsNumber)} required /></label>
          <button className="um-btn-primary" disabled={busy || !userId.trim() || !planId}>Cấp gói</button>
        </form>
        <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Học sinh</th><th>Gói</th><th>Hết hạn</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
          {!data.subscriptions.length && <tr><td colSpan={5}>Chưa có đăng ký.</td></tr>}
          {data.subscriptions.map(item => {
            const status = item.status === 'active' && item.expiresAt && Date.parse(item.expiresAt) <= Date.now() ? 'expired' : item.status
            return <tr key={item.id}><td>{item.userId}</td><td>{data.plans.find(plan => plan.id === item.planId)?.name ?? item.planId}</td><td>{fmtDate(item.expiresAt)}</td><td>{subscriptionStatus[status] ?? status}</td>
              <td>{status === 'active' && <>
                <button className="um-btn-secondary" disabled={busy || !Number.isInteger(days) || days < 1 || days > 366} onClick={() => void write(learnerPath(item.userId), { action: 'renew', days, rowVersion: item.rowVersion })}>Gia hạn {days} ngày</button>
                <button className="um-btn-secondary" disabled={busy} onClick={() => {
                  if (window.confirm('Hủy gói đang áp dụng cho học sinh này?')) void write(learnerPath(item.userId), { action: 'cancel', rowVersion: item.rowVersion })
                }}>Hủy gói</button>
              </>}</td></tr>
          })}
        </tbody></table></div>
      </section>
      <section className="panel">
        <h2>Yêu cầu chờ duyệt</h2>
        {!data.requests.length && <p>Không có yêu cầu chờ duyệt.</p>}
        {data.requests.map(request => <div key={request.id}>
          <p>{request.userId} · {data.plans.find(plan => plan.id === request.planId)?.name ?? request.planId} · {fmtDate(request.createdAt)}</p>
          <div className="um-toolbar">
            <button className="um-btn-primary" disabled={busy} onClick={() => void write('admin/requests/' + encodeURIComponent(request.id) + '/review', { approve: true })}>Duyệt</button>
            <button className="um-btn-secondary" disabled={busy} onClick={() => void write('admin/requests/' + encodeURIComponent(request.id) + '/review', { approve: false })}>Từ chối</button>
          </div>
        </div>)}
      </section>
      <section className="panel">
        <h2>Lịch sử thay đổi gói</h2>
        <div className="cm-table-wrap"><table className="cm-table">
          <thead><tr><th scope="col">Học sinh</th><th scope="col">Thao tác</th><th scope="col">Gói mới</th><th scope="col">Ngày</th></tr></thead>
          <tbody>
            {!data.history.length && <tr><td colSpan={4}>Chưa có thay đổi gói.</td></tr>}
            {data.history.map(item => <tr key={item.id}>
              <td>{item.userId}</td><td>{subscriptionStatus[item.action] ?? item.action}</td>
              <td>{data.plans.find(plan => plan.id === item.toPlanId)?.name ?? item.toPlanId}</td>
              <td>{fmtDate(item.createdAt)}</td>
            </tr>)}
          </tbody>
        </table></div>
      </section>
    </>}
  </div>
}
