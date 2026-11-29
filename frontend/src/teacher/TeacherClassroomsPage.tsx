import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Bell, BookOpen, Check, Edit3, RefreshCw, School, Users, X } from 'lucide-react'
import { contentRequest, expectArray, expectPaged } from '../content/contentApi'

interface ClassroomItem {
  id: string
  name: string
  description?: string
  studentCount?: number
  status?: string
}

interface StudentItem {
  id: string
  displayName?: string
  email?: string
  status?: string
}

interface AssignmentItem {
  id: string
  title: string
  dueDate?: string
  status?: string
}

interface AnnouncementItem {
  id: string
  title: string
  content?: string
  createdAt?: string
}

type ClassTab = 'overview' | 'students' | 'assignments' | 'announcements'

export default function TeacherClassroomsPage() {
  const [classrooms, setClassrooms] = useState<ClassroomItem[]>([])
  const [selected, setSelected] = useState<ClassroomItem | null>(null)
  const [tab, setTab] = useState<ClassTab>('overview')
  const [students, setStudents] = useState<StudentItem[]>([])
  const [assignments, setAssignments] = useState<AssignmentItem[]>([])
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')

  // Announcement composer
  const [annTitle, setAnnTitle] = useState('')
  const [annContent, setAnnContent] = useState('')

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const res = await contentRequest<unknown>('/api/v1/teacher/classrooms', { signal })
      setClassrooms(expectArray<ClassroomItem>(res, 'lớp học'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách lớp học.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const openClassroom = async (cls: ClassroomItem) => {
    setSelected(cls)
    setTab('overview')
    setError(null)
    setNotice(null)
    try {
      const [stuRes, assignRes, annRes] = await Promise.all([
        contentRequest<unknown>(`/api/v1/classrooms/${cls.id}/students`),
        contentRequest<unknown>(`/api/v1/classrooms/${cls.id}/assignments`),
        contentRequest<unknown>('/api/v1/teacher/workspace/announcements'),
      ])
      setStudents(expectArray<StudentItem>(stuRes, 'học sinh'))
      setAssignments(expectPaged<AssignmentItem>(assignRes, 'bài tập').items)
      setAnnouncements(expectArray<AnnouncementItem>(annRes, 'thông báo'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết lớp học.')
    }
  }

  const saveEdit = async () => {
    if (!selected || !editName.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/classrooms/${selected.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editName.trim(), description: editDesc.trim() }),
      })
      setSelected({ ...selected, name: editName.trim(), description: editDesc.trim() })
      setEditOpen(false)
      setNotice('Đã cập nhật thông tin lớp học.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật lớp học.')
    } finally {
      setPending(false)
    }
  }

  const postAnnouncement = async () => {
    if (!selected || !annTitle.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/teacher/workspace/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classroomId: selected.id, title: annTitle.trim(), content: annContent.trim() }),
      })
      setAnnTitle('')
      setAnnContent('')
      const annRes = await contentRequest<unknown>('/api/v1/teacher/workspace/announcements')
      setAnnouncements(expectArray<AnnouncementItem>(annRes, 'thông báo'))
      setNotice('Đã đăng thông báo lớp học.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng thông báo.')
    } finally {
      setPending(false)
    }
  }

  if (selected) {
    return (
      <div>
        <div className="cm-header">
          <div>
            <h1>{selected.name}</h1>
            <p>{selected.description || 'Chi tiết lớp học phụ trách.'}</p>
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn" onClick={() => setSelected(null)}>Quay lại danh sách</button>
            <button
              type="button"
              className="cm-btn cm-btn-primary"
              onClick={() => {
                setEditName(selected.name)
                setEditDesc(selected.description || '')
                setEditOpen(true)
              }}
            >
              <Edit3 size={16} /> Chỉnh sửa lớp
            </button>
          </div>
        </div>

        {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
        {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

        <div className="cm-tabs" role="tablist">
          <button type="button" className={`cm-tab ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            <School size={14} /> Tổng quan
          </button>
          <button type="button" className={`cm-tab ${tab === 'students' ? 'active' : ''}`} onClick={() => setTab('students')}>
            <Users size={14} /> Học sinh ({students.length})
          </button>
          <button type="button" className={`cm-tab ${tab === 'assignments' ? 'active' : ''}`} onClick={() => setTab('assignments')}>
            <BookOpen size={14} /> Bài tập ({assignments.length})
          </button>
          <button type="button" className={`cm-tab ${tab === 'announcements' ? 'active' : ''}`} onClick={() => setTab('announcements')}>
            <Bell size={14} /> Thông báo ({announcements.length})
          </button>
        </div>

        {tab === 'overview' && (
          <div className="cm-card">
            <p><strong>Tên lớp:</strong> {selected.name}</p>
            <p><strong>Sĩ số hiện tại:</strong> {students.length}</p>
            <p><strong>Trạng thái:</strong> <span className="cm-badge">{selected.status || 'active'}</span></p>
          </div>
        )}

        {tab === 'students' && (
          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead><tr><th>Họ tên</th><th>Email</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {!students.length ? (
                  <tr><td colSpan={3}>Chưa có học sinh nào tham gia lớp.</td></tr>
                ) : (
                  students.map(s => (
                    <tr key={s.id}>
                      <td>{s.displayName || s.id}</td>
                      <td>{s.email || '—'}</td>
                      <td><span className="cm-badge">{s.status || 'active'}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'assignments' && (
          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead><tr><th>Tên bài tập</th><th>Hạn nộp</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {!assignments.length ? (
                  <tr><td colSpan={3}>Chưa có bài tập nào trong lớp.</td></tr>
                ) : (
                  assignments.map(a => (
                    <tr key={a.id}>
                      <td>{a.title}</td>
                      <td>{a.dueDate ? new Date(a.dueDate).toLocaleString('vi-VN') : '—'}</td>
                      <td><span className="cm-badge">{a.status || 'active'}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'announcements' && (
          <div className="cm-card">
            <div className="cm-form-group">
              <label>Tiêu đề thông báo</label>
              <input className="cm-input" value={annTitle} onChange={e => setAnnTitle(e.target.value)} placeholder="Nhập tiêu đề…" />
            </div>
            <div className="cm-form-group">
              <label>Nội dung</label>
              <textarea className="cm-textarea" rows={3} value={annContent} onChange={e => setAnnContent(e.target.value)} placeholder="Nội dung thông báo…" />
            </div>
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void postAnnouncement()}>
              Đăng thông báo
            </button>
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {announcements.map(ann => (
                <div key={ann.id} style={{ padding: 12, border: '1px solid #e2e4dc', borderRadius: 8 }}>
                  <strong>{ann.title}</strong>
                  {ann.content && <p style={{ margin: '4px 0 0', fontSize: '0.875rem' }}>{ann.content}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {editOpen && (
          <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Chỉnh sửa lớp học">
            <div className="cm-modal">
              <div className="cm-modal-header">
                <h2>Chỉnh sửa thông tin lớp</h2>
                <button type="button" className="cm-btn cm-btn-sm" onClick={() => setEditOpen(false)}><X size={16} /></button>
              </div>
              <div className="cm-form-group">
                <label>Tên lớp</label>
                <input className="cm-input" value={editName} onChange={e => setEditName(e.target.value)} />
              </div>
              <div className="cm-form-group">
                <label>Mô tả</label>
                <textarea className="cm-textarea" rows={3} value={editDesc} onChange={e => setEditDesc(e.target.value)} />
              </div>
              <div className="cm-actions" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="cm-btn" onClick={() => setEditOpen(false)}>Huỷ</button>
                <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void saveEdit()}>Lưu</button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Lớp học</h1>
          <p>Danh sách lớp học thuộc phạm vi phụ trách của giáo viên.</p>
        </div>
        <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
        </button>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}

      <div className="cm-table-wrap">
        <table className="cm-table">
          <thead><tr><th>Tên lớp</th><th>Sĩ số</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4}>Đang tải danh sách lớp học…</td></tr>
            ) : !classrooms.length ? (
              <tr><td colSpan={4}>Chưa có lớp học nào được phân công.</td></tr>
            ) : (
              classrooms.map(cls => (
                <tr key={cls.id}>
                  <td><strong>{cls.name}</strong></td>
                  <td>{cls.studentCount ?? 0}</td>
                  <td><span className="cm-badge">{cls.status || 'active'}</span></td>
                  <td>
                    <button type="button" className="cm-btn cm-btn-sm" onClick={() => void openClassroom(cls)}>
                      Mở lớp
                    </button>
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
