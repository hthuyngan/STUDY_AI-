import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AlertTriangle, MoreHorizontal, Plus, X } from 'lucide-react'
import { contentRequest } from '../content/contentApi'
import { useTeacherModalLock } from './useTeacherModalLock'

export type TeacherCourse = {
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
  onlineCourseUrl?: string | null
  submittedAt?: string | null
  publishedAt?: string | null
  updatedAt: string
}

export type ScheduleSlot = {
  weekday: number
  startTime: string
  endTime: string
  delivery: 'online' | 'in_person' | 'hybrid'
  location: string
}

export type CourseForm = {
  title: string
  description: string
  priceVnd: string
  learningObjectives: string
  maxStudents: string
  startDate: string
  endDate: string
  scheduleSlots: ScheduleSlot[]
  scheduleNotes: string
  onlineCourseUrl: string
}

export type CourseEnrollment = {
  id: number
  studentName: string
  studentGrade?: string | null
  tuitionVnd: number
  status: string
  enrolledAt: string
  resolvedAt?: string | null
}

export type FinancialReviewState = {
  course: TeacherCourse
  action: 'complete' | 'cancel'
  enrollments: CourseEnrollment[]
  error: string
}

export const blankCourseForm: CourseForm = {
  title: '',
  description: '',
  priceVnd: '0',
  learningObjectives: '',
  maxStudents: '',
  startDate: '',
  endDate: '',
  scheduleSlots: [],
  scheduleNotes: '',
  onlineCourseUrl: '',
}

export const weekdays = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']

export function readSchedule(value?: string | null): Pick<CourseForm, 'scheduleSlots' | 'scheduleNotes'> {
  if (!value) return { scheduleSlots: [], scheduleNotes: '' }
  try {
    const parsed = JSON.parse(value) as { version?: number; recurringSlots?: ScheduleSlot[]; legacyNote?: string | null }
    if (parsed.version === 1 && Array.isArray(parsed.recurringSlots)) {
      return { scheduleSlots: parsed.recurringSlots, scheduleNotes: parsed.legacyNote ?? '' }
    }
  } catch { /* preserve older free-form schedule text below */ }
  return { scheduleSlots: [], scheduleNotes: value }
}

export function formatSchedule(value?: string | null) {
  const { scheduleSlots, scheduleNotes } = readSchedule(value)
  const entries = scheduleSlots.map(slot =>
    `${weekdays[slot.weekday - 1] ?? 'Ngày chưa xác định'} ${slot.startTime}–${slot.endTime}${slot.delivery === 'online' ? ' · Trực tuyến' : slot.delivery === 'in_person' ? ` · Trực tiếp${slot.location ? ` · ${slot.location}` : ''}` : ` · Kết hợp${slot.location ? ` · ${slot.location}` : ''}`}`
  )
  return [...entries, scheduleNotes].filter(Boolean).join('\n')
}

export const formatCoursePrice = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)} ₫`

export const enrollmentStatusLabel = (status: string) => {
  switch (status) {
    case 'active': return 'Đang học · học phí đang giữ'
    case 'settled': return 'Đã quyết toán'
    case 'refunded': return 'Đã hoàn học phí'
    default: return 'Chưa xác định'
  }
}

export const formatCourseDate = (value?: string | null) =>
  value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : '—'

export const toLocalDateTimeInput = (value?: string | null) => {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

export function courseToForm(course: TeacherCourse): CourseForm {
  return {
    title: course.title,
    description: course.description ?? '',
    priceVnd: String(course.priceVnd ?? 0),
    learningObjectives: course.learningObjectives ?? '',
    maxStudents: course.maxStudents ? String(course.maxStudents) : '',
    startDate: toLocalDateTimeInput(course.startDate),
    endDate: toLocalDateTimeInput(course.endDate),
    ...readSchedule(course.scheduleJson),
    onlineCourseUrl: course.onlineCourseUrl ?? '',
  }
}

export type OverflowMenuItem = {
  id: string
  label: string
  icon?: ReactNode
  danger?: boolean
  disabled?: boolean
  onSelect: () => void
}

export function CourseOverflowMenu({
  label = 'Thao tác khác',
  items,
  disabled = false,
}: {
  label?: string
  items: OverflowMenuItem[]
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<{ top: number; right: number; openUp: boolean }>({ top: 0, right: 0, openUp: false })
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const toggleMenu = () => {
    if (open) {
      setOpen(false)
      return
    }
    const rect = triggerRef.current?.getBoundingClientRect()
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom
      const estimatedHeight = Math.min(items.length * 38 + 16, 280)
      const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight
      setCoords({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        right: Math.max(8, window.innerWidth - rect.right),
        openUp,
      })
    }
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    const handleScrollOrResize = () => setOpen(false)
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', handleScrollOrResize)
    window.addEventListener('scroll', handleScrollOrResize, true)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', handleScrollOrResize)
      window.removeEventListener('scroll', handleScrollOrResize, true)
    }
  }, [open])

  if (!items.length) return null

  return (
    <div className="teacher-overflow-menu" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="cm-btn cm-btn-sm teacher-overflow-trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={toggleMenu}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>
      {open && (
        <div
          className={`teacher-overflow-popover ${coords.openUp ? 'open-up' : ''}`}
          role="menu"
          aria-label={label}
          style={{
            position: 'fixed',
            top: coords.top,
            right: coords.right,
            transform: coords.openUp ? 'translateY(-100%)' : undefined,
          }}
        >
          {items.map(item => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className={`teacher-overflow-item ${item.danger ? 'danger' : ''}`}
              disabled={disabled || item.disabled}
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function TeacherCourseFormModal({
  open,
  editing,
  busy,
  onBusyChange,
  onClose,
  onSaved,
}: {
  open: boolean
  editing: TeacherCourse | null
  busy: boolean
  onBusyChange: (next: boolean) => void
  onClose: () => void
  onSaved: (message: string) => Promise<void> | void
}) {
  const [form, setForm] = useState<CourseForm>(blankCourseForm)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setForm(editing ? courseToForm(editing) : blankCourseForm)
    setError(null)
  }, [open, editing])

  useTeacherModalLock(open, () => {
    if (!busy) onClose()
  })

  if (!open) return null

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
    const onlineCourseUrl = form.onlineCourseUrl.trim()
    if (onlineCourseUrl && (!/^https:\/\//i.test(onlineCourseUrl) || !URL.canParse(onlineCourseUrl))) {
      setError('Liên kết khóa học phải là URL HTTPS hợp lệ.')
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
      onlineCourseUrl: onlineCourseUrl || null,
    }

    onBusyChange(true)
    setError(null)
    try {
      if (editing) {
        await contentRequest(`/api/v1/teacher/courses/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        await onSaved('Đã cập nhật bản nháp khóa học.')
      } else {
        await contentRequest('/api/v1/teacher/courses', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        await onSaved('Đã tạo khóa học mới (trạng thái bản nháp).')
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu khóa học.')
    } finally {
      onBusyChange(false)
    }
  }

  return (
    <div
      className="cm-modal-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <section className="cm-modal teacher-course-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-course-modal-title">
        <div className="cm-modal-header">
          <h2 id="teacher-course-modal-title">{editing ? 'Chỉnh sửa khóa học' : 'Tạo khóa học mới'}</h2>
          <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" disabled={busy} onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={e => void save(e)} className="teacher-modal-body">
          {error && (
            <div className="cm-alert cm-alert-error" role="alert">
              <AlertTriangle size={18} />
              <div><strong>Không thể lưu khóa học</strong><div>{error}</div></div>
            </div>
          )}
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
          <div className="cm-form-group">
            <label htmlFor="course-online-url">Liên kết khóa học online</label>
            <input id="course-online-url" className="cm-input" type="url" inputMode="url" maxLength={2048} placeholder="https://..." value={form.onlineCourseUrl} onChange={event => setForm(c => ({ ...c, onlineCourseUrl: event.target.value }))} disabled={busy} />
            <small>Học viên đã đăng ký sẽ dùng liên kết này để vào lớp học trực tuyến.</small>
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
            {form.scheduleSlots.map((slot, index) => (
              <div className="cm-grid-2" key={`schedule-${index}`}>
                <label className="teacher-field">Ngày<select className="cm-select" value={slot.weekday} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, weekday: Number(event.target.value) } : item) }))} disabled={busy}>{weekdays.map((day, dayIndex) => <option key={day} value={dayIndex + 1}>{day}</option>)}</select></label>
                <label className="teacher-field">Hình thức<select className="cm-select" value={slot.delivery} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, delivery: event.target.value as ScheduleSlot['delivery'] } : item) }))} disabled={busy}><option value="online">Trực tuyến</option><option value="in_person">Trực tiếp</option><option value="hybrid">Kết hợp</option></select></label>
                <label className="teacher-field">Bắt đầu<input className="cm-input" type="time" value={slot.startTime} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, startTime: event.target.value } : item) }))} required disabled={busy} /></label>
                <label className="teacher-field">Kết thúc<input className="cm-input" type="time" value={slot.endTime} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, endTime: event.target.value } : item) }))} required disabled={busy} /></label>
                {slot.delivery !== 'online' && <label className="teacher-field">Địa điểm hoặc hướng dẫn<input className="cm-input" maxLength={200} value={slot.location} onChange={event => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.map((item, i) => i === index ? { ...item, location: event.target.value } : item) }))} disabled={busy} /></label>}
                <button type="button" className="cm-btn cm-btn-sm" onClick={() => setForm(current => ({ ...current, scheduleSlots: current.scheduleSlots.filter((_, i) => i !== index) }))} disabled={busy}>Xóa buổi {index + 1}</button>
              </div>
            ))}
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
            <button type="button" className="cm-btn" disabled={busy} onClick={onClose}>Huỷ</button>
            <button type="submit" className="cm-btn cm-btn-primary" disabled={busy || !form.title.trim()}>
              {busy ? 'Đang lưu…' : 'Lưu nháp'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  )
}

export function TeacherCourseFinanceModal({
  review,
  invokerRef,
  busy,
  onClose,
  onConfirm,
}: {
  review: FinancialReviewState | null
  invokerRef: React.MutableRefObject<HTMLElement | null>
  busy: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const dialogRef = useRef<HTMLElement>(null)
  const wasOpenRef = useRef(false)
  const isOpen = !!review

  useTeacherModalLock(isOpen, () => {
    if (!busy) onClose()
  })

  useEffect(() => {
    const wasOpen = wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!isOpen) {
      if (wasOpen && invokerRef.current?.isConnected) invokerRef.current.focus()
      invokerRef.current = null
      return
    }
    if (wasOpen) return
    const dialog = dialogRef.current
    if (!dialog) return
    const focusables = () => [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    focusables()[0]?.focus()
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const elements = focusables()
      if (!elements.length) return
      if (event.shiftKey && document.activeElement === elements[0]) {
        event.preventDefault()
        elements[elements.length - 1].focus()
      } else if (!event.shiftKey && document.activeElement === elements[elements.length - 1]) {
        event.preventDefault()
        elements[0].focus()
      }
    }
    document.addEventListener('keydown', trapFocus)
    return () => document.removeEventListener('keydown', trapFocus)
  }, [isOpen, invokerRef])

  if (!review) return null

  const activeEnrollments = review.enrollments.filter(item => item.status === 'active')
  const totalAmount = activeEnrollments.reduce((sum, item) => sum + item.tuitionVnd, 0)

  return (
    <div
      className="cm-modal-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <section ref={dialogRef} className="cm-modal" role="dialog" aria-modal="true" aria-labelledby="course-finance-confirm-title" tabIndex={-1}>
        <header className="cm-modal-header">
          <h2 id="course-finance-confirm-title">{review.action === 'complete' ? 'Hoàn thành khóa học' : 'Hủy khóa học'}</h2>
          <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng xác nhận" disabled={busy} autoFocus onClick={onClose}>
            <X size={16} />
          </button>
        </header>
        <div className="cm-modal-body">
          <p><strong>{review.course.title}</strong></p>
          <p>
            {review.action === 'complete'
              ? 'Khóa học sẽ ngừng nhận đăng ký mới và toàn bộ học phí đang giữ sẽ được quyết toán cho giáo viên.'
              : 'Khóa học sẽ ngừng nhận đăng ký mới và toàn bộ học phí chưa quyết toán sẽ được hoàn lại cho học viên.'}
          </p>
          <dl className="teacher-finance-confirm-summary">
            <div><dt>Số học viên đang học</dt><dd>{activeEnrollments.length}</dd></div>
            <div><dt>{review.action === 'complete' ? 'Học phí sẽ quyết toán' : 'Học phí sẽ hoàn'}</dt><dd>{formatCoursePrice(totalAmount)}</dd></div>
          </dl>
          {activeEnrollments.length === 0 && <p className="teacher-muted">Không có học phí đang giữ cần xử lý.</p>}
          {review.error && <p role="alert" className="cm-alert cm-alert-error">{review.error}</p>}
        </div>
        <footer className="cm-modal-footer">
          <button type="button" className="cm-btn" disabled={busy} onClick={onClose}>Quay lại</button>
          <button
            type="button"
            className={`cm-btn ${review.action === 'cancel' ? 'cm-btn-danger' : 'cm-btn-primary'}`}
            disabled={busy}
            onClick={() => void onConfirm()}
          >
            {busy ? 'Đang xử lý…' : review.action === 'complete' ? 'Xác nhận hoàn thành' : 'Xác nhận hủy và hoàn tiền'}
          </button>
        </footer>
      </section>
    </div>
  )
}
