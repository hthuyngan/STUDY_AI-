import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, Edit3, Plus, RefreshCw } from 'lucide-react'
import { contentRequest, expectObject, expectPaged } from './contentApi'
import MathRenderer from './MathRenderer'

interface AssessmentItem {
  id: string
  lessonId?: string
  title: string
  passingScore?: number
  durationMinutes?: number
  questionCount?: number
  status?: string
  rowVersion?: string | null
  questions?: { id?: string; questionId?: string; points?: number }[]
}

interface LessonRef {
  id: string
  title: string
}

interface BankQuestion {
  id: string
  prompt?: string
  content?: string
}

export default function ContentAssessmentsPage() {
  const [items, setItems] = useState<AssessmentItem[]>([])
  const [lessons, setLessons] = useState<LessonRef[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [lessonId, setLessonId] = useState('')
  const [title, setTitle] = useState('')
  const [passingScore, setPassingScore] = useState(50)
  const [duration, setDuration] = useState(45)

  // Manage questions in assessment
  const [editingAssessment, setEditingAssessment] = useState<AssessmentItem | null>(null)
  const [assessmentRowVersion, setAssessmentRowVersion] = useState<string | null>(null)
  const [detailLoaded, setDetailLoaded] = useState(false)
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([])
  const [selectedItems, setSelectedItems] = useState<{ questionId: string; points: number }[]>([])

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const res = await contentRequest<unknown>('/api/v1/content/assessments', { signal })
      setItems(expectPaged<AssessmentItem>(res, 'đề kiểm tra').items)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách đề kiểm tra.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const openCreateModal = async () => {
    setCreating(v => !v)
    if (!lessons.length) {
      try {
        const res = await contentRequest<unknown>('/api/v1/content/lessons?page=1&pageSize=100')
        const list = expectPaged<LessonRef>(res, 'danh sách bài học').items
        setLessons(list)
        if (list[0]) setLessonId(list[0].id)
      } catch {
        // Handled on submit
      }
    }
  }

  const createAssessment = async () => {
    if (!title.trim() || !lessonId || pending) {
      setError('Vui lòng chọn bài học và nhập tên đề kiểm tra.')
      return
    }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/content/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonId,
          title: title.trim(),
          passingScore,
          durationMinutes: duration,
          status: 'draft',
        }),
      })
      setTitle('')
      setCreating(false)
      setNotice('Đã tạo đề kiểm tra mới.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo đề kiểm tra.')
    } finally {
      setPending(false)
    }
  }

  const openQuestionPicker = async (assessment: AssessmentItem) => {
    setEditingAssessment(assessment)
    setDetailLoaded(false)
    setError(null)
    try {
      const [detailRes, qRes] = await Promise.all([
        contentRequest<unknown>(`/api/v1/content/assessments/${assessment.id}`),
        contentRequest<unknown>('/api/v1/content/questions?page=1&pageSize=50'),
      ])
      const detail = expectObject(detailRes, 'chi tiết đề kiểm tra') as unknown as AssessmentItem
      setAssessmentRowVersion(detail.rowVersion ?? null)
      const existing = Array.isArray(detail.questions)
        ? detail.questions
            .map(q => ({ questionId: q.questionId || q.id || '', points: q.points ?? 1 }))
            .filter(q => q.questionId)
        : []
      setSelectedItems(existing)
      setBankQuestions(expectPaged<BankQuestion>(qRes, 'ngân hàng câu hỏi').items)
      setDetailLoaded(true)
    } catch (err) {
      setDetailLoaded(false)
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết đề kiểm tra. Không thể ghi đè cấu trúc.')
    }
  }

  const saveAssessmentQuestions = async () => {
    if (!editingAssessment || !detailLoaded || pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/content/assessments/${editingAssessment.id}/questions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: selectedItems,
          rowVersion: assessmentRowVersion,
        }),
      })
      setNotice('Đã lưu danh sách câu hỏi cho đề kiểm tra.')
      setEditingAssessment(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu câu hỏi vào đề.')
    } finally {
      setPending(false)
    }
  }

  const publishAssessment = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/content/assessments/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'published' }),
      })
      setNotice('Đã xuất bản đề kiểm tra.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xuất bản đề kiểm tra.')
    } finally {
      setPending(false)
    }
  }

  if (editingAssessment) {
    return (
      <div>
        <div className="cm-header">
          <div>
            <h1>Gắn câu hỏi: {editingAssessment.title}</h1>
            <p>Chọn câu hỏi từ ngân hàng và thiết lập điểm số cho từng câu.</p>
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn" onClick={() => setEditingAssessment(null)}>Quay lại</button>
            <button
              type="button"
              className="cm-btn cm-btn-primary"
              disabled={pending || !detailLoaded}
              onClick={() => void saveAssessmentQuestions()}
            >
              <Check size={16} /> Lưu cấu trúc đề ({selectedItems.length} câu)
            </button>
          </div>
        </div>
        {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead><tr><th>Chọn</th><th>Nội dung câu hỏi</th><th>Điểm</th></tr></thead>
            <tbody>
              {bankQuestions.map(q => {
                const found = selectedItems.find(item => item.questionId === q.id)
                return (
                  <tr key={q.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(found)}
                        onChange={() =>
                          setSelectedItems(prev =>
                            found ? prev.filter(i => i.questionId !== q.id) : [...prev, { questionId: q.id, points: 1 }]
                          )
                        }
                      />
                    </td>
                    <td><MathRenderer content={q.prompt || q.content} inline /></td>
                    <td>
                      {found && (
                        <input
                          type="number"
                          min={1}
                          className="cm-input"
                          style={{ width: 70 }}
                          value={found.points}
                          onChange={e =>
                            setSelectedItems(prev =>
                              prev.map(i => (i.questionId === q.id ? { ...i, points: Number(e.target.value) || 1 } : i))
                            )
                          }
                        />
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Đề kiểm tra</h1>
          <p>Tạo, chỉnh sửa đề kiểm tra, gắn câu hỏi và quản lý trạng thái xuất bản.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => void openCreateModal()}>
            <Plus size={16} /> Tạo đề kiểm tra
          </button>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      {creating && (
        <div className="cm-card" style={{ marginBottom: 16 }}>
          <div className="cm-grid-2">
            <div className="cm-form-group">
              <label>Bài học liên kết</label>
              <select className="cm-select" value={lessonId} onChange={e => setLessonId(e.target.value)}>
                <option value="">-- Chọn bài học --</option>
                {lessons.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
              </select>
            </div>
            <div className="cm-form-group">
              <label>Tên đề kiểm tra</label>
              <input className="cm-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Nhập tên đề…" />
            </div>
          </div>
          <div className="cm-grid-2">
            <div className="cm-form-group">
              <label>Điểm đạt (%)</label>
              <input className="cm-input" type="number" min={0} max={100} value={passingScore} onChange={e => setPassingScore(Number(e.target.value))} />
            </div>
            <div className="cm-form-group">
              <label>Thời lượng (phút)</label>
              <input className="cm-input" type="number" min={5} value={duration} onChange={e => setDuration(Number(e.target.value))} />
            </div>
          </div>
          <div className="cm-actions" style={{ marginTop: 12 }}>
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void createAssessment()}>Lưu đề kiểm tra</button>
            <button type="button" className="cm-btn" onClick={() => setCreating(false)}>Huỷ</button>
          </div>
        </div>
      )}

      <div className="cm-table-wrap">
        <table className="cm-table">
          <thead>
            <tr><th>Tên đề</th><th>Thời lượng</th><th>Số câu</th><th>Trạng thái</th><th>Thao tác</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5}>Đang tải danh sách đề kiểm tra…</td></tr>
            ) : !items.length ? (
              <tr><td colSpan={5}>Chưa có đề kiểm tra nào.</td></tr>
            ) : (
              items.map(item => (
                <tr key={item.id}>
                  <td><strong>{item.title}</strong></td>
                  <td>{item.durationMinutes ?? 45} phút</td>
                  <td>{item.questionCount ?? 0}</td>
                  <td><span className="cm-badge">{item.status || 'draft'}</span></td>
                  <td>
                    <div className="cm-actions">
                      <button type="button" className="cm-btn cm-btn-sm" onClick={() => void openQuestionPicker(item)}>
                        <Edit3 size={14} /> Gắn câu hỏi
                      </button>
                      <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void publishAssessment(item.id)}>
                        Xuất bản
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
