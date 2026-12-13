import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, Eye, RefreshCw } from 'lucide-react'
import { contentRequest, expectPaged } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'

interface ExamItem {
  id: string
  title: string
  classroomId: string
  courseId?: string | null
  scopeName?: string
  sourceAssessmentId?: string
  durationMinutes: number
  publishResults: boolean
  status: string
}
interface ExamResult { id: string; studentName: string; completionStatus: string; scoreOutOfTen: number | null; completedAt: string | null }
const dateTime = (value?: string) => value && Number.isFinite(Date.parse(value))
  ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const resultStatus = (status: string) => status === 'completed' ? 'Hoàn thành' : status === 'passed' ? 'Đạt' : status === 'failed' ? 'Chưa đạt' : 'Chưa hoàn thành'
const resultScore = (score: number | null) => score == null || !Number.isFinite(score) ? '—' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(score)

export default function TeacherExamResultsPage() {
  const [exams, setExams] = useState<ExamItem[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const pageSize = 20
  const [selected, setSelected] = useState<ExamItem | null>(null)
  const [results, setResults] = useState<ExamResult[]>([])
  const [resultsError, setResultsError] = useState<string | null>(null)
  const resultRequestSequence = useRef(0)
  const [loading, setLoading] = useState(true)
  const [resultsLoading, setResultsLoading] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const examResponse = await contentRequest<unknown>(`/api/v1/teacher/workspace/exams?page=${page}&pageSize=${pageSize}`)
      const result = expectPaged<ExamItem>(examResponse, 'đề kiểm tra')
      const lastPage = Math.max(1, Math.ceil(result.total / pageSize))
      if (page > lastPage) {
        setPage(lastPage)
        return
      }
      setExams(result.items)
      setTotal(result.total)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách kết quả đề kiểm tra.')
    } finally { setLoading(false) }
  }, [page])

  useEffect(() => { void load() }, [load])

  const viewResults = async (exam: ExamItem) => {
    const requestSequence = ++resultRequestSequence.current
    setSelected(exam)
    setResults([])
    setResultsError(null)
    setResultsLoading(true)
    try {
      const data = await contentRequest<ExamResult[]>(`/api/v1/teacher/workspace/exams/${encodeURIComponent(exam.id)}/results`)
      if (requestSequence === resultRequestSequence.current) setResults(data)
    } catch (err) {
      if (requestSequence === resultRequestSequence.current) setResultsError(err instanceof Error ? err.message : 'Không tải được kết quả đề kiểm tra.')
    } finally { if (requestSequence === resultRequestSequence.current) setResultsLoading(false) }
  }

  const togglePublication = async (exam: ExamItem) => {
    if (pending || exam.status === 'draft') return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/teacher/workspace/exams/${encodeURIComponent(exam.id)}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: exam.status, publishResults: !exam.publishResults }),
      })
      const updated = { ...exam, publishResults: !exam.publishResults }
      setExams(current => current.map(item => item.id === exam.id ? updated : item))
      if (selected?.id === exam.id) setSelected(updated)
      setNotice(updated.publishResults ? 'Đã công bố kết quả đề kiểm tra.' : 'Đã ẩn kết quả đề kiểm tra.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái công bố kết quả.')
    } finally { setPending(false) }
  }

  const scopeName = (exam: ExamItem) => exam.scopeName || (exam.courseId ? 'Khóa học' : 'Lớp học lưu trữ')

  return <section className="teacher-section teacher-exam-results">
    <header className="cm-header"><div><h2>Kết quả đề kiểm tra</h2><p>Xem lượt làm và quản lý việc công bố điểm theo chính sách hiện hành.</p></div><button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={15} /> Làm mới</button></header>
    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} />{error}</div>}
    {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} />{notice}</div>}
    <div className="cm-table-wrap"><table className="cm-table teacher-exam-table"><thead><tr><th>Đề kiểm tra</th><th>Khóa học / phạm vi lịch sử</th><th>Trạng thái</th><th>Công bố điểm</th><th>Thao tác</th></tr></thead><tbody>
      {loading ? <tr><td colSpan={5}>Đang tải đề kiểm tra…</td></tr> : exams.length === 0 ? <tr><td colSpan={5}>Chưa có đề kiểm tra.</td></tr> : exams.map(exam => <tr key={exam.id}><td><strong>{exam.title}</strong><small className="teacher-muted">{exam.durationMinutes} phút</small></td><td>{scopeName(exam)}</td><td><span className={`cm-badge ${teacherStatusClass(exam.status)}`}>{teacherStatusLabel(exam.status)}</span></td><td>{exam.publishResults ? 'Đã công bố' : 'Chưa công bố'}</td><td><div className="cm-actions"><button type="button" className="cm-btn cm-btn-sm" onClick={() => void viewResults(exam)}><Eye size={14} /> Xem kết quả</button><button type="button" className="cm-btn cm-btn-sm" disabled={pending || exam.status === 'draft'} title={exam.status === 'draft' ? 'Phát hành đề trước khi công bố kết quả.' : undefined} onClick={() => void togglePublication(exam)}>{exam.publishResults ? 'Ẩn điểm' : 'Công bố điểm'}</button></div></td></tr>)}
    </tbody></table></div>
    {total > pageSize && <div className="cm-actions" aria-label="Phân trang kết quả đề kiểm tra">
      <span>Trang {page} / {Math.ceil(total / pageSize)} · {total} đề kiểm tra</span>
      <button type="button" className="cm-btn cm-btn-sm" disabled={loading || page <= 1} onClick={() => setPage(p => p - 1)}>Trang trước</button>
      <button type="button" className="cm-btn cm-btn-sm" disabled={loading || page >= Math.ceil(total / pageSize)} onClick={() => setPage(p => p + 1)}>Trang sau</button>
    </div>}
    {selected && <section className="teacher-section"><header className="cm-header"><div><h3>{selected.title}</h3><p>{scopeName(selected)} · {selected.publishResults ? 'Kết quả đã công bố' : 'Kết quả đang ẩn với học sinh'}</p></div></header>
      {resultsError ? <div className="cm-alert cm-alert-error" role="alert"><div><strong>Không tải được kết quả</strong><p>{resultsError}</p><button type="button" className="cm-btn cm-btn-sm" disabled={resultsLoading} onClick={() => void viewResults(selected)}>Thử lại</button></div></div> : resultsLoading ? <p role="status">Đang tải lượt làm…</p> : results.length === 0 ? <p className="teacher-muted">Chưa có lượt làm bài.</p> : <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Học sinh</th><th>Trạng thái</th><th>Điểm / 10</th><th>Hoàn thành lúc</th></tr></thead><tbody>{results.map(result => <tr key={result.id}><td>{result.studentName || 'Học sinh'}</td><td>{resultStatus(result.completionStatus)}</td><td>{resultScore(result.scoreOutOfTen)}</td><td>{dateTime(result.completedAt ?? undefined)}</td></tr>)}</tbody></table></div>}
    </section>}
  </section>
}
