import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AlertTriangle, BarChart3, Check, Edit3, Plus, RefreshCw, Search, Send, X } from 'lucide-react'
import { contentRequest } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'
import { useTeacherModalLock } from './useTeacherModalLock'
import TeacherCourseAnnouncements from './TeacherCourseAnnouncements'

type Course = {
  id: string
  title: string
  description: string
  subject: string
  grade: string
  priceVnd: number
  learningObjectives?: string | null
  maxStudents?: number | null
  status: string
  rejectionReason?: string | null
  startDate?: string | null
  endDate?: string | null
  scheduleJson?: string | null
  submittedAt?: string | null
  publishedAt?: string | null
  updatedAt: string
}

type CourseForm = {
  title: string
  description: string
  priceVnd: string
  learningObjectives: string
  maxStudents: string
  startDate: string
  endDate: string
  scheduleSlots: ScheduleSlot[]
  scheduleNotes: string
}
type ScheduleSlot = { weekday: number; startTime: string; endTime: string; delivery: 'online' | 'in_person' | 'hybrid'; location: string }
type Enrollment = { id: number; studentName: string; studentGrade?: string | null; tuitionVnd: number; status: string; enrolledAt: string; resolvedAt?: string | null }

const blankForm: CourseForm = {
  title: '',
  description: '',
  priceVnd: '0',
  learningObjectives: '',
  maxStudents: '',
  startDate: '',
  endDate: '',
  scheduleSlots: [],
  scheduleNotes: '',
}
const weekdays = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']
function readSchedule(value?: string | null): Pick<CourseForm, 'scheduleSlots' | 'scheduleNotes'> {
  if (!value) return { scheduleSlots: [], scheduleNotes: '' }
  try {
    const parsed = JSON.parse(value) as { version?: number; recurringSlots?: ScheduleSlot[]; legacyNote?: string | null }
    if (parsed.version === 1 && Array.isArray(parsed.recurringSlots)) return { scheduleSlots: parsed.recurringSlots, scheduleNotes: parsed.legacyNote ?? '' }
  } catch { /* preserve older free-form schedule text below */ }
  return { scheduleSlots: [], scheduleNotes: value }
}
function formatSchedule(value?: string | null) {
  const { scheduleSlots, scheduleNotes } = readSchedule(value)
  const entries = scheduleSlots.map(slot => `${weekdays[slot.weekday - 1] ?? 'Ngày chưa xác định'} ${slot.startTime}–${slot.endTime}${slot.delivery === 'online' ? ' · Trực tuyến' : slot.delivery === 'in_person' ? ` · Trực tiếp${slot.location ? ` · ${slot.location}` : ''}` : ` · Kết hợp${slot.location ? ` · ${slot.location}` : ''}`}`)
  return [...entries, scheduleNotes].filter(Boolean).join('\n')
}

const formatPrice = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)} ₫`
const enrollmentStatusLabel = (status: string) => {
  switch (status) {
    case 'active': return 'Đang học · học phí đang giữ'
    case 'settled': return 'Đã quyết toán'
    case 'refunded': return 'Đã hoàn học phí'
    default: return 'Chưa xác định'
  }
}
const formatDate = (value?: string | null) =>
  value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : '—'
const toLocalDateTimeInput = (value?: string | null) => {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

export default function TeacherCoursesPage({ onOpenAnalytics, onOpenMaterials, onOpenAssessments }: { onOpenAnalytics?: (courseId: string) => void; onOpenMaterials?: (courseId: string) => void; onOpenAssessments?: (courseId: string) => void } = {}) {
  const [items, setItems] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Course | null>(null)
  const [form, setForm] = useState<CourseForm>(blankForm)
  const [confirmSubmitId, setConfirmSubmitId] = useState<string | null>(null)
  const [roster, setRoster] = useState<{ course: Course; items: Enrollment[] } | null>(null)
  const [financialReview, setFinancialReview] = useState<{ course: Course; action: 'complete' | 'cancel'; enrollments: Enrollment[]; error: string } | null>(null)
  const [announcementCourse, setAnnouncementCourse] = useState<Course | null>(null)
  const financialDialogRef = useRef<HTMLElement>(null)
  const financialInvokerRef = useRef<HTMLElement | null>(null)
  const financeReviewWasOpen = useRef(false)
  const financeReviewOpen = !!financialReview

  useTeacherModalLock(modalOpen || !!financialReview, () => {
    if (busy) return
    if (financialReview) setFinancialReview(null)
    else closeCourseModal()
  })

  useEffect(() => {
    const wasOpen = financeReviewWasOpen.current
    financeReviewWasOpen.current = financeReviewOpen
    if (!financeReviewOpen) {
      if (wasOpen && financialInvokerRef.current?.isConnected) financialInvokerRef.current.focus()
      financialInvokerRef.current = null
      return
    }
    if (wasOpen) return
    const dialog = financialDialogRef.current
    if (!dialog) return
    const focusables = () => [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    focusables()[0]?.focus()
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const elements = focusables()
      if (!elements.length) return
      if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements[elements.length - 1].focus() }
      else if (!event.shiftKey && document.activeElement === elements[elements.length - 1]) { event.preventDefault(); elements[0].focus() }
    }
    document.addEventListener('keydown', trapFocus)
    return () => document.removeEventListener('keydown', trapFocus)
  }, [financeReviewOpen])

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const result = await contentRequest<{ items: Course[] }>('/api/v1/teacher/courses', { signal })
      setItems(Array.isArray(result?.items) ? result.items : [])
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách khóa học.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setForm(blankForm)
    setError(null)
    setModalOpen(true)
  }

  const openEdit = (course: Course) => {
    setEditing(course)
    setForm({
      title: course.title,
      description: course.description ?? '',
      priceVnd: String(course.priceVnd ?? 0),
      learningObjectives: course.learningObjectives ?? '',
      maxStudents: course.maxStudents ? String(course.maxStudents) : '',
      startDate: toLocalDateTimeInput(course.startDate),
      endDate: toLocalDateTimeInput(course.endDate),
      ...readSchedule(course.scheduleJson),
    })
    setError(null)
    setModalOpen(true)
  }

  const closeCourseModal = () => {
    setModalOpen(false)
    setEditing(null)
    setError(null)
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const trimmedTitle = form.title.trim()
    const price = Number(form.priceVnd)
    if (!trimmedTitle || trimmedTitle.length > 200) {
      setError('Tên khóa học phải từ 1 đến 200 ký tự.')
      return
    }
    if (!Number.isInteger(price) || price < 0 || price > 100_000_000) {
      setError('Giá khóa học phải là số nguyên từ 0 đến 100.000.000 VND.')
      return
    }

    const maxStudentsNum = form.maxStudents.trim() ? Number(form.maxStudents) : null
    if (maxStudentsNum !== null && (!Number.isInteger(maxStudentsNum) || maxStudentsNum < 1 || maxStudentsNum > 10000)) {
      setError('Sĩ số tối đa phải là số nguyên từ 1 đến 10.000.')
      return
    }
    const startDate = form.startDate ? new Date(form.startDate) : null
    const endDate = form.endDate ? new Date(form.endDate) : null
    if ((startDate && !Number.isFinite(startDate.getTime())) || (endDate && !Number.isFinite(endDate.getTime()))) {
      setError('Thời gian bắt đầu hoặc kết thúc không hợp lệ.')
      return
    }
    if (startDate && endDate && endDate <= startDate) {
      setError('Thời gian kết thúc phải sau thời gian bắt đầu.')
      return
    }
    if (form.scheduleSlots.some(slot => !slot.startTime || !slot.endTime || slot.endTime <= slot.startTime || (slot.delivery !== 'online' && slot.location.length > 200))) {
      setError('Kiểm tra giờ bắt đầu, giờ kết thúc và địa điểm của từng buổi học.')
      return
    }

    const body = {
      title: trimmedTitle,
      description: form.description.trim(),
      subject: 'Toán học',
      grade: '12',
      priceVnd: price,
      learningObjectives: form.learningObjectives.trim() || null,
      maxStudents: maxStudentsNum,
      startDate: startDate?.toISOString() ?? null,
      endDate: endDate?.toISOString() ?? null,
      scheduleJson: form.scheduleSlots.length || form.scheduleNotes.trim()
        ? JSON.stringify({ version: 1, recurringSlots: form.scheduleSlots, legacyNote: form.scheduleNotes.trim() || null })
        : null,
    }

    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (editing) {
        await contentRequest(`/api/v1/teacher/courses/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        setNotice('Đã cập nhật bản nháp khóa học.')
      } else {
        await contentRequest('/api/v1/teacher/courses', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        setNotice('Đã tạo khóa học mới (trạng thái bản nháp).')
      }
      setModalOpen(false)
      setEditing(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu khóa học.')
    } finally {
      setBusy(false)
    }
  }

  const publishCourse = async (course: Course) => {
    if (busy) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/teacher/courses/${encodeURIComponent(course.id)}/submit`, {
        method: 'POST',
      })
      setConfirmSubmitId(null)
      setNotice(`Đã gửi khóa học “${course.title}” để Content Manager kiểm duyệt.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi duyệt khóa học.')
    } finally {
      setBusy(false)
    }
  }

  const manageCourse = async (course: Course) => {
    if (busy) return
    setBusy(true); setError(null); setNotice(null)
    try {
      const result = await contentRequest<{ items: Enrollment[] }>(`/api/v1/teacher/courses/${encodeURIComponent(course.id)}/enrollments`)
      setRoster({ course, items: result.items })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách học viên.')
    } finally { setBusy(false) }
  }

  const reviewFinancialAction = async (course: Course, action: 'complete' | 'cancel') => {
    if (busy) return
    financialInvokerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setBusy(true); setError(null); setNotice(null)
    try {
      const result = await contentRequest<{ items: Enrollment[] }>(`/api/v1/teacher/courses/${encodeURIComponent(course.id)}/enrollments`)
      setFinancialReview({ course, action, enrollments: result.items, error: '' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được số học phí đang giữ.')
    } finally { setBusy(false) }
  }

  const confirmFinancialAction = async () => {
    if (!financialReview || busy) return
    const { course, action } = financialReview
    setBusy(true)
    setFinancialReview(current => current ? { ...current, error: '' } : current)
    try {
      await contentRequest(`/api/v1/teacher/courses/${encodeURIComponent(course.id)}/${action}`, { method: 'POST' })
      setNotice(action === 'complete' ? 'Đã hoàn thành khóa học và quyết toán học phí đang giữ.' : 'Đã hủy khóa học và hoàn học phí chưa quyết toán.')
      setRoster(null)
      await load()
      setFinancialReview(null)
    } catch (err) {
      setFinancialReview(current => current ? { ...current, error: err instanceof Error ? err.message : 'Không thể hoàn tất thao tác.' } : current)
    } finally { setBusy(false) }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter(c =>
      (statusFilter === 'all' || c.status === statusFilter) &&
      (!q || `${c.title} ${c.description} ${c.subject} ${c.grade}`.toLowerCase().includes(q))
    )
  }, [items, query, statusFilter])
  const activeEnrollmentsForReview = financialReview?.enrollments.filter(item => item.status === 'active') ?? []
  const financialReviewAmount = activeEnrollmentsForReview.reduce((sum, item) => sum + item.tuitionVnd, 0)

  return (
    <div className="teacher-page teacher-courses">
      <header className="cm-header">
        <div>
          <h1>Khóa học của tôi</h1>
          <p>Quản lý khóa học Toán 12 độc lập. Content Manager sẽ duyệt trước khi khóa học mở đăng ký.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={openCreate}>
            <Plus size={16} /> Tạo khóa học
          </button>
        </div>
      </header>

      {error && !modalOpen && (
        <div className="cm-alert cm-alert-error" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>Không thể hoàn tất thao tác</strong>
            <div>{error}</div>
          </div>
        </div>
      )}
      {notice && (
        <div className="cm-alert cm-alert-success" role="status">
          <Check size={18} />
          <div>{notice}</div>
        </div>
      )}

      <div className="teacher-filter-row">
        <label className="teacher-search cm-search-field">
          <Search size={16} />
          <input
            aria-label="Tìm khóa học"
            placeholder="Tìm theo tên khóa học, mô tả…"
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </label>
        <select
          className="cm-select"
          aria-label="Lọc trạng thái khóa học"
          value={statusFilter}
          onChange={event => setStatusFilter(event.target.value)}
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="draft">Bản nháp</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã xuất bản</option>
          <option value="rejected">Cần chỉnh sửa</option>
          <option value="completed">Đã hoàn thành</option>
          <option value="cancelled">Đã hủy</option>
        </select>
        <span className="teacher-result-count">
          {loading ? 'Đang tải…' : `${filtered.length} / ${items.length} khóa học`}
        </span>
      </div>

      <section className="cm-card">
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr>
                <th>Khóa học</th>
                <th>Lịch giảng dạy</th>
                <th>Học phí</th>
                <th>Trạng thái</th>
                <th>Cập nhật</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} role="status">Đang tải danh sách khóa học…</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    {items.length ? 'Không có khóa học khớp bộ lọc.' : 'Bạn chưa tạo khóa học nào. Nhấn “Tạo khóa học” để bắt đầu.'}
                  </td>
                </tr>
              ) : (
                filtered.map(course => {
                  const canEdit = course.status === 'draft' || course.status === 'rejected'
                  return (
                    <tr key={course.id}>
                      <td>
                        <strong>{course.title}</strong>
                        {course.rejectionReason ? (
                          <small className="teacher-muted" style={{ color: 'var(--danger, #b42318)' }}>
                            Lý do từ chối: {course.rejectionReason}
                          </small>
                        ) : course.description ? (
                          <small className="teacher-muted">{course.description}</small>
                        ) : null}
                      </td>
                      <td>
                        <strong>{formatDate(course.startDate)} – {formatDate(course.endDate)}</strong>
                        <small className="teacher-muted">{course.maxStudents ? `Tối đa ${course.maxStudents} học viên` : 'Chưa giới hạn sĩ số'}</small>
                        {course.scheduleJson && <small className="teacher-muted" style={{ whiteSpace: 'pre-wrap' }}>{formatSchedule(course.scheduleJson)}</small>}
                      </td>
                      <td>{formatPrice(course.priceVnd)}</td>
                      <td>
                        <span className={`cm-badge ${teacherStatusClass(course.status)}`}>
                          {course.status === 'pending' ? 'Chờ duyệt' : teacherStatusLabel(course.status)}
                        </span>
                      </td>
                      <td>{formatDate(course.updatedAt)}</td>
                      <td>
                        <div className="cm-actions">
                          {canEdit ? (
                            <>
                              <button
                                type="button"
                                className="cm-btn cm-btn-sm"
                                disabled={busy}
                                onClick={() => openEdit(course)}
                              >
                                <Edit3 size={14} /> Sửa
                              </button>
                              {confirmSubmitId === course.id ? (
                                <>
                                  <button
                                    type="button"
                                    className="cm-btn cm-btn-sm cm-btn-primary"
                                    disabled={busy}
                                    onClick={() => void publishCourse(course)}
                                  >
                                    Xác nhận gửi duyệt
                                  </button>
                                  <button
                                    type="button"
                                    className="cm-btn cm-btn-sm"
                                    disabled={busy}
                                    onClick={() => setConfirmSubmitId(null)}
                                  >
                                    Huỷ
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="cm-btn cm-btn-sm cm-btn-primary"
                                  disabled={busy}
                                  onClick={() => setConfirmSubmitId(course.id)}
                                >
                                  <Send size={14} /> Gửi duyệt
                                </button>
                              )}
                            </>
                          ) : course.status === 'approved' ? (
                            <>
                              {onOpenMaterials && <button type="button" className="cm-btn cm-btn-sm" disabled={busy} onClick={() => onOpenMaterials(course.id)}>Học liệu</button>}
                              {onOpenAssessments && <button type="button" className="cm-btn cm-btn-sm" disabled={busy} onClick={() => onOpenAssessments(course.id)}>Bài tập và kiểm tra</button>}
                              {onOpenAnalytics && <button type="button" className="cm-btn cm-btn-sm" disabled={busy} onClick={() => onOpenAnalytics(course.id)}><BarChart3 size={14} /> Phân tích</button>}
                              <button type="button" className="cm-btn cm-btn-sm" disabled={busy} onClick={() => setAnnouncementCourse(course)}>Thông báo</button>
                              <button type="button" className="cm-btn cm-btn-sm" disabled={busy} onClick={() => void manageCourse(course)}>Học viên và học phí</button>
                              <button type="button" className="cm-btn cm-btn-sm cm-btn-primary" disabled={busy} onClick={() => void reviewFinancialAction(course, 'complete')}>Hoàn thành</button>
                              <button type="button" className="cm-btn cm-btn-sm" disabled={busy} onClick={() => void reviewFinancialAction(course, 'cancel')}>Hủy và hoàn tiền</button>
                            </>
                          ) : (
                            <span className="teacher-muted">
                              {course.status === 'pending' ? 'Đang chờ duyệt' : 'Đã khóa chỉnh sửa'}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {announcementCourse && <TeacherCourseAnnouncements key={announcementCourse.id} courseId={announcementCourse.id} courseTitle={announcementCourse.title} onClose={() => setAnnouncementCourse(null)} />}

      {roster && <section className="cm-card" aria-label="Danh sách học viên khóa học">
        <header className="cm-header"><div><h2>{roster.course.title}: học viên và học phí giữ</h2><p>Số tiền chỉ được quyết toán khi hoàn thành khóa học.</p></div><button type="button" className="cm-btn" onClick={() => setRoster(null)}>Đóng</button></header>
        {roster.items.length ? <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Học viên</th><th>Học phí</th><th>Trạng thái</th><th>Ngày đăng ký</th></tr></thead><tbody>{roster.items.map(item => <tr key={item.id}><td>{item.studentName}<small className="cm-muted">{item.studentGrade || ''}</small></td><td>{formatPrice(item.tuitionVnd)}</td><td>{enrollmentStatusLabel(item.status)}</td><td>{formatDate(item.enrolledAt)}</td></tr>)}</tbody></table></div> : <p>Chưa có học viên đăng ký.</p>}
      </section>}

      {financialReview && <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setFinancialReview(null) }}><section ref={financialDialogRef} className="cm-modal" role="dialog" aria-modal="true" aria-labelledby="course-finance-confirm-title" tabIndex={-1}>
        <header className="cm-modal-header"><h2 id="course-finance-confirm-title">{financialReview.action === 'complete' ? 'Hoàn thành khóa học' : 'Hủy khóa học'}</h2><button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng xác nhận" disabled={busy} autoFocus onClick={() => setFinancialReview(null)}><X size={16} /></button></header>
        <div className="cm-modal-body"><p><strong>{financialReview.course.title}</strong></p>
          <p>{financialReview.action === 'complete' ? 'Khóa học sẽ ngừng nhận đăng ký mới và toàn bộ học phí đang giữ sẽ được quyết toán cho giáo viên.' : 'Khóa học sẽ ngừng nhận đăng ký mới và toàn bộ học phí chưa quyết toán sẽ được hoàn lại cho học viên.'}</p>
          <dl className="teacher-finance-confirm-summary"><div><dt>Số học viên đang học</dt><dd>{activeEnrollmentsForReview.length}</dd></div><div><dt>{financialReview.action === 'complete' ? 'Học phí sẽ quyết toán' : 'Học phí sẽ hoàn'}</dt><dd>{formatPrice(financialReviewAmount)}</dd></div></dl>
          {activeEnrollmentsForReview.length === 0 && <p className="teacher-muted">Không có học phí đang giữ cần xử lý.</p>}
          {financialReview.error && <p role="alert" className="cm-alert cm-alert-error">{financialReview.error}</p>}
        </div>
        <footer className="cm-modal-footer"><button type="button" className="cm-btn" disabled={busy} onClick={() => setFinancialReview(null)}>Quay lại</button><button type="button" className="cm-btn cm-btn-primary" disabled={busy} onClick={() => void confirmFinancialAction()}>{busy ? 'Đang xử lý…' : financialReview.action === 'complete' ? 'Xác nhận hoàn thành' : 'Xác nhận hủy và hoàn tiền'}</button></footer>
      </section></div>}

      {modalOpen && (
        <div
          className="cm-modal-backdrop"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !busy) {
              closeCourseModal()
            }
          }}
        >
          <section className="cm-modal teacher-course-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-course-modal-title">
            <div className="cm-modal-header">
              <h2 id="teacher-course-modal-title">{editing ? 'Chỉnh sửa khóa học' : 'Tạo khóa học mới'}</h2>
              <button
                type="button"
                className="cm-btn cm-btn-sm"
                aria-label="Đóng"
                disabled={busy}
                onClick={closeCourseModal}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={e => void save(e)} className="teacher-modal-body">
              {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không thể lưu khóa học</strong><div>{error}</div></div></div>}
              <div className="cm-form-group">
                <label htmlFor="course-title">Tên khóa học <span aria-hidden="true">*</span></label>
                <input
                  id="course-title"
                  className="cm-input"
                  required
                  maxLength={200}
                  value={form.title}
                  onChange={event => setForm(c => ({ ...c, title: event.target.value }))}
                  disabled={busy}
                />
              </div>
              <div className="cm-grid-2">
                <div className="cm-form-group">
                  <label htmlFor="course-price">Học phí (VND)</label>
                  <input
                    id="course-price"
                    className="cm-input"
                    type="number"
                    min={0}
                    max={100000000}
                    step={1}
                    required
                    value={form.priceVnd}
                    onChange={event => setForm(c => ({ ...c, priceVnd: event.target.value }))}
                    disabled={busy}
                  />
                </div>
                <div className="cm-form-group">
                  <label htmlFor="course-max-students">Sĩ số tối đa (để trống nếu không giới hạn)</label>
                  <input
                    id="course-max-students"
                    className="cm-input"
                    type="number"
                    min={1}
                    max={10000}
                    step={1}
                    value={form.maxStudents}
                    onChange={event => setForm(c => ({ ...c, maxStudents: event.target.value }))}
                    disabled={busy}
                  />
                </div>
              </div>
              <div className="cm-grid-2">
                <div className="cm-form-group">
                  <label htmlFor="course-start-date">Bắt đầu giảng dạy</label>
                  <input id="course-start-date" className="cm-input" type="datetime-local" value={form.startDate} onChange={event => setForm(c => ({ ...c, startDate: event.target.value }))} disabled={busy} />
                  <small>Ngày bắt đầu dạy; khóa đã được duyệt có thể nhận đăng ký trước ngày này.</small>
                </div>
                <div className="cm-form-group">
                  <label htmlFor="course-end-date">Kết thúc giảng dạy</label>
                  <input id="course-end-date" className="cm-input" type="datetime-local" value={form.endDate} onChange={event => setForm(c => ({ ...c, endDate: event.target.value }))} disabled={busy} />
                  <small>Khóa học không nhận đăng ký mới từ thời điểm kết thúc.</small>
                </div>
              </div>
              <fieldset className="cm-form-group" style={{ border: 0, padding: 0, margin: 0 }}>
                <legend>Lịch giảng dạy hằng tuần (không bắt buộc)</legend>
                <small>Thêm buổi học theo ngày, giờ và hình thức. Lịch là thông tin hiển thị cho học viên; không tạo cuộc họp tự động.</small>
                {form.scheduleSlots.map((slot, index) => <div className="cm-grid-2" key={`schedule-${index}`}>
                  <label className="teacher-field">Ngày<select className="cm-select" value={slot.weekday} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, weekday: Number(event.target.value) } : item) }))} disabled={busy}>{weekdays.map((day, dayIndex) => <option key={day} value={dayIndex + 1}>{day}</option>)}</select></label>
                  <label className="teacher-field">Hình thức<select className="cm-select" value={slot.delivery} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, delivery: event.target.value as ScheduleSlot['delivery'] } : item) }))} disabled={busy}><option value="online">Trực tuyến</option><option value="in_person">Trực tiếp</option><option value="hybrid">Kết hợp</option></select></label>
                  <label className="teacher-field">Bắt đầu<input className="cm-input" type="time" value={slot.startTime} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, startTime: event.target.value } : item) }))} required disabled={busy} /></label>
                  <label className="teacher-field">Kết thúc<input className="cm-input" type="time" value={slot.endTime} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, endTime: event.target.value } : item) }))} required disabled={busy} /></label>
                  {slot.delivery !== 'online' && <label className="teacher-field">Địa điểm hoặc hướng dẫn<input className="cm-input" maxLength={200} value={slot.location} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, location: event.target.value } : item) }))} disabled={busy} /></label>}
                  <button type="button" className="cm-btn cm-btn-sm" onClick={() => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.filter((_, i) => i !== index) }))} disabled={busy}>Xóa buổi {index + 1}</button>
                </div>)}
                <button type="button" className="cm-btn cm-btn-sm" onClick={() => setForm(current => ({ ...current, scheduleSlots: [...current.scheduleSlots, { weekday: 1, startTime: '19:00', endTime: '20:30', delivery: 'online', location: '' }] }))} disabled={busy || form.scheduleSlots.length >= 14}><Plus size={14} /> Thêm buổi học</button>
                <label className="teacher-field">Ghi chú lịch cũ / bổ sung<textarea className="cm-textarea" rows={2} maxLength={1500} value={form.scheduleNotes} onChange={event => setForm(current => ({ ...current, scheduleNotes: event.target.value }))} disabled={busy} /></label>
              </fieldset>
              <div className="cm-form-group">
                <label htmlFor="course-objectives">Mục tiêu học tập</label>
                <input
                  id="course-objectives"
                  className="cm-input"
                  maxLength={2000}
                  placeholder="Ví dụ: Nắm vững đạo hàm, tích phân và luyện đề THPT Quốc gia"
                  value={form.learningObjectives}
                  onChange={event => setForm(c => ({ ...c, learningObjectives: event.target.value }))}
                  disabled={busy}
                />
              </div>
              <div className="cm-form-group">
                <label htmlFor="course-description">Mô tả khóa học</label>
                <textarea
                  id="course-description"
                  className="cm-textarea"
                  rows={4}
                  maxLength={2000}
                  value={form.description}
                  onChange={event => setForm(c => ({ ...c, description: event.target.value }))}
                  disabled={busy}
                />
              </div>
              <p className="teacher-inline-note">Khóa học mới ở trạng thái bản nháp. Hãy kiểm tra thông tin và gửi duyệt để học viên có thể đăng ký sau khi được phê duyệt.</p>
              <footer className="teacher-modal-footer">
                <button
                  type="button"
                  className="cm-btn"
                  disabled={busy}
                  onClick={closeCourseModal}
                >
                  Huỷ
                </button>
                <button type="submit" className="cm-btn cm-btn-primary" disabled={busy || !form.title.trim()}>
                  {busy ? 'Đang lưu…' : 'Lưu nháp'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
