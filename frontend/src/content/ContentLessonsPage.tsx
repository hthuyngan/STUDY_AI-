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
  Trash2,
} from 'lucide-react'
import { contentRequest, expectArray, expectObject, expectPaged } from './contentApi'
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

interface CompositionBlock {
  id?: string
  type: string
  title?: string
  content: string
  orderIndex?: number
}

interface LessonVideo {
  id: string
  title: string
  url?: string
  status?: string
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
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 20
  const [selected, setSelected] = useState<LessonItem | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Editor state
  const [editing, setEditing] = useState(false)
  const [editorTab, setEditorTab] = useState<'composition' | 'videos' | 'resources' | 'revisions'>('composition')
  const [blocks, setBlocks] = useState<CompositionBlock[]>([])
  const [compositionRaw, setCompositionRaw] = useState<Record<string, unknown>>({})
  const [videos, setVideos] = useState<LessonVideo[]>([])
  const [resources, setResources] = useState<LessonResource[]>([])
  const [revisions, setRevisions] = useState<LessonRevision[]>([])
  const [saving, setSaving] = useState(false)

  // Video & Resource quick-add
  const [newVideoTitle, setNewVideoTitle] = useState('')
  const [newVideoUrl, setNewVideoUrl] = useState('')
  const [newResTitle, setNewResTitle] = useState('')
  const [newResUrl, setNewResUrl] = useState('')

  // Create lesson
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newSummary, setNewSummary] = useState('')

  const loadLessons = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
      if (search.trim()) qs.set('search', search.trim())
      if (statusFilter) qs.set('status', statusFilter)
      const res = await contentRequest<unknown>(`/api/v1/content/lessons?${qs.toString()}`, { signal })
      const paged = expectPaged<LessonItem>(res, 'danh sách bài học')
      setLessons(paged.items)
      setTotal(paged.total)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách bài học.')
    } finally {
      setLoading(false)
    }
  }, [page, search, statusFilter])

  useEffect(() => {
    const controller = new AbortController()
    void loadLessons(controller.signal)
    return () => controller.abort()
  }, [loadLessons])

  const openEditor = async (lesson: LessonItem) => {
    setSelected(lesson)
    setEditing(true)
    setError(null)
    setNotice(null)
    try {
      const [comp, vidList, resList, revList] = await Promise.all([
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/composition`),
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/videos`),
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/resources`),
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/revisions`),
      ])
      const compObj = expectObject(comp, 'composition')
      setCompositionRaw(compObj)
      if (Array.isArray(compObj.blocks)) {
        setBlocks(compObj.blocks as CompositionBlock[])
      } else {
        setBlocks([{ type: 'text', title: 'Nội dung chính', content: String(compObj.content ?? compObj.body ?? ''), orderIndex: 0 }])
      }
      setVideos(expectArray<LessonVideo>(vidList, 'videos'))
      setResources(expectArray<LessonResource>(resList, 'resources'))
      setRevisions(expectArray<LessonRevision>(revList, 'revisions'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết bài học.')
    }
  }

  const saveComposition = async () => {
    if (!selected || saving) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const payload = {
        ...compositionRaw,
        blocks: blocks.map((b, idx) => ({ ...b, orderIndex: idx })),
      }
      await contentRequest(`/api/v1/content/lessons/${selected.id}/composition`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      setNotice('Đã lưu cấu trúc composition bài học.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu nội dung bài học.')
    } finally {
      setSaving(false)
    }
  }

  const handleCreateLesson = async () => {
    if (!newTitle.trim() || pending) return
    setPending(true)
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
    } finally {
      setPending(false)
    }
  }

  const handleVideoAction = async (videoId: string, action: 'verify' | 'reject' | 'publish' | 'unpublish') => {
    if (pending || !selected) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/content/videos/${videoId}/${action}`, { method: 'POST' })
      const vidList = await contentRequest<unknown>(`/api/v1/content/lessons/${selected.id}/videos`)
      setVideos(expectArray<LessonVideo>(vidList, 'videos'))
      setNotice(`Đã cập nhật trạng thái video (${action}).`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật video.')
    } finally {
      setPending(false)
    }
  }

  const addVideo = async () => {
    if (!selected || !newVideoTitle.trim() || !newVideoUrl.trim() || pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/content/lessons/${selected.id}/videos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newVideoTitle.trim(), url: newVideoUrl.trim() }),
      })
      setNewVideoTitle('')
      setNewVideoUrl('')
      const vidList = await contentRequest<unknown>(`/api/v1/content/lessons/${selected.id}/videos`)
      setVideos(expectArray<LessonVideo>(vidList, 'videos'))
      setNotice('Đã thêm video mới.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm video.')
    } finally {
      setPending(false)
    }
  }

  const addResource = async () => {
    if (!selected || !newResTitle.trim() || !newResUrl.trim() || pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/content/lessons/${selected.id}/resources`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newResTitle.trim(), url: newResUrl.trim(), type: 'link' }),
      })
      setNewResTitle('')
      setNewResUrl('')
      const resList = await contentRequest<unknown>(`/api/v1/content/lessons/${selected.id}/resources`)
      setResources(expectArray<LessonResource>(resList, 'resources'))
      setNotice('Đã thêm tài nguyên mới.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm tài nguyên.')
    } finally {
      setPending(false)
    }
  }

  const handleResourceAction = async (resourceId: string, action: 'verify' | 'reject' | 'publish' | 'unpublish' | 'archive') => {
    if (pending || !selected) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/content/resources/${resourceId}/${action}`, { method: 'POST' })
      const resList = await contentRequest<unknown>(`/api/v1/content/lessons/${selected.id}/resources`)
      setResources(expectArray<LessonResource>(resList, 'resources'))
      setNotice(`Đã cập nhật tài nguyên (${action}).`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật tài nguyên.')
    } finally {
      setPending(false)
    }
  }

  const handleRollback = async (revisionId: string) => {
    if (!selected || pending) return
    setPending(true)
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
    } finally {
      setPending(false)
    }
  }

  if (editing && selected) {
    return (
      <div>
        <div className="cm-header">
          <div>
            <h1>Soạn bài: {selected.title}</h1>
            <p>Soạn thảo từng block composition, video, tài nguyên và lịch sử phiên bản.</p>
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
              {saving ? 'Đang lưu…' : 'Lưu composition'}
            </button>
          </div>
        </div>

        {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
        {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

        <div className="cm-tabs" role="tablist">
          <button type="button" className={`cm-tab ${editorTab === 'composition' ? 'active' : ''}`} onClick={() => setEditorTab('composition')}>
            <BookOpen size={14} /> Composition ({blocks.length})
          </button>
          <button type="button" className={`cm-tab ${editorTab === 'videos' ? 'active' : ''}`} onClick={() => setEditorTab('videos')}>
            <Film size={14} /> Video ({videos.length})
          </button>
          <button type="button" className={`cm-tab ${editorTab === 'resources' ? 'active' : ''}`} onClick={() => setEditorTab('resources')}>
            <Paperclip size={14} /> Tài nguyên ({resources.length})
          </button>
          <button type="button" className={`cm-tab ${editorTab === 'revisions' ? 'active' : ''}`} onClick={() => setEditorTab('revisions')}>
            <History size={14} /> Phiên bản ({revisions.length})
          </button>
        </div>

        {editorTab === 'composition' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {blocks.map((block, idx) => (
              <div className="cm-card" key={block.id ?? idx}>
                <div className="cm-toolbar" style={{ justifyContent: 'space-between' }}>
                  <div className="cm-actions">
                    <span className="cm-badge">Block #{idx + 1} · {block.type}</span>
                    <input
                      className="cm-input"
                      placeholder="Tiêu đề block…"
                      value={block.title ?? ''}
                      onChange={e =>
                        setBlocks(prev => prev.map((b, i) => (i === idx ? { ...b, title: e.target.value } : b)))
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="cm-btn cm-btn-sm cm-btn-danger"
                    onClick={() => setBlocks(prev => prev.filter((_, i) => i !== idx))}
                    disabled={blocks.length <= 1}
                  >
                    <Trash2 size={14} /> Xoá block
                  </button>
                </div>
                <MathEditor
                  value={block.content}
                  onChange={next =>
                    setBlocks(prev => prev.map((b, i) => (i === idx ? { ...b, content: next } : b)))
                  }
                  rows={5}
                />
              </div>
            ))}
            <div>
              <button
                type="button"
                className="cm-btn"
                onClick={() =>
                  setBlocks(prev => [...prev, { type: 'text', title: `Block ${prev.length + 1}`, content: '' }])
                }
              >
                <Plus size={16} /> Thêm block nội dung
              </button>
            </div>
          </div>
        )}

        {editorTab === 'videos' && (
          <div className="cm-card">
            <div className="cm-toolbar">
              <input className="cm-input" placeholder="Tiêu đề video…" value={newVideoTitle} onChange={e => setNewVideoTitle(e.target.value)} />
              <input className="cm-input" placeholder="URL video…" value={newVideoUrl} onChange={e => setNewVideoUrl(e.target.value)} />
              <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void addVideo()}>
                <Plus size={16} /> Thêm video
              </button>
            </div>
            {!videos.length ? (
              <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chưa có video nào.</p>
            ) : (
              <div className="cm-table-wrap">
                <table className="cm-table">
                  <thead><tr><th>Tiêu đề</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                  <tbody>
                    {videos.map(v => (
                      <tr key={v.id}>
                        <td>{v.title}</td>
                        <td><span className="cm-badge">{v.status || 'draft'}</span></td>
                        <td>
                          <div className="cm-actions">
                            <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void handleVideoAction(v.id, 'verify')}>Duyệt</button>
                            <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void handleVideoAction(v.id, 'publish')}>Xuất bản</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {editorTab === 'resources' && (
          <div className="cm-card">
            <div className="cm-toolbar">
              <input className="cm-input" placeholder="Tên tài nguyên…" value={newResTitle} onChange={e => setNewResTitle(e.target.value)} />
              <input className="cm-input" placeholder="URL tài nguyên…" value={newResUrl} onChange={e => setNewResUrl(e.target.value)} />
              <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void addResource()}>
                <Plus size={16} /> Thêm tài nguyên
              </button>
            </div>
            {!resources.length ? (
              <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chưa có tài nguyên đính kèm.</p>
            ) : (
              <div className="cm-table-wrap">
                <table className="cm-table">
                  <thead><tr><th>Tên tài nguyên</th><th>Loại</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                  <tbody>
                    {resources.map(r => (
                      <tr key={r.id}>
                        <td>{r.title}</td>
                        <td>{r.type || 'file'}</td>
                        <td><span className="cm-badge">{r.status || 'draft'}</span></td>
                        <td>
                          <div className="cm-actions">
                            <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void handleResourceAction(r.id, 'verify')}>Duyệt</button>
                            <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void handleResourceAction(r.id, 'publish')}>Xuất bản</button>
                          </div>
                        </td>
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
                  <thead><tr><th>Phiên bản</th><th>Ghi chú</th><th>Thao tác</th></tr></thead>
                  <tbody>
                    {revisions.map(rev => (
                      <tr key={rev.id}>
                        <td>v{rev.version ?? rev.id}</td>
                        <td>{rev.note || '—'}</td>
                        <td>
                          <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void handleRollback(rev.id)}>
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
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => setCreating(v => !v)}>
            <Plus size={16} /> Tạo bài học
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
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void handleCreateLesson()}>Lưu bài học</button>
            <button type="button" className="cm-btn" onClick={() => setCreating(false)}>Huỷ</button>
          </div>
        </div>
      )}

      <div className="cm-toolbar">
        <input className="cm-input" placeholder="Tìm bài học…" value={search} onChange={e => { setPage(1); setSearch(e.target.value) }} />
        <select className="cm-select" value={statusFilter} onChange={e => { setPage(1); setStatusFilter(e.target.value) }}>
          <option value="">Tất cả trạng thái</option>
          <option value="draft">Nháp</option>
          <option value="in_review">Chờ duyệt</option>
          <option value="published">Đã xuất bản</option>
        </select>
      </div>

      <div className="cm-table-wrap">
        <table className="cm-table">
          <thead>
            <tr><th>Tên bài học</th><th>Tóm tắt</th><th>Trạng thái</th><th>Thao tác</th></tr>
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
