import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Check,
  Edit3,
  Film,
  History,
  Paperclip,
  Plus,
  RefreshCw,
  Save,
} from 'lucide-react'
import { asArray, contentRequest } from './contentApi'
import MathEditor from './MathEditor'
import MathRenderer from './MathRenderer'

interface LessonItem {
  id: string
  title: string
  topicTitle?: string
  status?: string
  updatedAt?: string
  summary?: string
}

interface LessonResource {
  id: string
  title: string
  type?: string
  url?: string
  status?: string
}

interface LessonRevision {
  id: string
  version?: number
  createdAt?: string
  createdBy?: string
  note?: string
}

export default function ContentLessonsPage() {
  const [lessons, setLessons] = useState<LessonItem[]>([])
  const [selected, setSelected] = useState<LessonItem | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Editor state
  const [editing, setEditing] = useState(false)
  const [editorTab, setEditorTab] = useState<'composition' | 'videos' | 'resources' | 'revisions'>('composition')
  const [compositionText, setCompositionText] = useState('')
  const [resources, setResources] = useState<LessonResource[]>([])
  const [revisions, setRevisions] = useState<LessonRevision[]>([])
  const [saving, setSaving] = useState(false)

  // Create lesson modal
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newSummary, setNewSummary] = useState('')

  const loadLessons = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const qs = new URLSearchParams()
      if (search.trim()) qs.set('search', search.trim())
      if (statusFilter) qs.set('status', statusFilter)
      const res = await contentRequest<unknown>(`/api/v1/content/lessons?${qs.toString()}`)
      const list = asArray<LessonItem>(res)
      setLessons(list)
      if (list.length && !selected) setSelected(list[0])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách bài học.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, selected])

  useEffect(() => {
    void loadLessons()
  }, [loadLessons])

  const openEditor = async (lesson: LessonItem) => {
    setSelected(lesson)
    setEditing(true)
    setError(null)
    try {
      const [comp, resList, revList] = await Promise.allSettled([
        contentRequest<{ content?: string; body?: string; blocks?: { content?: string }[] }>(
          `/api/v1/content/lessons/${lesson.id}/composition`
        ),
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/resources`),
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/revisions`),
      ])
      if (comp.status === 'fulfilled' && comp.value) {
        const c = comp.value
        setCompositionText(
          c.content ?? c.body ?? (c.blocks?.map(b => b.content ?? '').join('\n\n') || '')
        )
      }
      setResources(resList.status === 'fulfilled' ? asArray<LessonResource>(resList.value) : [])
      setRevisions(revList.status === 'fulfilled' ? asArray<LessonRevision>(revList.value) : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết bài học.')
    }
  }

  const saveComposition = async () => {
    if (!selected) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/lessons/${selected.id}/composition`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: compositionText }),
      })
      setNotice('Đã lưu nội dung bài học.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu nội dung bài học.')
    } finally {
      setSaving(false)
    }
  }

  const handleCreateLesson = async () => {
    if (!newTitle.trim()) return
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/content/lessons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle.trim(), summary: newSummary.trim() }),
      })
      setNewTitle('')
      setNewSummary('')
      setCreating(false)
      setNotice('Đã tạo bài học mới.')
      await loadLessons()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo bài học.')
    }
  }

  const handleRollback = async (revisionId: string) => {
    if (!selected) return
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/lessons/${selected.id}/revisions/${revisionId}/rollback`, {
        method: 'POST',
      })
      setNotice('Đã khôi phục phiên bản bài học.')
      await openEditor(selected)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể khôi phục phiên bản.')
    }
  }

  if (editing && selected) {
    return (
      <div>
        <div className="cm-header">
          <div>
            <h1>Soạn bài: {selected.title}</h1>
            <p>Soạn thảo nội dung, công thức toán, video, tài nguyên và lịch sử phiên bản.</p>
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn" onClick={() => setEditing(false)}>
              Quay lại danh sách
            </button>
            <button
              type="button"
              className="cm-btn cm-btn-primary"
              disabled={saving}
              onClick={() => void saveComposition()}
            >
              <Save size={16} />
              {saving ? 'Đang lưu…' : 'Lưu nội dung'}
            </button>
          </div>
        </div>

        {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
        {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

        <div className="cm-tabs" role="tablist">
          <button type="button" className={`cm-tab ${editorTab === 'composition' ? 'active' : ''}`} onClick={() => setEditorTab('composition')}>
            <BookOpen size={14} /> Nội dung & Công thức
          </button>
          <button type="button" className={`cm-tab ${editorTab === 'videos' ? 'active' : ''}`} onClick={() => setEditorTab('videos')}>
            <Film size={14} /> Video
          </button>
          <button type="button" className={`cm-tab ${editorTab === 'resources' ? 'active' : ''}`} onClick={() => setEditorTab('resources')}>
            <Paperclip size={14} /> Tài nguyên ({resources.length})
          </button>
          <button type="button" className={`cm-tab ${editorTab === 'revisions' ? 'active' : ''}`} onClick={() => setEditorTab('revisions')}>
            <History size={14} /> Phiên bản ({revisions.length})
          </button>
        </div>

        {editorTab === 'composition' && (
          <div className="cm-card">
            <MathEditor
              label="Nội dung bài học (hỗ trợ công thức toán trực quan)"
              value={compositionText}
              onChange={setCompositionText}
              rows={10}
            />
          </div>
        )}

        {editorTab === 'videos' && (
          <div className="cm-card">
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>
              Quản lý video bài học thông qua API `/api/v1/content/lessons/{selected.id}/videos`.
            </p>
          </div>
        )}

        {editorTab === 'resources' && (
          <div className="cm-card">
            {!resources.length ? (
              <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chưa có tài nguyên đính kèm.</p>
            ) : (
              <div className="cm-table-wrap">
                <table className="cm-table">
                  <thead>
                    <tr><th>Tên tài nguyên</th><th>Loại</th><th>Trạng thái</th></tr>
                  </thead>
                  <tbody>
                    {resources.map(r => (
                      <tr key={r.id}>
                        <td>{r.title}</td>
                        <td>{r.type || 'file'}</td>
                        <td><span className="cm-badge">{r.status || 'draft'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {editorTab === 'revisions' && (
          <div className="cm-card">
            {!revisions.length ? (
              <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chưa có lịch sử phiên bản.</p>
            ) : (
              <div className="cm-table-wrap">
                <table className="cm-table">
                  <thead>
                    <tr><th>Phiên bản</th><th>Ghi chú</th><th>Thao tác</th></tr>
                  </thead>
                  <tbody>
                    {revisions.map(rev => (
                      <tr key={rev.id}>
                        <td>v{rev.version ?? rev.id}</td>
                        <td>{rev.note || '—'}</td>
                        <td>
                          <button type="button" className="cm-btn cm-btn-sm" onClick={() => void handleRollback(rev.id)}>
                            Khôi phục
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Bài học & Học liệu</h1>
          <p>Quản lý danh sách bài học, soạn thảo nội dung, video và tài nguyên.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void loadLessons()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
            Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => setCreating(v => !v)}>
            <Plus size={16} />
            Tạo bài học
          </button>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      {creating && (
        <div className="cm-card" style={{ marginBottom: 16 }}>
          <div className="cm-form-group">
            <label>Tiêu đề bài học</label>
            <input className="cm-input" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Nhập tên bài học…" />
          </div>
          <MathEditor label="Tóm tắt bài học" value={newSummary} onChange={setNewSummary} rows={3} />
          <div className="cm-actions" style={{ marginTop: 12 }}>
            <button type="button" className="cm-btn cm-btn-primary" onClick={() => void handleCreateLesson()}>Lưu bài học</button>
            <button type="button" className="cm-btn" onClick={() => setCreating(false)}>Huỷ</button>
          </div>
        </div>
      )}

      <div className="cm-toolbar">
        <input
          className="cm-input"
          placeholder="Tìm bài học…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="cm-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          <option value="draft">Nháp</option>
          <option value="in_review">Chờ duyệt</option>
          <option value="published">Đã xuất bản</option>
        </select>
      </div>

      <div className="cm-table-wrap">
        <table className="cm-table">
          <thead>
            <tr>
              <th>Tên bài học</th>
              <th>Tóm tắt</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4}>Đang tải danh sách bài học…</td></tr>
            ) : !lessons.length ? (
              <tr><td colSpan={4}>Chưa có bài học nào.</td></tr>
            ) : (
              lessons.map(lesson => (
                <tr key={lesson.id}>
                  <td><strong>{lesson.title}</strong></td>
                  <td><MathRenderer content={lesson.summary} inline /></td>
                  <td><span className="cm-badge">{lesson.status || 'draft'}</span></td>
                  <td>
                    <button type="button" className="cm-btn cm-btn-sm" onClick={() => void openEditor(lesson)}>
                      <Edit3 size={14} /> Soạn bài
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
