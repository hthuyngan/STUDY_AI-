import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, Edit3, Plus, RefreshCw, ShieldCheck } from 'lucide-react'
import { contentRequest, expectPaged } from './contentApi'
import MathEditor from './MathEditor'
import MathRenderer from './MathRenderer'

interface QuestionItem {
  id: string
  code?: string
  content: string
  questionType?: string
  difficulty?: string
  status?: string
  topicTitle?: string
  explanation?: string
  options?: { id?: string; label?: string; content: string; isCorrect?: boolean }[]
}

export default function ContentQuestionsPage() {
  const [questions, setQuestions] = useState<QuestionItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 20
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [status, setStatus] = useState('')

  // Editor state
  const [editing, setEditing] = useState<QuestionItem | null>(null)
  const [content, setContent] = useState('')
  const [explanation, setExplanation] = useState('')
  const [optionA, setOptionA] = useState('')
  const [optionB, setOptionB] = useState('')
  const [optionC, setOptionC] = useState('')
  const [optionD, setOptionD] = useState('')
  const [correctIdx, setCorrectIdx] = useState(0)
  const [qDifficulty, setQDifficulty] = useState('medium')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
      if (search.trim()) qs.set('search', search.trim())
      if (difficulty) qs.set('difficulty', difficulty)
      if (status) qs.set('status', status)
      const res = await contentRequest<unknown>(`/api/v1/content/questions?${qs.toString()}`, { signal })
      const paged = expectPaged<QuestionItem>(res, 'ngân hàng câu hỏi')
      setQuestions(paged.items)
      setTotal(paged.total)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được ngân hàng câu hỏi.')
    } finally {
      setLoading(false)
    }
  }, [page, search, difficulty, status])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const openEditor = (q?: QuestionItem) => {
    if (q) {
      setEditing(q)
      setContent(q.content || '')
      setExplanation(q.explanation || '')
      setQDifficulty(q.difficulty || 'medium')
      const opts = q.options ?? []
      setOptionA(opts[0]?.content || '')
      setOptionB(opts[1]?.content || '')
      setOptionC(opts[2]?.content || '')
      setOptionD(opts[3]?.content || '')
      const idx = opts.findIndex(o => o.isCorrect)
      setCorrectIdx(idx >= 0 ? idx : 0)
    } else {
      setEditing({ id: '', content: '' })
      setContent('')
      setExplanation('')
      setOptionA('')
      setOptionB('')
      setOptionC('')
      setOptionD('')
      setCorrectIdx(0)
      setQDifficulty('medium')
    }
  }

  const saveQuestion = async () => {
    if (!content.trim()) return
    setSaving(true)
    setError(null)
    setNotice(null)
    const payload = {
      content,
      explanation,
      difficulty: qDifficulty,
      questionType: 'multiple_choice',
      options: [optionA, optionB, optionC, optionD].map((text, idx) => ({
        label: String.fromCharCode(65 + idx),
        content: text,
        isCorrect: idx === correctIdx,
      })),
    }
    try {
      if (editing?.id) {
        await contentRequest(`/api/v1/content/questions/${editing.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        setNotice('Đã cập nhật câu hỏi.')
      } else {
        await contentRequest('/api/v1/content/questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        setNotice('Đã tạo câu hỏi mới.')
      }
      setEditing(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu câu hỏi.')
    } finally {
      setSaving(false)
    }
  }

  const checkQuality = async (id: string) => {
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/governance/questions/${id}/flag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'quality_review' }),
      })
      setNotice('Đã gửi đánh dấu kiểm tra chất lượng câu hỏi.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi đánh dấu chất lượng.')
    }
  }

  if (editing) {
    return (
      <div>
        <div className="cm-header">
          <div>
            <h1>{editing.id ? 'Chỉnh sửa câu hỏi' : 'Tạo câu hỏi mới'}</h1>
            <p>Soạn nội dung câu hỏi, đáp án và lời giải với công thức toán trực quan.</p>
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn" onClick={() => setEditing(null)}>Quay lại</button>
            <button type="button" className="cm-btn cm-btn-primary" disabled={saving} onClick={() => void saveQuestion()}>
              <Check size={16} /> {saving ? 'Đang lưu…' : 'Lưu câu hỏi'}
            </button>
          </div>
        </div>

        {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}

        <div className="cm-grid-2">
          <div className="cm-card">
            <MathEditor label="Nội dung câu hỏi" value={content} onChange={setContent} rows={4} />
            <div className="cm-form-group" style={{ marginTop: 12 }}>
              <label>Độ khó</label>
              <select className="cm-select" value={qDifficulty} onChange={e => setQDifficulty(e.target.value)}>
                <option value="easy">Nhận biết / Dễ</option>
                <option value="medium">Thông hiểu / Trung bình</option>
                <option value="hard">Vận dụng / Khó</option>
              </select>
            </div>
            <MathEditor label="Đáp án A" value={optionA} onChange={setOptionA} rows={2} />
            <MathEditor label="Đáp án B" value={optionB} onChange={setOptionB} rows={2} />
            <MathEditor label="Đáp án C" value={optionC} onChange={setOptionC} rows={2} />
            <MathEditor label="Đáp án D" value={optionD} onChange={setOptionD} rows={2} />
            <div className="cm-form-group" style={{ marginTop: 12 }}>
              <label>Đáp án đúng</label>
              <select className="cm-select" value={correctIdx} onChange={e => setCorrectIdx(Number(e.target.value))}>
                <option value={0}>Đáp án A</option>
                <option value={1}>Đáp án B</option>
                <option value={2}>Đáp án C</option>
                <option value={3}>Đáp án D</option>
              </select>
            </div>
            <MathEditor label="Lời giải chi tiết" value={explanation} onChange={setExplanation} rows={4} />
          </div>

          <div className="cm-card">
            <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Xem trước hiển thị người học</h2>
            <div style={{ marginBottom: 14 }}>
              <MathRenderer content={content || 'Chưa có nội dung câu hỏi.'} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              {[optionA, optionB, optionC, optionD].map((opt, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: idx === correctIdx ? '1px solid #52634b' : '1px solid #e2e4dc',
                    background: idx === correctIdx ? '#eef3ec' : '#ffffff',
                  }}
                >
                  <strong>{String.fromCharCode(65 + idx)}. </strong>
                  <MathRenderer content={opt || '—'} inline />
                </div>
              ))}
            </div>
            {explanation && (
              <div style={{ borderTop: '1px solid #e2e4dc', paddingTop: 12 }}>
                <strong>Lời giải:</strong>
                <MathRenderer content={explanation} />
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Ngân hàng câu hỏi</h1>
          <p>Quản lý câu hỏi, công thức toán học và kiểm tra chất lượng.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => openEditor()}>
            <Plus size={16} /> Tạo câu hỏi
          </button>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      <div className="cm-toolbar">
        <input className="cm-input" placeholder="Tìm câu hỏi…" value={search} onChange={e => setSearch(e.target.value)} />
        <select className="cm-select" value={difficulty} onChange={e => setDifficulty(e.target.value)}>
          <option value="">Tất cả độ khó</option>
          <option value="easy">Dễ</option>
          <option value="medium">Trung bình</option>
          <option value="hard">Khó</option>
        </select>
        <select className="cm-select" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          <option value="draft">Nháp</option>
          <option value="published">Đã xuất bản</option>
        </select>
      </div>

      <div className="cm-table-wrap">
        <table className="cm-table">
          <thead>
            <tr>
              <th>Nội dung</th>
              <th>Độ khó</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4}>Đang tải danh sách câu hỏi…</td></tr>
            ) : !questions.length ? (
              <tr><td colSpan={4}>Chưa có câu hỏi nào.</td></tr>
            ) : (
              questions.map(q => (
                <tr key={q.id}>
                  <td style={{ maxWidth: 480 }}><MathRenderer content={q.content} inline /></td>
                  <td><span className="cm-badge">{q.difficulty || 'medium'}</span></td>
                  <td><span className="cm-badge">{q.status || 'draft'}</span></td>
                  <td>
                    <div className="cm-actions">
                      <button type="button" className="cm-btn cm-btn-sm" onClick={() => openEditor(q)}>
                        <Edit3 size={14} /> Sửa
                      </button>
                      <button type="button" className="cm-btn cm-btn-sm" onClick={() => void checkQuality(q.id)}>
                        <ShieldCheck size={14} /> Đánh dấu QC
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {total > pageSize && (
        <div className="cm-actions" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
          <button type="button" className="cm-btn cm-btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trang trước</button>
          <span style={{ fontSize: '0.85rem' }}>Trang {page} / {Math.ceil(total / pageSize)}</span>
          <button type="button" className="cm-btn cm-btn-sm" disabled={page * pageSize >= total} onClick={() => setPage(p => p + 1)}>Trang sau</button>
        </div>
      )}
    </div>
  )
}
