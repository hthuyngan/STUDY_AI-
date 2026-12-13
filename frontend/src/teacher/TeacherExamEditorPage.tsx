import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, BookOpen, Check, Copy, Eye,
  FileUp, Plus, Save, Send, Trash2, X,
} from 'lucide-react'
import { contentRequest, expectArray } from '../content/contentApi'
import MathEditor from '../content/MathEditor'
import MathRenderer from '../content/MathRenderer'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'

export type QuestionKind = 'multiple-choice' | 'true-false' | 'true-false-group' | 'short-answer' | 'essay'

export interface TeacherQuestionItem {
  id: string
  orderIndex: number
  questionType: QuestionKind
  prompt: string
  imageUrl?: string | null
  options: string[]
  correctAnswer: string
  acceptedAnswers: string[]
  points: number
  explanation?: string | null
}

interface CourseRef { id: string; title: string; status: string }
interface AssessmentSource { id: string; title: string; lessonTitle: string; questionCount: number; durationMinutes: number }

const QUESTION_TYPE_LABELS: Record<QuestionKind, string> = {
  'multiple-choice': 'Trắc nghiệm 4 phương án',
  'true-false': 'Trắc nghiệm đúng / sai',
  'true-false-group': 'Đúng / sai nhiều ý (a, b, c, d)',
  'short-answer': 'Trả lời ngắn',
  'essay': 'Tự luận',
}

const toDateTimeInput = (value?: string | null) => {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  const date = new Date(Date.parse(value) - new Date(value).getTimezoneOffset() * 60000)
  return date.toISOString().slice(0, 16)
}
const toIso = (value: string) => value ? new Date(value).toISOString() : undefined

function createEmptyQuestion(kind: QuestionKind = 'multiple-choice', index = 0): TeacherQuestionItem {
  return {
    id: `tq-new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    orderIndex: index,
    questionType: kind,
    prompt: '',
    imageUrl: '',
    options: kind === 'multiple-choice'
      ? ['', '', '', '']
      : kind === 'true-false-group'
        ? ['', '', '', '']
        : [],
    correctAnswer: kind === 'multiple-choice'
      ? 'A'
      : kind === 'true-false'
        ? 'true'
        : kind === 'true-false-group'
          ? 'true,false,true,false'
          : '',
    acceptedAnswers: [],
    points: kind === 'essay' ? 2 : 1,
    explanation: '',
  }
}

export default function TeacherExamEditorPage({
  kind,
  itemId,
  initialCourseId,
  initialSourceId,
  onBack,
  onDirtyChange,
}: {
  kind: 'exam' | 'assignment'
  itemId?: string
  initialCourseId?: string
  initialSourceId?: string
  onBack: () => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const isEdit = Boolean(itemId)
  const [courses, setCourses] = useState<CourseRef[]>([])
  const [sources, setSources] = useState<AssessmentSource[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingImg, setUploadingImg] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [previewMode, setPreviewMode] = useState(false)
  const [templateModalOpen, setTemplateModalOpen] = useState(false)

  // Metadata
  const [courseId, setCourseId] = useState(initialCourseId ?? '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [instructions, setInstructions] = useState('')
  const [status, setStatus] = useState('draft')

  // Exam specific
  const [durationMinutes, setDurationMinutes] = useState('45')
  const [shuffleQuestions, setShuffleQuestions] = useState(true)
  const [publishResults, setPublishResults] = useState(false)
  const [openAt, setOpenAt] = useState('')
  const [closeAt, setCloseAt] = useState('')

  // Assignment specific
  const [dueDate, setDueDate] = useState(() => toDateTimeInput(new Date(Date.now() + 7 * 86400000).toISOString()))
  const [maxScore, setMaxScore] = useState('10')

  // Questions
  const [questions, setQuestions] = useState<TeacherQuestionItem[]>([createEmptyQuestion('multiple-choice', 0)])
  const [selectedIdx, setSelectedIdx] = useState(0)

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const approvedCourses = useMemo(
    () => courses.filter(c => c.status.toLowerCase() === 'approved'),
    [courses]
  )

  const totalPoints = useMemo(
    () => Math.round(questions.reduce((sum, q) => sum + (Number.isFinite(q.points) ? q.points : 0), 0) * 100) / 100,
    [questions]
  )

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const [courseRes, sourceRes] = await Promise.all([
        contentRequest<{ items?: CourseRef[] }>('/api/v1/teacher/courses', { signal }),
        contentRequest<unknown>('/api/v1/teacher/workspace/assessment-sources', { signal }),
      ])
      const courseList = Array.isArray(courseRes?.items) ? courseRes.items : []
      setCourses(courseList)
      setSources(expectArray<AssessmentSource>(sourceRes, 'đề mẫu'))
      const firstApproved = courseList.find(c => c.status.toLowerCase() === 'approved')

      if (itemId) {
        if (kind === 'exam') {
          const detail = await contentRequest<{
            courseId?: string; title: string; description?: string; instructions?: string;
            durationMinutes: number; shuffleQuestions: boolean; publishResults: boolean;
            openAt?: string; closeAt?: string; status: string; questions: TeacherQuestionItem[]
          }>(`/api/v1/teacher/workspace/exams/${encodeURIComponent(itemId)}`, { signal })
          setCourseId(detail.courseId ?? firstApproved?.id ?? '')
          setTitle(detail.title ?? '')
          setDescription(detail.description ?? '')
          setInstructions(detail.instructions ?? '')
          setDurationMinutes(String(detail.durationMinutes ?? 45))
          setShuffleQuestions(Boolean(detail.shuffleQuestions))
          setPublishResults(Boolean(detail.publishResults))
          setOpenAt(toDateTimeInput(detail.openAt))
          setCloseAt(toDateTimeInput(detail.closeAt))
          setStatus(detail.status || 'draft')
          setQuestions(detail.questions?.length ? detail.questions : [createEmptyQuestion('multiple-choice', 0)])
        } else {
          const detail = await contentRequest<{
            courseId?: string; title: string; description?: string; instructions?: string;
            dueDate: string; maxScore: number; status: string; questions?: TeacherQuestionItem[]
          }>(`/api/v1/assignments/${encodeURIComponent(itemId)}`, { signal })
          setCourseId(detail.courseId ?? firstApproved?.id ?? '')
          setTitle(detail.title ?? '')
          setDescription(detail.description ?? '')
          setInstructions(detail.instructions ?? '')
          setDueDate(toDateTimeInput(detail.dueDate))
          setMaxScore(String(detail.maxScore ?? 10))
          setStatus(detail.status || 'active')
          setQuestions(detail.questions?.length ? detail.questions : [createEmptyQuestion('essay', 0)])
        }
      } else {
        const chosen = courseList.find(c => c.id === initialCourseId && c.status.toLowerCase() === 'approved') ?? firstApproved
        if (chosen) setCourseId(chosen.id)
        if (kind === 'assignment') {
          setQuestions([createEmptyQuestion('essay', 0)])
        }
        if (initialSourceId) {
          const imported = await contentRequest<TeacherQuestionItem[]>(
            `/api/v1/teacher/workspace/assessment-sources/${encodeURIComponent(initialSourceId)}/questions`,
            { signal }
          )
          if (imported.length > 0) {
            setQuestions(imported)
          }
        }
      }
      setDirty(false)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu đề.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [kind, itemId, initialCourseId, initialSourceId])

  useEffect(() => {
    const controller = new AbortController()
    void loadData(controller.signal)
    return () => controller.abort()
  }, [loadData])

  const activeQ = questions[selectedIdx] ?? questions[0]

  const updateQuestion = (patch: Partial<TeacherQuestionItem>) => {
    setQuestions(prev => prev.map((q, idx) => idx === selectedIdx ? { ...q, ...patch } : q))
    setDirty(true)
  }

  const changeQuestionType = (nextType: QuestionKind) => {
    if (!activeQ) return
    const nextOptions = nextType === 'multiple-choice'
      ? (activeQ.options.length === 4 ? activeQ.options : ['', '', '', ''])
      : nextType === 'true-false-group'
        ? (activeQ.options.length === 4 ? activeQ.options : ['', '', '', ''])
        : []
    const nextCorrect = nextType === 'multiple-choice'
      ? (['A', 'B', 'C', 'D'].includes(activeQ.correctAnswer) ? activeQ.correctAnswer : 'A')
      : nextType === 'true-false'
        ? 'true'
        : nextType === 'true-false-group'
          ? 'true,false,true,false'
          : ''
    updateQuestion({ questionType: nextType, options: nextOptions, correctAnswer: nextCorrect })
  }

  const addQuestion = (qType: QuestionKind = 'multiple-choice') => {
    const next = createEmptyQuestion(qType, questions.length)
    setQuestions(prev => [...prev, next])
    setSelectedIdx(questions.length)
    setDirty(true)
  }

  const duplicateQuestion = (idx: number) => {
    const src = questions[idx]
    if (!src) return
    const copy: TeacherQuestionItem = {
      ...src,
      id: `tq-new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      options: [...src.options],
      acceptedAnswers: [...src.acceptedAnswers],
    }
    const next = [...questions]
    next.splice(idx + 1, 0, copy)
    setQuestions(next.map((q, i) => ({ ...q, orderIndex: i })))
    setSelectedIdx(idx + 1)
    setDirty(true)
  }

  const removeQuestion = (idx: number) => {
    if (questions.length <= 1) {
      setError('Đề cần có ít nhất 1 câu hỏi.')
      return
    }
    const next = questions.filter((_, i) => i !== idx).map((q, i) => ({ ...q, orderIndex: i }))
    setQuestions(next)
    setSelectedIdx(Math.max(0, Math.min(idx, next.length - 1)))
    setDirty(true)
  }

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= questions.length) return
    const next = [...questions]
    const temp = next[idx]
    next[idx] = next[target]
    next[target] = temp
    setQuestions(next.map((q, i) => ({ ...q, orderIndex: i })))
    setSelectedIdx(target)
    setDirty(true)
  }

  const importFromTemplate = async (sourceId: string) => {
    setError(null)
    try {
      const imported = await contentRequest<TeacherQuestionItem[]>(
        `/api/v1/teacher/workspace/assessment-sources/${encodeURIComponent(sourceId)}/questions`
      )
      if (imported.length === 0) {
        setError('Đề mẫu chưa có câu hỏi.')
        return
      }
      setQuestions(prev => {
        const merged = prev.length === 1 && !prev[0].prompt.trim() ? imported : [...prev, ...imported]
        return merged.map((q, i) => ({ ...q, orderIndex: i }))
      })
      setTemplateModalOpen(false)
      setNotice(`Đã nạp ${imported.length} câu hỏi từ đề mẫu Toán 12.`)
      setDirty(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể nạp câu hỏi từ đề mẫu.')
    }
  }

  const uploadQuestionImage = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      setError('Ảnh vượt quá 10 MB.')
      return
    }
    setUploadingImg(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const uploaded = await contentRequest<{ url: string }>('/api/v1/teacher/workspace/uploads/image', {
        method: 'POST',
        body: formData,
      })
      updateQuestion({ imageUrl: uploaded.url })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được ảnh minh họa.')
    } finally {
      setUploadingImg(false)
    }
  }

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    if (saving) return
    if (!courseId) { setError('Vui lòng chọn khóa học.'); return }
    if (!title.trim()) { setError('Vui lòng nhập tên bài.'); return }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      if (!q.prompt.trim()) {
        setError(`Câu ${i + 1}: Nội dung câu hỏi không được để trống.`)
        setSelectedIdx(i)
        return
      }
      if (q.questionType === 'multiple-choice' && q.options.some(o => !o.trim())) {
        setError(`Câu ${i + 1}: Vui lòng nhập đầy đủ 4 phương án A, B, C, D.`)
        setSelectedIdx(i)
        return
      }
      if (q.questionType === 'true-false-group' && q.options.some(o => !o.trim())) {
        setError(`Câu ${i + 1}: Vui lòng nhập đầy đủ 4 mệnh đề a, b, c, d.`)
        setSelectedIdx(i)
        return
      }
      if ((q.questionType === 'short-answer' || q.questionType === 'true-false') && !q.correctAnswer.trim()) {
        setError(`Câu ${i + 1}: Vui lòng nhập đáp án đúng.`)
        setSelectedIdx(i)
        return
      }
    }

    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const normalizedQs = questions.map((q, i) => ({
        ...q,
        orderIndex: i,
        imageUrl: q.imageUrl?.trim() || null,
        explanation: q.explanation?.trim() || null,
      }))

      if (kind === 'exam') {
        const dur = Number(durationMinutes)
        if (!Number.isFinite(dur) || dur < 5 || dur > 240) {
          setError('Thời lượng kiểm tra phải từ 5 đến 240 phút.')
          setSaving(false)
          return
        }
        const payload = {
          courseId,
          title: title.trim(),
          description: description.trim() || null,
          instructions: instructions.trim() || null,
          durationMinutes: dur,
          shuffleQuestions,
          publishResults,
          openAt: toIso(openAt) ?? null,
          closeAt: toIso(closeAt) ?? null,
          status: targetStatus,
          questions: normalizedQs,
        }
        if (isEdit && itemId) {
          const updated = await contentRequest<{ status: string }>(`/api/v1/teacher/workspace/exams/${encodeURIComponent(itemId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
          setStatus(updated.status)
        } else {
          const created = await contentRequest<{ id: string; status: string }>('/api/v1/teacher/workspace/exams', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
          setStatus(created.status)
          window.history.replaceState({}, '', `/teacher/assessment/exam/${created.id}/edit`)
        }
      } else {
        const assignmentStatus = targetStatus === 'published' ? 'active' : 'draft'
        const scoreVal = Number(maxScore) || totalPoints || 10
        const payload = {
          title: title.trim(),
          description: description.trim() || null,
          instructions: instructions.trim() || null,
          dueDate: toIso(dueDate) ?? new Date(Date.now() + 7 * 86400000).toISOString(),
          maxScore: scoreVal,
          status: assignmentStatus,
          questions: normalizedQs,
        }
        if (isEdit && itemId) {
          const updated = await contentRequest<{ status: string }>(`/api/v1/assignments/${encodeURIComponent(itemId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
          setStatus(updated.status)
        } else {
          const created = await contentRequest<{ id: string; status: string }>(`/api/v1/teacher/courses/${encodeURIComponent(courseId)}/assignments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
          setStatus(created.status)
          window.history.replaceState({}, '', `/teacher/assessment/assignment/${created.id}/edit`)
        }
      }

      setDirty(false)
      setNotice(targetStatus === 'published' ? 'Đã xuất bản cho học sinh.' : 'Đã lưu bản nháp.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu đề.')
    } finally {
      setSaving(false)
    }
  }

  const confirmBack = () => {
    if (dirty && !window.confirm('Bạn có thay đổi chưa lưu. Rời khỏi trang soạn đề?')) return
    onDirtyChange?.(false)
    onBack()
  }

  if (loading) {
    return <section className="teacher-page"><div className="cm-panel">Đang tải không gian soạn đề…</div></section>
  }

  return (
    <section className="teacher-page teacher-studio-page">
      <header className="studio-topbar">
        <div className="studio-topbar-left">
          <button type="button" className="cm-btn cm-btn-sm" onClick={confirmBack}>
            <ArrowLeft size={16} /> Bài tập và kiểm tra
          </button>
          <div>
            <h1>{title.trim() || (kind === 'exam' ? 'Soạn đề kiểm tra' : 'Soạn bài tập')}</h1>
            <div className="studio-meta-badges">
              <span>{kind === 'exam' ? 'Đề kiểm tra' : 'Bài tập'}</span>
              <span>· {questions.length} câu hỏi · {totalPoints} điểm</span>
              <span className={`cm-badge ${teacherStatusClass(status)}`}>{teacherStatusLabel(status)}</span>
              {dirty && <span className="studio-unsaved-tag">Chưa lưu</span>}
            </div>
          </div>
        </div>
        <div className="studio-topbar-actions">
          <button type="button" className={`cm-btn ${previewMode ? 'active' : ''}`} onClick={() => setPreviewMode(v => !v)}>
            <Eye size={16} /> {previewMode ? 'Quay lại soạn thảo' : 'Xem trước'}
          </button>
          {status === 'draft' && (
            <button type="button" className="cm-btn" disabled={saving} onClick={() => void handleSave('draft')}>
              <Save size={16} /> Lưu nháp
            </button>
          )}
          <button type="button" className="cm-btn cm-btn-primary" disabled={saving} onClick={() => void handleSave('published')}>
            <Send size={16} /> {saving ? 'Đang lưu…' : (status === 'published' || status === 'active' ? 'Lưu thay đổi' : 'Xuất bản')}
          </button>
        </div>
      </header>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={16} />{error}</div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={16} />{notice}</div>}

      {previewMode ? (
        <div className="cm-panel studio-exam-preview">
          <div className="studio-preview-head">
            <h2>{title || 'Chưa đặt tên đề'}</h2>
            <p>{description || 'Xem trước hiển thị thực tế (công thức LaTeX được kết xuất tự động).'}</p>
            <small>{questions.length} câu hỏi · Tổng {totalPoints} điểm {kind === 'exam' ? `· ${durationMinutes} phút` : ''}</small>
          </div>
          <div className="studio-preview-questions">
            {questions.map((q, idx) => (
              <article key={q.id} className="studio-preview-qcard">
                <div className="studio-preview-qhead">
                  <strong>Câu {idx + 1}</strong>
                  <span>{QUESTION_TYPE_LABELS[q.questionType]} · {q.points} điểm</span>
                </div>
                <div className="studio-preview-qprompt">
                  <MathRenderer content={q.prompt || '(Chưa nhập nội dung câu hỏi)'} />
                </div>
                {q.imageUrl && <img className="studio-q-img" src={q.imageUrl} alt={`Minh họa câu ${idx + 1}`} />}
                {q.questionType === 'multiple-choice' && (
                  <ul className="studio-preview-options">
                    {q.options.map((opt, oi) => {
                      const letter = String.fromCharCode(65 + oi)
                      const isCorrect = q.correctAnswer === letter || q.correctAnswer === opt
                      return (
                        <li key={oi} className={isCorrect ? 'is-correct' : ''}>
                          <strong>{letter}.</strong> <MathRenderer content={opt || '—'} inline />
                        </li>
                      )
                    })}
                  </ul>
                )}
                {q.questionType === 'true-false-group' && (
                  <ul className="studio-preview-options">
                    {q.options.map((stmt, si) => {
                      const expected = (q.correctAnswer.split(',')[si] ?? '').trim() === 'true' ? 'Đúng' : 'Sai'
                      return (
                        <li key={si}>
                          <strong>{String.fromCharCode(97 + si)})</strong> <MathRenderer content={stmt || '—'} inline /> <em>({expected})</em>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {q.questionType === 'true-false' && <p>Đáp án: <strong>{q.correctAnswer === 'true' ? 'Đúng' : 'Sai'}</strong></p>}
                {q.questionType === 'short-answer' && <p>Đáp án đúng: <MathRenderer content={q.correctAnswer} inline /></p>}
                {q.questionType === 'essay' && <p className="studio-muted"><em>Học sinh nhập bài tự luận (có hỗ trợ công thức toán & đính kèm).</em></p>}
                {q.explanation && (
                  <div className="studio-preview-solution">
                    <strong>Lời giải / Hướng dẫn chấm:</strong>
                    <MathRenderer content={q.explanation} />
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="studio-exam-layout">
          {/* Left: Question List */}
          <aside className="cm-panel studio-q-sidebar" aria-label="Danh sách câu hỏi">
            <div className="studio-q-sidebar-head">
              <strong>Câu hỏi ({questions.length})</strong>
              <button type="button" className="cm-btn cm-btn-sm" onClick={() => setTemplateModalOpen(true)} title="Nạp câu hỏi từ đề mẫu Toán 12">
                <BookOpen size={14} /> Đề mẫu
              </button>
            </div>
            <div className="studio-q-list">
              {questions.map((q, idx) => (
                <button
                  key={q.id}
                  type="button"
                  className={`studio-q-nav-item ${idx === selectedIdx ? 'active' : ''}`}
                  onClick={() => setSelectedIdx(idx)}
                >
                  <div className="studio-q-nav-title">
                    <strong>Câu {idx + 1}</strong>
                    <span>{q.points} đ</span>
                  </div>
                  <small>{QUESTION_TYPE_LABELS[q.questionType]}</small>
                </button>
              ))}
            </div>
            <div className="studio-q-add-wrap">
              <button type="button" className="cm-btn cm-btn-primary cm-btn-sm" style={{ width: '100%' }} onClick={() => addQuestion('multiple-choice')}>
                <Plus size={15} /> Thêm câu hỏi
              </button>
            </div>
          </aside>

          {/* Center: Active Question Editor */}
          <div className="cm-panel studio-q-editor">
            {activeQ && (
              <>
                <div className="studio-q-editor-head">
                  <h2>Câu {selectedIdx + 1}</h2>
                  <div className="cm-actions">
                    <button type="button" className="cm-btn cm-btn-sm" disabled={selectedIdx === 0} onClick={() => moveQuestion(selectedIdx, -1)} title="Lên"><ArrowUp size={14} /></button>
                    <button type="button" className="cm-btn cm-btn-sm" disabled={selectedIdx === questions.length - 1} onClick={() => moveQuestion(selectedIdx, 1)} title="Xuống"><ArrowDown size={14} /></button>
                    <button type="button" className="cm-btn cm-btn-sm" onClick={() => duplicateQuestion(selectedIdx)} title="Nhân bản"><Copy size={14} /> Nhân bản</button>
                    <button type="button" className="cm-btn cm-btn-danger cm-btn-sm" disabled={questions.length <= 1} onClick={() => removeQuestion(selectedIdx)} title="Xóa"><Trash2 size={14} /></button>
                  </div>
                </div>

                <div className="studio-q-row-2">
                  <label className="cm-field">
                    <span>Dạng câu hỏi</span>
                    <select className="cm-select" value={activeQ.questionType} onChange={e => changeQuestionType(e.target.value as QuestionKind)}>
                      <option value="multiple-choice">Trắc nghiệm 4 phương án (1 đáp án đúng)</option>
                      <option value="true-false">Trắc nghiệm đúng / sai</option>
                      <option value="true-false-group">Đúng / sai nhiều ý (a, b, c, d)</option>
                      <option value="short-answer">Trả lời ngắn</option>
                      <option value="essay">Tự luận</option>
                    </select>
                  </label>
                  <label className="cm-field">
                    <span>Điểm số</span>
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      max="100"
                      className="cm-input"
                      value={activeQ.points}
                      onChange={e => updateQuestion({ points: Number(e.target.value) || 0.25 })}
                    />
                  </label>
                </div>

                <div className="cm-field">
                  <MathEditor
                    label="Nội dung câu hỏi (hỗ trợ công thức LaTeX)"
                    rows={4}
                    value={activeQ.prompt}
                    onChange={val => updateQuestion({ prompt: val })}
                    placeholder="Ví dụ: Tìm đạo hàm của hàm số $f(x) = x^3 - 3x + 2$."
                  />
                </div>

                <div className="studio-q-image-box">
                  <div className="studio-q-image-controls">
                    <label className="cm-field" style={{ flex: 1 }}>
                      <span>Hình ảnh minh họa (URL hoặc tải lên)</span>
                      <input
                        className="cm-input"
                        value={activeQ.imageUrl ?? ''}
                        onChange={e => updateQuestion({ imageUrl: e.target.value })}
                        placeholder="https://... hoặc tải ảnh từ máy"
                      />
                    </label>
                    <label className="cm-btn cm-btn-sm" style={{ alignSelf: 'flex-end', cursor: 'pointer' }}>
                      <FileUp size={14} /> {uploadingImg ? 'Đang tải…' : 'Tải ảnh'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        style={{ display: 'none' }}
                        onChange={e => { const f = e.target.files?.[0]; if (f) void uploadQuestionImage(f) }}
                      />
                    </label>
                  </div>
                  {activeQ.imageUrl && (
                    <div className="studio-q-img-preview">
                      <img src={activeQ.imageUrl} alt="Xem trước hình minh họa" />
                      <button type="button" className="cm-btn cm-btn-sm" onClick={() => updateQuestion({ imageUrl: '' })}>Xóa ảnh</button>
                    </div>
                  )}
                </div>

                {activeQ.questionType === 'multiple-choice' && (
                  <div className="studio-options-box">
                    <span className="studio-box-label">Phương án trả lời & chọn đáp án đúng</span>
                    {[0, 1, 2, 3].map(oi => {
                      const letter = String.fromCharCode(65 + oi)
                      const checked = activeQ.correctAnswer === letter
                      return (
                        <div key={oi} className={`studio-mc-row ${checked ? 'is-selected' : ''}`}>
                          <label className="studio-mc-radio">
                            <input
                              type="radio"
                              name={`mc-correct-${activeQ.id}`}
                              checked={checked}
                              onChange={() => updateQuestion({ correctAnswer: letter })}
                            />
                            <strong>{letter}</strong>
                          </label>
                          <div style={{ flex: 1 }}>
                            <MathEditor
                              rows={2}
                              value={activeQ.options[oi] ?? ''}
                              onChange={val => {
                                const next = [...activeQ.options]
                                while (next.length < 4) next.push('')
                                next[oi] = val
                                updateQuestion({ options: next })
                              }}
                              placeholder={`Nội dung phương án ${letter} (ví dụ: $3x^2 - 3$)`}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {activeQ.questionType === 'true-false' && (
                  <div className="studio-options-box">
                    <span className="studio-box-label">Đáp án đúng</span>
                    <div className="cm-actions">
                      <button type="button" className={`cm-btn ${activeQ.correctAnswer === 'true' ? 'cm-btn-primary' : ''}`} onClick={() => updateQuestion({ correctAnswer: 'true' })}>Đúng</button>
                      <button type="button" className={`cm-btn ${activeQ.correctAnswer === 'false' ? 'cm-btn-primary' : ''}`} onClick={() => updateQuestion({ correctAnswer: 'false' })}>Sai</button>
                    </div>
                  </div>
                )}

                {activeQ.questionType === 'true-false-group' && (
                  <div className="studio-options-box">
                    <span className="studio-box-label">Các mệnh đề Đúng / Sai (a, b, c, d)</span>
                    {[0, 1, 2, 3].map(si => {
                      const parts = activeQ.correctAnswer.split(',')
                      const val = (parts[si] ?? 'true').trim()
                      return (
                        <div key={si} className="studio-tfg-row">
                          <strong>{String.fromCharCode(97 + si)})</strong>
                          <input
                            className="cm-input"
                            style={{ flex: 1 }}
                            value={activeQ.options[si] ?? ''}
                            onChange={e => {
                              const next = [...activeQ.options]
                              while (next.length < 4) next.push('')
                              next[si] = e.target.value
                              updateQuestion({ options: next })
                            }}
                            placeholder={`Nội dung mệnh đề ${String.fromCharCode(97 + si)} (hỗ trợ $...$)`}
                          />
                          <div className="cm-actions">
                            <button
                              type="button"
                              className={`cm-btn cm-btn-sm ${val === 'true' ? 'cm-btn-primary' : ''}`}
                              onClick={() => {
                                const next = [0, 1, 2, 3].map(i => (parts[i] ?? 'true').trim())
                                next[si] = 'true'
                                updateQuestion({ correctAnswer: next.join(',') })
                              }}
                            >
                              Đúng
                            </button>
                            <button
                              type="button"
                              className={`cm-btn cm-btn-sm ${val === 'false' ? 'cm-btn-primary' : ''}`}
                              onClick={() => {
                                const next = [0, 1, 2, 3].map(i => (parts[i] ?? 'true').trim())
                                next[si] = 'false'
                                updateQuestion({ correctAnswer: next.join(',') })
                              }}
                            >
                              Sai
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {activeQ.questionType === 'short-answer' && (
                  <div className="studio-options-box">
                    <label className="cm-field">
                      <span>Đáp án đúng *</span>
                      <input
                        className="cm-input"
                        value={activeQ.correctAnswer}
                        onChange={e => updateQuestion({ correctAnswer: e.target.value })}
                        placeholder="Ví dụ: 12 hoặc 3/4"
                      />
                    </label>
                    <label className="cm-field" style={{ marginTop: 8 }}>
                      <span>Các đáp án tương đương khác (cách nhau bởi dấu ;)</span>
                      <input
                        className="cm-input"
                        value={activeQ.acceptedAnswers.join('; ')}
                        onChange={e => updateQuestion({ acceptedAnswers: e.target.value.split(';').map(s => s.trim()).filter(Boolean) })}
                        placeholder="Ví dụ: 0.75; 0,75"
                      />
                    </label>
                  </div>
                )}

                {activeQ.questionType === 'essay' && (
                  <div className="cm-alert" style={{ background: '#f4f5f0', border: '1px solid #d9ddd3' }}>
                    Câu tự luận: Học sinh nhập bài làm có công thức toán học và đính kèm tệp/ảnh (nếu có). Hệ thống giữ trạng thái chờ giáo viên chấm trước khi công bố kết quả.
                  </div>
                )}

                <div className="cm-field" style={{ marginTop: 12 }}>
                  <MathEditor
                    label="Lời giải hoặc hướng dẫn chấm"
                    rows={3}
                    value={activeQ.explanation ?? ''}
                    onChange={val => updateQuestion({ explanation: val })}
                    placeholder="Nhập các bước giải hoặc thang điểm chấm…"
                  />
                </div>
              </>
            )}
          </div>

          {/* Right: Settings */}
          <aside className="cm-panel studio-settings-sidebar" aria-label="Thiết lập đề">
            <h3>Thiết lập {kind === 'exam' ? 'đề kiểm tra' : 'bài tập'}</h3>
            <div className="cm-form">
              <label className="cm-field">
                <span>Tên {kind === 'exam' ? 'đề kiểm tra' : 'bài tập'} *</span>
                <input className="cm-input" maxLength={200} value={title} onChange={e => { setTitle(e.target.value); setDirty(true) }} placeholder="Ví dụ: Kiểm tra chương 1 — Đạo hàm" />
              </label>
              <label className="cm-field">
                <span>Khóa học *</span>
                <select className="cm-select" value={courseId} onChange={e => { setCourseId(e.target.value); setDirty(true) }}>
                  {approvedCourses.length === 0 && <option value="">Chưa có khóa học đã duyệt</option>}
                  {approvedCourses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </label>
              <label className="cm-field">
                <span>Mô tả</span>
                <textarea className="cm-textarea" rows={2} value={description} onChange={e => { setDescription(e.target.value); setDirty(true) }} placeholder="Ghi chú ngắn cho học sinh…" />
              </label>
              {kind === 'exam' ? (
                <>
                  <label className="cm-field">
                    <span>Thời lượng (phút)</span>
                    <input type="number" className="cm-input" min={5} max={240} value={durationMinutes} onChange={e => { setDurationMinutes(e.target.value); setDirty(true) }} />
                  </label>
                  <label className="cm-field">
                    <span>Mở đề</span>
                    <input type="datetime-local" className="cm-input" value={openAt} onChange={e => { setOpenAt(e.target.value); setDirty(true) }} />
                  </label>
                  <label className="cm-field">
                    <span>Đóng đề</span>
                    <input type="datetime-local" className="cm-input" value={closeAt} onChange={e => { setCloseAt(e.target.value); setDirty(true) }} />
                  </label>
                  <label className="teacher-check-row">
                    <input type="checkbox" checked={shuffleQuestions} onChange={e => { setShuffleQuestions(e.target.checked); setDirty(true) }} />
                    <span>Xáo trộn câu hỏi & phương án</span>
                  </label>
                  <label className="teacher-check-row">
                    <input type="checkbox" checked={publishResults} onChange={e => { setPublishResults(e.target.checked); setDirty(true) }} />
                    <span>Công bố kết quả sau khi nộp</span>
                  </label>
                </>
              ) : (
                <>
                  <label className="cm-field">
                    <span>Hạn nộp</span>
                    <input type="datetime-local" className="cm-input" value={dueDate} onChange={e => { setDueDate(e.target.value); setDirty(true) }} />
                  </label>
                  <label className="cm-field">
                    <span>Điểm tối đa</span>
                    <input type="number" className="cm-input" min={1} max={100} value={maxScore} onChange={e => { setMaxScore(e.target.value); setDirty(true) }} />
                  </label>
                  <label className="cm-field">
                    <span>Hướng dẫn làm bài</span>
                    <textarea className="cm-textarea" rows={3} value={instructions} onChange={e => { setInstructions(e.target.value); setDirty(true) }} />
                  </label>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {templateModalOpen && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Nạp câu hỏi từ đề mẫu">
          <div className="cm-modal" style={{ maxWidth: 580 }}>
            <div className="cm-modal-header">
              <h2>Sử dụng đề mẫu Toán 12 đã xuất bản</h2>
              <button type="button" className="cm-btn cm-btn-sm" onClick={() => setTemplateModalOpen(false)}><X size={16} /></button>
            </div>
            {sources.length === 0 ? (
              <div className="cm-empty">Chưa có đề mẫu Toán 12 nào được xuất bản.</div>
            ) : (
              <div className="teacher-list" style={{ maxHeight: 360, overflowY: 'auto' }}>
                {sources.map(s => (
                  <article key={s.id} className="teacher-list-item">
                    <div>
                      <strong>{s.title}</strong>
                      <p>{s.lessonTitle} · {s.questionCount} câu · {s.durationMinutes} phút</p>
                    </div>
                    <button type="button" className="cm-btn cm-btn-primary cm-btn-sm" onClick={() => void importFromTemplate(s.id)}>
                      Nạp câu hỏi
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
