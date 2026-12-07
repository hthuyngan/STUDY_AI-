import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { authenticatedFetch } from './auth'
import AdminWalletsPanel from './AdminWalletsPanel'
import RefundRequestsPanel from './RefundRequestsPanel'

type Order = { id: string; userId: string; purpose: string; amountVnd: number; planIdSnapshot?: string | null; transferReference: string; status: string; expiresAt: string; createdAt: string; bankTransactionReference?: string | null; lateTransferReference?: string | null; lateTransferAmountVnd?: number | null; lateTransferEvidence?: string | null; lateTransferResolution?: string | null }
type Page = { items: Order[]; total: number; page: number; pageSize: number }
type Bank = { bankBin: string; accountNumber: string; accountHolder: string; isActive: boolean }
type Audit = { id: number; actorId: string; action: string; entityId: string; detail?: string | null; createdAt: string }
const money = (n: number) => `${new Intl.NumberFormat('vi-VN').format(n)} ₫`
const date = (value: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await authenticatedFetch(`/api/v1/${path}`, AbortSignal.timeout(20000), init)
  if (!response.ok) { const body = await response.json().catch(() => null) as { detail?: string } | null; throw new Error(body?.detail || `Yêu cầu thất bại (${response.status}).`) }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export default function PaymentsManagement() {
  const [page, setPage] = useState<Page | null>(null)
  const [late, setLate] = useState<Order[]>([])
  const [bank, setBank] = useState<Bank>({ bankBin: '', accountNumber: '', accountHolder: '', isActive: false })
  const [audit, setAudit] = useState<Audit[]>([])
  const [reconciliation, setReconciliation] = useState<unknown>(null)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [pageNumber, setPageNumber] = useState(1)
  const [review, setReview] = useState<Order | null>(null)
  const [lateReview, setLateReview] = useState<Order | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [tab, setTab] = useState<'overview'|'orders'|'late'|'wallets'|'refunds'|'bank'|'audit'>('overview')
  const [summary, setSummary] = useState<{total:number; pending:number; confirmed:number; rejected:number}|null>(null)

  const reload = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const query = new URLSearchParams({ page: String(pageNumber), pageSize: '25' })
      if (status) query.set('status', status)
      if (search.trim()) query.set('q', search.trim())
      const [orders, lateOrders, config, logs, check, all, pending, confirmed, rejected] = await Promise.all([
        api<Page>(`payments/admin/orders?${query}`), api<Order[]>('payments/admin/late-transfers'),
        api<Bank | null>('payments/admin/bank-account'), api<Audit[]>('payments/admin/audit'), api<unknown>('payments/admin/reconciliation'),
        api<Page>('payments/admin/orders?page=1&pageSize=1'),
        api<Page>('payments/admin/orders?status=awaiting_verification&page=1&pageSize=1'),
        api<Page>('payments/admin/orders?status=confirmed&page=1&pageSize=1'),
        api<Page>('payments/admin/orders?status=rejected&page=1&pageSize=1'),
      ])
      setPage(orders); setLate(lateOrders); setBank(config ?? { bankBin: '', accountNumber: '', accountHolder: '', isActive: false }); setAudit(logs); setReconciliation(check)
      setSummary({total:all.total,pending:pending.total,confirmed:confirmed.total,rejected:rejected.total})
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không tải được dữ liệu tài chính.') }
    finally { setLoading(false) }
  }, [pageNumber, search, status])
  useEffect(() => { void reload() }, [reload])

  async function action(work: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setMessage('')
    try { await work(); setMessage(success); setReview(null); setLateReview(null); await reload() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể hoàn tất thao tác.') }
    finally { setBusy(false) }
  }
  async function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!review) return
    const values = new FormData(event.currentTarget)
    const confirm = values.get('decision') === 'confirm'
    if (confirm && (!String(values.get('bankReference') || '').trim() || !Number.isFinite(Number(values.get('receivedAmount'))))) { setError('Nhập mã giao dịch ngân hàng và số tiền thực nhận trước khi xác nhận.'); return }
    if (confirm && !window.confirm(`Xác nhận đã nhận đúng ${money(Number(values.get('receivedAmount')))} cho đơn ${review.id}?`)) return
    await action(() => api(`payments/admin/orders/${encodeURIComponent(review.id)}/review`, json({ confirm, bankTransactionReference: values.get('bankReference') || null, receivedAmountVnd: confirm ? Number(values.get('receivedAmount')) : null, note: values.get('note') || null })), confirm ? 'Thanh toán đã được xác nhận.' : 'Đã ghi nhận từ chối thanh toán.')
  }
  async function saveLate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!lateReview) return
    const values = new FormData(event.currentTarget)
    await action(() => api(`payments/admin/orders/${encodeURIComponent(lateReview.id)}/late-transfer`, json({ bankTransactionReference: values.get('reference'), amountVnd: Number(values.get('amount')), evidence: values.get('evidence') })), 'Đã ghi nhận chứng từ chuyển khoản trễ. Chưa tự động hoàn tiền hoặc cộng ví.')
  }
  async function resolveLate(order: Order, resolution: string, note: string) {
    if (!window.confirm(`Áp dụng xử lý “${resolution}” cho đơn ${order.id}?`)) return
    await action(() => api(`payments/admin/orders/${encodeURIComponent(order.id)}/late-transfer/resolve`, json({ resolution, note })), 'Đã lưu kết quả xử lý chuyển khoản trễ.')
  }
  async function saveBank(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const values = new FormData(event.currentTarget)
    await action(() => api<Bank>('payments/admin/bank-account', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bankBin: values.get('bankBin'), accountNumber: values.get('accountNumber'), accountHolder: values.get('accountHolder'), isActive: values.has('active') }) }), 'Đã lưu thông tin tài khoản nhận chuyển khoản.')
  }

  return <div className="admin-page">
    <div className="page-heading"><div><h1>Đối soát tài chính</h1><p>Thanh toán VietQR, ví học tập và giao dịch cần xử lý.</p></div><button className="um-btn-secondary" disabled={loading} onClick={() => void reload()}>Làm mới</button></div>
    {error && <p className="error-banner" role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    <nav className="admin-tabs" aria-label="Phân hệ tài chính">{([['overview','Tổng quan'],['orders','Giao dịch'],['late','Nạp VietQR'],['wallets','Ví người dùng'],['refunds','Hoàn tiền'],['bank','Cấu hình ngân hàng'],['audit','Đối soát & nhật ký']] as const).map(([key,label])=><button key={key} aria-current={tab===key?'page':undefined} className={tab===key?'active':''} onClick={()=>setTab(key)}>{label}</button>)}</nav>
    {tab==='overview'&&<section className="metrics" aria-label="Chỉ số giao dịch tài chính">{[{label:'Tổng giao dịch',value:summary?.total},{label:'Chờ xác nhận',value:summary?.pending},{label:'Đã xác nhận',value:summary?.confirmed},{label:'Đã từ chối',value:summary?.rejected}].map(item=><article className="metric" key={item.label}><span className="metric-label">{item.label}</span><strong className="metric-value">{item.value==null?'—':new Intl.NumberFormat('vi-VN').format(item.value)}</strong></article>)}<p className="um-muted">Chỉ số đếm do API trả về. Pending không được tính là doanh thu. Tiền nạp ví là khoản phải trả đến khi được sử dụng. Hoàn tiền chỉ hỗ trợ xem và từ chối; thực hiện vẫn bị khóa.</p></section>}
    {tab==='wallets'&&<AdminWalletsPanel/>}
    {tab==='refunds'&&<RefundRequestsPanel/>}
    {tab==='orders'&&<section className="panel"><h2>Đơn thanh toán</h2><p>Tiền nạp ví là khoản phải trả cho người dùng cho đến khi sử dụng; không xem tổng đơn nạp là doanh thu.</p>
      <div className="um-toolbar"><label>Tìm kiếm<input className="um-search" value={search} onChange={e => { setSearch(e.target.value); setPageNumber(1) }} placeholder="Mã đơn, người dùng, mã chuyển khoản" /></label><label>Trạng thái<select className="cm-select" value={status} onChange={e => { setStatus(e.target.value); setPageNumber(1) }}><option value="">Tất cả</option>{['pending_payment', 'awaiting_verification', 'confirmed', 'rejected', 'expired', 'cancelled'].map(value => <option key={value}>{value}</option>)}</select></label></div>
      {loading ? <p role="status">Đang tải đơn thanh toán…</p> : <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Đơn / Người dùng</th><th>Loại</th><th>Số tiền</th><th>Trạng thái</th><th>Tham chiếu ngân hàng</th><th>Ngày tạo</th><th>Thao tác</th></tr></thead><tbody>{!page?.items.length && <tr><td colSpan={7}>Không có đơn phù hợp.</td></tr>}{page?.items.map(order => <tr key={order.id}><td>{order.id}<small>{order.userId}</small></td><td>{order.purpose === 'wallet_topup' ? 'Nạp ví (khoản phải trả)' : `Gói ${order.planIdSnapshot ?? ''}`}</td><td>{money(order.amountVnd)}</td><td>{order.status}</td><td>{order.bankTransactionReference || '—'}</td><td>{date(order.createdAt)}</td><td>{order.status === 'awaiting_verification' && <button className="um-btn-primary" disabled={busy} onClick={() => setReview(order)}>Đối soát</button>}</td></tr>)}</tbody></table></div>}
      <div className="um-paging"><span>{page?.total ?? 0} đơn · trang {pageNumber}</span><div><button disabled={pageNumber <= 1 || loading} onClick={() => setPageNumber(p => p - 1)}>Trước</button><button disabled={!page || pageNumber * page.pageSize >= page.total || loading} onClick={() => setPageNumber(p => p + 1)}>Tiếp</button></div></div>
    </section>}
    {tab==='orders'&&review && <section className="panel" aria-labelledby="review-title"><h2 id="review-title">Đối soát {review.id}</h2><p>Đơn {money(review.amountVnd)}. Khi xác nhận, cần mã giao dịch ngân hàng và số tiền thực nhận chính xác.</p><form className="cm-form-group" onSubmit={event => void saveReview(event)}><label>Quyết định<select name="decision" className="cm-select"><option value="confirm">Xác nhận đã nhận</option><option value="reject">Từ chối</option></select></label><label>Mã giao dịch ngân hàng<input className="cm-input" name="bankReference" /></label><label>Số tiền thực nhận (VND)<input className="cm-input" name="receivedAmount" type="number" min="0" defaultValue={review.amountVnd} /></label><label>Ghi chú<textarea className="cm-textarea" name="note" maxLength={500} /></label><div className="um-toolbar"><button className="um-btn-primary" disabled={busy}>Ghi nhận quyết định</button><button className="um-btn-secondary" type="button" onClick={() => setReview(null)}>Đóng</button></div></form></section>}
    {tab==='late'&&<section className="panel"><h2>Chuyển khoản trễ / đơn hết hạn</h2><p>Ghi nhận số tiền và chứng từ thực tế trước khi chọn xử lý. “Yêu cầu hoàn tiền thủ công” chưa phải là đã hoàn tiền qua ngân hàng.</p><div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Đơn</th><th>Người dùng</th><th>Đơn dự kiến</th><th>Trạng thái</th><th>Chứng từ</th><th>Thao tác</th></tr></thead><tbody>{!late.length && <tr><td colSpan={6}>Không có đơn trễ.</td></tr>}{late.map(item => <tr key={item.id}><td>{item.id}</td><td>{item.userId}</td><td>{money(item.amountVnd)}</td><td>{item.lateTransferResolution || item.status}</td><td>{item.lateTransferReference ? `${item.lateTransferReference} · ${money(item.lateTransferAmountVnd ?? 0)}` : 'Chưa ghi nhận'}</td><td>{!item.lateTransferReference ? <button className="um-btn-secondary" disabled={busy} onClick={() => setLateReview(item)}>Ghi nhận chuyển khoản</button> : <LateResolution order={item} busy={busy} onResolve={resolveLate} />}</td></tr>)}</tbody></table></div></section>}
    {tab==='late'&&lateReview && <section className="panel" aria-labelledby="late-title"><h2 id="late-title">Ghi nhận chuyển khoản trễ</h2><form className="cm-form-group" onSubmit={event => void saveLate(event)}><label>Mã giao dịch ngân hàng<input name="reference" className="cm-input" required /></label><label>Số tiền thực nhận (VND)<input name="amount" className="cm-input" type="number" min="1" required /></label><label>Chứng từ / ghi chú đối soát<textarea name="evidence" className="cm-textarea" required maxLength={2000} /></label><div className="um-toolbar"><button className="um-btn-primary" disabled={busy}>Lưu chứng từ</button><button type="button" className="um-btn-secondary" onClick={() => setLateReview(null)}>Đóng</button></div></form></section>}
    {tab==='bank'&&<section className="panel"><h2>Tài khoản nhận VietQR</h2><p>{bank.isActive?'Tài khoản nhận đang được bật.':'Chưa cấu hình tài khoản nhận đang hoạt động; tạo VietQR có thể chưa sẵn sàng.'} Đơn đã tạo giữ thông tin tài khoản tại thời điểm tạo.</p><form key={`${bank.bankBin}:${bank.accountNumber}:${bank.accountHolder}:${bank.isActive}`} className="cm-form-group" onSubmit={event => void saveBank(event)}><label>Bank BIN<input name="bankBin" className="cm-input" defaultValue={bank.bankBin} required maxLength={16} /></label><label>Số tài khoản<input name="accountNumber" className="cm-input" defaultValue={bank.accountNumber} required maxLength={32} /></label><label>Tên chủ tài khoản<input name="accountHolder" className="cm-input" defaultValue={bank.accountHolder} required maxLength={128} /></label><label><input type="checkbox" name="active" defaultChecked={bank.isActive} /> Cho phép tạo đơn chuyển khoản</label><button className="um-btn-primary" disabled={busy}>Lưu tài khoản nhận</button></form></section>}
    {tab==='overview'&&<section className="panel"><h2>Đối chiếu số dư ví</h2><p>Kết quả đối chiếu do API trả về; không chỉnh sửa trực tiếp số dư.</p><pre className="finance-json">{JSON.stringify(reconciliation, null, 2)}</pre></section>}
    {tab==='audit'&&<section className="panel"><h2>Nhật ký tài chính gần nhất</h2><div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Thời gian</th><th>Actor</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead><tbody>{!audit.length && <tr><td colSpan={5}>Chưa có bản ghi.</td></tr>}{audit.map(row => <tr key={row.id}><td>{date(row.createdAt)}</td><td>{row.actorId}</td><td>{row.action}</td><td>{row.entityId}</td><td>{row.detail || '—'}</td></tr>)}</tbody></table></div></section>}
  </div>
}

function LateResolution({ order, busy, onResolve }: { order: Order; busy: boolean; onResolve: (order: Order, resolution: string, note: string) => Promise<void> }) {
  const [resolution, setResolution] = useState('reject')
  const [note, setNote] = useState('')
  const options = order.purpose === 'subscription' ? ['activate_subscription', 'manual_refund_required', 'reject'] : ['credit_wallet', 'manual_refund_required', 'reject']
  const selected = options.includes(resolution) ? resolution : options[0]
  return <div className="finance-resolution"><select aria-label="Kết quả xử lý" className="cm-select" value={selected} onChange={event => setResolution(event.target.value)}>{options.map(value => <option key={value}>{value}</option>)}</select><input aria-label="Ghi chú xử lý" className="cm-input" value={note} onChange={event => setNote(event.target.value)} placeholder="Ghi chú bắt buộc" /><button className="um-btn-secondary" disabled={busy || !note.trim()} onClick={() => void onResolve(order, selected, note.trim())}>Lưu xử lý</button></div>
}
