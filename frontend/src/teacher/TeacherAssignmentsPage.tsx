import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, Plus, RefreshCw } from 'lucide-react'
import { contentRequest, expectArray, expectPaged } from '../content/contentApi'
import MathEditor from '../content/MathEditor'
import MathRenderer from '../content/MathRenderer'

interface AssignmentItem {
  id: string
  title: string
  description?: string
  classroomId?: string
  dueDate?: string
  status?: string
}

interface ExamItem {
  id: string
  title: string
  status?: string
  durationMinutes?: number
}

interface ClassroomRef {
  id: string
  name: string
}

export default function TeacherAssignmentsPage() {
  const [tab, setTab] = useState<'assignments' | 'exams'>('assignments')
  const [assignments, setAssignments] = useState<AssignmentItem[]>([])
  const [exams, setExams] = useState<ExamItem[]>([])
  const [classrooms, setClassrooms] = useState<ClassroomRef[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [creating, setCreating] = useState(false)
  const [classroomId, setClassroomId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const [clsRes, assignRes, examRes] = await Promise.all([
        contentRequest<unknown>('/api/v1/teacher/classrooms', { signal }),
        contentRequest<unknown>('/api/v1/assignments', { signal }),
        contentRequest<unknown>('/api/v1/teacher/workspace/exams', { signal }),
      ])
      const clsList = expectArray<ClassroomRef>(clsRes, 'lớp học')
      setClassrooms(clsList)
      if (clsList[0] && !classroomId) setClassroomId(clsList[0].id)
      setAssignments(expectPaged<AssignmentItem>(assignRes, 'bài tập').items)
      setExams(expectArray<ExamItem>(examRes, 'đề kiểm tra'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được bài tập và đề kiểm tra.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [classroomId])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const handleCreate = async () => {
    if (!title.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      if (tab === 'assignments') {
        if (!classroomId) {
          setError('Vui lòng chọn lớp học.')
          setPending(false)
          return
        }
        await contentRequest(`/api/v1/classrooms/${classroomId}/assignments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            description,
            dueDate: dueDate || undefined,
          }),
        })
        setNotice('Đã giao bài tập mới.')
      } else {
        await contentRequest('/api/v1/teacher/workspace/exams', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            description,
            classroomId: classroomId || undefined,
          }),
        })
        setNotice('Đã tạo đề kiểm tra mới.')
      }
      setTitle('')
      setDescription('')
      setCreating(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo mới.')
    } finally {
      setPending(false)
    }
  }

  const toggleExamStatus = async (exam: ExamItem) => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const nextStatus = exam.status === 'published' ? 'closed' : 'published'
      await contentRequest(`/api/v1/teacher/workspace/exams/${exam.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      setNotice(`Đã chuyển trạng thái đề sang ${nextStatus}.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đề.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Bài tập & Đề kiểm tra</h1>
          <p>Giao bài tập theo lớp, tạo đề kiểm tra và theo dõi trạng thái phát hành.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => setCreating(v => !v)}>
            <Plus size={16} /> {tab === 'assignments' ? 'Giao bài tập' : 'Tạo đề kiểm tra'}
          </button>
        </div>
      </div>

      <div className="cm-tabs" role="tablist">
        <button type="button" className={`cm-tab ${tab === 'assignments' ? 'active' : ''}`} onClick={() => setTab('assignments')}>
          Bài tập ({assignments.length})
        </button>
        <button type="button" className={`cm-tab ${tab === 'exams' ? 'active' : ''}`} onClick={() => setTab('exams')}>
          Đề kiểm tra ({exams.length})
        </button>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      {creating && (
        <div className="cm-card" style={{ marginBottom: 16 }}>
          <div className="cm-grid-2">
            <div className="cm-form-group">
              <label>Lớp học</label>
              <select className="cm-select" value={classroomId} onChange={e => setClassroomId(e.target.value)}>
                <option value="">-- Chọn lớp --</option>
                {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="cm-form-group">
              <label>Tiêu đề</label>
              <input className="cm-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Nhập tiêu đề…" />
            </div>
          </div>
          {tab === 'assignments' && (
            <div className="cm-form-group">
              <label>Hạn nộp</label>
              <input className="cm-input" type="datetime-local" value={dueDate} onChange={e => setDueDate(e.target.value)} />
            </div>
          )}
          <MathEditor label="Nội dung / Hướng dẫn (hỗ trợ công thức toán)" value={description} onChange={setDescription} rows={4} />
          <div className="cm-actions" style={{ marginTop: 12 }}>
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void handleCreate()}>Lưu</button>
            <button type="button" className="cm-btn" onClick={() => setCreating(false)}>Huỷ</button>
          </div>
        </div>
      )}

      {tab === 'assignments' ? (
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead><tr><th>Tiêu đề</th><th>Nội dung</th><th>Hạn nộp</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4}>Đang tải…</td></tr>
              ) : !assignments.length ? (
                <tr><td colSpan={4}>Chưa có bài tập nào.</td></tr>
              ) : (
                assignments.map(a => (
                  <tr key={a.id}>
                    <td><strong>{a.title}</strong></td>
                    <td><MathRenderer content={a.description} inline /></td>
                    <td>{a.dueDate ? new Date(a.dueDate).toLocaleString('vi-VN') : '—'}</td>
                    <td><span className="cm-badge">{a.status || 'active'}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead><tr><th>Tên đề</th><th>Thời lượng</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4}>Đang tải…</td></tr>
              ) : !exams.length ? (
                <tr><td colSpan={4}>Chưa có đề kiểm tra nào.</td></tr>
              ) : (
                exams.map(ex => (
                  <tr key={ex.id}>
                    <td><strong>{ex.title}</strong></td>
                    <td>{ex.durationMinutes ?? 45} phút</td>
                    <td><span className="cm-badge">{ex.status || 'draft'}</span></td>
                    <td>
                      <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void toggleExamStatus(ex)}>
                        {ex.status === 'published' ? 'Đóng đề' : 'Phát hành'}
                      </button>
                    </td>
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
