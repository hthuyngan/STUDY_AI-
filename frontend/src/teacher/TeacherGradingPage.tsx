import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, ClipboardCheck, RefreshCw } from 'lucide-react'
import { contentRequest, expectArray, expectPaged } from '../content/contentApi'
import MathEditor from '../content/MathEditor'

interface SubmissionItem {
  id: string
  assignmentId: string
  assignmentTitle?: string
  studentName?: string
  score?: number | null
  feedback?: string
  status?: string
  submittedAt?: string
}

interface GradeRow {
  id: string
  studentName?: string
  assignmentTitle?: string
  score?: number
  status?: string
}

export default function TeacherGradingPage() {
  const [tab, setTab] = useState<'submissions' | 'grades'>('submissions')
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([])
  const [grades, setGrades] = useState<GradeRow[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [grading, setGrading] = useState<SubmissionItem | null>(null)
  const [score, setScore] = useState<number>(8)
  const [feedback, setFeedback] = useState('')

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const [subRes, gradeRes] = await Promise.all([
        contentRequest<unknown>('/api/v1/teacher/submissions', { signal }),
        contentRequest<unknown>('/api/v1/teacher/grades', { signal }),
      ])
      setSubmissions(expectPaged<SubmissionItem>(subRes, 'bài nộp').items)
      setGrades(expectArray<GradeRow>(gradeRes, 'bảng điểm'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu chấm điểm.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const submitGrade = async () => {
    if (!grading || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/assignments/${grading.assignmentId}/submissions/${grading.id}/grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score, feedback }),
      })
      setGrading(null)
      setNotice('Đã lưu kết quả chấm điểm.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu điểm.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Chấm điểm & Kết quả</h1>
          <p>Chấm bài nộp của học sinh, nhập nhận xét và theo dõi bảng điểm.</p>
        </div>
        <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
        </button>
      </div>

      <div className="cm-tabs" role="tablist">
        <button type="button" className={`cm-tab ${tab === 'submissions' ? 'active' : ''}`} onClick={() => setTab('submissions')}>
          Bài nộp ({submissions.length})
        </button>
        <button type="button" className={`cm-tab ${tab === 'grades' ? 'active' : ''}`} onClick={() => setTab('grades')}>
          Bảng điểm ({grades.length})
        </button>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      {grading && (
        <div className="cm-card" style={{ marginBottom: 16 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>
            Chấm bài: {grading.studentName || grading.id} — {grading.assignmentTitle || grading.assignmentId}
          </h2>
          <div className="cm-form-group">
            <label>Điểm số</label>
            <input className="cm-input" type="number" min={0} max={10} step={0.25} value={score} onChange={e => setScore(Number(e.target.value))} />
          </div>
          <MathEditor label="Nhận xét của giáo viên" value={feedback} onChange={setFeedback} rows={3} />
          <div className="cm-actions" style={{ marginTop: 12 }}>
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void submitGrade()}>
              <Check size={16} /> Lưu điểm
            </button>
            <button type="button" className="cm-btn" onClick={() => setGrading(null)}>Huỷ</button>
          </div>
        </div>
      )}

      {tab === 'submissions' ? (
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead><tr><th>Học sinh</th><th>Bài tập</th><th>Điểm</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5}>Đang tải bài nộp…</td></tr>
              ) : !submissions.length ? (
                <tr><td colSpan={5}>Chưa có bài nộp nào.</td></tr>
              ) : (
                submissions.map(s => (
                  <tr key={s.id}>
                    <td>{s.studentName || s.id}</td>
                    <td>{s.assignmentTitle || s.assignmentId}</td>
                    <td>{s.score ?? '—'}</td>
                    <td><span className="cm-badge">{s.status || 'submitted'}</span></td>
                    <td>
                      <button
                        type="button"
                        className="cm-btn cm-btn-sm"
                        onClick={() => {
                          setGrading(s)
                          setScore(s.score ?? 8)
                          setFeedback(s.feedback ?? '')
                        }}
                      >
                        <ClipboardCheck size={14} /> Chấm bài
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead><tr><th>Học sinh</th><th>Bài tập</th><th>Điểm</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4}>Đang tải bảng điểm…</td></tr>
              ) : !grades.length ? (
                <tr><td colSpan={4}>Chưa có dữ liệu bảng điểm.</td></tr>
              ) : (
                grades.map(g => (
                  <tr key={g.id}>
                    <td>{g.studentName || g.id}</td>
                    <td>{g.assignmentTitle || '—'}</td>
                    <td><strong>{g.score ?? '—'}</strong></td>
                    <td><span className="cm-badge">{g.status || 'graded'}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
