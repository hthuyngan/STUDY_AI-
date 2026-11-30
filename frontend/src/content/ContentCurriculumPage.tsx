import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Archive, Check, FolderTree, Plus, RefreshCw, Search } from 'lucide-react'
import { contentRequest, expectArray } from './contentApi'
import { contentStatusClass, contentStatusLabel } from './contentStatus'

type CatalogTab = 'curricula' | 'subjects' | 'chapters' | 'topics' | 'grades' | 'editions'

interface CatalogNode {
  id: string
  name?: string
  title?: string
  code?: string
  status?: string
  orderIndex?: number
  description?: string
}

const TABS: { id: CatalogTab; label: string; endpoint: string }[] = [
  { id: 'curricula', label: 'Chương trình', endpoint: '/api/v1/content/catalog/curricula' },
  { id: 'subjects', label: 'Môn học', endpoint: '/api/v1/content/subjects' },
  { id: 'chapters', label: 'Chương', endpoint: '/api/v1/content/chapters' },
  { id: 'topics', label: 'Chủ đề', endpoint: '/api/v1/content/topics' },
  { id: 'grades', label: 'Khối lớp', endpoint: '/api/v1/content/catalog/grades' },
  { id: 'editions', label: 'Bộ sách / Phiên bản', endpoint: '/api/v1/content/catalog/editions' },
]

export default function ContentCurriculumPage({
  canManageCatalog,
  canPublish,
}: {
  canManageCatalog: boolean
  canPublish: boolean
}) {
  const [tab, setTab] = useState<CatalogTab>('curricula')
  const [items, setItems] = useState<CatalogNode[]>([])
  const [selected, setSelected] = useState<CatalogNode | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCode, setNewCode] = useState('')
  const [search, setSearch] = useState('')

  const currentTab = TABS.find(t => t.id === tab) ?? TABS[0]
  const visibleItems = items.filter(item => `${item.title || ''} ${item.name || ''} ${item.code || ''}`.toLocaleLowerCase('vi-VN').includes(search.trim().toLocaleLowerCase('vi-VN')))

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const res = await contentRequest<unknown>(currentTab.endpoint, { signal })
      const list = expectArray<CatalogNode>(res, currentTab.label)
      setItems(list)
      setSelected(list[0] ?? null)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh mục chương trình.')
      setItems([])
      setSelected(null)
    } finally {
      setLoading(false)
    }
  }, [currentTab.endpoint, currentTab.label])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const handleCreate = async () => {
    if (!newTitle.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(currentTab.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTitle.trim(),
          title: newTitle.trim(),
          code: newCode.trim() || undefined,
        }),
      })
      setNewTitle('')
      setNewCode('')
      setCreating(false)
      setNotice('Đã tạo mục mới thành công.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo mục mới.')
    } finally {
      setPending(false)
    }
  }

  const handleLifecycle = async (id: string, action: 'publish' | 'archive') => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`${currentTab.endpoint}/${id}/${action}`, { method: 'POST' })
      setNotice(action === 'publish' ? 'Đã xuất bản.' : 'Đã lưu trữ.')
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
          <h1>Chương trình học</h1>
          <p>Quản lý danh mục chương trình, môn học, chương, chủ đề và phiên bản.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
            Làm mới
          </button>
          {canManageCatalog && tab !== 'subjects' && tab !== 'grades' && (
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
            onClick={() => setTab(t.id)}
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
            <input
              className="cm-input"
              aria-label="Mã danh mục"
              placeholder="Mã (tuỳ chọn)…"
              value={newCode}
              onChange={e => setNewCode(e.target.value)}
            />
            <button type="button" className="cm-btn cm-btn-primary" onClick={() => void handleCreate()}>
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
              {canPublish && (tab === 'curricula' || tab === 'editions') && (
                <div className="cm-actions" style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="cm-btn cm-btn-primary cm-btn-sm"
                    disabled={pending}
                    onClick={() => void handleLifecycle(selected.id, 'publish')}
                  >
                    <Check size={14} /> Xuất bản
                  </button>
                  <button
                    type="button"
                    className="cm-btn cm-btn-sm"
                    disabled={pending}
                    onClick={() => void handleLifecycle(selected.id, 'archive')}
                  >
                    <Archive size={14} /> Lưu trữ
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
