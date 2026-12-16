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
  UploadCloud,
} from 'lucide-react'
import { contentRequest, expectArray, expectObject, expectPaged, listContentChapters } from './contentApi'
import MathEditor from './MathEditor'
import MathRenderer from './MathRenderer'
import ContentMarkdownPreview from './ContentMarkdownPreview'
import { contentStatusClass, contentStatusLabel } from './contentStatus'
import { downloadCsvTemplate, parseImportFile } from './contentImportUtils'

interface LessonItem {
  id: string
  title: string
  slug?: string
  chapterId?: string
  topicId?: string
  topicTitle?: string
  status?: string
  updatedAt?: string
  introduction?: string
  summary?: string
}

interface ChapterOrTopic {
  id: string
  status?: string
  chapterId?: string
  title?: string
  name?: string
}

interface CompositionBlock {
  id?: string
  blockType: string
  schemaVersion: number
  payload: Record<string, unknown>
  orderIndex?: number
}

interface CompositionDto {
  lessonId?: string
  title?: string
  status?: string
  rowVersion?: string | null
  blocks: CompositionBlock[]
  objectives: { id: string }[]
  knowledgeUnits: { id: string }[]
  skills: { id: string }[]
  prerequisites: { lessonId: string }[]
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
  status?: string
  createdAt?: string
  createdBy?: string
  reason?: string
  note?: string
}

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function emptyBlockPayload(blockType: string): Record<string, unknown> {
  switch (blockType) {
    case 'formula': return { latex: '', displayMode: true }
    case 'example': return { title: '', prompt: '' }
    default: return { content: '' }
  }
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
  const [lessonImportFile, setLessonImportFile] = useState<File | null>(null)
  const [lessonImportRows, setLessonImportRows] = useState<Record<string, string>[]>([])
  const [lessonImportTargetId, setLessonImportTargetId] = useState('')
  const [lessonImportBusy, setLessonImportBusy] = useState(false)

  // Chapters & topics for CreateLessonRequestDto
  const [chapters, setChapters] = useState<ChapterOrTopic[]>([])
  const [topics, setTopics] = useState<ChapterOrTopic[]>([])

  // Editor state
  const [editing, setEditing] = useState(false)
  const [editorTab, setEditorTab] = useState<'composition' | 'videos' | 'resources' | 'revisions'>('composition')
  const [compositionLoaded, setCompositionLoaded] = useState(false)
  const [rowVersion, setRowVersion] = useState<string | null>(null)
  const [blocks, setBlocks] = useState<CompositionBlock[]>([])
  const [objectiveIds, setObjectiveIds] = useState<string[]>([])
  const [knowledgeUnitIds, setKnowledgeUnitIds] = useState<string[]>([])
  const [skillIds, setSkillIds] = useState<string[]>([])
  const [prerequisiteLessonIds, setPrerequisiteLessonIds] = useState<string[]>([])
  const [saveReason, setSaveReason] = useState('')
  const [videos, setVideos] = useState<LessonVideo[]>([])
  const [resources, setResources] = useState<LessonResource[]>([])
  const [revisions, setRevisions] = useState<LessonRevision[]>([])
  const [saving, setSaving] = useState(false)

  // Video & Resource quick-add
  const [newVideoTitle, setNewVideoTitle] = useState('')
  const [newVideoUrl, setNewVideoUrl] = useState('')
  const [newResTitle, setNewResTitle] = useState('')
  const [newResUrl, setNewResUrl] = useState('')

  // Create lesson DTO fields
  const [creating, setCreating] = useState(false)
  const [newChapterId, setNewChapterId] = useState('')
  const [newTopicId, setNewTopicId] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [newIntro, setNewIntro] = useState('')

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

  const openCreateModal = async () => {
    setCreating(!creating)
    if (creating) return
    setError(null)
    setChapters([])
    setTopics([])
    setNewChapterId('')
    setNewTopicId('')
    try {
      const [chList, tpRes] = await Promise.all([
        listContentChapters<ChapterOrTopic>(),
        contentRequest<unknown>('/api/v1/content/topics'),
      ])
      const activeChapters = chList.filter(chapter => chapter.status !== 'archived')
      setChapters(activeChapters)
      setTopics(expectArray<ChapterOrTopic>(tpRes, 'chủ đề'))
      setNewChapterId(activeChapters[0]?.id ?? '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách chương và chủ đề.')
    }
  }

  const openEditor = async (lesson: LessonItem) => {
    setSelected(lesson)
    setEditing(true)
    setCompositionLoaded(false)
    setError(null)
    setNotice(null)
    try {
      const [comp, vidList, resList, revList] = await Promise.all([
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/composition`),
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/videos`),
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/resources`),
        contentRequest<unknown>(`/api/v1/content/lessons/${lesson.id}/revisions`),
      ])
      const compObj = expectObject(comp, 'composition') as unknown as CompositionDto
      if (
        !Array.isArray(compObj.blocks) ||
        !Array.isArray(compObj.objectives) ||
        !Array.isArray(compObj.knowledgeUnits) ||
        !Array.isArray(compObj.skills) ||
        !Array.isArray(compObj.prerequisites)
      ) {
        throw new Error('Cấu trúc LessonCompositionDto không hợp lệ.')
      }
      setRowVersion(compObj.rowVersion ?? null)
      setBlocks(
        compObj.blocks.map(b => ({
          id: b.id,
          blockType: b.blockType || 'text',
          schemaVersion: typeof b.schemaVersion === 'number' ? b.schemaVersion : 1,
          payload: b.payload && typeof b.payload === 'object' ? b.payload : {},
          orderIndex: b.orderIndex,
        }))
      )
      setObjectiveIds(compObj.objectives.map(o => o.id))
      setKnowledgeUnitIds(compObj.knowledgeUnits.map(k => k.id))
      setSkillIds(compObj.skills.map(s => s.id))
      setPrerequisiteLessonIds(compObj.prerequisites.map(p => p.lessonId))
      setCompositionLoaded(true)
      setVideos(expectArray<LessonVideo>(vidList, 'videos'))
      setResources(expectArray<LessonResource>(resList, 'resources'))
      setRevisions(expectArray<LessonRevision>(revList, 'revisions'))
    } catch (err) {
      setCompositionLoaded(false)
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết bài học. Không thể lưu để tránh ghi đè dữ liệu.')
    }
  }

  const saveComposition = async () => {
    if (!selected || saving || !compositionLoaded) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const payload = {
        rowVersion,
        blocks: blocks.map((b, idx) => ({
          id: b.id ?? null,
          blockType: b.blockType,
          schemaVersion: b.schemaVersion || 1,
          // `text` blocks intentionally expose a title field in the editor as
          // local UI metadata, but the versioned API contract only accepts
          // `content` for this block type. Do not send that editor-only field.
          payload: b.blockType === 'text'
            ? Object.fromEntries(Object.entries(b.payload).filter(([key]) => key !== 'title'))
            : b.payload,
          orderIndex: idx,
        })),
        objectiveIds,
        knowledgeUnitIds,
        skillIds,
        prerequisiteLessonIds,
        reason: saveReason.trim() || null,
      }
      const updated = await contentRequest<unknown>(`/api/v1/content/lessons/${selected.id}/composition`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const updatedObj = expectObject(updated, 'composition response') as unknown as CompositionDto
      setRowVersion(updatedObj.rowVersion ?? rowVersion)
      setSaveReason('')
      setNotice('Đã lưu cấu trúc composition bài học.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu nội dung bài học.'
      setError(msg.includes('409') ? 'Xung đột phiên bản (409): Dữ liệu đã bị thay đổi bởi người khác. Vui lòng tải lại trước khi lưu.' : msg)
    } finally {
      setSaving(false)
    }
  }

  const previewLessonImport = async () => {
    if (!lessonImportFile || lessonImportBusy) return
    if (!selected) { setError('Hãy chọn và mở bài học đích trước khi nhập.'); return }
    setLessonImportBusy(true); setError(null); setNotice(null)
    try {
      const rows = await parseImportFile(lessonImportFile)
      if (rows.length > 200) throw new Error('Mỗi lần chỉ nhập tối đa 200 block nội dung.')
      const invalid = rows.findIndex(row => !row.blocktype || !row.content)
      if (invalid >= 0) throw new Error(`Dòng ${invalid + 2}: cần có blockType và content.`)
      const unsupported = rows.findIndex(row => !['text', 'formula', 'example'].includes((row.blocktype || '').toLowerCase()))
      if (unsupported >= 0) throw new Error(`Dòng ${unsupported + 2}: blockType chỉ nhận text, formula hoặc example.`)
      if (!rows.length) throw new Error('Tệp không có dòng dữ liệu.')
      setLessonImportRows(rows)
      setLessonImportTargetId(selected.id)
      setNotice(`Đã đọc ${rows.length} block. Xem trước nội dung và công thức trước khi thêm vào bài học.`)
    } catch (err) { setLessonImportRows([]); setError(err instanceof Error ? err.message : 'Không thể đọc tệp học liệu.') }
    finally { setLessonImportBusy(false) }
  }

  const confirmLessonImport = async () => {
    if (!selected || !lessonImportRows.length || lessonImportBusy) return
    if (selected.id !== lessonImportTargetId) { setError('Bài học đích đã thay đổi. Hãy xem trước tệp lại cho bài học đang chọn.'); return }
    if (selected.status === 'published' || selected.status === 'archived') { setError('Bài học đã xuất bản/lưu trữ không thể nhập trực tiếp. Hãy mở bản nháp.'); return }
    if (blocks.length + lessonImportRows.length > 50) { setError('Tổng số block vượt giới hạn 50 block mỗi bài học.'); return }
    setLessonImportBusy(true); setError(null); setNotice(null)
    try {
      const imported: CompositionBlock[] = lessonImportRows.map((row, index) => {
        const type = row.blocktype.toLowerCase()
        const content = row.content
        return { blockType: type, schemaVersion: 1, payload: type === 'formula'
          ? { latex: content, displayMode: (row.displaymode || 'true').toLowerCase() !== 'false', ...(row.title ? { caption: row.title } : {}) }
          : type === 'example' ? { prompt: content, ...(row.title ? { title: row.title } : {}) } : { content }, orderIndex: blocks.length + index }
      })
      setBlocks(current => [...current, ...imported])
      setLessonImportRows([]); setLessonImportFile(null); setLessonImportTargetId('')
      setNotice(`Đã thêm ${imported.length} block vào bản soạn. Nhấn “Lưu composition” để lưu thay đổi.`)
    } catch (err) { setError(err instanceof Error ? err.message : 'Không thể thêm nội dung đã nhập.') }
    finally { setLessonImportBusy(false) }
  }

  const handleLessonLifecycle = async (action: 'submit-review' | 'approve' | 'publish' | 'unpublish') => {
    if (!selected || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/lessons/${selected.id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowVersion }),
      })
      setNotice(`Đã thực hiện thao tác: ${action}.`)
      await loadLessons()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái bài học.')
    } finally {
      setPending(false)
    }
  }

  const handleCreateLesson = async () => {
    if (!newTitle.trim() || !newChapterId || pending) {
      setError('Vui lòng chọn chương và nhập tiêu đề bài học.')
      return
    }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/content/lessons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId: newChapterId,
          topicId: newTopicId || null,
          title: newTitle.trim(),
          slug: newSlug.trim() || toSlug(newTitle.trim()),
          orderIndex: lessons.length + 1,
          introduction: newIntro.trim() || null,
        }),
      })
      setNewTitle('')
      setNewSlug('')
      setNewIntro('')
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
      <div className="cm-lessons-page">
        <div className="cm-header">
          <div>
            <h1>Soạn bài: {selected.title}</h1>
            <p>Soạn thảo từng block composition, video, tài nguyên và lịch sử phiên bản.</p>
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn" onClick={() => setEditing(false)}>
              Quay lại danh sách
            </button>
            <button type="button" className="cm-btn" disabled={pending} onClick={() => void handleLessonLifecycle('publish')}>
              Xuất bản
            </button>
            <button
              type="button"
              className="cm-btn cm-btn-primary"
              disabled={saving || !compositionLoaded}
              onClick={() => void saveComposition()}
            >
              <Save size={16} />
              {saving ? 'Đang lưu…' : 'Lưu composition'}
            </button>
          </div>
        </div>

        {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
        {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

        <div className="cm-tabs cm-lessons-tabs" role="tablist" aria-label="Nội dung bài học">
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
          <section className="cm-card content-import-panel" aria-label="Nhập học liệu vào bài học">
            <header className="content-section-heading"><h2>Nhập nội dung bài học</h2><p>CSV hoặc Excel với cột blockType, content, title, displayMode. Công thức nhập bằng LaTeX dạng văn bản, không dùng công thức tính của Excel.</p></header>
            <div className="content-import-body">
              <div className="cm-actions" style={{ marginBottom: 12 }}>
                <input aria-label="Chọn tệp CSV hoặc Excel học liệu" type="file" accept=".csv,.xlsx" className="cm-input" onChange={event => { setLessonImportFile(event.target.files?.[0] ?? null); setLessonImportRows([]); setLessonImportTargetId('') }} />
                <button type="button" className="cm-btn" onClick={() => downloadCsvTemplate('mau-hoc-lieu.csv', ['blockType','content','title','displayMode'], ['formula','\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}','Công thức nghiệm','true'])}>Tải mẫu CSV</button>
                <button type="button" className="cm-btn cm-btn-primary" disabled={!lessonImportFile || lessonImportBusy} onClick={() => void previewLessonImport()}><UploadCloud size={15}/> Xem trước</button>
              </div>
              {lessonImportRows.length > 0 && <>
                <p>Đích: <strong>{selected.id === lessonImportTargetId ? selected.title : 'Bài học đã đổi — cần xem trước lại'}</strong> · {lessonImportRows.length} block · chưa ghi vào máy chủ.</p>
                <div className="content-import-preview-list">{lessonImportRows.slice(0, 8).map((row, index) => <div className="cm-card" key={`${index}-${row.content}`}><strong>{index + 1}. {row.title || row.blocktype}</strong>{row.blocktype.toLowerCase() === 'formula' ? <MathRenderer content={(row.displaymode || 'true').toLowerCase() === 'false' ? `\\(${row.content}\\)` : `\\[${row.content}\\]`} /> : <MathRenderer content={row.content} />}</div>)}</div>
                {lessonImportRows.length > 8 && <p>Còn {lessonImportRows.length - 8} block.</p>}
                <button type="button" className="cm-btn cm-btn-primary" disabled={lessonImportBusy || selected.id !== lessonImportTargetId} onClick={() => void confirmLessonImport()}>Thêm vào bản soạn</button>
              </>}
            </div>
          </section>
        )}

        {editorTab === 'composition' && (
          <div className="cm-lessons-composition">
            <div className="cm-card">
              <div className="cm-form-group" style={{ marginBottom: 0 }}>
                <label>Ghi chú phiên bản (tuỳ chọn)</label>
                <input
                  className="cm-input"
                  placeholder="Mô tả thay đổi cho revision…"
                  value={saveReason}
                  onChange={e => setSaveReason(e.target.value)}
                />
              </div>
            </div>
            {blocks.map((block, idx) => (
              <div className="cm-card" key={block.id ?? idx}>
                <div className="cm-toolbar" style={{ justifyContent: 'space-between' }}>
                  <div className="cm-actions">
                    <span className="cm-badge">Block #{idx + 1}</span>
                    <select
                      className="cm-select"
                      value={block.blockType}
                      onChange={e => {
                        const blockType = e.target.value
                        setBlocks(prev => prev.map((b, i) => (i === idx
                          ? { ...b, blockType, payload: emptyBlockPayload(blockType) }
                          : b)))
                      }}
                    >
                      <option value="text">Văn bản / Lý thuyết</option>
                      <option value="formula">Công thức</option>
                      <option value="example">Ví dụ</option>
                    </select>
                    {block.blockType === 'example' && (
                      <input
                        className="cm-input"
                        placeholder="Tiêu đề ví dụ…"
                        value={String(block.payload?.title ?? '')}
                        onChange={e =>
                          setBlocks(prev =>
                            prev.map((b, i) =>
                              i === idx ? { ...b, payload: { ...b.payload, title: e.target.value } } : b
                            )
                          )
                        }
                      />
                    )}
                    {block.blockType === 'formula' && (
                      <input
                        className="cm-input"
                        placeholder="Chú thích công thức…"
                        value={String(block.payload?.caption ?? '')}
                        onChange={e =>
                          setBlocks(prev => prev.map((b, i) => (i === idx
                            ? { ...b, payload: { ...b.payload, caption: e.target.value } }
                            : b)))
                        }
                      />
                    )}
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
                  value={String(
                    block.blockType === 'formula'
                      ? block.payload?.latex ?? ''
                      : block.blockType === 'example'
                        ? block.payload?.prompt ?? ''
                        : block.payload?.content ?? block.payload?.markdown ?? block.payload?.text ?? ''
                  )}
                  onChange={next =>
                    setBlocks(prev =>
                      prev.map((b, i) =>
                        i === idx
                          ? {
                              ...b,
                              payload: {
                                ...b.payload,
                                [b.blockType === 'formula' ? 'latex' : b.blockType === 'example' ? 'prompt' : 'content']: next,
                              },
                            }
                          : b
                      )
                    )
                  }
                  rows={5}
                />
                <details className="content-block-preview">
                  <summary>Xem trước bài học</summary>
                  <div className="content-block-preview-body">
                    {String(
                      block.blockType === 'formula'
                        ? block.payload?.latex ?? ''
                        : block.blockType === 'example'
                          ? block.payload?.prompt ?? ''
                          : block.payload?.content ?? block.payload?.markdown ?? block.payload?.text ?? ''
                    ).trim()
                      ? <ContentMarkdownPreview content={String(
                          block.blockType === 'formula'
                            ? `$${String(block.payload?.latex ?? '')}$`
                            : block.blockType === 'example'
                              ? block.payload?.prompt ?? ''
                              : block.payload?.content ?? block.payload?.markdown ?? block.payload?.text ?? ''
                        )} />
                      : <span className="cm-muted-text">Chưa có nội dung xem trước.</span>}
                  </div>
                </details>
              </div>
            ))}
            <div>
              <button
                type="button"
                className="cm-btn"
                onClick={() =>
                  setBlocks(prev => [
                    ...prev,
                    { blockType: 'text', schemaVersion: 1, payload: emptyBlockPayload('text') },
                  ])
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
                        <td><span className={`cm-badge ${contentStatusClass(v.status)}`}>{contentStatusLabel(v.status || 'draft')}</span></td>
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
                        <td><span className={`cm-badge ${contentStatusClass(r.status)}`}>{contentStatusLabel(r.status || 'draft')}</span></td>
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
                  <thead><tr><th>Phiên bản</th><th>Trạng thái</th><th>Ghi chú</th><th>Thao tác</th></tr></thead>
                  <tbody>
                    {revisions.map(rev => (
                      <tr key={rev.id}>
                        <td>v{rev.version ?? rev.id}</td>
                        <td>
                          {rev.status ? (
                            <span className={`cm-badge ${contentStatusClass(rev.status)}`}>
                              {contentStatusLabel(rev.status)}
                            </span>
                          ) : '—'}
                        </td>
                        <td>{rev.reason || rev.note || '—'}</td>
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
    <div className="cm-lessons-page">
      <div className="cm-header">
        <div>
          <h1>Bài học & Học liệu</h1>
          <p>Quản lý danh sách bài học, soạn thảo nội dung, video và tài nguyên.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void loadLessons()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => void openCreateModal()}>
            <Plus size={16} /> Tạo bài học
          </button>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      {creating && (
        <div className="cm-card cm-lesson-create">
          <div className="cm-grid-2">
            <div className="cm-form-group">
              <label>Chương</label>
              <select className="cm-select" value={newChapterId} onChange={e => { setNewChapterId(e.target.value); setNewTopicId('') }}>
                <option value="">-- Chọn chương --</option>
                {chapters.map(c => <option key={c.id} value={c.id}>{c.title || c.name || c.id}</option>)}
              </select>
            </div>
            <div className="cm-form-group">
              <label>Chủ đề (tuỳ chọn)</label>
              <select className="cm-select" value={newTopicId} onChange={e => setNewTopicId(e.target.value)}>
                <option value="">-- Không chọn --</option>
                {topics.filter(t => t.chapterId === newChapterId).map(t => <option key={t.id} value={t.id}>{t.title || t.name || t.id}</option>)}
              </select>
            </div>
          </div>
          <div className="cm-grid-2">
            <div className="cm-form-group">
              <label>Tiêu đề bài học</label>
              <input
                className="cm-input"
                value={newTitle}
                onChange={e => {
                  setNewTitle(e.target.value)
                  if (!newSlug) setNewSlug(toSlug(e.target.value))
                }}
                placeholder="Nhập tên bài học…"
              />
            </div>
            <div className="cm-form-group">
              <label>Slug</label>
              <input className="cm-input" value={newSlug} onChange={e => setNewSlug(e.target.value)} placeholder="bai-hoc-moi" />
            </div>
          </div>
          <MathEditor label="Giới thiệu bài học" value={newIntro} onChange={setNewIntro} rows={3} />
          <div className="cm-actions" style={{ marginTop: 12 }}>
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void handleCreateLesson()}>Lưu bài học</button>
            <button type="button" className="cm-btn" onClick={() => setCreating(false)}>Huỷ</button>
          </div>
        </div>
      )}

      <div className="cm-toolbar cm-lessons-filters">
        <input className="cm-input" placeholder="Tìm bài học…" value={search} onChange={e => { setPage(1); setSearch(e.target.value) }} />
        <select className="cm-select" value={statusFilter} onChange={e => { setPage(1); setStatusFilter(e.target.value) }}>
          <option value="">Tất cả trạng thái</option>
          <option value="draft">Nháp</option>
          <option value="in_review">Chờ duyệt</option>
          <option value="published">Đã xuất bản</option>
        </select>
      </div>

      <section className="cm-card cm-lessons-list" aria-label="Danh sách bài học" aria-busy={loading}>
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr><th>Tên bài học</th><th>Giới thiệu</th><th>Trạng thái</th><th>Thao tác</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="cm-table-empty">Đang tải danh sách bài học…</td></tr>
              ) : !lessons.length ? (
                <tr><td colSpan={4} className="cm-table-empty">Chưa có bài học nào phù hợp với bộ lọc hiện tại.</td></tr>
              ) : (
                lessons.map(lesson => (
                  <tr key={lesson.id}>
                    <td><strong>{lesson.title}</strong></td>
                    <td><MathRenderer content={lesson.introduction || lesson.summary} inline /></td>
                    <td><span className={`cm-badge ${contentStatusClass(lesson.status)}`}>{contentStatusLabel(lesson.status || 'draft')}</span></td>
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
      </section>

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
