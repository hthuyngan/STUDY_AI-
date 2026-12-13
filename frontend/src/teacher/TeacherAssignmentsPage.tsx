import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Edit3, Eye, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import { contentRequest, expectArray, expectObject, expectPaged } from '../content/contentApi'
import MathEditor from '../content/MathEditor'
import MathRenderer from '../content/MathRenderer'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'
import { useTeacherModalLock } from './useTeacherModalLock'

interface AssignmentItem {
  id: string; title: string; description?: string; instructions?: string; classroomId?: string; courseId?: string; classroomName?: string; courseName?: string
  dueDate: string; maxScore: number; status: string; submissionsCount: number; totalStudents: number
}
interface ExamItem {
  id: string; classroomId?: string | null; courseId?: string; scopeName?: string; sourceAssessmentId?: string; title: string; durationMinutes: number
  shuffleQuestions: boolean; openAt?: string; closeAt?: string; publishResults: boolean; status: string
}
interface CourseRef { id: string; title: string; status: string }
interface AssessmentSource { id: string; title: string; lessonTitle: string; templateScope?: string; chapterName?: string | null; questionCount: number; durationMinutes: number }
interface ExamResult { id: string; studentName: string; completionStatus: string; scoreOutOfTen: number | null; completedAt: string | null }
type Tab = 'assignments' | 'exams'
const dateTime = (value?: string) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const toDateTimeInput = (value?: string) => {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  const date = new Date(Date.parse(value) - new Date(value).getTimezoneOffset() * 60000)
  return date.toISOString().slice(0, 16)
}
const toIso = (value: string) => value ? new Date(value).toISOString() : undefined
const examResultStatus = (status: string) => status === 'completed' ? 'Hoàn thành' : status === 'passed' ? 'Đạt' : status === 'failed' ? 'Chưa đạt' : 'Chưa hoàn thành'
const examScore = (score: number | null) => score == null || !Number.isFinite(score) ? '—' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(score)

export default function TeacherAssignmentsPage({ initialCourseId }: { initialCourseId?: string } = {}) {
  const requestedCourseId = initialCourseId ?? new URLSearchParams(location.search).get('courseId') ?? ''
  const [tab, setTab] = useState<Tab>('assignments')
  const [assignments, setAssignments] = useState<AssignmentItem[]>([])
  const [exams, setExams] = useState<ExamItem[]>([])
  const [resultsExam, setResultsExam] = useState<ExamItem | null>(null)
  const [examResults, setExamResults] = useState<ExamResult[]>([])
  const [resultsLoading, setResultsLoading] = useState(false)
  const [resultsError, setResultsError] = useState<string | null>(null)
  const resultRequestSequence = useRef(0)
  const [courses, setCourses] = useState<CourseRef[]>([])
  const [sources, setSources] = useState<AssessmentSource[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<AssignmentItem | null>(null)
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
  const [assignmentCourseId, setAssignmentCourseId] = useState(requestedCourseId)
  const [examCourseId, setExamCourseId] = useState(requestedCourseId)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [instructions, setInstructions] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [maxScore, setMaxScore] = useState('10')
  const [sourceAssessmentId, setSourceAssessmentId] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('45')
  const [shuffleQuestions, setShuffleQuestions] = useState(true)
  const [publishResultsOnCreate, setPublishResultsOnCreate] = useState(false)
  useTeacherModalLock(formOpen || preview !== null || deleteTarget !== null, () => {
    if (pending) return
    if (formOpen) resetForm()
    else if (preview) setPreview(null)
    else if (deleteTarget) setDeleteTarget(null)
  })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 300)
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
        const firstApproved = courseItems.find(course => course.status === 'approved')
        const selectedApproved = courseItems.find(course => course.id === requestedCourseId && course.status === 'approved')
        if (requestedCourseId && !selectedApproved) setClassFilter('all')
        const defaultCourseId = selectedApproved?.id ?? firstApproved?.id ?? ''
        if (defaultCourseId) setExamCourseId(defaultCourseId)
        if (defaultCourseId) setAssignmentCourseId(defaultCourseId)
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

  const resetForm = () => {
    setEditing(null)
    setTitle('')
    setDescription('')
    setInstructions('')
    setDueDate('')
    setMaxScore('10')
    setSourceAssessmentId('')
    setExamCourseId('')
    setDurationMinutes('45')
    setShuffleQuestions(true)
    setPublishResultsOnCreate(false)
    setError(null)
    setFormOpen(false)
  }

  const openAssignmentEditor = (assignment?: AssignmentItem, createTab?: Tab) => {
    const editorTab = createTab ?? tab
    setTab(editorTab)
    if (editorTab === 'exams') {
      setEditing(null)
      setTitle('')
      setSourceAssessmentId('')
      const firstApproved = courses.find(course => course.status === 'approved')
      setExamCourseId(firstApproved?.id ?? '')
      setDurationMinutes('45')
      setShuffleQuestions(true)
      setPublishResultsOnCreate(false)
    } else if (assignment) {
      setEditing(assignment)
      setAssignmentCourseId(assignment.courseId ?? '')
      setTitle(assignment.title)
      setDescription(assignment.description ?? '')
      setInstructions(assignment.instructions ?? '')
      setDueDate(toDateTimeInput(assignment.dueDate))
      setMaxScore(String(assignment.maxScore))
    } else {
      setEditing(null)
      setAssignmentCourseId(courses.find(course => course.status === 'approved')?.id ?? '')
      setTitle('')
      setDescription('')
      setInstructions('')
      setDueDate('')
      setMaxScore('10')
    }
    setError(null)
    setNotice(null)
    setFormOpen(true)
  }

  const save = async () => {
    if (pending || !title.trim()) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      if (tab === 'assignments') {
        if (!editing && !assignmentCourseId) throw new Error('Chọn khóa học đã được duyệt để giao bài tập.')
        if (!dueDate || !Number.isFinite(Date.parse(dueDate))) throw new Error('Chọn thời hạn nộp hợp lệ.')
        const scoreValue = Number(maxScore)
        if (!Number.isFinite(scoreValue) || scoreValue < 0.25 || Math.abs(scoreValue * 4 - Math.round(scoreValue * 4)) > 1e-8) throw new Error('Điểm tối đa phải từ 0,25 và theo bước 0,25.')
        const body = { title: title.trim(), description, instructions, dueDate: toIso(dueDate), maxScore: scoreValue }
        if (editing) {
          await contentRequest(`/api/v1/assignments/${encodeURIComponent(editing.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
          setNotice('Đã cập nhật bài tập.')
        } else {
          await contentRequest(`/api/v1/teacher/courses/${encodeURIComponent(assignmentCourseId)}/assignments`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
          setNotice('Đã giao bài tập cho khóa học.')
        }
      } else {
        if (!examCourseId) throw new Error('Chọn khóa học đã được duyệt để tạo đề kiểm tra.')
        if (!sourceAssessmentId) throw new Error('Chọn đề mẫu đã xuất bản có câu hỏi.')
        const duration = Number(durationMinutes)
        if (!Number.isInteger(duration) || duration < 5 || duration > 240) throw new Error('Thời lượng phải từ 5 đến 240 phút.')
        const created = expectObject(await contentRequest<unknown>('/api/v1/teacher/workspace/exams', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: examCourseId, sourceAssessmentId, title: title.trim(), durationMinutes: duration, shuffleQuestions }) }), 'đề kiểm tra mới') as unknown as ExamItem
        if (!created.id) {
          await load()
          resetForm()
          throw new Error('Đề đã được tạo nhưng máy chủ không trả mã đề để phát hành. Danh sách đã được tải lại; kiểm tra đề ở trạng thái nháp.')
        }
        try {
          await contentRequest(`/api/v1/teacher/workspace/exams/${encodeURIComponent(created.id)}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'published', publishResults: publishResultsOnCreate }) })
          setNotice(publishResultsOnCreate ? 'Đã mở đề kiểm tra và công bố điểm tự động.' : 'Đã mở đề kiểm tra ngay; điểm đang được giữ kín.')
        } catch (publishError) {
          await load()
          resetForm()
          const reason = publishError instanceof Error ? publishError.message : 'Lỗi không xác định.'
          throw new Error(`Đề đã được tạo ở trạng thái nháp nhưng chưa mở được: ${reason}`, { cause: publishError })
        }
      }
      resetForm()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu nội dung.')
    } finally {
      setPending(false)
    }
  }

  const updateExamStatus = async (exam: ExamItem) => {
    if (pending || exam.status === 'closed') return
    const nextStatus = exam.status === 'published' ? 'closed' : 'published'
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/teacher/workspace/exams/${encodeURIComponent(exam.id)}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: nextStatus }) })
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
    } finally { if (requestSequence === resultRequestSequence.current) setResultsLoading(false) }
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
    } catch (err) { setError(err instanceof Error ? err.message : 'Không đổi được chính sách kết quả.') }
    finally { setPending(false) }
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

  return <div className="teacher-page teacher-assignments">
    <header className="cm-header"><div><h2>Bài tập và kiểm tra</h2><p>Giao bài trong khóa học, theo dõi tiến độ và phát hành đề từ nguồn câu hỏi đã duyệt.</p></div><div className="cm-actions"><button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới</button><button type="button" className="cm-btn cm-btn-primary" onClick={() => openAssignmentEditor(undefined, 'assignments')}><Plus size={16} /> Bài tập mới</button><button type="button" className="cm-btn cm-btn-primary" onClick={() => openAssignmentEditor(undefined, 'exams')}><Plus size={16} /> Kiểm tra mới</button></div></header>
    {error && !formOpen && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không thể hoàn tất thao tác</strong><div>{error}</div></div></div>}
    {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}
    <div className="cm-tabs teacher-assignment-tabs" role="tablist" aria-label="Nội dung đánh giá"><button type="button" role="tab" aria-selected={tab === 'assignments'} className={`cm-tab ${tab === 'assignments' ? 'active' : ''}`} onClick={() => { setTab('assignments'); resetForm() }}>Bài tập ({assignmentTotal})</button><button type="button" role="tab" aria-selected={tab === 'exams'} className={`cm-tab ${tab === 'exams' ? 'active' : ''}`} onClick={() => { setTab('exams'); resetForm() }}>Đề kiểm tra ({examTotal})</button></div>
    <div className="teacher-filter-row"><label className="teacher-search cm-search-field"><input aria-label="Tìm nội dung" placeholder="Tìm theo tiêu đề…" value={search} onChange={event => { setSearch(event.target.value); setAssignmentPage(1); setExamPage(1) }} /></label><select className="cm-select" aria-label="Lọc theo khóa học" value={classFilter} onChange={event => { setClassFilter(event.target.value); setAssignmentPage(1); setExamPage(1) }}><option value="all">Tất cả khóa học</option>{courses.map(course => <option value={course.id} key={`course-${course.id}`}>{course.title}</option>)}</select><select className="cm-select" aria-label="Lọc trạng thái" value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setAssignmentPage(1); setExamPage(1) }}><option value="all">Tất cả trạng thái</option><option value="draft">Bản nháp</option><option value="active">Đang giao</option><option value="published">Đã phát hành</option><option value="closed">Đã đóng</option><option value="archived">Đã lưu trữ</option></select></div>

    {tab === 'assignments' ? <><div className="cm-table-wrap"><table className="cm-table teacher-assignment-table"><thead><tr><th>Bài tập</th><th>Khóa học / lớp học lưu trữ</th><th>Hạn nộp</th><th>Bài nộp</th><th>Điểm tối đa</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{loading ? <tr><td colSpan={7}>Đang tải bài tập…</td></tr> : assignments.length === 0 ? <tr><td colSpan={7}>{classFilter !== 'all' || statusFilter !== 'all' || debouncedSearch ? 'Không có bài tập khớp bộ lọc.' : 'Chưa có bài tập nào. Tạo bài đầu tiên trong khóa học đã duyệt.'}</td></tr> : assignments.map(item => <tr key={item.id}><td><strong>{item.title}</strong><small className="teacher-muted">{item.description ? 'Có nội dung hướng dẫn' : 'Chưa có mô tả'}</small></td><td>{item.courseName || item.classroomName || className(item.classroomId)}</td><td>{dateTime(item.dueDate)}</td><td>{item.submissionsCount} / {item.totalStudents}</td><td>{item.maxScore}</td><td><span className={`cm-badge ${teacherStatusClass(item.status)}`}>{teacherStatusLabel(item.status)}</span></td><td><div className="cm-actions"><button type="button" className="cm-btn cm-btn-sm" aria-label={`Xem ${item.title}`} onClick={() => setPreview(item)}><Eye size={14} /> Xem</button><button type="button" className="cm-btn cm-btn-sm" disabled={pending || item.status === 'archived'} onClick={() => openAssignmentEditor(item)}><Edit3 size={14} /> Sửa</button><button type="button" className="cm-btn cm-btn-sm" aria-label={`Xóa ${item.title}`} disabled={pending || item.status === 'archived'} onClick={() => setDeleteTarget(item)}><Trash2 size={14} /> Xóa</button></div></td></tr>)}</tbody></table></div>{assignmentTotal > pageSize && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}><span style={{ fontSize: 13, opacity: 0.8 }}>Trang {assignmentPage} / {assignmentTotalPages} · {assignmentTotal} bài tập</span><div style={{ display: 'flex', gap: 8 }}><button type="button" className="cm-btn cm-btn-sm" disabled={assignmentPage <= 1 || loading} onClick={() => setAssignmentPage(p => Math.max(1, p - 1))}><ChevronLeft size={14} /> Trang trước</button><button type="button" className="cm-btn cm-btn-sm" disabled={assignmentPage >= assignmentTotalPages || loading} onClick={() => setAssignmentPage(p => Math.min(assignmentTotalPages, p + 1))}>Trang sau <ChevronRight size={14} /></button></div></div>}</> : <><div className="cm-table-wrap"><table className="cm-table teacher-exam-table"><thead><tr><th>Đề kiểm tra</th><th>Khóa học / lớp học lưu trữ</th><th>Thời lượng</th><th>Thời gian mở / đóng</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{loading ? <tr><td colSpan={6}>Đang tải đề kiểm tra…</td></tr> : exams.length === 0 ? <tr><td colSpan={6}>{classFilter !== 'all' || statusFilter !== 'all' || debouncedSearch ? 'Không có đề kiểm tra khớp bộ lọc.' : 'Chưa có đề kiểm tra nào.'}</td></tr> : exams.map(exam => { const sourceAvailable = sources.some(source => source.id === exam.sourceAssessmentId); return <tr key={exam.id}><td><strong>{exam.title}</strong><small className="teacher-muted">{sources.find(source => source.id === exam.sourceAssessmentId)?.title || 'Không tìm thấy đề mẫu đã xuất bản'}</small></td><td>{examScopeName(exam)}</td><td>{exam.durationMinutes} phút</td><td>{dateTime(exam.openAt)}<small className="teacher-muted">Đến {dateTime(exam.closeAt)}</small></td><td><span className={`cm-badge ${teacherStatusClass(exam.status)}`}>{teacherStatusLabel(exam.status)}</span></td><td><button type="button" className="cm-btn cm-btn-sm" onClick={() => void viewResults(exam)}>Kết quả</button><button type="button" className="cm-btn cm-btn-sm" disabled={pending || exam.status === 'draft'} onClick={() => void toggleResults(exam)}>{exam.publishResults ? 'Ẩn điểm' : 'Công bố điểm'}</button>{exam.status === 'closed' ? <span className="teacher-muted">Đề đã đóng</span> : <button type="button" className="cm-btn cm-btn-sm" disabled={pending || (exam.status !== 'published' && !sourceAvailable)} title={!sourceAvailable ? 'Đề mẫu không còn khả dụng để phát hành.' : undefined} onClick={() => void updateExamStatus(exam)}>{exam.status === 'published' ? 'Đóng đề' : sourceAvailable ? 'Phát hành' : 'Thiếu đề mẫu'}</button>}</td></tr> })}</tbody></table></div>{examTotal > pageSize && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}><span style={{ fontSize: 13, opacity: 0.8 }}>Trang {examPage} / {examTotalPages} · {examTotal} đề kiểm tra</span><div style={{ display: 'flex', gap: 8 }}><button type="button" className="cm-btn cm-btn-sm" disabled={examPage <= 1 || loading} onClick={() => setExamPage(p => Math.max(1, p - 1))}><ChevronLeft size={14} /> Trang trước</button><button type="button" className="cm-btn cm-btn-sm" disabled={examPage >= examTotalPages || loading} onClick={() => setExamPage(p => Math.min(examTotalPages, p + 1))}>Trang sau <ChevronRight size={14} /></button></div></div>}</>}

    {formOpen && <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !pending) resetForm() }}><section className="cm-modal teacher-assignment-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-assignment-form-title"><div className="cm-modal-header"><h2 id="teacher-assignment-form-title">{tab === 'exams' ? 'Tạo đề kiểm tra' : editing ? 'Chỉnh sửa bài tập' : 'Giao bài tập'}</h2><button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" disabled={pending} onClick={resetForm}><X size={16} /></button></div>
      <form className="teacher-assignment-form" onSubmit={event => { event.preventDefault(); void save() }}>
      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không thể hoàn tất thao tác</strong><div>{error}</div></div></div>}
      {tab === 'exams' ? <div className="cm-form-group"><label htmlFor="teacher-assignment-course">Khóa học đã duyệt <span aria-hidden="true">*</span></label><select id="teacher-assignment-course" className="cm-select" required value={examCourseId} onChange={event => setExamCourseId(event.target.value)}><option value="">Chọn khóa học</option>{courses.filter(course => course.status === 'approved').map(course => <option value={course.id} key={course.id}>{course.title}</option>)}</select></div> : editing ? <div className="cm-form-group"><label>Phạm vi bài tập</label><input className="cm-input" value={editing.courseName || editing.classroomName || className(editing.classroomId)} disabled /></div> : <div className="cm-form-group"><label htmlFor="teacher-assignment-course">Khóa học đã duyệt <span aria-hidden="true">*</span></label><select id="teacher-assignment-course" className="cm-select" required value={assignmentCourseId} onChange={event => setAssignmentCourseId(event.target.value)}><option value="">Chọn khóa học</option>{courses.filter(course => course.status === 'approved').map(course => <option value={course.id} key={course.id}>{course.title}</option>)}</select></div>}
      <div className="cm-form-group"><label htmlFor="teacher-assignment-title">Tiêu đề <span aria-hidden="true">*</span></label><input id="teacher-assignment-title" className="cm-input" required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} /></div>
      {tab === 'assignments' ? <>
        <MathEditor label="Nội dung bài tập (hỗ trợ công thức toán)" value={description} onChange={setDescription} rows={4} />
        <div className="cm-form-group"><label htmlFor="teacher-assignment-instructions">Hướng dẫn làm bài</label><textarea id="teacher-assignment-instructions" className="cm-textarea" rows={3} maxLength={4000} value={instructions} onChange={event => setInstructions(event.target.value)} /></div>
        <div className="cm-grid-2"><div className="cm-form-group"><label htmlFor="teacher-assignment-deadline">Hạn nộp <span aria-hidden="true">*</span></label><input id="teacher-assignment-deadline" className="cm-input" type="datetime-local" required value={dueDate} onChange={event => setDueDate(event.target.value)} /></div><div className="cm-form-group"><label htmlFor="teacher-assignment-score">Điểm tối đa</label><input id="teacher-assignment-score" className="cm-input" type="number" required min="0.25" step="0.25" value={maxScore} onChange={event => setMaxScore(event.target.value)} /></div></div>
      </> : <>
        <div className="cm-form-group"><label htmlFor="teacher-exam-source">Đề mẫu đã xuất bản <span aria-hidden="true">*</span></label><select id="teacher-exam-source" className="cm-select" required value={sourceAssessmentId} onChange={event => setSourceAssessmentId(event.target.value)}><option value="">Chọn đề mẫu có câu hỏi</option>{sources.map(source => { const scopeLabel = source.templateScope === 'curriculum' ? 'Tổng hợp Toán 12' : source.templateScope === 'chapter' ? 'Theo chương' : 'Theo bài học'; return <option value={source.id} key={source.id}>{source.title} · {scopeLabel} · {source.questionCount} câu · {source.durationMinutes} phút</option> })}</select>{sources.length === 0 && <small className="teacher-muted">Chưa có đề mẫu đủ điều kiện. Đề nguồn phải được xuất bản và có câu hỏi.</small>}</div>
        <div className="cm-grid-2"><div className="cm-form-group"><label htmlFor="teacher-exam-duration">Thời lượng (phút)</label><input id="teacher-exam-duration" className="cm-input" type="number" min="5" max="240" step="1" required value={durationMinutes} onChange={event => setDurationMinutes(event.target.value)} /></div><label className="teacher-checkbox-field"><input type="checkbox" checked={shuffleQuestions} onChange={event => setShuffleQuestions(event.target.checked)} /> Trộn thứ tự câu hỏi</label></div>
        <label className="teacher-checkbox-field"><input type="checkbox" checked={publishResultsOnCreate} onChange={event => setPublishResultsOnCreate(event.target.checked)} /> Công bố điểm ngay khi học sinh hoàn thành</label>
        <p className="teacher-inline-note">Đề sẽ mở ngay sau khi tạo. Máy chủ vẫn kiểm tra nguồn câu hỏi trước khi phát hành.</p>
      </>}
      <div className="teacher-modal-actions"><button type="button" className="cm-btn" disabled={pending} onClick={resetForm}>Huỷ</button><button type="submit" className="cm-btn cm-btn-primary" disabled={pending || !title.trim() || (tab === 'exams' && (!examCourseId || !sourceAssessmentId))}>{pending ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : tab === 'exams' ? 'Tạo và mở đề' : 'Giao bài'}</button></div>
      </form>
    </section></div>}

    {resultsExam && <section className="teacher-section"><h2>Kết quả · {resultsExam.title}</h2>
      <button className="cm-btn" onClick={() => setResultsExam(null)}>Đóng</button>
      {resultsError ? <div className="cm-alert cm-alert-error" role="alert"><div><strong>Không tải được kết quả</strong><p>{resultsError}</p><button type="button" className="cm-btn cm-btn-sm" disabled={resultsLoading} onClick={() => void viewResults(resultsExam)}>Thử lại</button></div></div> : resultsLoading ? <p role="status">Đang tải kết quả…</p> : !examResults.length ? <p>Chưa có lượt làm bài.</p> :
        <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Học sinh</th><th>Trạng thái</th><th>Điểm / 10</th><th>Nộp lúc</th></tr></thead><tbody>
          {examResults.map(result => <tr key={result.id}><td>{result.studentName || 'Học sinh'}</td><td>{examResultStatus(result.completionStatus)}</td><td>{examScore(result.scoreOutOfTen)}</td><td>{dateTime(result.completedAt ?? undefined)}</td></tr>)}
        </tbody></table></div>}
    </section>}
    {preview && <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setPreview(null) }}><section className="cm-modal teacher-assignment-preview" role="dialog" aria-modal="true" aria-labelledby="teacher-assignment-preview-title"><div className="cm-modal-header"><h2 id="teacher-assignment-preview-title">{preview.title}</h2><button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" onClick={() => setPreview(null)}><X size={16} /></button></div><dl className="teacher-assignment-metadata"><div><dt>Khóa học</dt><dd>{preview.courseName || preview.classroomName || className(preview.classroomId)}</dd></div><div><dt>Hạn nộp</dt><dd>{dateTime(preview.dueDate)}</dd></div><div><dt>Điểm tối đa</dt><dd>{preview.maxScore}</dd></div><div><dt>Bài nộp</dt><dd>{preview.submissionsCount} / {preview.totalStudents}</dd></div></dl><h3 className="teacher-section-title">Nội dung</h3><div className="teacher-assignment-content"><MathRenderer content={preview.description || 'Chưa có nội dung bài tập.'} /></div>{preview.instructions && <><h3 className="teacher-section-title">Hướng dẫn</h3><p className="teacher-text-preview">{preview.instructions}</p></>}<div className="teacher-modal-actions"><button type="button" className="cm-btn" onClick={() => setPreview(null)}>Đóng</button><button type="button" className="cm-btn cm-btn-primary" onClick={() => { setPreview(null); openAssignmentEditor(preview) }}>Chỉnh sửa</button></div></section></div>}
    {deleteTarget && <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !pending) setDeleteTarget(null) }}><section className="cm-modal teacher-assignment-delete-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-assignment-delete-title"><div className="cm-modal-header"><h2 id="teacher-assignment-delete-title">Xác nhận xóa bài tập</h2><button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" disabled={pending} onClick={() => setDeleteTarget(null)}><X size={16} /></button></div><p>Bạn có chắc chắn muốn xóa bài tập <strong>{deleteTarget.title}</strong>?</p><p className="teacher-muted">Nếu bài tập đã có bài làm của học sinh, hệ thống sẽ chuyển bài tập sang trạng thái lưu trữ để bảo toàn bài nộp và điểm số.</p><div className="teacher-modal-actions"><button type="button" className="cm-btn" disabled={pending} onClick={() => setDeleteTarget(null)}>Hủy</button><button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void confirmDelete()}>{pending ? 'Đang xử lý…' : 'Xác nhận xóa'}</button></div></section></div>}
  </div>
}
