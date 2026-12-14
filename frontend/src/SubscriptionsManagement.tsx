import { useState, type FormEvent } from 'react'
import { Plus, RefreshCw, X } from 'lucide-react'
import { planBenefits, subscriptionRequest, subscriptionStatus, type AdminSubscriptions, type Plan } from './subscriptionApi'
import { errorText, fmt, fmtDate, useResource } from './student/studentShared'

const vnd = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)} ₫`
export default function SubscriptionsManagement() {
  const [page, setPage] = useState(1)
  const pageSize = 20
  const { state, reload } = useResource(signal => subscriptionRequest<AdminSubscriptions>(`admin?page=${page}&pageSize=${pageSize}`, signal), [page])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [userId, setUserId] = useState('')
  const [planId, setPlanId] = useState('')
  const [days, setDays] = useState(30)
  const [editing, setEditing] = useState<Plan | 'new' | null>(null)
  const data = state.kind === 'ready' ? state.data : null
  const safePages = (value: number | undefined) => Number.isFinite(value) && value! > 0 ? value! : 1
  const maxPages = data ? Math.max(safePages(data.subscriptionTotalPages), safePages(data.requestsTotalPages), safePages(data.historyTotalPages)) : 1

  async function write(path: string, body: unknown, method = 'POST') {
    setBusy(true); setError(''); setSuccess('')
    try {
      await subscriptionRequest(path, AbortSignal.timeout(12000), body, method)
      setSuccess('Đã lưu thay đổi.'); setEditing(null); await reload()
    } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }
  function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return
    const values = new FormData(event.currentTarget)
    const id = String(values.get('id') || '').trim().toLowerCase()
    const name = String(values.get('name') || '').trim()
    const priceVndMonthly = Number(values.get('price'))
    const dailyAiRequestLimit = Number(values.get('limit'))
    const benefits = String(values.get('benefits') || '').split('\n').map(x => x.trim()).filter(Boolean)
    if (!name || !Number.isSafeInteger(priceVndMonthly) || priceVndMonthly < 0 || !Number.isInteger(dailyAiRequestLimit) || dailyAiRequestLimit < 1 || dailyAiRequestLimit > 10000) {
      setError('Kiểm tra tên, giá VND nguyên và quota từ 1 đến 10.000 lượt/ngày.'); return
    }
    if (editing === 'new') {
      if (!/^[a-z0-9_-]{1,50}$/.test(id)) { setError('Mã gói chỉ gồm chữ thường, số, dấu gạch ngang hoặc gạch dưới (tối đa 50 ký tự).'); return }
      void write('admin/plans', { id, name, priceVndMonthly, dailyAiRequestLimit, benefits, isActive: values.has('active') })
    } else if (editing) {
      if (!editing.isActive && values.has('active') || editing.isActive && !values.has('active')) {
        if (!window.confirm(values.has('active') ? 'Mở bán gói này?' : 'Ngừng bán gói này? Quyền lợi và snapshot các giao dịch đã mua không đổi.')) return
      }
      void write(`admin/plans/${encodeURIComponent(editing.id)}`, { name, priceVndMonthly, dailyAiRequestLimit, benefits, isActive: values.has('active') }, 'PUT')
    }
  }

  return <div className="admin-page">
    <div className="page-heading"><div><div className="eyebrow">GÓI VÀ QUYỀN LỢI</div><h1>Gói đăng ký</h1><p>Quản lý giá và quota theo cấu hình backend; thay đổi không sửa snapshot giao dịch đã mua.</p></div><div className="page-actions"><button className="um-btn-secondary" onClick={reload} disabled={busy}><RefreshCw size={15}/> Làm mới</button><button className="um-btn-primary" onClick={() => setEditing('new')} disabled={busy}><Plus size={15}/> Tạo gói</button></div></div>
    {state.kind === 'loading' && <p className="sub-loading" role="status">Đang tải gói đăng ký…</p>}{state.kind === 'error' && <p className="error-banner" role="alert">{state.message}</p>}{error && <p className="error-banner" role="alert">{error}</p>}{success && <p className="sub-success-banner" role="status">{success}</p>}
    {data && <>
      <section className="metrics" aria-label="Tổng quan đăng ký"><article className="metric"><span className="metric-label">Gói trả phí đang dùng</span><strong className="metric-value">{fmt(data.activePaid)}</strong></article><article className="metric"><span className="metric-label">Lượt AI thành công hôm nay</span><strong className="metric-value">{fmt(data.usageToday)}</strong><small>Theo UTC, từ API</small></article></section>
      <section className="panel"><header className="panel-header"><div><h2>Danh mục gói</h2><p>Giá tháng, giới hạn AI/ngày và quyền lợi do API cấu hình cung cấp.</p></div></header><div className="um-table-wrap"><table className="um-table"><thead><tr><th>GÓI</th><th>GIÁ THÁNG</th><th>QUOTA AI</th><th>QUYỀN LỢI</th><th>TRẠNG THÁI</th><th></th></tr></thead><tbody>{data.plans.map(plan=><tr key={plan.id}><td className="sub-plan-cell"><strong>{plan.name}</strong><small>{plan.id}</small></td><td>{vnd(plan.priceVndMonthly)}</td><td>{fmt(plan.dailyAiRequestLimit)} lượt/ngày</td><td className="sub-benefits">{planBenefits(plan).length?planBenefits(plan).join(' · '):'—'}</td><td><span className={`um-status ${plan.isActive?'active':'disabled'}`}>{plan.isActive?'Đang mở':'Đã ngừng'}</span></td><td><button className="um-btn-secondary" disabled={busy} onClick={()=>setEditing(plan)}>Chỉnh sửa</button></td></tr>)}</tbody></table></div></section>
      {editing && <section className="panel sub-editor-panel" aria-labelledby="plan-editor-title"><header className="panel-header"><div><h2 id="plan-editor-title">{editing==='new'?'Tạo gói mới':`Chỉnh sửa ${editing.name}`}</h2><p>Mã gói chỉ được đặt khi tạo mới. Backend chưa có trường thời hạn riêng; gói hiện hành dùng giá tháng.</p></div><button className="um-icon" aria-label="Đóng biểu mẫu" onClick={()=>setEditing(null)}><X size={17}/></button></header><form className="um-form" onSubmit={savePlan} key={editing==='new'?'new':editing.id}><div className="um-form-grid">{editing==='new'&&<label>Mã gói<input name="id" required maxLength={50} pattern="[a-zA-Z0-9_-]+" placeholder="premium_monthly"/></label>}<label>Tên gói<input name="name" required maxLength={120} defaultValue={editing==='new'?'':editing.name}/></label><label>Giá tháng (VND)<input name="price" type="number" min="0" step="1" required defaultValue={editing==='new'?'':editing.priceVndMonthly} disabled={editing!=='new'&&editing.id==='free'}/></label><label>Giới hạn lượt AI/ngày<input name="limit" type="number" min="1" max="10000" step="1" required defaultValue={editing==='new'?'':editing.dailyAiRequestLimit}/></label><label className="um-form-wide">Quyền lợi (mỗi dòng một quyền lợi)<textarea name="benefits" rows={4} defaultValue={editing==='new'?'':planBenefits(editing).join('\n')}/></label><label className="um-checkbox"><input type="checkbox" name="active" defaultChecked={editing==='new'||editing.isActive} disabled={editing!=='new'&&editing.id==='free'}/> Đang mở đăng ký</label></div><div className="um-form-actions"><button type="button" className="um-secondary" onClick={()=>setEditing(null)} disabled={busy}>Hủy</button><button className="um-btn-primary" disabled={busy}>{busy?'Đang lưu…':'Lưu gói'}</button></div></form></section>}
      <section className="panel"><header className="panel-header"><div><h2>Người đăng ký</h2><p>Đang hiển thị {fmt(data.subscriptions.length)} trên {fmt(data.subscriptionTotal)} bản ghi.</p></div></header><div className="um-table-wrap"><table className="um-table"><thead><tr><th>HỌC VIÊN</th><th>GÓI</th><th>HẾT HẠN</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead><tbody>{!data.subscriptions.length&&<tr><td colSpan={5} className="um-empty">Không có đăng ký trên trang này.</td></tr>}{data.subscriptions.map(item=>{const actual=item.status==='active'&&item.expiresAt&&Date.parse(item.expiresAt)<=Date.now()?'expired':item.status;return <tr key={item.id}><td>{item.userId}</td><td>{data.plans.find(p=>p.id===item.planId)?.name??item.planId}</td><td>{fmtDate(item.expiresAt)}</td><td><span className={`um-status ${actual==='active'?'active':'disabled'}`}>{subscriptionStatus[actual]??actual}</span></td><td>{actual==='active'&&<div className="sub-table-actions"><button className="um-btn-secondary" disabled={busy||!Number.isInteger(days)||days<1||days>366} onClick={()=>window.confirm(`Gia hạn ${item.userId} thêm ${days} ngày?`)&&void write(`admin/users/${encodeURIComponent(item.userId)}/subscription`,{action:'renew',days,rowVersion:item.rowVersion})}>Gia hạn</button><button className="um-btn-secondary" disabled={busy} onClick={()=>window.confirm(`Hủy gói đang áp dụng cho ${item.userId}?`)&&void write(`admin/users/${encodeURIComponent(item.userId)}/subscription`,{action:'cancel',days:0,rowVersion:item.rowVersion})}>Hủy</button></div>}</td></tr>})}</tbody></table></div><div className="um-toolbar"><label className="sub-toolbar-field">Số ngày gia hạn<input className="sub-input sub-days-input" type="number" min={1} max={366} value={days} onChange={e=>setDays(e.target.valueAsNumber)}/></label></div><form className="sub-grant-box" onSubmit={event=>{event.preventDefault();if(!userId.trim()||!planId||!Number.isInteger(days)||days<1||days>366)return;if(window.confirm(`Cấp gói ${planId} cho ${userId.trim()} trong ${days} ngày theo lifecycle quản trị?`))void write(`admin/users/${encodeURIComponent(userId.trim())}/subscription`,{action:'grant',planId,days})}}><h3>Cấp gói theo lifecycle quản trị</h3><div className="sub-grant-grid"><label>Mã học viên<input className="sub-input" value={userId} onChange={e=>setUserId(e.target.value)} required/></label><label>Gói<select className="sub-select" value={planId} onChange={e=>setPlanId(e.target.value)} required><option value="">Chọn gói</option>{data.plans.filter(p=>p.id!=='free'&&p.isActive).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button className="um-btn-primary" disabled={busy||!planId||!Number.isInteger(days)||days<1||days>366}>Cấp gói</button></div></form></section>
      <section className="panel"><header className="panel-header"><div><h2>Yêu cầu gói <small>({fmt(data.requestsTotal)})</small></h2></div></header>{!data.requests.length?<p className="sub-requests-empty">{data.requestsTotal ? 'Không có yêu cầu chờ duyệt trên trang này.' : 'Không có yêu cầu chờ duyệt.'}</p>:<div className="sub-requests-body">{data.requests.map(request=><div className="um-course-request" key={request.id}><span>{request.userId} · {data.plans.find(p=>p.id===request.planId)?.name??request.planId} · {fmtDate(request.createdAt)}</span><div><button className="um-btn-primary" disabled={busy} onClick={()=>window.confirm('Duyệt yêu cầu gói này? Backend sẽ cấp theo lifecycle đã cấu hình.')&&void write(`admin/requests/${encodeURIComponent(request.id)}/review`,{approve:true})}>Duyệt</button><button className="um-btn-secondary" disabled={busy} onClick={()=>window.confirm('Từ chối yêu cầu gói này?')&&void write(`admin/requests/${encodeURIComponent(request.id)}/review`,{approve:false})}>Từ chối</button></div></div>)}</div>}</section>
      <section className="panel"><header className="panel-header"><div><h2>Lịch sử thay đổi <small>({fmt(data.historyTotal)})</small></h2><p>Đang hiển thị {fmt(data.history.length)} trên {fmt(data.historyTotal)} bản ghi.</p></div></header><div className="um-table-wrap"><table className="um-table"><thead><tr><th>HỌC VIÊN</th><th>THAO TÁC</th><th>GÓI MỚI</th><th>NGÀY</th></tr></thead><tbody>{data.history.map(item=><tr key={item.id}><td>{item.userId}</td><td>{subscriptionStatus[item.action]??item.action}</td><td>{data.plans.find(p=>p.id===item.toPlanId)?.name??item.toPlanId}</td><td>{fmtDate(item.createdAt)}</td></tr>)}{!data.history.length&&<tr><td colSpan={4}>Không có thay đổi gói trên trang này.</td></tr>}</tbody></table></div><div className="um-paging" aria-label="Phân trang danh sách đăng ký"><span>Trang {data.subscriptionPage} · đăng ký {data.subscriptionPage}/{safePages(data.subscriptionTotalPages)} · yêu cầu {data.requestPage}/{safePages(data.requestsTotalPages)} · lịch sử {data.historyPage}/{safePages(data.historyTotalPages)}</span><div><button type="button" className="um-btn-secondary" onClick={()=>setPage(current=>Math.max(1,current-1))} disabled={page<=1||state.kind==='loading'}>Trước</button> <button type="button" className="um-btn-secondary" onClick={()=>setPage(current=>current+1)} disabled={state.kind==='loading'||page>=maxPages}>Tiếp</button></div></div></section>
    </>}
  </div>
}
