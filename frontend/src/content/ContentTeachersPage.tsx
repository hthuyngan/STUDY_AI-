import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, RefreshCw, Search, UserRound, X } from 'lucide-react'
import { contentRequest, expectArray } from './contentApi'

type Teacher = {
  id: string; name: string; email: string; phone: string; subject: string; courses?: string[]; studentCount: number
  status: string; joinedAt: string; qualifications: string; experienceYears: number; bio: string; accountStatus: string
}
type TeacherKpis = { totalTeachers: number; activeTeaching: number; pendingOrLeave: number; newTeachers: number }
type TeacherDirectoryPage = { items: Teacher[]; totalCount: number; page: number; pageSize: number }
type TeacherForm = Pick<Teacher, 'name' | 'subject' | 'phone' | 'qualifications' | 'experienceYears' | 'bio'>
const date = (value: string) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(value)) : '—'
const accountText = (value: string) => value === 'LOCKED' ? 'Đang hạn chế' : 'Đang hoạt động'

export default function ContentTeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [page, setPage] = useState(1)
  const [kpis, setKpis] = useState<TeacherKpis | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [selected, setSelected] = useState<Teacher | null>(null)
  const [form, setForm] = useState<TeacherForm | null>(null)
  const [saving, setSaving] = useState(false)
  const dialog = useRef<HTMLElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError('')
    try {
      const query = new URLSearchParams()
      if (searchQuery) query.set('search', searchQuery)
      if (status !== 'all') query.set('status', status)
      query.set('page', String(page)); query.set('pageSize', '20')
      const [rows, summary] = await Promise.all([
        contentRequest<TeacherDirectoryPage>(`/api/v1/content/teachers?${query}`, { signal }),
        contentRequest<TeacherKpis>('/api/v1/content/teachers/kpis', { signal }),
      ])
      setTeachers(expectArray<Teacher>(rows.items, 'giáo viên'))
      setTotalCount(rows.totalCount)
      setKpis(summary)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách giáo viên.')
    } finally { setLoading(false) }
  }, [searchQuery, status, page])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  useEffect(() => {
    if (!selected) return
    dialog.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !saving) setSelected(null) }
    document.addEventListener('keydown', closeOnEscape)
    return () => { document.removeEventListener('keydown', closeOnEscape); returnFocus.current?.focus() }
  }, [selected, saving])

  const open = (teacher: Teacher) => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setError(''); setNotice(''); setSelected(teacher)
    setForm({ name: teacher.name, subject: teacher.subject, phone: teacher.phone, qualifications: teacher.qualifications, experienceYears: teacher.experienceYears, bio: teacher.bio })
  }
  const save = async () => {
    if (!selected || !form || saving) return
    setSaving(true); setError(''); setNotice('')
    try {
      const updated = await contentRequest<Teacher>(`/api/v1/content/teachers/${encodeURIComponent(selected.id)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      })
      setTeachers(current => current.map(item => item.id === updated.id ? updated : item))
      setSelected(updated)
      setForm({ name: updated.name, subject: updated.subject, phone: updated.phone, qualifications: updated.qualifications, experienceYears: updated.experienceYears, bio: updated.bio })
      setNotice('Đã lưu hồ sơ chuyên môn giáo viên.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Không thể lưu hồ sơ giáo viên.') }
    finally { setSaving(false) }
  }

  return <div className="content-teachers">
    <header className="cm-header">
      <div><h1>Đội ngũ giáo viên</h1><p>Rà soát hồ sơ chuyên môn và hoạt động giảng dạy trong các khóa học.</p></div>
      <div className="cm-actions"><button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={15} className={loading ? 'spin' : ''} /> Làm mới</button></div>
    </header>

    <section className="cm-grid-4" aria-label="Tổng quan giáo viên" aria-busy={loading}>
      {[
        ['Tổng giáo viên', kpis?.totalTeachers], ['Đang hoạt động', kpis?.activeTeaching],
        ['Cần rà soát trạng thái', kpis?.pendingOrLeave], ['Tham gia 30 ngày qua', kpis?.newTeachers],
      ].map(([label, value]) => <article className="cm-card" key={label}><span className="cm-teacher-kpi-label">{label}</span><strong className="cm-teacher-kpi-value">{typeof value === 'number' ? new Intl.NumberFormat('vi-VN').format(value) : '—'}</strong></article>)}
    </section>

    <section className="cm-card cm-teacher-directory">
      <div className="cm-teacher-toolbar">
        <label className="cm-teacher-search"><Search size={16} /><span className="sr-only">Tìm giáo viên</span><input className="cm-input" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Tìm theo tên hoặc email" /></label>
        <label className="cm-teacher-status-filter">Trạng thái tài khoản<select className="cm-select" value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}><option value="all">Tất cả</option><option value="active">Hoạt động</option><option value="pending">Cần rà soát</option><option value="inactive">Ngừng hoạt động</option></select></label>
        <span className="cm-teacher-count">{loading ? 'Đang tải…' : `${new Intl.NumberFormat('vi-VN').format(totalCount)} giáo viên`}</span>
      </div>
      <p className="cm-inline-note">Trạng thái tài khoản do Admin quản lý. Content Manager chỉ chỉnh sửa thông tin hồ sơ chuyên môn.</p>
      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={17} /><span>{error}</span><button type="button" className="cm-btn cm-btn-sm" onClick={() => void load()} disabled={loading}>Thử lại</button></div>}
      <div className="cm-table-wrap">
        <table className="cm-table"><thead><tr><th>GIÁO VIÊN</th><th>CHUYÊN MÔN</th><th>KHÓA HỌC</th><th>HỌC VIÊN</th><th>TÀI KHOẢN</th><th>THAM GIA</th><th></th></tr></thead>
          <tbody>{loading && teachers.length === 0 ? <tr><td colSpan={7} role="status">Đang tải danh sách giáo viên…</td></tr> : teachers.map(teacher => <tr key={teacher.id}>
            <td><strong>{teacher.name || 'Chưa có tên'}</strong><small>{teacher.email || 'Chưa có email'}</small></td>
            <td>{teacher.subject || 'Chưa khai báo'}</td>
            <td>{teacher.courses?.length ? teacher.courses.join(', ') : 'Chưa có khóa học'}</td>
            <td>{new Intl.NumberFormat('vi-VN').format(teacher.studentCount ?? 0)}</td>
            <td><span className={`cm-badge ${teacher.accountStatus === 'LOCKED' ? 'warning' : 'success'}`}>{accountText(teacher.accountStatus)}</span></td>
            <td>{date(teacher.joinedAt)}</td>
            <td><button type="button" className="cm-btn cm-btn-sm" onClick={() => open(teacher)}>Hồ sơ</button></td>
          </tr>)}{!loading && teachers.length === 0 && <tr><td colSpan={7}><div className="cm-empty-state"><UserRound size={23} /><strong>{error ? 'Danh sách chưa sẵn sàng' : 'Không tìm thấy giáo viên'}</strong><span>{error ? 'Tải lại để thử kết nối lại.' : 'Thử điều chỉnh từ khóa hoặc trạng thái lọc.'}</span></div></td></tr>}</tbody>
        </table>
      </div>
      {totalCount > 20 && <div className="cm-teacher-pagination"><span>Trang {page} / {Math.ceil(totalCount / 20)} · {totalCount} giáo viên</span><div><button type="button" className="cm-btn cm-btn-sm" disabled={page <= 1 || loading} onClick={() => setPage(current => Math.max(1, current - 1))}>Trang trước</button><button type="button" className="cm-btn cm-btn-sm" disabled={page >= Math.ceil(totalCount / 20) || loading} onClick={() => setPage(current => current + 1)}>Trang sau</button></div></div>}
    </section>

    {selected && form && <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (!saving && event.target === event.currentTarget) setSelected(null) }}><section ref={dialog} tabIndex={-1} className="cm-modal cm-modal-lg cm-teacher-profile-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-profile-title">
      <header className="cm-modal-header"><div><h2 id="teacher-profile-title">Hồ sơ giáo viên</h2><p>{selected.name} · {selected.email}</p></div><button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng hồ sơ" disabled={saving} onClick={() => setSelected(null)}><X size={16} /></button></header>
      <div className="cm-teacher-profile-body">
        <div className="cm-teacher-profile-summary"><UserRound size={22} /><div><strong>{selected.name}</strong><span>{selected.courses?.length ?? 0} khóa học · {selected.studentCount} học viên · {accountText(selected.accountStatus)}</span></div></div>
        <div className="cm-grid-2">
          <div className="cm-form-group"><label htmlFor="teacher-name">Họ tên</label><input id="teacher-name" className="cm-input" maxLength={160} value={form.name} onChange={event => setForm(current => current && ({ ...current, name: event.target.value }))} /></div>
          <div className="cm-form-group"><label htmlFor="teacher-subject">Chuyên môn</label><input id="teacher-subject" className="cm-input" maxLength={100} value={form.subject} onChange={event => setForm(current => current && ({ ...current, subject: event.target.value }))} /></div>
          <div className="cm-form-group"><label htmlFor="teacher-phone">Số điện thoại</label><input id="teacher-phone" className="cm-input" maxLength={40} value={form.phone} onChange={event => setForm(current => current && ({ ...current, phone: event.target.value }))} /></div>
          <div className="cm-form-group"><label htmlFor="teacher-experience">Số năm kinh nghiệm</label><input id="teacher-experience" className="cm-input" type="number" min={0} max={60} value={form.experienceYears} onChange={event => setForm(current => current && ({ ...current, experienceYears: Number(event.target.value) }))} /></div>
          <div className="cm-form-group cm-teacher-form-wide"><label htmlFor="teacher-qualifications">Bằng cấp và chứng chỉ</label><textarea id="teacher-qualifications" className="cm-textarea" rows={3} maxLength={4000} value={form.qualifications} onChange={event => setForm(current => current && ({ ...current, qualifications: event.target.value }))} /></div>
          <div className="cm-form-group cm-teacher-form-wide"><label htmlFor="teacher-bio">Giới thiệu chuyên môn</label><textarea id="teacher-bio" className="cm-textarea" rows={4} maxLength={4000} value={form.bio} onChange={event => setForm(current => current && ({ ...current, bio: event.target.value }))} /></div>
        </div>
        <section className="cm-teacher-course-summary"><h3>Khóa học giảng dạy</h3>{selected.courses?.length ? <ul>{selected.courses.map(course => <li key={course}>{course}</li>)}</ul> : <p>Giáo viên chưa có khóa học.</p>}</section>
        {notice && <p role="status" className="cm-alert cm-alert-success"><Check size={16} />{notice}</p>}
        {error && <p role="alert" className="cm-alert cm-alert-error"><AlertTriangle size={16} />{error}</p>}
      </div>
      <footer className="cm-teacher-dialog-actions"><button type="button" className="cm-btn" disabled={saving} onClick={() => setSelected(null)}>Đóng</button><button type="button" className="cm-btn cm-btn-primary" disabled={saving} onClick={() => void save()}>{saving ? 'Đang lưu…' : 'Lưu hồ sơ'}</button></footer>
    </section></div>}
  </div>
}
