import { useCallback, useEffect, useState } from 'react'
import { BookOpen, CalendarDays, RefreshCw, Users, X } from 'lucide-react'
import { contentRequest } from '../content/contentApi'
import { EmptyState, ErrorState, PageHeader } from './studentShared'

type Course = {
  id: string
  title: string
  description: string
  subject: string
  grade: string
  priceVnd: number
  publishedAt?: string | null
  learningObjectives?: string | null
  maxStudents?: number | null
  enrolledCount?: number
  startDate?: string | null
  endDate?: string | null
  scheduleJson?: string | null
  teacherName?: string
}
type Enrollment = Pick<Course, 'title' | 'description' | 'subject' | 'grade' | 'startDate' | 'teacherName'> & {
  enrollmentId: string
  courseId: string
  status: string
  tuitionVnd: number
  enrolledAt: string
}
type CourseGrade = { assignmentId: string; assignmentTitle: string; score: number; maxScore: number; feedback?: string | null; gradedAt?: string | null }

const fmtDate = (value?: string | null) =>
  value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(value))
    : '—'
const enrollmentClosed = (course: Course) => Boolean(course.endDate && Date.parse(course.endDate) <= Date.now())
const courseIsFull = (course: Course) => course.maxStudents != null && (course.enrolledCount ?? 0) >= course.maxStudents

export default function StudentCoursesPage({ initialTab = 'discover' }: { initialTab?: 'discover' | 'mine' }) {
  const [items, setItems] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Course | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [enrolling, setEnrolling] = useState(false)
  const [notice, setNotice] = useState('')
  const [walletBalance, setWalletBalance] = useState<number | null>(null)
  const [tab, setTab] = useState<'discover' | 'mine'>(initialTab)
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false)
  const [grades, setGrades] = useState<Record<string, CourseGrade[]>>({})
  const [gradesOpen, setGradesOpen] = useState<Record<string, boolean>>({})
  const [gradesLoading, setGradesLoading] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [result, wallet] = await Promise.all([
        contentRequest<{ items: Course[] }>('/api/v1/student/courses'),
        contentRequest<{ balanceVnd: number }>('/api/v1/wallet').catch(() => null),
      ])
      setItems(result.items)
      if (wallet) setWalletBalance(wallet.balanceVnd)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được khóa học.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])
  const loadEnrollments = useCallback(async () => {
    setEnrollmentsLoading(true)
    setError('')
    try {
      const result = await contentRequest<{ items: Enrollment[] }>('/api/v1/student/courses/enrolled')
      setEnrollments(result.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được khóa học đã đăng ký.')
    } finally {
      setEnrollmentsLoading(false)
    }
  }, [])

  useEffect(() => { if (initialTab === 'mine') void loadEnrollments() }, [initialTab, loadEnrollments])

  const toggleGrades = async (courseId: string) => {
    if (gradesOpen[courseId]) { setGradesOpen(current => ({ ...current, [courseId]: false })); return }
    setGradesOpen(current => ({ ...current, [courseId]: true }))
    if (grades[courseId]) return
    setGradesLoading(courseId)
    try {
      const result = await contentRequest<{ items: CourseGrade[] }>(`/api/v1/student/courses/${encodeURIComponent(courseId)}/grades`)
      setGrades(current => ({ ...current, [courseId]: result.items }))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được kết quả học tập.')
    } finally { setGradesLoading(null) }
  }

  const openDetail = async (id: string) => {
    setDetailLoading(true)
    setError('')
    setNotice('')
    try {
      const [detail, wallet] = await Promise.all([
        contentRequest<Course>(`/api/v1/student/courses/${encodeURIComponent(id)}`),
        contentRequest<{ balanceVnd: number }>('/api/v1/wallet').catch(() => null),
      ])
      setSelected(detail)
      if (wallet) setWalletBalance(wallet.balanceVnd)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được chi tiết khóa học.')
    } finally {
      setDetailLoading(false)
    }
  }

  const enroll = async () => {
    if (!selected || enrolling) return
    setEnrolling(true)
    setError('')
    setNotice('')
    try {
      await contentRequest(`/api/v1/student/courses/${encodeURIComponent(selected.id)}/enroll`, { method: 'POST' })
      setNotice('Đăng ký thành công. Học phí được giữ an toàn đến khi khóa học hoàn thành.')
      await loadEnrollments()
      await load()
      const wallet = await contentRequest<{ balanceVnd: number }>('/api/v1/wallet').catch(() => null)
      if (wallet) setWalletBalance(wallet.balanceVnd)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể đăng ký khóa học. Hãy kiểm tra số dư ví.')
    } finally {
      setEnrolling(false)
    }
  }

  return (
    <div className="student-page">
      <PageHeader
        title="Khóa học giáo viên"
        description="Danh sách khóa học Toán 12 đã được quản trị viên phê duyệt."
        action={
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} /> Làm mới
          </button>
        }
      />
      <div role="tablist" aria-label="Khóa học" className="student-header-actions">
        <button type="button" role="tab" aria-selected={tab === 'discover'} className={`cm-btn ${tab === 'discover' ? 'cm-btn-primary' : ''}`} onClick={() => setTab('discover')}>Khám phá khóa học</button>
        <button type="button" role="tab" aria-selected={tab === 'mine'} className={`cm-btn ${tab === 'mine' ? 'cm-btn-primary' : ''}`} onClick={() => { setTab('mine'); void loadEnrollments() }}>Khóa học của tôi</button>
      </div>
      {tab === 'mine' && error && <ErrorState message={error} retry={() => void loadEnrollments()} />}
      {tab === 'mine' && (enrollmentsLoading ? <div className="student-surface student-loading" role="status">Đang tải khóa học đã đăng ký…</div> : !enrollments.length ? <div className="student-surface"><EmptyState icon={BookOpen} title="Bạn chưa đăng ký khóa học" description="Các khóa học đã thanh toán hoặc đăng ký thành công sẽ xuất hiện ở đây." /></div> : <div className="student-course-grid">{enrollments.map(course => <article className="student-surface student-course-card" key={course.enrollmentId}><div className="student-course-head"><span className="student-section-icon"><BookOpen size={18} /></span><strong>{course.status === 'settled' ? 'Đã hoàn tất' : 'Đang học'}</strong></div><h2>{course.title}</h2><p className="student-muted">{course.subject || 'Toán học'} · Lớp {course.grade || '12'} · {course.teacherName || 'Giáo viên'}</p><p className="student-course-desc">{course.description || 'Chưa có mô tả.'}</p><p className="student-muted">Bắt đầu {fmtDate(course.startDate)} · Đăng ký {fmtDate(course.enrolledAt)}</p><div className="student-header-actions"><button type="button" className="cm-btn cm-btn-sm" onClick={() => void openDetail(course.courseId)}>Xem nội dung khóa học</button><button type="button" className="cm-btn cm-btn-sm" aria-expanded={!!gradesOpen[course.courseId]} onClick={() => void toggleGrades(course.courseId)}>Bảng điểm</button></div>{gradesOpen[course.courseId] && <section aria-label={`Bảng điểm ${course.title}`} className="student-surface"><h3>Kết quả bài tập</h3>{gradesLoading === course.courseId ? <p role="status">Đang tải kết quả…</p> : !grades[course.courseId]?.length ? <p className="student-muted">Chưa có bài tập được chấm điểm.</p> : <ul>{grades[course.courseId].map(grade => <li key={grade.assignmentId}><strong>{grade.assignmentTitle}:</strong> {grade.score}/{grade.maxScore}{grade.gradedAt && <span className="student-muted"> · {fmtDate(grade.gradedAt)}</span>}{grade.feedback && <p>{grade.feedback}</p>}</li>)}</ul>}</section>}</article>)}</div>)}
      {tab === 'discover' && <>
      {error && <ErrorState message={error} retry={() => void load()} />}
      {loading && <div className="student-surface student-loading" role="status">Đang tải khóa học…</div>}
      {!loading && !error && !items.length && (
        <div className="student-surface">
          <EmptyState
            icon={BookOpen}
            title="Chưa có khóa học"
            description="Hiện chưa có khóa học giáo viên nào được phê duyệt để hiển thị."
          />
        </div>
      )}
      {!loading && items.length > 0 && (
        <div className="student-course-grid">
          {items.map(course => (
            <article className="student-surface student-course-card" key={course.id}>
              <div className="student-course-head">
                <span className="student-section-icon"><BookOpen size={18} /></span>
                <strong>{new Intl.NumberFormat('vi-VN').format(course.priceVnd)} ₫</strong>
              </div>
              <h2>{course.title}</h2>
              <p className="student-muted">{course.subject || 'Toán học'} · Lớp {course.grade || '12'}</p>
              <p className="student-course-desc">{course.description || 'Chưa có mô tả.'}</p>
              <p className="student-muted">Giáo viên: {course.teacherName || 'Giáo viên'} · Bắt đầu {fmtDate(course.startDate)}</p>
              <p className="student-muted">{course.enrolledCount ?? 0}{course.maxStudents ? ` / ${course.maxStudents}` : ''} học viên</p>
              {(enrollmentClosed(course) || courseIsFull(course)) && <p className="student-muted">{enrollmentClosed(course) ? 'Đã kết thúc, không nhận đăng ký mới.' : 'Đã đủ sĩ số.'}</p>}
              <button
                type="button"
                className="cm-btn cm-btn-sm"
                disabled={detailLoading}
                onClick={() => void openDetail(course.id)}
              >
                Xem chi tiết
              </button>
            </article>
          ))}
        </div>
      )}
      {selected && (
        <div
          className="student-modal-backdrop"
          role="presentation"
          onClick={event => { if (event.target === event.currentTarget) setSelected(null) }}
        >
          <section className="student-surface student-ticket-detail" role="dialog" aria-modal="true" aria-labelledby="course-detail-title">
            <header>
              <div>
                <h2 id="course-detail-title">{selected.title}</h2>
                <p>{selected.subject || 'Toán học'} · Lớp {selected.grade || '12'} · Phát hành {fmtDate(selected.publishedAt)}</p>
              </div>
              <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" onClick={() => setSelected(null)}>
                <X size={16} /> Đóng
              </button>
            </header>
            <p style={{ whiteSpace: 'pre-wrap' }}>{selected.description || 'Chưa có mô tả chi tiết.'}</p>
            <p><Users size={15} aria-hidden="true" /> {selected.teacherName || 'Giáo viên'} · {selected.enrolledCount ?? 0}{selected.maxStudents ? ` / ${selected.maxStudents}` : ''} học viên</p>
            <p><CalendarDays size={15} aria-hidden="true" /> Thời gian giảng dạy: {fmtDate(selected.startDate)} – {fmtDate(selected.endDate)}</p>
            {selected.learningObjectives && <section><h3>Mục tiêu học tập</h3><p style={{ whiteSpace: 'pre-wrap' }}>{selected.learningObjectives}</p></section>}
            {selected.scheduleJson && <section><h3>Lịch dự kiến</h3><p style={{ whiteSpace: 'pre-wrap' }}>{selected.scheduleJson}</p></section>}
            <p><strong>Học phí:</strong> {new Intl.NumberFormat('vi-VN').format(selected.priceVnd)} ₫{walletBalance !== null ? ` · Số dư ví: ${new Intl.NumberFormat('vi-VN').format(walletBalance)} ₫` : ''}</p>
            {walletBalance !== null && selected.priceVnd > walletBalance && (
              <p role="alert" className="cm-alert cm-alert-error">
                Số dư ví còn thiếu {new Intl.NumberFormat('vi-VN').format(selected.priceVnd - walletBalance)} ₫.{' '}
                <a href="/student/subscription?tab=wallet" style={{ fontWeight: 600, textDecoration: 'underline' }}>Nạp tiền vào ví</a>
              </p>
            )}
            {(enrollmentClosed(selected) || courseIsFull(selected)) && <p role="status" className="student-muted">{enrollmentClosed(selected) ? 'Khóa học đã kết thúc và không nhận đăng ký mới.' : 'Khóa học đã đạt sĩ số tối đa.'}</p>}
            {notice && <p role="status" className="cm-alert cm-alert-success">{notice}</p>}
            {error && <p role="alert" className="cm-alert cm-alert-error">{error}</p>}
            <button type="button" className="cm-btn cm-btn-primary" disabled={enrolling || !!notice || enrollmentClosed(selected) || courseIsFull(selected) || (walletBalance !== null && selected.priceVnd > walletBalance)} onClick={() => void enroll()}>
              {enrolling ? 'Đang đăng ký…' : selected.priceVnd > 0 ? 'Đăng ký và thanh toán bằng ví' : 'Đăng ký miễn phí'}
            </button>
          </section>
        </div>
      )}
      </>}
    </div>
  )
}
