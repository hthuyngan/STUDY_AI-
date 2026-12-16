import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, CalendarDays, Download, ExternalLink, FileText, RefreshCw, Search, Users, X } from 'lucide-react'
import { authenticatedFetch } from '../auth'
import { contentRequest } from '../content/contentApi'
import RichMathHtmlRenderer from '../content/RichMathHtmlRenderer'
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
  onlineCourseUrl?: string | null
  teacherName?: string
}
type Enrollment = Pick<Course, 'title' | 'description' | 'subject' | 'grade' | 'startDate' | 'endDate' | 'scheduleJson' | 'onlineCourseUrl' | 'teacherName' | 'learningObjectives' | 'maxStudents'> & {
  enrollmentId: string
  courseId: string
  status: string
  tuitionVnd: number
  enrolledAt: string
}
type CourseGrade = { assignmentId: string; assignmentTitle: string; score: number; maxScore: number; feedback?: string | null; gradedAt?: string | null }
type CourseWorkspace = {
  courseId: string; title: string; enrollmentStatus: string
  onlineCourseUrl?: string | null
  notices: { id: string; title: string; body: string; isPinned: boolean; createdAt: string }[]
  materials: { id: string; title: string; category: string; materialType?: string; description?: string | null; fileName: string; storagePathOrUrl: string }[]
  assignments: { id: string; title: string; description?: string | null; dueDate: string; maxScore: number; status: string; submissionStatus?: string | null; score?: number | null; feedback?: string | null }[]
  exams: { id: string; title: string; openAt?: string | null; closeAt?: string | null; durationMinutes: number; resultsPublished: boolean }[]
  examResults: { examId: string; examTitle: string; attemptNumber: number; score: number; maxScore: number; completedAt: string }[]
}

const fmtDate = (value?: string | null) =>
  value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(value))
    : '—'
const fmtDateTime = (value?: string | null) =>
  value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : '—'
const enrollmentClosed = (course: Course) => Boolean(course.endDate && Date.parse(course.endDate) <= Date.now())
const courseIsFull = (course: Course) => course.maxStudents != null && (course.enrolledCount ?? 0) >= course.maxStudents
const submissionLabel = (status?: string | null) => ({ draft: 'Bản nháp', submitted: 'Đã nộp · chờ chấm', graded: 'Đã chấm' }[status ?? ''] ?? 'Chưa nộp')
const assignmentActionLabel = (status?: string | null) => ({ draft: 'Tiếp tục bản nháp', submitted: 'Xem bài đã nộp', graded: 'Xem nhận xét' }[status ?? ''] ?? 'Mở và nộp bài')
const examWindowState = (exam: CourseWorkspace['exams'][number], now = Date.now()) => {
  const opensAt = exam.openAt ? Date.parse(exam.openAt) : null
  const closesAt = exam.closeAt ? Date.parse(exam.closeAt) : null
  if (opensAt !== null && !Number.isFinite(opensAt)) return { available: false, label: 'Chưa xác định giờ mở' }
  if (closesAt !== null && !Number.isFinite(closesAt)) return { available: false, label: 'Chưa xác định giờ đóng' }
  if (opensAt !== null && closesAt !== null && opensAt >= closesAt) return { available: false, label: 'Lịch kiểm tra không hợp lệ' }
  if (opensAt !== null && now < opensAt) return { available: false, label: `Mở ${fmtDateTime(exam.openAt)}` }
  if (closesAt !== null && now >= closesAt) return { available: false, label: 'Đã hết thời gian' }
  return { available: true, label: 'Đang mở' }
}
const scheduleText = (value?: string | null) => {
  if (!value) return ''
  try {
    const parsed = JSON.parse(value) as { version?: number; recurringSlots?: { weekday: number; startTime: string; endTime: string; delivery: string; location?: string }[]; legacyNote?: string | null }
    if (parsed.version === 1 && Array.isArray(parsed.recurringSlots)) {
      const days = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']
      return [...parsed.recurringSlots.map(slot => `${days[slot.weekday - 1] ?? 'Ngày chưa xác định'} · ${slot.startTime}–${slot.endTime} · ${slot.delivery === 'online' ? 'Trực tuyến' : slot.delivery === 'in_person' ? 'Trực tiếp' : 'Kết hợp'}${slot.location ? ` · ${slot.location}` : ''}`), parsed.legacyNote ?? ''].filter(Boolean).join('\n')
    }
  } catch { /* legacy schedule text remains readable */ }
  return value
}

export default function StudentCoursesPage({ initialTab = 'discover', openAssignment, openExams }: { initialTab?: 'discover' | 'mine'; openAssignment?: (id: string) => void; openExams?: (examId: string, courseId: string) => void }) {
  const [items, setItems] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [courseSearch, setCourseSearch] = useState('')
  const [enrollmentSearch, setEnrollmentSearch] = useState('')
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Course | null>(null)
  const [selectedIsEnrolled, setSelectedIsEnrolled] = useState(false)
  const [selectedEnrollmentStatus, setSelectedEnrollmentStatus] = useState<string | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [enrolling, setEnrolling] = useState(false)
  const [notice, setNotice] = useState('')
  const [walletBalance, setWalletBalance] = useState<number | null>(null)
  const [tab, setTab] = useState<'discover' | 'mine'>(initialTab)
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false)
  const [grades, setGrades] = useState<Record<string, CourseGrade[]>>({})
  const [gradesError, setGradesError] = useState<Record<string, string>>({})
  const [gradesOpen, setGradesOpen] = useState<Record<string, boolean>>({})
  const [gradesLoading, setGradesLoading] = useState<string | null>(null)
  const [workspace, setWorkspace] = useState<CourseWorkspace | null>(null)
  const [workspaceLoading, setWorkspaceLoading] = useState(false)
  const [workspaceError, setWorkspaceError] = useState('')
  const [downloadingMaterialId, setDownloadingMaterialId] = useState<string | null>(null)
  const [materialDownloadError, setMaterialDownloadError] = useState<{ courseId: string; message: string } | null>(null)
  const [readingLecture, setReadingLecture] = useState<{ title: string; description?: string | null; contentHtml?: string | null; updatedAt?: string } | null>(null)
  const [lectureLoading, setLectureLoading] = useState(false)
  const [clockNow, setClockNow] = useState(() => Date.now())
  const courseDialogRef = useRef<HTMLElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const discoveryRequestSequence = useRef(0)
  const detailRequestSequence = useRef(0)
  const workspaceRequestSequence = useRef(0)

  useEffect(() => {
    if (!selected) return
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = courseDialogRef.current
    const previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog?.querySelector<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelected(null)
        previousFocusRef.current?.focus()
        return
      }
      if (event.key !== 'Tab' || !dialog) return
      const focusables = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      if (!focusables.length) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousBodyOverflow
    }
  }, [selected])

  useEffect(() => {
    if (!selected || !workspace) return
    const refreshClock = () => setClockNow(Date.now())
    refreshClock()
    const timer = window.setInterval(refreshClock, 15_000)
    return () => window.clearInterval(timer)
  }, [selected, workspace])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [result, wallet] = await Promise.all([
        contentRequest<{ items: Course[] }>('/api/v1/student/courses'),
        contentRequest<{ balanceVnd: number }>('/api/v1/wallet').catch(() => null),
      ])
      setItems(result.items)
      setWalletBalance(wallet?.balanceVnd ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được khóa học.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])
  const matchingCourses = items.filter(course => {
    const term = courseSearch.trim().toLocaleLowerCase('vi')
    return !term || [course.title, course.description, course.teacherName, course.subject].some(value => value?.toLocaleLowerCase('vi').includes(term))
  })
  const matchingEnrollments = enrollments.filter(course => {
    const term = enrollmentSearch.trim().toLocaleLowerCase('vi')
    return !term || [course.title, course.description, course.teacherName, course.subject].some(value => value?.toLocaleLowerCase('vi').includes(term))
  })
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

  const loadCourseGrades = async (courseId: string) => {
    setGradesLoading(courseId)
    setGradesError(current => ({ ...current, [courseId]: '' }))
    try {
      const result = await contentRequest<{ items: CourseGrade[] }>(`/api/v1/student/courses/${encodeURIComponent(courseId)}/grades`)
      setGrades(current => ({ ...current, [courseId]: result.items }))
    } catch (e) {
      setGradesError(current => ({ ...current, [courseId]: e instanceof Error ? e.message : 'Không tải được kết quả học tập.' }))
    } finally { setGradesLoading(null) }
  }

  const toggleGrades = async (courseId: string) => {
    if (gradesOpen[courseId]) { setGradesOpen(current => ({ ...current, [courseId]: false })); return }
    setGradesOpen(current => ({ ...current, [courseId]: true }))
    if (!grades[courseId]) await loadCourseGrades(courseId)
  }

  const loadCourseWorkspace = async (courseId: string) => {
    const requestSequence = ++workspaceRequestSequence.current
    setWorkspaceLoading(true)
    setWorkspaceError('')
    try {
      const result = await contentRequest<CourseWorkspace>(`/api/v1/student/courses/${encodeURIComponent(courseId)}/workspace`)
      if (requestSequence === workspaceRequestSequence.current) setWorkspace(result)
    } catch (e) {
      if (requestSequence === workspaceRequestSequence.current) setWorkspaceError(e instanceof Error ? e.message : 'Không tải được nội dung khóa học.')
    } finally {
      if (requestSequence === workspaceRequestSequence.current) setWorkspaceLoading(false)
    }
  }

  const openDetail = async (id: string, enrollment?: Enrollment) => {
    const requestSequence = ++detailRequestSequence.current
    workspaceRequestSequence.current++
    setDetailLoading(true)
    setError('')
    setWorkspace(null)
    setWorkspaceError('')
    setWorkspaceLoading(false)
    try {
      const [detail, wallet] = await Promise.all([
        contentRequest<Course>(`/api/v1/student/courses/${encodeURIComponent(id)}`).catch(error => {
          if (!enrollment) throw error
          return { id, title: enrollment.title, description: enrollment.description, subject: enrollment.subject, grade: enrollment.grade, priceVnd: enrollment.tuitionVnd, startDate: enrollment.startDate, endDate: enrollment.endDate, scheduleJson: enrollment.scheduleJson, onlineCourseUrl: enrollment.onlineCourseUrl, learningObjectives: enrollment.learningObjectives, maxStudents: enrollment.maxStudents, teacherName: enrollment.teacherName } as Course
        }),
        contentRequest<{ balanceVnd: number }>('/api/v1/wallet').catch(() => null),
      ])
      if (requestSequence !== detailRequestSequence.current) return
      setNotice('')
      setSelected(detail)
      setSelectedIsEnrolled(!!enrollment)
      setSelectedEnrollmentStatus(enrollment?.status ?? null)
      setWalletBalance(wallet?.balanceVnd ?? null)
      if (enrollment) await loadCourseWorkspace(id)
    } catch (e) {
      if (requestSequence === detailRequestSequence.current) setError(e instanceof Error ? e.message : 'Không tải được chi tiết khóa học.')
    } finally {
      if (requestSequence === detailRequestSequence.current) setDetailLoading(false)
    }
  }

  const openDiscoveryCourse = async (id: string) => {
    const requestSequence = ++discoveryRequestSequence.current
    setDetailLoading(true)
    setError('')
    try {
      const result = await contentRequest<{ items: Enrollment[] }>('/api/v1/student/courses/enrolled')
      if (requestSequence !== discoveryRequestSequence.current) return
      setEnrollments(result.items)
      const enrollment = result.items.find(item => item.courseId === id && (item.status === 'active' || item.status === 'settled'))
      await openDetail(id, enrollment)
    } catch (reason) {
      if (requestSequence === discoveryRequestSequence.current) setError(reason instanceof Error ? reason.message : 'Không kiểm tra được tình trạng đăng ký. Vui lòng thử lại.')
    } finally { if (requestSequence === discoveryRequestSequence.current) setDetailLoading(false) }
  }

  const enroll = async () => {
    if (!selected || enrolling) return
    setEnrolling(true)
    setError('')
    setNotice('')
    try {
      await contentRequest(`/api/v1/student/courses/${encodeURIComponent(selected.id)}/enroll`, { method: 'POST' })
      setNotice('Đăng ký thành công. Học phí được giữ an toàn đến khi khóa học hoàn thành.')
      setSelectedIsEnrolled(true)
      setSelectedEnrollmentStatus('active')
      await loadEnrollments()
      await load()
      const wallet = await contentRequest<{ balanceVnd: number }>('/api/v1/wallet').catch(() => null)
      setWalletBalance(wallet?.balanceVnd ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể đăng ký khóa học. Hãy kiểm tra số dư ví.')
    } finally {
      setEnrolling(false)
    }
  }

  const downloadMaterial = async (material: CourseWorkspace['materials'][number]) => {
    if (downloadingMaterialId) return
    const courseId = selected?.id
    if (!courseId) return
    setDownloadingMaterialId(material.id)
    setMaterialDownloadError(null)
    try {
      const response = await authenticatedFetch(material.storagePathOrUrl, AbortSignal.timeout(30000))
      if (!response.ok) throw new Error('Không thể tải học liệu. Vui lòng đăng nhập lại hoặc thử sau.')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = material.fileName || material.title
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setMaterialDownloadError({ courseId, message: e instanceof Error ? e.message : 'Không thể tải học liệu.' })
    } finally { setDownloadingMaterialId(null) }
  }

  const openLectureReader = async (material: CourseWorkspace['materials'][number]) => {
    if (!selected || lectureLoading) return
    setLectureLoading(true)
    setMaterialDownloadError(null)
    try {
      const detail = await contentRequest<{ title: string; description?: string | null; contentHtml?: string | null; updatedAt?: string }>(
        `/api/v1/learner/workspace/courses/${encodeURIComponent(selected.id)}/materials/${encodeURIComponent(material.id)}`
      )
      setReadingLecture(detail)
    } catch (e) {
      setMaterialDownloadError({ courseId: selected.id, message: e instanceof Error ? e.message : 'Không thể mở bài giảng.' })
    } finally {
      setLectureLoading(false)
    }
  }

  return (
    <div className="student-page">
      <PageHeader
        title={tab === 'mine' ? 'Khóa học của tôi' : 'Khám phá khóa học'}
        description={tab === 'mine' ? 'Theo dõi nội dung và kết quả của các khóa học đã đăng ký.' : 'Khám phá các khóa học Toán 12 đã được phê duyệt.'}
        action={
          <button type="button" className="cm-btn" onClick={() => void (tab === 'mine' ? loadEnrollments() : load())} disabled={tab === 'mine' ? enrollmentsLoading : loading}>
            <RefreshCw size={15} className={(tab === 'mine' ? enrollmentsLoading : loading) ? 'spin' : ''} /> Làm mới
          </button>
        }
      />
      <div role="tablist" aria-label="Khóa học" className="student-header-actions">
        <button type="button" role="tab" aria-selected={tab === 'discover'} className={`cm-btn ${tab === 'discover' ? 'cm-btn-primary' : ''}`} onClick={() => { setError(''); setTab('discover') }}>Khám phá khóa học</button>
        <button type="button" role="tab" aria-selected={tab === 'mine'} className={`cm-btn ${tab === 'mine' ? 'cm-btn-primary' : ''}`} onClick={() => { setError(''); setTab('mine'); void loadEnrollments() }}>Khóa học của tôi</button>
      </div>
      {tab === 'mine' && error && <ErrorState message={error} retry={() => void loadEnrollments()} />}
      {tab === 'mine' && !enrollmentsLoading && enrollments.length > 0 && <div className="student-surface student-course-search"><label className="student-search-field"><Search size={17} aria-hidden="true" /><span className="sr-only">Tìm khóa học đã đăng ký</span><input type="search" className="cm-input" aria-label="Tìm khóa học đã đăng ký" placeholder="Tìm theo tên khóa học, nội dung hoặc giáo viên" value={enrollmentSearch} onChange={event => setEnrollmentSearch(event.target.value)} /></label><p role="status">{matchingEnrollments.length} / {enrollments.length} khóa học phù hợp</p></div>}
      {tab === 'mine' && !enrollmentsLoading && enrollments.length > 0 && matchingEnrollments.length === 0 && <div className="student-surface"><EmptyState icon={Search} title="Không tìm thấy khóa học phù hợp" description="Thử tìm bằng tên khóa học, nội dung hoặc tên giáo viên." /><button type="button" className="cm-btn cm-btn-sm" onClick={() => setEnrollmentSearch('')}>Xóa nội dung tìm kiếm</button></div>}
      {tab === 'mine' && (
        enrollmentsLoading ? (
          <div className="student-surface student-loading" role="status">Đang tải khóa học đã đăng ký…</div>
        ) : !enrollments.length ? (
          <div className="student-surface"><EmptyState icon={BookOpen} title="Bạn chưa đăng ký khóa học" description="Các khóa học đã thanh toán hoặc đăng ký thành công sẽ xuất hiện ở đây." /></div>
        ) : matchingEnrollments.length > 0 ? (
          <div className="student-course-grid">
            {matchingEnrollments.map(course => (
              <article className="student-surface student-course-card" key={course.enrollmentId}>
                <div className="student-course-head"><span className="student-section-icon"><BookOpen size={18} /></span><strong>{course.status === 'settled' ? 'Đã hoàn tất' : 'Đã đăng ký'}</strong></div>
                <h2>{course.title}</h2>
                <p className="student-muted">{course.subject || 'Toán học'} · Lớp {course.grade || '12'} · {course.teacherName || 'Giáo viên'}</p>
                <p className="student-course-desc">{course.description || 'Chưa có mô tả.'}</p>
                <p className="student-muted">Thời gian học {fmtDate(course.startDate)} – {fmtDate(course.endDate)} · Đăng ký {fmtDate(course.enrolledAt)}</p>
                {course.scheduleJson && <p className="student-muted" style={{ whiteSpace: 'pre-wrap' }}>{scheduleText(course.scheduleJson)}</p>}
                <div className="student-header-actions">
                  <button type="button" className="cm-btn cm-btn-sm" onClick={() => void openDetail(course.courseId, course)}>Xem nội dung khóa học</button>
                  <button type="button" className="cm-btn cm-btn-sm" aria-expanded={!!gradesOpen[course.courseId]} onClick={() => void toggleGrades(course.courseId)}>Bảng điểm</button>
                </div>
                {gradesOpen[course.courseId] && (
                  <section aria-label={`Bảng điểm ${course.title}`} className="student-surface">
                    <h3>Kết quả bài tập</h3>
                    {gradesLoading === course.courseId ? <p role="status">Đang tải kết quả…</p> : gradesError[course.courseId] ? (
                      <p role="alert" className="cm-alert cm-alert-error">{gradesError[course.courseId]} <button type="button" className="cm-btn cm-btn-sm" disabled={gradesLoading === course.courseId} onClick={() => void loadCourseGrades(course.courseId)}>Tải lại bảng điểm</button></p>
                    ) : !grades[course.courseId]?.length ? <p className="student-muted">Chưa có bài tập được chấm điểm.</p> : (
                      <ul>{grades[course.courseId].map(grade => <li key={grade.assignmentId}><strong>{grade.assignmentTitle}:</strong> {grade.score}/{grade.maxScore}{grade.gradedAt && <span className="student-muted"> · {fmtDate(grade.gradedAt)}</span>}{grade.feedback && <p>{grade.feedback}</p>}</li>)}</ul>
                    )}
                  </section>
                )}
              </article>
            ))}
          </div>
        ) : null
      )}
      {tab === 'discover' && <>
      {!loading && !error && items.length > 0 && <div className="student-surface student-course-search"><label className="student-search-field"><Search size={17} aria-hidden="true" /><span className="sr-only">Tìm khóa học theo tên, mô tả hoặc giáo viên</span><input type="search" className="cm-input" aria-label="Tìm khóa học theo tên, mô tả hoặc giáo viên" placeholder="Tìm theo tên khóa học, nội dung hoặc giáo viên" value={courseSearch} onChange={event => setCourseSearch(event.target.value)} /></label><p role="status">{matchingCourses.length} / {items.length} khóa học phù hợp</p></div>}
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
      {!loading && items.length > 0 && matchingCourses.length === 0 && <div className="student-surface"><EmptyState icon={Search} title="Không tìm thấy khóa học phù hợp" description="Thử tìm bằng tên khóa học, nội dung hoặc tên giáo viên." /><button type="button" className="cm-btn cm-btn-sm" onClick={() => setCourseSearch('')}>Xóa nội dung tìm kiếm</button></div>}
      {!loading && matchingCourses.length > 0 && (
        <div className="student-course-grid">
          {matchingCourses.map(course => (
            <article className="student-surface student-course-card" key={course.id}>
              <div className="student-course-head">
                <span className="student-section-icon"><BookOpen size={18} /></span>
                <strong>{new Intl.NumberFormat('vi-VN').format(course.priceVnd)} ₫</strong>
              </div>
              <h2>{course.title}</h2>
              <p className="student-muted">{course.subject || 'Toán học'} · Lớp {course.grade || '12'}</p>
              <p className="student-course-desc">{course.description || 'Chưa có mô tả.'}</p>
              <p className="student-muted">Giáo viên: {course.teacherName || 'Giáo viên'} · Bắt đầu {fmtDate(course.startDate)}</p>
              {course.endDate && <p className="student-muted">Kết thúc {fmtDate(course.endDate)}</p>}
              {course.scheduleJson && <p className="student-muted" style={{ whiteSpace: 'pre-wrap' }}>{scheduleText(course.scheduleJson)}</p>}
              <p className="student-muted">{course.enrolledCount ?? 0}{course.maxStudents ? ` / ${course.maxStudents}` : ''} học viên</p>
              {(enrollmentClosed(course) || courseIsFull(course)) && <p className="student-muted">{enrollmentClosed(course) ? 'Đã kết thúc, không nhận đăng ký mới.' : 'Đã đủ sĩ số.'}</p>}
              <button
                type="button"
                className="cm-btn cm-btn-sm"
                onClick={() => void openDiscoveryCourse(course.id)}
              >
                Xem chi tiết
              </button>
            </article>
          ))}
        </div>
      )}
      </>}
      {selected && (
        <div
          className="student-modal-backdrop"
          role="presentation"
          onClick={event => { if (event.target === event.currentTarget) { setSelected(null); requestAnimationFrame(() => previousFocusRef.current?.focus()) } }}
        >
          <section ref={courseDialogRef} className="student-surface student-ticket-detail" role="dialog" aria-modal="true" aria-labelledby="course-detail-title" tabIndex={-1}>
            <header>
              <div>
                <h2 id="course-detail-title">{selected.title}</h2>
                <p>{selected.subject || 'Toán học'} · Lớp {selected.grade || '12'}{selected.publishedAt ? ` · Phát hành ${fmtDate(selected.publishedAt)}` : ''}</p>
              </div>
              <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" onClick={() => { setSelected(null); requestAnimationFrame(() => previousFocusRef.current?.focus()) }}>
                <X size={16} /> Đóng
              </button>
            </header>
            <p style={{ whiteSpace: 'pre-wrap' }}>{selected.description || 'Chưa có mô tả chi tiết.'}</p>
            <p><Users size={15} aria-hidden="true" /> {selected.teacherName || 'Giáo viên'}{selected.enrolledCount != null ? ` · ${selected.enrolledCount}${selected.maxStudents ? ` / ${selected.maxStudents}` : ''} học viên` : selected.maxStudents ? ` · Tối đa ${selected.maxStudents} học viên` : ''}</p>
            <p><CalendarDays size={15} aria-hidden="true" /> Thời gian giảng dạy: {fmtDate(selected.startDate)} – {fmtDate(selected.endDate)}</p>
            {selected.learningObjectives && <section><h3>Mục tiêu học tập</h3><p style={{ whiteSpace: 'pre-wrap' }}>{selected.learningObjectives}</p></section>}
            {selected.scheduleJson && <section><h3>Lịch giảng dạy dự kiến</h3><p style={{ whiteSpace: 'pre-wrap' }}>{scheduleText(selected.scheduleJson)}</p></section>}
            {workspaceLoading && <p role="status">Đang tải nội dung khóa học…</p>}
            {workspaceError && <p role="alert" className="cm-alert cm-alert-error">{workspaceError} <button type="button" className="cm-btn cm-btn-sm" disabled={workspaceLoading} onClick={() => void loadCourseWorkspace(selected.id)}>Tải lại nội dung khóa học</button></p>}
            {workspace && <div aria-label="Không gian học tập khóa học">
              <p className="student-muted">Trạng thái đăng ký: {workspace.enrollmentStatus === 'settled' ? 'Đã hoàn tất' : 'Đã đăng ký'}</p>
              {workspace.onlineCourseUrl && <a className="cm-btn cm-btn-primary cm-btn-sm" href={workspace.onlineCourseUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Vào lớp học online</a>}
              <nav aria-label="Đi đến nội dung khóa học" className="student-course-jump">{[['notices', 'Thông báo', workspace.notices.length], ['materials', 'Học liệu', workspace.materials.length], ['assignments', 'Bài tập', workspace.assignments.length], ['exams', 'Kiểm tra', workspace.exams.length]].map(([id, label, count]) => <button key={id} type="button" className="cm-btn cm-btn-sm" onClick={() => courseDialogRef.current?.querySelector<HTMLElement>(`[data-course-section="${id}"]`)?.focus()}>{label} <span aria-hidden="true">{count}</span></button>)}</nav>
              <section data-course-section="notices" tabIndex={-1}><h3>Thông báo ({workspace.notices.length})</h3>{workspace.notices.length ? workspace.notices.map(item => <article key={item.id}><h4>{item.isPinned ? '📌 ' : ''}{item.title}</h4><p style={{ whiteSpace: 'pre-wrap' }}>{item.body}</p><small>{fmtDate(item.createdAt)}</small></article>) : <p className="student-muted">Chưa có thông báo.</p>}</section>
              <section data-course-section="materials" tabIndex={-1} className="student-course-materials"><h3>Học liệu ({workspace.materials.length})</h3><p className="student-muted">Bài giảng trực tuyến, tài liệu và liên kết được giáo viên chia sẻ trong khóa học này.</p>{materialDownloadError?.courseId === selected.id && <p role="alert" className="cm-alert cm-alert-error">{materialDownloadError.message}</p>}{(downloadingMaterialId || lectureLoading) && <p role="status">Đang tải học liệu…</p>}{workspace.materials.length ? <ul className="student-course-material-list">{workspace.materials.map(item => <li key={item.id}><span className="student-course-material-icon"><FileText size={18} aria-hidden="true" /></span><div><strong>{item.title}</strong><small>{item.materialType === 'lecture' ? (item.description || 'Bài giảng trực tuyến') : item.category === 'external_link' ? 'Liên kết ngoài' : item.fileName || 'Tài liệu khóa học'}</small></div>{item.materialType === 'lecture' ? <button type="button" className="cm-btn cm-btn-primary cm-btn-sm" disabled={lectureLoading} onClick={() => void openLectureReader(item)}><BookOpen size={14} /> Đọc bài giảng</button> : item.category === 'external_link' ? item.storagePathOrUrl.startsWith('https://') ? <a className="cm-btn cm-btn-sm" href={item.storagePathOrUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Mở liên kết</a> : <span className="student-muted">Liên kết không khả dụng</span> : <button type="button" className="cm-btn cm-btn-sm" disabled={downloadingMaterialId !== null} aria-busy={downloadingMaterialId === item.id} onClick={() => void downloadMaterial(item)}><Download size={14} /> {downloadingMaterialId === item.id ? 'Đang tải…' : 'Tải xuống'}</button>}</li>)}</ul> : <p className="student-muted">Giáo viên chưa chia sẻ học liệu.</p>}</section>
              <section data-course-section="assignments" tabIndex={-1}><h3>Bài tập ({workspace.assignments.length})</h3>{workspace.assignments.length ? <ul>{workspace.assignments.map(item => <li key={item.id}><strong>{item.title}</strong> · Hạn {fmtDate(item.dueDate)} · {submissionLabel(item.submissionStatus)}{item.score != null && ` · ${item.score}/${item.maxScore}`}{item.feedback && <p>{item.feedback}</p>}{item.description && <p>{item.description}</p>}{openAssignment && <button type="button" className="cm-btn cm-btn-sm" aria-label={`${assignmentActionLabel(item.submissionStatus)} · ${item.title}`} onClick={() => openAssignment(item.id)}>{assignmentActionLabel(item.submissionStatus)}</button>}</li>)}</ul> : <p className="student-muted">Chưa có bài tập.</p>}</section>
              <section data-course-section="exams" tabIndex={-1}><h3>Kiểm tra ({workspace.exams.length})</h3>{workspace.exams.length ? <ul>{workspace.exams.map(item => { const windowState = examWindowState(item, clockNow); return <li key={item.id}><strong>{item.title}</strong> · {fmtDateTime(item.openAt)} – {fmtDateTime(item.closeAt)} · {item.durationMinutes} phút · {windowState.label} · {item.resultsPublished ? 'Đã công bố kết quả' : 'Chưa công bố kết quả'}{openExams && <button type="button" className="cm-btn cm-btn-sm" aria-label={`Kiểm tra ${item.title}: ${windowState.label}`} disabled={!windowState.available} onClick={() => openExams(item.id, selected.id)}>{windowState.available ? 'Mở bài kiểm tra này' : windowState.label}</button>}</li> })}</ul> : <p className="student-muted">Chưa có bài kiểm tra.</p>}{workspace.examResults.length > 0 && <><h4>Kết quả kiểm tra đã công bố</h4><ul>{workspace.examResults.map((result, index) => <li key={`${result.examId}-${result.attemptNumber}-${index}`}><strong>{result.examTitle}</strong> · Lần {result.attemptNumber}: {result.score}/{result.maxScore} · {fmtDate(result.completedAt)}</li>)}</ul></>}</section>
            </div>}
            <p><strong>{selectedIsEnrolled ? 'Học phí khóa học:' : 'Giá khóa học:'}</strong> {new Intl.NumberFormat('vi-VN').format(selected.priceVnd)} ₫{selectedIsEnrolled ? ` · ${selectedEnrollmentStatus === 'settled' ? 'Đã quyết toán khi khóa học hoàn thành.' : 'Đã được giữ an toàn đến khi khóa học hoàn thành.'}` : walletBalance !== null ? ` · Số dư ví: ${new Intl.NumberFormat('vi-VN').format(walletBalance)} ₫` : ''}</p>
            {!workspace && !selectedIsEnrolled && !notice && walletBalance !== null && selected.priceVnd > walletBalance && (
              <p role="alert" className="cm-alert cm-alert-error">
                Số dư ví còn thiếu {new Intl.NumberFormat('vi-VN').format(selected.priceVnd - walletBalance)} ₫.{' '}
                <a href="/student/subscription?tab=wallet" style={{ fontWeight: 600, textDecoration: 'underline' }}>Nạp tiền vào ví</a>
              </p>
            )}
            {!workspace && !selectedIsEnrolled && !notice && (enrollmentClosed(selected) || courseIsFull(selected)) && <p role="status" className="student-muted">{enrollmentClosed(selected) ? 'Khóa học đã kết thúc và không nhận đăng ký mới.' : 'Khóa học đã đạt sĩ số tối đa.'}</p>}
            {notice && <p role="status" className="cm-alert cm-alert-success">{notice}</p>}
            {notice && <button type="button" className="cm-btn cm-btn-primary" disabled={enrolling || detailLoading} onClick={() => void openDiscoveryCourse(selected.id)}>Vào không gian khóa học</button>}
            {error && <p role="alert" className="cm-alert cm-alert-error">{error}</p>}
            {!workspace && !selectedIsEnrolled && <button type="button" className="cm-btn cm-btn-primary" disabled={enrolling || !!notice || enrollmentClosed(selected) || courseIsFull(selected) || (walletBalance !== null && selected.priceVnd > walletBalance)} onClick={() => void enroll()}>
              {enrolling ? 'Đang đăng ký…' : selected.priceVnd > 0 ? 'Đăng ký và thanh toán bằng ví' : 'Đăng ký miễn phí'}
            </button>}
          </section>
        </div>
      )}
      {readingLecture && (
        <div className="student-modal-backdrop" role="presentation" onClick={e => { if (e.target === e.currentTarget) setReadingLecture(null) }}>
          <section className="student-surface student-course-detail" role="dialog" aria-modal="true" aria-label={readingLecture.title} style={{ maxWidth: 860 }}>
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
              <div>
                <span className="student-eyebrow">BÀI GIẢNG TRỰC TUYẾN</span>
                <h2 style={{ margin: '4px 0' }}>{readingLecture.title}</h2>
                {readingLecture.description && <p className="student-muted">{readingLecture.description}</p>}
              </div>
              <button type="button" className="cm-btn cm-btn-sm" onClick={() => setReadingLecture(null)} aria-label="Đóng bài giảng"><X size={16} /> Đóng</button>
            </header>
            <div className="student-lecture-reader-body">
              <RichMathHtmlRenderer html={readingLecture.contentHtml} />
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
