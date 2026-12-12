import { useCallback, useEffect, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, CircleAlert, RefreshCw, X } from 'lucide-react'
import { authenticatedFetch } from './auth'

type Course = { id: string; teacherId: string; title: string; description: string; subject: string; grade: string; priceVnd: number; status: string; rejectionReason?: string | null; submittedAt?: string | null; reviewedAt?: string | null; reviewedBy?: string | null; publishedAt?: string | null; createdAt: string; updatedAt: string }
type Teacher = { id?: string; displayName?: string; email?: string } | null
type Page = { items: Course[]; totalCount: number; page: number; pageSize: number }
type Detail = { course: Course; teacher: Teacher }
const statusLabels: Record<string, string> = { draft: 'Bản nháp', pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối', completed: 'Đã hoàn thành', cancelled: 'Đã hủy' }
const money = (v: number) => `${new Intl.NumberFormat('vi-VN').format(v)} ₫`
const date = (v?: string | null) => v && Number.isFinite(Date.parse(v)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v)) : '—'

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await authenticatedFetch(`/api/v1/content/courses${path}`, AbortSignal.timeout(15000), init)
  if (!res.ok) {
    const payload = await res.json().catch(() => null) as { detail?: string } | null
    throw new Error(payload?.detail || `Yêu cầu thất bại (${res.status}).`)
  }
  return res.json() as Promise<T>
}

export default function AdminCoursesManagement() {
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('pending')
  const [data, setData] = useState<Page | null>(null)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reason, setReason] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const load = useCallback(async () => {
    setBusy(true); setError('')
    try {
      const query = new URLSearchParams({ page: String(page), pageSize: '20' })
      if (filter) query.set('status', filter)
      const result = await request<Page>(`?${query}`)
      setData(result)
      const statuses = ['total', 'pending', 'approved', 'rejected']
      const summaries = await Promise.all(statuses.map(async status => {
        if (status === 'total') {
          const response = await request<Page>('?page=1&pageSize=1')
          return [status, response.totalCount] as const
        }
        const response = await request<Page>(`?${new URLSearchParams({ status, page: '1', pageSize: '1' })}`)
        return [status, response.totalCount] as const
      }))
      setCounts(Object.fromEntries(summaries))
    } catch (e) { setError(e instanceof Error ? e.message : 'Không tải được danh sách khóa học.') }
    finally { setBusy(false) }
  }, [filter, page])
  useEffect(() => { void load() }, [load])
  async function open(course: Course) {
    setError(''); setDetail(null)
    try { setDetail(await request<Detail>(`/${encodeURIComponent(course.id)}`)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Không tải được chi tiết khóa học.') }
  }
  async function review(approve: boolean) {
    if (!detail || busy) return
    if (!window.confirm(`${approve ? 'Duyệt' : 'Từ chối'} khóa học “${detail.course.title}”?`)) return
    if (!approve && !reason.trim()) { setError('Nhập lý do từ chối.'); return }
    setBusy(true); setError('')
    try {
      await request(`/${encodeURIComponent(detail.course.id)}/${approve ? 'approve' : 'reject'}`, {
        method: 'POST', headers: approve ? undefined : { 'Content-Type': 'application/json' },
        body: approve ? undefined : JSON.stringify({ reason: reason.trim() }),
      })
      setNotice(approve ? 'Khóa học đã được duyệt.' : 'Đã gửi lý do từ chối.')
      setDetail(null); setRejecting(false); setReason(''); await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể xử lý khóa học.') }
    finally { setBusy(false) }
  }
  return <div className="admin-page admin-courses">
    <div className="page-heading"><div><div className="eyebrow">KIỂM DUYỆT NỘI DUNG</div><h1>Khóa học giáo viên</h1><p>Rà soát khóa học do giáo viên gửi duyệt trước khi hiển thị cho học viên.</p></div><button className="um-btn-secondary" onClick={() => void load()} disabled={busy}><RefreshCw size={15} className={busy ? 'spin' : ''} /> Tải lại</button></div>
    <section className="metrics" aria-label="Số khóa học theo trạng thái">{[['total','Tổng khóa học'],['pending','Chờ duyệt'],['approved','Đã duyệt'],['rejected','Từ chối']].map(([key,label]) => <article className="metric" key={key}><span className="metric-label">{label}</span><strong className="metric-value">{counts[key] ?? '—'}</strong></article>)}</section>
    {error && <div className="error-banner" role="alert"><CircleAlert size={17}/><span>{error}</span></div>}{notice && <p role="status">{notice}</p>}
    <section className="panel"><header className="panel-header"><div><h2>Danh sách khóa học</h2><p>{data ? `${data.totalCount.toLocaleString('vi-VN')} kết quả` : 'Đang tải dữ liệu từ API quản trị.'}</p></div><label>Lọc trạng thái <select value={filter} onChange={e => { setFilter(e.target.value); setPage(1) }}><option value="">Tất cả</option>{Object.entries(statusLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label></header>
      {busy && !data ? <p role="status">Đang tải khóa học…</p> : <div className="um-table-wrap"><table className="um-table"><thead><tr><th>KHÓA HỌC</th><th>GIÁO VIÊN</th><th>TRẠNG THÁI</th><th>GỬI DUYỆT</th><th>GIÁ</th><th></th></tr></thead><tbody>{data?.items.map(course => <tr key={course.id} onClick={() => void open(course)} className="clickable"><td><strong>{course.title}</strong><small>{course.subject || 'Chưa phân môn'} · Lớp {course.grade || '—'}</small></td><td>{course.teacherId}</td><td><span className={`um-status ${course.status}`}>{statusLabels[course.status] || course.status}</span></td><td>{date(course.submittedAt)}</td><td>{money(course.priceVnd)}</td><td><button className="um-btn-secondary" onClick={e => { e.stopPropagation(); void open(course) }}>Chi tiết</button></td></tr>)}{!data?.items.length && <tr><td colSpan={6} className="um-empty">Không có khóa học phù hợp.</td></tr>}</tbody></table></div>}
      <footer className="um-paging"><span>Trang {data?.page ?? page} · {data?.totalCount ?? 0} khóa học</span><div><button aria-label="Trang trước" disabled={page <= 1 || busy} onClick={() => setPage(p => p - 1)}><ChevronLeft size={17}/></button><button aria-label="Trang sau" disabled={!data || page * data.pageSize >= data.totalCount || busy} onClick={() => setPage(p => p + 1)}><ChevronRight size={17}/></button></div></footer>
    </section>
    {detail && <div className="um-modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setDetail(null)}><section className="um-modal" role="dialog" aria-modal="true" aria-labelledby="course-detail-title"><header><div><span className="eyebrow">CHI TIẾT KIỂM DUYỆT</span><h2 id="course-detail-title">{detail.course.title}</h2></div><button className="um-icon" aria-label="Đóng" onClick={() => setDetail(null)}><X size={18}/></button></header><dl className="kv-grid"><div><dt>Giáo viên</dt><dd>{detail.teacher?.displayName || detail.teacher?.email || detail.course.teacherId}</dd></div><div><dt>Trạng thái</dt><dd>{statusLabels[detail.course.status] || detail.course.status}</dd></div><div><dt>Môn / lớp</dt><dd>{detail.course.subject || '—'} · {detail.course.grade || '—'}</dd></div><div><dt>Giá</dt><dd>{money(detail.course.priceVnd)}</dd></div><div><dt>Gửi duyệt</dt><dd>{date(detail.course.submittedAt)}</dd></div><div><dt>Ngày xử lý</dt><dd>{date(detail.course.reviewedAt)}</dd></div><div className="kv-wide"><dt>Mô tả</dt><dd>{detail.course.description || 'Chưa có mô tả.'}</dd></div>{detail.course.rejectionReason && <div className="kv-wide"><dt>Lý do từ chối trước đó</dt><dd>{detail.course.rejectionReason}</dd></div>}</dl>
      {detail.course.status === 'pending' && <div className="um-form">{rejecting && <label>Lý do từ chối<textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={1000} required /></label>}<div className="um-form-actions">{rejecting && <button className="um-secondary" disabled={busy} onClick={() => setRejecting(false)}>Hủy</button>}<button className="um-btn-secondary" disabled={busy} onClick={() => rejecting ? void review(false) : setRejecting(true)}>{rejecting ? 'Xác nhận từ chối' : 'Từ chối'}</button><button className="um-btn-primary" disabled={busy} onClick={() => void review(true)}><Check size={15}/>{busy ? 'Đang lưu…' : 'Duyệt khóa học'}</button></div></div>}
      {detail.course.status !== 'pending' && <p className="um-muted course-modal-footer">Chỉ khóa học đang chờ duyệt mới có thể được xử lý tại đây.</p>}
    </section></div>}
  </div>
}
