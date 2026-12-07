import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, FolderTree, Plus, RefreshCw, Search } from 'lucide-react'
import { contentRequest, expectArray, listContentChapters } from './contentApi'
import { contentStatusClass, contentStatusLabel } from './contentStatus'

type CatalogTab = 'chapters' | 'topics'

interface CatalogNode {
  id: string
  name?: string
  title?: string
  code?: string
  status?: string
  orderIndex?: number
  description?: string
  rowVersion?: string
}

const TABS: { id: CatalogTab; label: string; endpoint: string }[] = [
  { id: 'chapters', label: 'Chương', endpoint: '/api/v1/content/chapters' },
  { id: 'topics', label: 'Chủ đề', endpoint: '/api/v1/content/topics' },
]

export default function ContentCurriculumPage({
  canManageCatalog,
  canPublish,
}: {
  canManageCatalog: boolean
  canPublish: boolean
}) {
  const [tab, setTab] = useState<CatalogTab>('chapters')
  const [chapters, setChapters] = useState<CatalogNode[]>([])
  const [items, setItems] = useState<CatalogNode[]>([])
  const [selected, setSelected] = useState<CatalogNode | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCode, setNewCode] = useState('')
  const [newTopicChapterId, setNewTopicChapterId] = useState('')
  const [search, setSearch] = useState('')

  const currentTab = TABS.find(t => t.id === tab) ?? TABS[0]
  const visibleItems = items.filter(item => `${item.title || ''} ${item.name || ''} ${item.code || ''}`.toLocaleLowerCase('vi-VN').includes(search.trim().toLocaleLowerCase('vi-VN')))

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const list = tab === 'chapters'
        ? await listContentChapters<CatalogNode>(signal)
        : expectArray<CatalogNode>(await contentRequest(currentTab.endpoint, { signal }), currentTab.label)
      setItems(list)
      setSelected(previous => list.find(item => item.id === previous?.id) ?? list[0] ?? null)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh mục chương trình.')
      setItems([])
      setSelected(null)
    } finally {
      setLoading(false)
    }
  }, [currentTab.endpoint, currentTab.label, tab])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  useEffect(() => {
    if (tab !== 'topics' || !creating) return
    const controller = new AbortController()
    void (async () => {
      setChapters([])
      try {
        const list = await listContentChapters<CatalogNode>(controller.signal)
        if (!controller.signal.aborted) setChapters(list.filter(chapter => chapter.status !== 'archived'))
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Không tải được danh sách chương.')
      }
    })()
    return () => controller.abort()
  }, [tab, creating])

  const handleCreate = async () => {
    if (!newTitle.trim() || pending) return
    if (tab === 'chapters' && !newCode.trim()) {
      setError('Mã chương là bắt buộc.')
      return
    }
    if (tab === 'topics' && !newTopicChapterId.trim()) {
      setError('Vui lòng chọn chương để gắn chủ đề.')
      return
    }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(currentTab.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tab === 'chapters'
          ? { title: newTitle.trim(), code: newCode.trim() }
          : { chapterId: newTopicChapterId.trim(), title: newTitle.trim() }),
      })
      setNewTitle('')
      setNewCode('')
      setNewTopicChapterId('')
      setCreating(false)
      setNotice('Đã tạo mục mới thành công.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo mục mới.')
    } finally {
      setPending(false)
    }
  }

  const handleLifecycle = async (chapter: CatalogNode, action: 'submit-review' | 'approve' | 'publish') => {
    if (pending || tab !== 'chapters') return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/chapters/${encodeURIComponent(chapter.id)}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowVersion: chapter.rowVersion }),
      })
      setNotice('Đã cập nhật trạng thái chương.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="content-curriculum">
      <div className="cm-header">
        <div>
          <h1>Cấu trúc học liệu · Toán 12</h1>
          <p>Quản lý chương và chủ đề trong chương trình Toán 12.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
            Làm mới
          </button>
          {canManageCatalog && (
            <button type="button" className="cm-btn cm-btn-primary" onClick={() => setCreating(v => !v)}>
              <Plus size={16} />
              Thêm mới
            </button>
          )}
        </div>
      </div>

      <div className="cm-tabs content-catalog-tabs" role="tablist" aria-label="Loại danh mục">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`cm-tab ${tab === t.id ? 'active' : ''}`}
            disabled={pending}
            onClick={() => { if (t.id === tab) return; setTab(t.id); setSelected(null); setItems([]); setNewTopicChapterId('') }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="cm-alert cm-alert-error" role="alert">
          <AlertTriangle size={18} />
          <div>{error}</div>
        </div>
      )}
      {notice && (
        <div className="cm-alert cm-alert-success" role="status">
          <Check size={18} />
          <div>{notice}</div>
        </div>
      )}

      {creating && canManageCatalog && (
        <section className="cm-card content-create-panel">
          <header className="content-section-heading"><h2>Thêm {currentTab.label.toLocaleLowerCase('vi-VN')}</h2><p>Thông tin được gửi đến danh mục hiện tại.</p></header>
          <div className="cm-toolbar" style={{ marginBottom: 0 }}>
            <input
              className="cm-input"
              aria-label={`Tên ${currentTab.label.toLocaleLowerCase('vi-VN')}`}
              placeholder={`Tên ${currentTab.label.toLowerCase()}…`}
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
            />
            {tab === 'chapters' ? (
              <input className="cm-input" aria-label="Mã chương" placeholder="Mã chương…" value={newCode} onChange={e => setNewCode(e.target.value)} />
            ) : (
              <select className="cm-select" aria-label="Chương chứa chủ đề" value={newTopicChapterId} onChange={e => setNewTopicChapterId(e.target.value)}>
                <option value="">-- Chọn chương --</option>
                {chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title || chapter.name}</option>)}
              </select>
            )}
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void handleCreate()}>
              Lưu
            </button>
            <button type="button" className="cm-btn" onClick={() => setCreating(false)}>
              Huỷ
            </button>
          </div>
        </section>
      )}

      <div className="cm-split content-catalog-layout">
        <section className="cm-card content-catalog-list">
          <header className="content-section-heading"><h2><FolderTree size={16} /> {currentTab.label}</h2><p>{loading ? 'Đang tải danh mục…' : `${visibleItems.length} mục${search ? ' phù hợp' : ''}`}</p></header>
          <div className="cm-toolbar content-catalog-search"><label className="content-search-field"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder={`Tìm ${currentTab.label.toLocaleLowerCase('vi-VN')}…`} aria-label={`Tìm ${currentTab.label.toLocaleLowerCase('vi-VN')}`} /></label></div>
          {loading ? (
            <p className="content-inline-state">Đang tải danh mục…</p>
          ) : !visibleItems.length ? (
            <p className="content-inline-state">{search ? 'Không tìm thấy mục phù hợp.' : 'Chưa có dữ liệu trong mục này.'}</p>
          ) : (
            <div className="cm-list">
              {visibleItems.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`cm-list-item ${selected?.id === item.id ? 'selected' : ''}`}
                  aria-pressed={selected?.id === item.id}
                  onClick={() => setSelected(item)}
                >
                  <span>{item.title || item.name || item.id}</span>
                  <span className={`cm-badge ${contentStatusClass(item.status)}`}>{contentStatusLabel(item.status || 'active')}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="cm-card content-catalog-detail">
          <header className="content-section-heading"><h2>Chi tiết danh mục</h2><p>Thông tin và thao tác theo quyền hiện tại.</p></header>
          {!selected ? (
            <p className="content-inline-state">Chọn một mục trong danh sách để xem chi tiết.</p>
          ) : (
            <div className="content-catalog-detail-body">
              <dl className="cm-detail-list">
                <div className="cm-detail-row"><dt>Tên</dt><dd>{selected.title || selected.name || '—'}</dd></div>
                <div className="cm-detail-row"><dt>Mã</dt><dd>{selected.code || selected.id}</dd></div>
                <div className="cm-detail-row"><dt>Trạng thái</dt><dd><span className={`cm-badge ${contentStatusClass(selected.status)}`}>{contentStatusLabel(selected.status || 'active')}</span></dd></div>
                {selected.description && <div className="cm-detail-row"><dt>Mô tả</dt><dd>{selected.description}</dd></div>}
              </dl>
              {tab === 'chapters' && (
                <div className="cm-actions">
                  {canManageCatalog && (selected.status === 'draft' || selected.status === 'changes-requested') && (
                    <button type="button" className="cm-btn" disabled={pending} onClick={() => void handleLifecycle(selected, 'submit-review')}>Gửi duyệt</button>
                  )}
                  {canPublish && selected.status === 'in-review' && (
                    <button type="button" className="cm-btn" disabled={pending} onClick={() => void handleLifecycle(selected, 'approve')}>Phê duyệt</button>
                  )}
                  {canPublish && selected.status === 'approved' && (
                    <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void handleLifecycle(selected, 'publish')}>Xuất bản</button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
