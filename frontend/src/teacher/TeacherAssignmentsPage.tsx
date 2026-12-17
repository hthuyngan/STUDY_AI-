import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, ChevronLeft, ChevronRight, ClipboardCheck, Edit3, Eye, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import { contentRequest, expectArray, expectObject, expectPaged } from '../content/contentApi'
import MathRenderer from '../content/MathRenderer'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'
import { useTeacherModalLock } from './useTeacherModalLock'

interface AssignmentItem {
  id: string; title: string; description?: string; instructions?: string; classroomId?: string; courseId?: string; classroomName?: string; courseName?: string
  dueDate: string; maxScore: number; status: string; submissionsCount: number; totalStudents: number
}
interface ExamItem {
  id: string; classroomId?: string | null; courseId?: string; scopeName?: string; sourceAssessmentId?: string; title: string; durationMinutes: number
  shuffleQuestions: boolean; openAt?: string; closeAt?: string; publishResults: boolean; status: string; questionCount?: number
}
interface CourseRef { id: string; title: string; status: string }
interface AssessmentSource { id: string; title: string; lessonTitle: string; templateScope?: string; chapterName?: string | null; questionCount: number; durationMinutes: number }
interface ExamResult {
  id: string; studentName: string; completionStatus: string; gradingStatus?: string; pendingEssayCount?: number
  scoreOutOfTen: number | null; completedAt: string | null
}
interface AttemptQuestionDetail {
  questionId: string; orderIndex: number; questionType: string; prompt: string; imageUrl?: string | null
  options: string[]; studentAnswer?: string | null; correctAnswer?: string | null; explanation?: string | null
  maxPoints: number; pointsEarned?: number | null; isCorrect?: boolean | null; teacherFeedback?: string | null
}
interface AttemptDetail {
  attemptId: string; examId: string; examTitle: string; studentName: string; completionStatus: string
  gradingStatus: string; scoreRaw: number; scoreMax: number; scoreOutOfTen?: number | null; teacherFeedback?: string | null
  questions: AttemptQuestionDetail[]
}

type Tab = 'assignments' | 'exams'
const dateTime = (value?: string) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const examScore = (score: number | null) => score == null || !Number.isFinite(score) ? '—' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(score)
const gradingLabel = (status?: string) => status === 'pending_review' ? 'Chờ chấm tự luận' : status === 'graded' ? 'Đã chấm xong' : 'Tự động chấm'

export default function TeacherAssignmentsPage({
  initialCourseId,
  onCreateItem,
  onEditItem,
}: {
  initialCourseId?: string
  onCreateItem?: (kind: 'assignment' | 'exam', courseId?: string) => void
  onEditItem?: (kind: 'assignment' | 'exam', id: string) => void
} = {}) {
  const requestedCourseId = initialCourseId ?? new URLSearchParams(location.search).get('courseId') ?? ''
  const [tab, setTab] = useState<Tab>('assignments')
  const [assignments, setAssignments] = useState<AssignmentItem[]>([])
  const [exams, setExams] = useState<ExamItem[]>([])
  const [resultsExam, setResultsExam] = useState<ExamItem | null>(null)
  const [examResults, setExamResults] = useState<ExamResult[]>([])
  const [resultsLoading, setResultsLoading] = useState(false)
  const [resultsError, setResultsError] = useState<string | null>(null)
  const resultRequestSequence = useRef(0)

  const [gradingAttempt, setGradingAttempt] = useState<AttemptDetail | null>(null)
  const [attemptScores, setAttemptScores] = useState<Record<string, string>>({})
  const [attemptFeedbacks, setAttemptFeedbacks] = useState<Record<string, string>>({})
  const [overallFeedback, setOverallFeedback] = useState('')
  const [gradingSaving, setGradingSaving] = useState(false)

  const [courses, setCourses] = useState<CourseRef[]>([])
  const [sources, setSources] = useState<AssessmentSource[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [preview, setPreview] = useState<AssignmentItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AssignmentItem | null>(null)
  const [classFilter, setClassFilter] = useState(requestedCourseId || 'all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [assignmentPage, setAssignmentPage] = useState(1)
  const [assignmentTotal, setAssignmentTotal] = useState(0)
  const [examPage, setExamPage] = useState(1)
  const [examTotal, setExamTotal] = useState(0)
  const pageSize = 20

  useTeacherModalLock(preview !== null || deleteTarget !== null || gradingAttempt !== null, () => {
    if (pending || gradingSaving) return
    if (gradingAttempt) setGradingAttempt(null)
    else if (preview) setPreview(null)
    else if (deleteTarget) setDeleteTarget(null)
  })

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const [sourceRes, courseRes] = await Promise.all([
          contentRequest<unknown>('/api/v1/teacher/workspace/assessment-sources', { signal: controller.signal }),
          contentRequest<unknown>('/api/v1/teacher/courses', { signal: controller.signal }),
        ])
        setSources(expectArray<AssessmentSource>(sourceRes, 'đề mẫu đã xuất bản'))
        const coursePayload = expectObject(courseRes, 'khóa học')
        const courseItems = Array.isArray(coursePayload.items) ? expectArray<CourseRef>(coursePayload.items, 'khóa học') : expectArray<CourseRef>(courseRes, 'khóa học')
        setCourses(courseItems)
        const selectedApproved = courseItems.find(course => course.id === requestedCourseId && course.status === 'approved')
        if (requestedCourseId && !selectedApproved) setClassFilter('all')
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(err instanceof Error ? err.message : 'Không tải được danh sách khóa học và nguồn đề.')
      }
    })()
    return () => controller.abort()
  }, [requestedCourseId])

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const aParams = new URLSearchParams({
        page: String(assignmentPage),
        pageSize: String(pageSize),
        status: statusFilter === 'all' ? 'non-archived' : statusFilter,
      })
      if (classFilter !== 'all') aParams.set('courseId', classFilter)
      if (debouncedSearch) aParams.set('search', debouncedSearch)

      const eParams = new URLSearchParams({
        page: String(examPage),
        pageSize: String(pageSize),
      })
      if (classFilter !== 'all') eParams.set('courseId', classFilter)
      if (statusFilter !== 'all') eParams.set('status', statusFilter)
      if (debouncedSearch) eParams.set('search', debouncedSearch)

      const [assignmentRes, examRes] = await Promise.all([
        contentRequest<unknown>(`/api/v1/assignments?${aParams.toString()}`, { signal }),
        contentRequest<unknown>(`/api/v1/teacher/workspace/exams?${eParams.toString()}`, { signal }),
      ])
      const pagedAssignments = expectPaged<AssignmentItem>(assignmentRes, 'bài tập')
      const pagedExams = expectPaged<ExamItem>(examRes, 'đề kiểm tra')

      let clamped = false
      if (pagedAssignments.items.length === 0 && assignmentPage > 1) {
        const lastA = pagedAssignments.total > 0 ? Math.max(1, Math.ceil(pagedAssignments.total / pageSize)) : 1
        if (lastA !== assignmentPage) {
          setAssignmentTotal(pagedAssignments.total)
          setAssignmentPage(lastA)
          clamped = true
        }
      }
      if (pagedExams.items.length === 0 && examPage > 1) {
        const lastE = pagedExams.total > 0 ? Math.max(1, Math.ceil(pagedExams.total / pageSize)) : 1
        if (lastE !== examPage) {
          setExamTotal(pagedExams.total)
          setExamPage(lastE)
          clamped = true
        }
      }
      if (clamped) return

      setAssignments(pagedAssignments.items)
      setAssignmentTotal(pagedAssignments.total)
      setExams(pagedExams.items)
      setExamTotal(pagedExams.total)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu bài tập và đề kiểm tra.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [assignmentPage, examPage, pageSize, classFilter, statusFilter, debouncedSearch])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const updateExamStatus = async (exam: ExamItem) => {
    if (pending || exam.status === 'closed') return
    const nextStatus = exam.status === 'published' ? 'closed' : 'published'
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/teacher/workspace/exams/${encodeURIComponent(exam.id)}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: nextStatus }),
      })
      setExams(current => current.map(item => item.id === exam.id ? { ...item, status: nextStatus } : item))
      setNotice(nextStatus === 'published' ? 'Đã phát hành đề kiểm tra.' : 'Đã đóng đề kiểm tra.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đề.')
    } finally {
      setPending(false)
    }
  }

  const viewResults = async (exam: ExamItem) => {
    const requestSequence = ++resultRequestSequence.current
    setResultsExam(exam)
    setExamResults([])
    setResultsError(null)
    setResultsLoading(true)
    try {
      const rows = await contentRequest<ExamResult[]>(`/api/v1/teacher/workspace/exams/${encodeURIComponent(exam.id)}/results`)
      if (requestSequence === resultRequestSequence.current) setExamResults(rows)
    } catch (err) {
      if (requestSequence === resultRequestSequence.current) setResultsError(err instanceof Error ? err.message : 'Không tải được kết quả đề kiểm tra.')
    } finally {
      if (requestSequence === resultRequestSequence.current) setResultsLoading(false)
    }
  }

  const openAttemptGrading = async (examId: string, attemptId: string) => {
    setError(null)
    try {
      const detail = await contentRequest<AttemptDetail>(
        `/api/v1/teacher/workspace/exams/${encodeURIComponent(examId)}/attempts/${encodeURIComponent(attemptId)}`
      )
      const sc: Record<string, string> = {}
      const fb: Record<string, string> = {}
      detail.questions.forEach(q => {
        sc[q.questionId] = q.pointsEarned == null ? '' : String(q.pointsEarned)
        fb[q.questionId] = q.teacherFeedback ?? ''
      })
      setAttemptScores(sc)
      setAttemptFeedbacks(fb)
      setOverallFeedback(detail.teacherFeedback ?? '')
      setGradingAttempt(detail)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết bài làm.')
    }
  }

  const saveAttemptGrade = async () => {
    if (!gradingAttempt || gradingSaving) return
    const payloadQs = gradingAttempt.questions.map(q => ({
      questionId: q.questionId,
      pointsEarned: attemptScores[q.questionId]?.trim() === '' ? (q.pointsEarned ?? 0) : Number(attemptScores[q.questionId]),
      feedback: attemptFeedbacks[q.questionId]?.trim() || null,
    }))
    for (const q of gradingAttempt.questions) {
      const val = payloadQs.find(p => p.questionId === q.questionId)?.pointsEarned ?? 0
      if (!Number.isFinite(val) || val < 0 || val > q.maxPoints) {
        setError(`Điểm câu ${q.orderIndex + 1} phải từ 0 đến ${q.maxPoints}.`)
        return
      }
    }
    setGradingSaving(true)
    setError(null)
    try {
      await contentRequest(
        `/api/v1/teacher/workspace/exams/${encodeURIComponent(gradingAttempt.examId)}/attempts/${encodeURIComponent(gradingAttempt.attemptId)}/grade`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teacherFeedback: overallFeedback.trim() || null, questions: payloadQs }),
        }
      )
      setGradingAttempt(null)
      setNotice('Đã lưu điểm chấm tự luận và cập nhật tổng điểm.')
      if (resultsExam) void viewResults(resultsExam)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được điểm chấm.')
    } finally {
      setGradingSaving(false)
    }
  }

  const toggleResults = async (exam: ExamItem) => {
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/teacher/workspace/exams/${encodeURIComponent(exam.id)}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: exam.status, publishResults: !exam.publishResults }),
      })
      setExams(items => items.map(item => item.id === exam.id ? { ...item, publishResults: !exam.publishResults } : item))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đổi được chính sách kết quả.')
    } finally {
      setPending(false)
    }
  }

  const confirmDelete = async () => {
    if (pending || !deleteTarget) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const res = await contentRequest<{ archived?: boolean; message?: string } | undefined>(
        `/api/v1/assignments/${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' }
      )
      if (res && typeof res === 'object' && res.archived) {
        setNotice(res.message || 'Bài tập đã có bài làm của học sinh nên được chuyển sang trạng thái lưu trữ.')
      } else {
        setNotice('Đã xóa bài tập.')
      }
      setDeleteTarget(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa bài tập.')
    } finally {
      setPending(false)
    }
  }

  const assignmentTotalPages = Math.max(1, Math.ceil(assignmentTotal / pageSize))
  const examTotalPages = Math.max(1, Math.ceil(examTotal / pageSize))
  const className = (_id?: string | null) => 'Lớp học lưu trữ'
  const examScopeName = (exam: ExamItem) => exam.scopeName || (exam.courseId ? courses.find(course => course.id === exam.courseId)?.title : className(exam.classroomId)) || 'Phạm vi lịch sử'

  return (
    <div className="teacher-page teacher-assignments">
      <header className="cm-header">
        <div>
          <h2>Bài tập và kiểm tra</h2>
          <p>Quản lý bài tập, đề kiểm tra Toán 12 và chuyển đến không gian soạn đề chuyên nghiệp.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button
            type="button"
            className="cm-btn cm-btn-primary"
            onClick={() => onCreateItem?.('assignment', classFilter !== 'all' ? classFilter : undefined)}
          >
            <Plus size={16} /> Tạo bài tập
          </button>
          <button
            type="button"
            className="cm-btn cm-btn-primary"
            onClick={() => onCreateItem?.('exam', classFilter !== 'all' ? classFilter : undefined)}
          >
            <Plus size={16} /> Tạo bài kiểm tra
          </button>
        </div>
      </header>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không thể hoàn tất thao tác</strong><div>{error}</div></div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      <div className="cm-tabs teacher-assignment-tabs" role="tablist" aria-label="Nội dung đánh giá">
        <button type="button" role="tab" aria-selected={tab === 'assignments'} className={`cm-tab ${tab === 'assignments' ? 'active' : ''}`} onClick={() => setTab('assignments')}>Bài tập ({assignmentTotal})</button>
        <button type="button" role="tab" aria-selected={tab === 'exams'} className={`cm-tab ${tab === 'exams' ? 'active' : ''}`} onClick={() => setTab('exams')}>Đề kiểm tra ({examTotal})</button>
      </div>

      <div className="teacher-filter-row">
        <label className="teacher-search cm-search-field">
          <input aria-label="Tìm nội dung" placeholder="Tìm theo tiêu đề…" value={search} onChange={event => { setSearch(event.target.value); setAssignmentPage(1); setExamPage(1) }} />
        </label>
        <select className="cm-select" aria-label="Lọc theo khóa học" value={classFilter} onChange={event => { setClassFilter(event.target.value); setAssignmentPage(1); setExamPage(1) }}>
          <option value="all">Tất cả khóa học</option>
          {courses.map(course => <option value={course.id} key={`course-${course.id}`}>{course.title}</option>)}
        </select>
        <select className="cm-select" aria-label="Lọc trạng thái" value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setAssignmentPage(1); setExamPage(1) }}>
          <option value="all">Tất cả trạng thái</option>
          <option value="draft">Bản nháp</option>
          <option value="active">Đang giao</option>
          <option value="published">Đã phát hành</option>
          <option value="closed">Đã đóng</option>
          <option value="archived">Đã lưu trữ</option>
        </select>
      </div>

      {tab === 'assignments' ? (
        <>
          <div className="cm-table-wrap">
            <table className="cm-table teacher-assignment-table">
              <thead>
                <tr><th>Bài tập</th><th>Khóa học</th><th>Hạn nộp</th><th>Bài nộp</th><th>Điểm tối đa</th><th>Trạng thái</th><th>Thao tác</th></tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={7}>Đang tải bài tập…</td></tr> : assignments.length === 0 ? <tr><td colSpan={7}>{classFilter !== 'all' || statusFilter !== 'all' || debouncedSearch ? 'Không có bài tập khớp bộ lọc.' : 'Chưa có bài tập nào.'}</td></tr> : assignments.map(item => (
                  <tr key={item.id}>
                    <td><strong>{item.title}</strong><small className="teacher-muted">{item.description || 'Bài tập khóa học'}</small></td>
                    <td>{item.courseName || item.classroomName || className(item.classroomId)}</td>
                    <td>{dateTime(item.dueDate)}</td>
                    <td>{item.submissionsCount} / {item.totalStudents}</td>
                    <td>{item.maxScore}</td>
                    <td><span className={`cm-badge ${teacherStatusClass(item.status)}`}>{teacherStatusLabel(item.status)}</span></td>
                    <td>
                      <div className="cm-actions">
                        <button type="button" className="cm-btn cm-btn-sm" onClick={() => setPreview(item)}><Eye size={14} /> Xem</button>
                        <button type="button" className="cm-btn cm-btn-sm" disabled={pending || item.status === 'archived'} onClick={() => onEditItem?.('assignment', item.id)}><Edit3 size={14} /> Sửa</button>
                        <button type="button" className="cm-btn cm-btn-sm" disabled={pending || item.status === 'archived'} onClick={() => setDeleteTarget(item)} aria-label={`Xóa ${item.title}`}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {assignmentTotal > pageSize && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
              <span style={{ fontSize: 13, opacity: 0.8 }}>Trang {assignmentPage} / {assignmentTotalPages} · {assignmentTotal} bài tập</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="cm-btn cm-btn-sm" disabled={assignmentPage <= 1 || loading} onClick={() => setAssignmentPage(p => Math.max(1, p - 1))}><ChevronLeft size={14} /> Trang trước</button>
                <button type="button" className="cm-btn cm-btn-sm" disabled={assignmentPage >= assignmentTotalPages || loading} onClick={() => setAssignmentPage(p => Math.min(assignmentTotalPages, p + 1))}>Trang sau <ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="cm-table-wrap">
            <table className="cm-table teacher-exam-table">
              <thead>
                <tr><th>Đề kiểm tra</th><th>Khóa học</th><th>Thời lượng</th><th>Thời gian mở / đóng</th><th>Trạng thái</th><th>Thao tác</th></tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={6}>Đang tải đề kiểm tra…</td></tr> : exams.length === 0 ? <tr><td colSpan={6}>{classFilter !== 'all' || statusFilter !== 'all' || debouncedSearch ? 'Không có đề kiểm tra khớp bộ lọc.' : 'Chưa có đề kiểm tra nào.'}</td></tr> : exams.map(exam => {
                  const sourceTitle = exam.sourceAssessmentId ? sources.find(s => s.id === exam.sourceAssessmentId)?.title : null
                  return (
                    <tr key={exam.id}>
                      <td><strong>{exam.title}</strong><small className="teacher-muted">{sourceTitle || 'Đề soạn trực tiếp'}</small></td>
                      <td>{examScopeName(exam)}</td>
                      <td>{exam.durationMinutes} phút</td>
                      <td>{dateTime(exam.openAt)}<small className="teacher-muted">Đến {dateTime(exam.closeAt)}</small></td>
                      <td><span className={`cm-badge ${teacherStatusClass(exam.status)}`}>{teacherStatusLabel(exam.status)}</span></td>
                      <td>
                        <div className="cm-actions">
                          <button type="button" className="cm-btn cm-btn-sm" onClick={() => onEditItem?.('exam', exam.id)}><Edit3 size={14} /> Sửa đề</button>
                          <button type="button" className="cm-btn cm-btn-sm" onClick={() => void viewResults(exam)}>Kết quả</button>
                          <button type="button" className="cm-btn cm-btn-sm" disabled={pending || exam.status === 'draft'} onClick={() => void toggleResults(exam)}>{exam.publishResults ? 'Ẩn điểm' : 'Công bố điểm'}</button>
                          {exam.status !== 'closed' && (
                            <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void updateExamStatus(exam)}>
                              {exam.status === 'published' ? 'Đóng đề' : 'Phát hành'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {examTotal > pageSize && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
              <span style={{ fontSize: 13, opacity: 0.8 }}>Trang {examPage} / {examTotalPages} · {examTotal} đề kiểm tra</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="cm-btn cm-btn-sm" disabled={examPage <= 1 || loading} onClick={() => setExamPage(p => Math.max(1, p - 1))}><ChevronLeft size={14} /> Trang trước</button>
                <button type="button" className="cm-btn cm-btn-sm" disabled={examPage >= examTotalPages || loading} onClick={() => setExamPage(p => Math.min(examTotalPages, p + 1))}>Trang sau <ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </>
      )}

      {resultsExam && (
        <section className="cm-panel" style={{ marginTop: 16 }}>
          <div className="teacher-panel-head">
            <div>
              <h2>Kết quả & Chấm bài · {resultsExam.title}</h2>
              {examResults.some(r => r.gradingStatus === 'pending_review') && (
                <p style={{ color: '#9a5b13' }}>Có bài làm chứa phần tự luận đang chờ giáo viên chấm trước khi công bố kết quả.</p>
              )}
            </div>
            <button type="button" className="cm-btn cm-btn-sm" onClick={() => setResultsExam(null)}>Đóng</button>
          </div>
          {resultsError ? (
            <div className="cm-alert cm-alert-error" role="alert">{resultsError} <button type="button" className="cm-btn cm-btn-sm" onClick={() => void viewResults(resultsExam)}>Thử lại</button></div>
          ) : resultsLoading ? (
            <p role="status">Đang tải kết quả…</p>
          ) : !examResults.length ? (
            <div className="cm-empty">Chưa có lượt làm bài nào.</div>
          ) : (
            <div className="cm-table-wrap">
              <table className="cm-table">
                <thead><tr><th>Học sinh</th><th>Trạng thái chấm</th><th>Điểm / 10</th><th>Nộp lúc</th><th>Thao tác</th></tr></thead>
                <tbody>
                  {examResults.map(result => (
                    <tr key={result.id}>
                      <td>{result.studentName || 'Học sinh'}</td>
                      <td>
                        <span>
                          {result.completionStatus === 'completed' && <span className="cm-badge cm-badge-success">Hoàn thành</span>}{' '}
                          <span className={`cm-badge ${result.gradingStatus === 'pending_review' ? 'cm-badge-warning' : 'cm-badge-success'}`}>
                          {gradingLabel(result.gradingStatus)}
                          {result.pendingEssayCount ? ` (${result.pendingEssayCount} câu)` : ''}
                          </span>
                        </span>
                      </td>
                      <td>{examScore(result.scoreOutOfTen)}</td>
                      <td>{dateTime(result.completedAt ?? undefined)}</td>
                      <td>
                        <button type="button" className="cm-btn cm-btn-sm" onClick={() => void openAttemptGrading(resultsExam.id, result.id)}>
                          <ClipboardCheck size={14} /> {result.gradingStatus === 'pending_review' ? 'Chấm tự luận' : 'Xem & sửa điểm'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {gradingAttempt && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Chấm bài kiểm tra">
          <div className="cm-modal" style={{ maxWidth: 780, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="cm-modal-header">
              <div>
                <h2>Chấm bài · {gradingAttempt.studentName}</h2>
                <small>{gradingAttempt.examTitle} · Điểm hiện tại: {gradingAttempt.scoreRaw} / {gradingAttempt.scoreMax} ({gradingAttempt.scoreOutOfTen ?? '—'}/10)</small>
              </div>
              <button type="button" className="cm-btn cm-btn-sm" onClick={() => setGradingAttempt(null)}><X size={16} /></button>
            </div>
            <div className="studio-grading-list">
              {gradingAttempt.questions.map(q => {
                const isEssay = q.questionType === 'essay'
                return (
                  <article key={q.questionId} className="studio-grading-q">
                    <div className="studio-preview-qhead">
                      <strong>Câu {q.orderIndex + 1} · {isEssay ? 'Tự luận (Chờ chấm)' : 'Tự động chấm'}</strong>
                      <span>Tối đa {q.maxPoints} điểm</span>
                    </div>
                    <MathRenderer content={q.prompt} />
                    <div className="studio-grading-answer">
                      <strong>Bài làm của học sinh:</strong>
                      {q.studentAnswer ? <MathRenderer content={q.studentAnswer} /> : <em>Chưa trả lời</em>}
                    </div>
                    {!isEssay && q.correctAnswer && (
                      <div className="studio-grading-answer">
                        <strong>Đáp án chuẩn:</strong> <MathRenderer content={q.correctAnswer} inline />
                      </div>
                    )}
                    <div className="studio-q-row-2" style={{ marginTop: 8 }}>
                      <label className="cm-field">
                        <span>Điểm câu {q.orderIndex + 1} (0 – {q.maxPoints})</span>
                        <input
                          type="number"
                          step="0.25"
                          min={0}
                          max={q.maxPoints}
                          className="cm-input"
                          value={attemptScores[q.questionId] ?? ''}
                          onChange={e => setAttemptScores(prev => ({ ...prev, [q.questionId]: e.target.value }))}
                        />
                      </label>
                      <label className="cm-field">
                        <span>Nhận xét câu hỏi</span>
                        <input
                          className="cm-input"
                          value={attemptFeedbacks[q.questionId] ?? ''}
                          onChange={e => setAttemptFeedbacks(prev => ({ ...prev, [q.questionId]: e.target.value }))}
                          placeholder="Nhận xét cho học sinh…"
                        />
                      </label>
                    </div>
                  </article>
                )
              })}
            </div>
            <label className="cm-field" style={{ marginTop: 12 }}>
              <span>Nhận xét chung của giáo viên</span>
              <textarea className="cm-textarea" rows={2} value={overallFeedback} onChange={e => setOverallFeedback(e.target.value)} />
            </label>
            <div className="cm-actions" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <button type="button" className="cm-btn" onClick={() => setGradingAttempt(null)}>Hủy</button>
              <button type="button" className="cm-btn cm-btn-primary" disabled={gradingSaving} onClick={() => void saveAttemptGrade()}>
                <Check size={16} /> {gradingSaving ? 'Đang lưu…' : 'Lưu điểm & hoàn tất chấm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setPreview(null) }}>
          <section className="cm-modal teacher-assignment-preview" role="dialog" aria-modal="true" aria-labelledby="teacher-assignment-preview-title">
            <div className="cm-modal-header">
              <h2 id="teacher-assignment-preview-title">{preview.title}</h2>
              <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" onClick={() => setPreview(null)}><X size={16} /></button>
            </div>
            <dl className="teacher-assignment-metadata">
              <div><dt>Khóa học</dt><dd>{preview.courseName || preview.classroomName || className(preview.classroomId)}</dd></div>
              <div><dt>Hạn nộp</dt><dd>{dateTime(preview.dueDate)}</dd></div>
              <div><dt>Điểm tối đa</dt><dd>{preview.maxScore}</dd></div>
              <div><dt>Bài nộp</dt><dd>{preview.submissionsCount} / {preview.totalStudents}</dd></div>
            </dl>
            <h3 className="teacher-section-title">Nội dung</h3>
            <div className="teacher-assignment-content"><MathRenderer content={preview.description || 'Chưa có nội dung bài tập.'} /></div>
            {preview.instructions && <><h3 className="teacher-section-title">Hướng dẫn</h3><p className="teacher-text-preview">{preview.instructions}</p></>}
            <div className="teacher-modal-actions">
              <button type="button" className="cm-btn" onClick={() => setPreview(null)}>Đóng</button>
              <button type="button" className="cm-btn cm-btn-primary" onClick={() => { const id = preview.id; setPreview(null); onEditItem?.('assignment', id) }}>Mở trang soạn đề</button>
            </div>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !pending) setDeleteTarget(null) }}>
          <section className="cm-modal teacher-assignment-delete-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-assignment-delete-title">
            <div className="cm-modal-header">
              <h2 id="teacher-assignment-delete-title">Xác nhận xóa bài tập</h2>
              <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" disabled={pending} onClick={() => setDeleteTarget(null)}><X size={16} /></button>
            </div>
            <p>Bạn có chắc chắn muốn xóa bài tập <strong>{deleteTarget.title}</strong>?</p>
            <p className="teacher-muted">Nếu bài tập đã có bài làm của học sinh, hệ thống sẽ chuyển bài tập sang trạng thái lưu trữ.</p>
            <div className="teacher-modal-actions">
              <button type="button" className="cm-btn" disabled={pending} onClick={() => setDeleteTarget(null)}>Hủy</button>
              <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void confirmDelete()}>{pending ? 'Đang xử lý…' : 'Xác nhận xóa'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
