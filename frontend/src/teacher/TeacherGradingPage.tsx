import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, ClipboardCheck, RefreshCw, Search, X } from 'lucide-react'
import { contentRequest, expectArray } from '../content/contentApi'
import MathEditor from '../content/MathEditor'
import MathRenderer from '../content/MathRenderer'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'

interface SubmissionItem {
  id: string; assignmentId: string; assignmentTitle: string; studentId: string; studentName: string; studentEmail: string; classId?: string
  className: string; content: string; score: number | null; maxScore: number; feedback?: string; status: string; submittedAt: string
}
interface GradeRow {
  id: string; submissionId: string; assignmentId: string; studentId: string; studentName: string; studentCode: string; classId: string; className: string
  subjectName: string; activityTitle: string; activityType: string; score: number; maxScore: number; passed: boolean; date: string; feedback?: string; status: string
}
interface ClassroomRef { classroomId?: string; id?: string; name: string }
interface CourseRef { id: string; title: string }
type Tab = 'submissions' | 'grades'
const dateTime = (value: string) => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'

export default function TeacherGradingPage({ initialTab = 'submissions', showTabs = true }: { initialTab?: Tab; showTabs?: boolean }) {
  const [tab, setTab] = useState<Tab>(initialTab)
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([])
  const [grades, setGrades] = useState<GradeRow[]>([])
  const [classrooms, setClassrooms] = useState<ClassroomRef[]>([])
  const [courses, setCourses] = useState<CourseRef[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [grading, setGrading] = useState<SubmissionItem | null>(null)
  const [score, setScore] = useState('')
  const [feedback, setFeedback] = useState('')
  const [classFilter, setClassFilter] = useState('all')
  const [assignmentFilter, setAssignmentFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    const query = new URLSearchParams()
    if (classFilter !== 'all') query.set('classId', classFilter)
    if (assignmentFilter !== 'all') query.set('assignmentId', assignmentFilter)
    if (tab === 'submissions' && statusFilter !== 'all') query.set('status', statusFilter)
    const submissionSuffix = query.size ? `?${query.toString()}` : ''
    const gradeQuery = new URLSearchParams()
    if (classFilter !== 'all') gradeQuery.set('classId', classFilter)
    if (assignmentFilter !== 'all') gradeQuery.set('assignmentId', assignmentFilter)
    const gradeSuffix = gradeQuery.size ? `?${gradeQuery.toString()}` : ''
    try {
      const [classRes, courseRes, submissionsRes, gradesRes] = await Promise.all([
        contentRequest<unknown>('/api/v1/teacher/classrooms', { signal }),
        contentRequest<unknown>('/api/v1/teacher/courses', { signal }),
        contentRequest<unknown>(`/api/v1/teacher/submissions${submissionSuffix}`, { signal }),
        contentRequest<unknown>(`/api/v1/teacher/grades${gradeSuffix}`, { signal }),
      ])
      setClassrooms(expectArray<ClassroomRef>(classRes, 'lớp giảng dạy'))
      setCourses(expectArray<CourseRef>(courseRes, 'khóa học'))
      setSubmissions(expectArray<SubmissionItem>(submissionsRes, 'bài nộp'))
      setGrades(expectArray<GradeRow>(gradesRes, 'bảng điểm'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách chấm điểm.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [tab, classFilter, assignmentFilter, statusFilter])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const submitGrade = async () => {
    if (!grading || pending) return
    const scoreValue = Number(score)
    if (score.trim() === '' || !Number.isFinite(scoreValue) || scoreValue < 0 || scoreValue > grading.maxScore) {
      setError(`Nhập điểm từ 0 đến ${grading.maxScore}.`)
      return
    }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/assignments/${encodeURIComponent(grading.assignmentId)}/submissions/${encodeURIComponent(grading.id)}/grade`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ score: scoreValue, feedback: feedback.trim() || null }),
      })
      setSubmissions(current => current.map(item => item.id === grading.id ? { ...item, score: scoreValue, feedback: feedback.trim(), status: 'graded' } : item))
      setGrading(null)
      setNotice('Đã lưu điểm và nhận xét.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu điểm.')
    } finally {
      setPending(false)
    }
  }

  const assignmentOptions = useMemo(() => {
    const seen = new Map<string, string>()
    submissions.forEach(item => seen.set(item.assignmentId, item.assignmentTitle))
    grades.forEach(item => seen.set(item.assignmentId, item.activityTitle))
    return Array.from(seen, ([id, title]) => ({ id, title }))
  }, [submissions, grades])
  const teachingScopes = useMemo(() => {
    const scopes = new Map<string, string>()
    classrooms.forEach(item => {
      const id = item.id ?? item.classroomId
      if (id) scopes.set(id, item.name)
    })
    courses.forEach(course => scopes.set(course.id, course.title))
    submissions.forEach(item => { if (item.classId) scopes.set(item.classId, item.className) })
    grades.forEach(item => { if (item.classId) scopes.set(item.classId, item.className) })
    return Array.from(scopes, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  }, [classrooms, courses, submissions, grades])
  const filteredSubmissions = submissions.filter(item => `${item.studentName} ${item.assignmentTitle} ${item.className} ${item.studentEmail}`.toLowerCase().includes(search.toLowerCase().trim()))
  const filteredGrades = grades.filter(item => `${item.studentName} ${item.activityTitle} ${item.className}`.toLowerCase().includes(search.toLowerCase().trim()))

  const openGrading = (submission: SubmissionItem) => {
    setGrading(submission)
    setScore(submission.score == null ? '' : String(submission.score))
    setFeedback(submission.feedback ?? '')
    setError(null)
    setNotice(null)
  }

  return <div className="teacher-page teacher-grading">
    <header className="cm-header"><div><h2>{tab === 'submissions' ? 'Theo dõi bài nộp và chấm điểm' : 'Kết quả đã chấm'}</h2><p>{tab === 'submissions' ? 'Mở bài làm để chấm trực tiếp và gửi nhận xét cho học sinh.' : 'Xem điểm đã chấm và nhận xét theo lớp hoặc bài được giao.'}</p></div><button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới</button></header>
    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không thể hoàn tất thao tác</strong><div>{error}</div></div></div>}
    {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}
    {showTabs && <div className="cm-tabs" role="tablist" aria-label="Chấm điểm"><button type="button" role="tab" aria-selected={tab === 'submissions'} className={`cm-tab ${tab === 'submissions' ? 'active' : ''}`} onClick={() => setTab('submissions')}>Bài nộp ({submissions.length})</button><button type="button" role="tab" aria-selected={tab === 'grades'} className={`cm-tab ${tab === 'grades' ? 'active' : ''}`} onClick={() => setTab('grades')}>Kết quả đã chấm ({grades.length})</button></div>}
    <div className="teacher-filter-row"><label className="teacher-search cm-search-field"><Search size={16} /><input aria-label="Tìm bài nộp" placeholder="Tìm học sinh, bài tập hoặc lớp…" value={search} onChange={event => setSearch(event.target.value)} /></label><select className="cm-select" aria-label="Lọc theo lớp hoặc khóa học" value={classFilter} onChange={event => setClassFilter(event.target.value)}><option value="all">Tất cả lớp và khóa học</option>{teachingScopes.map(scope => <option key={scope.id} value={scope.id}>{scope.name}</option>)}</select><select className="cm-select" aria-label="Lọc theo bài tập" value={assignmentFilter} onChange={event => setAssignmentFilter(event.target.value)}><option value="all">Tất cả bài tập</option>{assignmentOptions.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select>{tab === 'submissions' && <select className="cm-select" aria-label="Lọc trạng thái bài nộp" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">Mọi trạng thái</option><option value="submitted">Chờ chấm</option><option value="graded">Đã chấm</option></select>}</div>
    {grading && <section className="cm-card teacher-grading-panel"><div className="cm-header"><div><h2>Chấm bài: {grading.studentName}</h2><p>{grading.assignmentTitle} · {grading.className} · Nộp {dateTime(grading.submittedAt)}</p></div><button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng phần chấm điểm" onClick={() => setGrading(null)}><X size={16} /></button></div><div className="teacher-answer-block"><h3 className="teacher-section-title">Bài làm của học sinh</h3><MathRenderer content={grading.content || 'Học sinh chưa gửi nội dung bài làm.'} /></div><div className="cm-grid-2 teacher-grade-fields"><div className="cm-form-group"><label htmlFor="teacher-grade-score">Điểm (0–{grading.maxScore}) <span aria-hidden="true">*</span></label><input id="teacher-grade-score" className="cm-input" type="number" min="0" max={grading.maxScore} step="0.25" value={score} onChange={event => setScore(event.target.value)} /></div><div className="teacher-score-note">Điểm tối đa của bài: <strong>{grading.maxScore}</strong></div></div><MathEditor label="Nhận xét (hỗ trợ công thức toán)" value={feedback} onChange={setFeedback} rows={3} /><div className="teacher-modal-actions"><button type="button" className="cm-btn" disabled={pending} onClick={() => setGrading(null)}>Huỷ</button><button type="button" className="cm-btn cm-btn-primary" disabled={pending || score.trim() === ''} onClick={() => void submitGrade()}><ClipboardCheck size={15} />{pending ? 'Đang lưu…' : grading.status === 'graded' ? 'Cập nhật điểm' : 'Lưu điểm'}</button></div></section>}
    {tab === 'submissions' ? <div className="cm-table-wrap"><table className="cm-table teacher-submission-table"><thead><tr><th>Học sinh</th><th>Bài tập</th><th>Lớp</th><th>Ngày nộp</th><th>Điểm</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{loading ? <tr><td colSpan={7}>Đang tải bài nộp…</td></tr> : filteredSubmissions.length === 0 ? <tr><td colSpan={7}>{submissions.length ? 'Không có bài nộp khớp bộ lọc.' : 'Chưa có bài nộp trong phạm vi lớp được giao.'}</td></tr> : filteredSubmissions.map(item => <tr key={item.id}><td><strong>{item.studentName}</strong><small className="teacher-muted">{item.studentEmail}</small></td><td>{item.assignmentTitle}</td><td>{item.className}</td><td>{dateTime(item.submittedAt)}</td><td>{item.score == null ? '—' : `${item.score} / ${item.maxScore}`}</td><td><span className={`cm-badge ${teacherStatusClass(item.status)}`}>{teacherStatusLabel(item.status)}</span></td><td>{['submitted', 'graded'].includes(item.status.toLowerCase()) && <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => openGrading(item)}>{item.status.toLowerCase() === 'graded' ? 'Sửa điểm' : 'Chấm bài'}</button>}</td></tr>)}</tbody></table></div> : <div className="cm-table-wrap"><table className="cm-table teacher-grade-table"><thead><tr><th>Học sinh</th><th>Bài tập</th><th>Lớp</th><th>Điểm</th><th>Kết quả</th><th>Ngày chấm</th><th>Nhận xét</th></tr></thead><tbody>{loading ? <tr><td colSpan={7}>Đang tải kết quả…</td></tr> : filteredGrades.length === 0 ? <tr><td colSpan={7}>{grades.length ? 'Không có kết quả khớp bộ lọc.' : 'Chưa có kết quả đã chấm.'}</td></tr> : filteredGrades.map(item => <tr key={item.id}><td><strong>{item.studentName}</strong><small className="teacher-muted">{item.studentCode}</small></td><td>{item.activityTitle}</td><td>{item.className}</td><td><strong>{item.score} / {item.maxScore}</strong></td><td>{item.passed ? 'Đạt' : 'Chưa đạt'}</td><td>{dateTime(item.date)}</td><td className="teacher-text-preview">{item.feedback || '—'}</td></tr>)}</tbody></table></div>}
    <p className="teacher-muted teacher-data-limit">Danh sách bài nộp và kết quả hiển thị tối đa 200 bản ghi mới nhất theo API.</p>
  </div>
}
