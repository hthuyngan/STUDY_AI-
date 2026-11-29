import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, Edit3, Plus, RefreshCw } from 'lucide-react'
import { contentRequest, expectPaged } from './contentApi'
import MathEditor from './MathEditor'
import MathRenderer from './MathRenderer'

interface AssessmentItem {
  id: string
  title: string
  description?: string
  durationMinutes?: number
  questionCount?: number
  status?: string
}

interface BankQuestion {
  id: string
  prompt?: string
  content?: string
}

export default function ContentAssessmentsPage() {
  const [items, setItems] = useState<AssessmentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [duration, setDuration] = useState(45)

  // Manage questions in assessment
  const [editingAssessment, setEditingAssessment] = useState<AssessmentItem | null>(null)
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([])
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([])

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

  const createAssessment = async () => {
    if (!title.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/content/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description,
          durationMinutes: duration,
        }),
      })
      setTitle('')
      setDescription('')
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
    setError(null)
    try {
      const res = await contentRequest<unknown>('/api/v1/content/questions?page=1&pageSize=50')
      setBankQuestions(expectPaged<BankQuestion>(res, 'ngân hàng câu hỏi').items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được ngân hàng câu hỏi.')
    }
  }

  const saveAssessmentQuestions = async () => {
    if (!editingAssessment || pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/content/assessments/${editingAssessment.id}/questions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionIds: selectedQuestionIds }),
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
            <p>Chọn câu hỏi từ ngân hàng để đưa vào đề kiểm tra.</p>
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn" onClick={() => setEditingAssessment(null)}>Quay lại</button>
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void saveAssessmentQuestions()}>
              <Check size={16} /> Lưu cấu trúc đề ({selectedQuestionIds.length} câu)
            </button>
          </div>
        </div>
        {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead><tr><th>Chọn</th><th>Nội dung câu hỏi</th></tr></thead>
            <tbody>
              {bankQuestions.map(q => {
                const checked = selectedQuestionIds.includes(q.id)
                return (
                  <tr key={q.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedQuestionIds(prev =>
                            checked ? prev.filter(id => id !== q.id) : [...prev, q.id]
                          )
                        }
                      />
                    </td>
                    <td><MathRenderer content={q.prompt || q.content} inline /></td>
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
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => setCreating(v => !v)}>
            <Plus size={16} /> Tạo đề kiểm tra
          </button>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      {creating && (
        <div className="cm-card" style={{ marginBottom: 16 }}>
          <div className="cm-form-group">
            <label>Tên đề kiểm tra</label>
            <input className="cm-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Nhập tên đề…" />
          </div>
          <div className="cm-form-group">
            <label>Thời lượng (phút)</label>
            <input className="cm-input" type="number" min={5} value={duration} onChange={e => setDuration(Number(e.target.value))} />
          </div>
          <MathEditor label="Hướng dẫn / Mô tả đề" value={description} onChange={setDescription} rows={3} />
          <div className="cm-actions" style={{ marginTop: 12 }}>
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void createAssessment()}>Lưu đề kiểm tra</button>
            <button type="button" className="cm-btn" onClick={() => setCreating(false)}>Huỷ</button>
          </div>
        </div>
      )}

      <div className="cm-table-wrap">
        <table className="cm-table">
          <thead>
            <tr><th>Tên đề</th><th>Mô tả</th><th>Thời lượng</th><th>Số câu</th><th>Trạng thái</th><th>Thao tác</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6}>Đang tải danh sách đề kiểm tra…</td></tr>
            ) : !items.length ? (
              <tr><td colSpan={6}>Chưa có đề kiểm tra nào.</td></tr>
            ) : (
              items.map(item => (
                <tr key={item.id}>
                  <td><strong>{item.title}</strong></td>
                  <td><MathRenderer content={item.description} inline /></td>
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
