import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, Edit3, Flag, Plus, RefreshCw } from 'lucide-react'
import { contentRequest, expectObject, expectPaged } from './contentApi'
import MathEditor from './MathEditor'
import MathRenderer from './MathRenderer'

type QuestionType = 'multiple-choice' | 'true-false' | 'short-answer' | 'essay'

interface QuestionItem {
  id: string
  prompt?: string
  content?: string
  type?: QuestionType | string
  difficulty?: string
  status?: string
  explanation?: string
  options?: string[]
  correctAnswer?: string
  metadataJson?: string | null
  rowVersion?: string | null
}

function questionTypeLabel(value?: string) {
  return ({ 'multiple-choice': 'Trắc nghiệm', multiple_choice: 'Trắc nghiệm', 'true-false': 'Đúng / sai', short_answer: 'Trả lời ngắn', 'short-answer': 'Trả lời ngắn', essay: 'Tự luận' } as Record<string, string>)[value || ''] || 'Chưa phân loại'
}

function difficultyLabel(value?: string) {
  return ({ easy: 'Nhận biết', medium: 'Thông hiểu', hard: 'Vận dụng' } as Record<string, string>)[value || ''] || 'Chưa xác định'
}

function statusLabel(value?: string) {
  return ({ draft: 'Bản nháp', pending: 'Chờ duyệt', pending_review: 'Chờ duyệt', published: 'Đã xuất bản', rejected: 'Cần chỉnh sửa' } as Record<string, string>)[value || ''] || value || 'Chưa xác định'
}

export default function ContentQuestionsPage() {
  const [questions, setQuestions] = useState<QuestionItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 20
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('search') ?? '')
  const [difficulty, setDifficulty] = useState('')
  const [status, setStatus] = useState('')

  // Editor state
  const [editing, setEditing] = useState<QuestionItem | null>(null)
  const [prompt, setPrompt] = useState('')
  const [qType, setQType] = useState<QuestionType>('multiple-choice')
  const [options, setOptions] = useState<string[]>(['', '', '', ''])
  const [correctAnswer, setCorrectAnswer] = useState('')
  const [explanation, setExplanation] = useState('')
  const [qDifficulty, setQDifficulty] = useState('medium')
  const [metadataJson, setMetadataJson] = useState<string | null>(null)
  const [rowVersion, setRowVersion] = useState<string | null>(null)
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

  const openEditor = async (q?: QuestionItem) => {
    setError(null)
    setNotice(null)
    if (!q) {
      setEditing({ id: '' })
      setPrompt('')
      setQType('multiple-choice')
      setOptions(['', '', '', ''])
      setCorrectAnswer('')
      setExplanation('')
      setQDifficulty('medium')
      setMetadataJson(null)
      setRowVersion(null)
      return
    }
    try {
      const detail = expectObject(
        await contentRequest<unknown>(`/api/v1/content/questions/${q.id}`),
        'chi tiết câu hỏi'
      ) as unknown as QuestionItem
      setEditing(detail)
      setPrompt(detail.prompt ?? detail.content ?? '')
      setQType((detail.type as QuestionType) || 'multiple-choice')
      setOptions(Array.isArray(detail.options) && detail.options.length ? detail.options : ['', '', '', ''])
      setCorrectAnswer(detail.correctAnswer ?? '')
      setExplanation(detail.explanation ?? '')
      setQDifficulty(detail.difficulty ?? 'medium')
      setMetadataJson(detail.metadataJson ?? null)
      setRowVersion(detail.rowVersion ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết câu hỏi.')
    }
  }

  const saveQuestion = async () => {
    if (!prompt.trim() || saving) return
    setSaving(true)
    setError(null)
    setNotice(null)
    const payload = {
      prompt,
      type: qType,
      difficulty: qDifficulty,
      options: qType === 'multiple-choice' ? options : qType === 'true-false' ? ['Đúng', 'Sai'] : [],
      correctAnswer,
      explanation,
      metadataJson,
      rowVersion,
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

  const flagForReview = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/governance/questions/${id}/flag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify('Cần kiểm duyệt nội dung'),
      })
      setNotice('Đã đánh dấu cần kiểm duyệt.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đánh dấu cần kiểm duyệt.')
    } finally {
      setPending(false)
    }
  }

  const publishQuestion = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/questions/${encodeURIComponent(id)}/publish`, { method: 'POST' })
      setNotice('Câu hỏi đã được kiểm tra và xuất bản.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xuất bản câu hỏi.')
    } finally {
      setPending(false)
    }
  }

  if (editing) {
    return (
      <div className="content-question-editor">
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

        <div className="content-editor-layout">
          <section className="cm-card content-editor-fields" aria-label="Thông tin câu hỏi">
            <header className="content-section-heading"><h2>Nội dung câu hỏi</h2><p>Phân loại và soạn nội dung với công thức toán.</p></header>
            <div className="cm-grid-2">
              <div className="cm-form-group">
                <label>Loại câu hỏi</label>
                <select className="cm-select" value={qType} onChange={e => setQType(e.target.value as QuestionType)}>
                  <option value="multiple-choice">Trắc nghiệm</option>
                  <option value="true-false">Đúng / Sai</option>
                  <option value="short-answer">Trả lời ngắn</option>
                  <option value="essay">Tự luận</option>
                </select>
              </div>
              <div className="cm-form-group">
                <label>Độ khó</label>
                <select className="cm-select" value={qDifficulty} onChange={e => setQDifficulty(e.target.value)}>
                  <option value="easy">Nhận biết / Dễ</option>
                  <option value="medium">Thông hiểu / Trung bình</option>
                  <option value="hard">Vận dụng / Khó</option>
                </select>
              </div>
            </div>

            <MathEditor label="Nội dung câu hỏi (prompt)" value={prompt} onChange={setPrompt} rows={4} />

            {qType === 'multiple-choice' && (
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {options.map((opt, idx) => (
                  <MathEditor
                    key={idx}
                    label={`Đáp án ${String.fromCharCode(65 + idx)}`}
                    value={opt}
                    onChange={val => setOptions(prev => prev.map((o, i) => (i === idx ? val : o)))}
                    rows={2}
                  />
                ))}
              </div>
            )}

            <div className="cm-form-group" style={{ marginTop: 12 }}>
              <label>Đáp án đúng (correctAnswer)</label>
              {qType === 'true-false' ? (
                <select className="cm-select" value={correctAnswer} onChange={e => setCorrectAnswer(e.target.value)}>
                  <option value="">-- Chọn --</option>
                  <option value="Đúng">Đúng</option>
                  <option value="Sai">Sai</option>
                </select>
              ) : (
                <input
                  className="cm-input"
                  value={correctAnswer}
                  onChange={e => setCorrectAnswer(e.target.value)}
                  placeholder="Nhập đáp án đúng…"
                />
              )}
            </div>

            <MathEditor label="Lời giải chi tiết" value={explanation} onChange={setExplanation} rows={4} />
          </section>

          <section className="cm-card content-question-preview">
            <header className="content-section-heading"><h2>Xem trước</h2><p>Hiển thị theo cách người học sẽ thấy.</p></header>
            <div style={{ marginBottom: 14 }}>
              <MathRenderer content={prompt || 'Chưa có nội dung câu hỏi.'} />
            </div>
            {qType === 'multiple-choice' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                {options.map((opt, idx) => (
                  <div key={idx} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e4dc' }}>
                    <strong>{String.fromCharCode(65 + idx)}. </strong>
                    <MathRenderer content={opt || '—'} inline />
                  </div>
                ))}
              </div>
            )}
            {explanation && (
              <div style={{ borderTop: '1px solid #e2e4dc', paddingTop: 12 }}>
                <strong>Lời giải:</strong>
                <MathRenderer content={explanation} />
              </div>
            )}
          </section>
        </div>
      </div>
    )
  }

  return (
    <div className="content-question-bank">
      <div className="cm-header">
        <div>
          <h1>Ngân hàng câu hỏi</h1>
          <p>Quản lý câu hỏi, công thức toán học và quy trình kiểm duyệt.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => void openEditor()}>
            <Plus size={16} /> Tạo câu hỏi
          </button>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      <div className="cm-toolbar content-question-filters" role="search">
        <input className="cm-input content-question-search" aria-label="Tìm câu hỏi" placeholder="Tìm theo nội dung câu hỏi…" value={search} onChange={e => { setPage(1); setSearch(e.target.value) }} />
        <select className="cm-select" value={difficulty} onChange={e => { setPage(1); setDifficulty(e.target.value) }}>
          <option value="">Tất cả độ khó</option>
          <option value="easy">Dễ</option>
          <option value="medium">Trung bình</option>
          <option value="hard">Khó</option>
        </select>
        <select className="cm-select" value={status} onChange={e => { setPage(1); setStatus(e.target.value) }}>
          <option value="">Tất cả trạng thái</option>
          <option value="draft">Nháp</option>
          <option value="published">Đã xuất bản</option>
        </select>
      </div>

      <div className="cm-table-wrap content-question-table-wrap">
        <table className="cm-table content-question-table">
          <thead>
            <tr><th>Nội dung</th><th>Loại</th><th>Độ khó</th><th>Trạng thái</th><th>Thao tác</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="content-table-state" colSpan={5}>Đang tải danh sách câu hỏi…</td></tr>
            ) : !questions.length ? (
              <tr><td className="content-table-state" colSpan={5}>{search || difficulty || status ? 'Không tìm thấy câu hỏi phù hợp.' : 'Chưa có câu hỏi nào.'}</td></tr>
            ) : (
              questions.map(q => (
                <tr key={q.id}>
                  <td className="content-question-prompt"><MathRenderer content={q.prompt || q.content} inline /></td>
                  <td><span className="cm-badge">{questionTypeLabel(q.type)}</span></td>
                  <td><span className={`cm-badge ${q.difficulty === 'hard' ? 'cm-badge-danger' : q.difficulty === 'easy' ? 'cm-badge-success' : ''}`}>{difficultyLabel(q.difficulty)}</span></td>
                  <td><span className={`cm-badge ${q.status === 'published' ? 'cm-badge-success' : q.status === 'rejected' ? 'cm-badge-danger' : 'cm-badge-warn'}`}>{statusLabel(q.status)}</span></td>
                  <td>
                    <div className="cm-actions">
                      <button type="button" className="cm-btn cm-btn-sm" onClick={() => void openEditor(q)}>
                        <Edit3 size={14} /> Sửa
                      </button>
                      {q.status !== 'published' && (
                        <button type="button" className="cm-btn cm-btn-sm cm-btn-primary" disabled={pending} onClick={() => void publishQuestion(q.id)}>
                          Xuất bản
                        </button>
                      )}
                      <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void flagForReview(q.id)}>
                        <Flag size={14} /> Đánh dấu kiểm duyệt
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
